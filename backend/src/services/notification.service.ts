import type { Types } from 'mongoose';
import { Notification, User, type INotification, type NotificationType } from '../models';
import { emitToUser } from './socket.service';
import { isMailConfigured, sendMail } from './mailer.service';
import { isSmsConfigured, sendSms } from './sms.service';
import { isPushConfigured, sendPushToUser } from './push.service';
import { env } from '../config/env';

export interface NotificationInput {
    user: Types.ObjectId | string;
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
    item?: Types.ObjectId | string;
    claim?: Types.ObjectId | string;
}

export type NotificationChannel = 'in_app' | 'email' | 'sms' | 'push';

interface Recipient {
    _id: Types.ObjectId;
    email: string;
    phone: string;
    notificationPreferences?: {
        inApp?: boolean;
        email?: boolean;
        sms?: boolean;
        push?: boolean;
    };
}

async function loadRecipients(ids: (Types.ObjectId | string)[]): Promise<Recipient[]> {
    return (await User.find({ _id: { $in: ids } })
        .select('email phone notificationPreferences')
        .lean()) as unknown as Recipient[];
}

function absoluteLink(link?: string): string | undefined {
    if (!link) return undefined;
    return link.startsWith('http') ? link : `${env.publicBaseUrl}${link}`;
}

/** Fire-and-forget delivery over optional external channels; never throws. */
function deliverExternal(recipient: Recipient, payload: Omit<NotificationInput, 'user'>): void {
    const prefs = recipient.notificationPreferences ?? {};
    const link = absoluteLink(payload.link);

    if (prefs.email && isMailConfigured()) {
        void sendMail({
            to: recipient.email,
            subject: `[Lost & Found] ${payload.title}`,
            text: link ? `${payload.message}\n\n${link}` : payload.message,
            html: `<p>${payload.message.replace(/</g, '&lt;')}</p>${
                link ? `<p><a href="${link}">${link}</a></p>` : ''
            }`,
        });
    }

    if (prefs.sms && isSmsConfigured()) {
        void sendSms(recipient.phone, `${payload.title}: ${payload.message}`.slice(0, 320));
    }

    if (prefs.push && isPushConfigured()) {
        void sendPushToUser(String(recipient._id), {
            title: payload.title,
            body: payload.message,
            url: link,
            tag: payload.claim ? `claim-${String(payload.claim)}` : undefined,
        });
    }
}

function channelsFor(recipient: Recipient): NotificationChannel[] {
    const prefs = recipient.notificationPreferences ?? {};
    const channels: NotificationChannel[] = [];
    if (prefs.inApp !== false) channels.push('in_app');
    if (prefs.email && isMailConfigured()) channels.push('email');
    if (prefs.sms && isSmsConfigured()) channels.push('sms');
    if (prefs.push && isPushConfigured()) channels.push('push');
    return channels;
}

export async function createNotification(input: NotificationInput): Promise<INotification | null> {
    const [recipient] = await loadRecipients([input.user]);
    if (!recipient) return null;

    const channels = channelsFor(recipient);
    if (channels.length === 0) return null;

    let notification: INotification | null = null;
    if (recipient.notificationPreferences?.inApp !== false) {
        notification = await Notification.create({
            ...input,
            deliveryStatus: 'in_app',
            channels,
        });
        emitToUser(String(recipient._id), 'notification', notification.toJSON());
    }

    deliverExternal(recipient, input);
    return notification;
}

export async function notifyUsers(
    userIds: (Types.ObjectId | string)[],
    payload: Omit<NotificationInput, 'user'>
): Promise<void> {
    const unique = [...new Set(userIds.map((id) => String(id)))];
    if (unique.length === 0) return;

    const recipients = await loadRecipients(unique);
    const inAppRecipients = recipients.filter(
        (recipient) => recipient.notificationPreferences?.inApp !== false
    );

    if (inAppRecipients.length > 0) {
        const created = await Notification.insertMany(
            inAppRecipients.map((recipient) => ({
                user: recipient._id,
                type: payload.type,
                title: payload.title,
                message: payload.message,
                link: payload.link,
                item: payload.item,
                claim: payload.claim,
                deliveryStatus: 'in_app',
                channels: channelsFor(recipient),
            }))
        );

        for (const notification of created) {
            emitToUser(String(notification.user), 'notification', notification.toJSON());
        }
    }

    for (const recipient of recipients) {
        deliverExternal(recipient, payload);
    }
}

/** Sends a notification to every active security officer and administrator. */
export async function notifyStaff(
    payload: Omit<NotificationInput, 'user'>
): Promise<void> {
    const staff = await User.find({ role: { $in: ['security', 'admin'] }, isActive: true }).select('_id');
    await notifyUsers(
        staff.map((member) => member._id),
        payload
    );
}
