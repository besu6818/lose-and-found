import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { NOTIFICATION_TYPES } from '../config/constants';

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export interface INotification extends Document {
    user: Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    link?: string;
    item?: Types.ObjectId;
    claim?: Types.ObjectId;
    isRead: boolean;
    readAt?: Date;
    deliveryStatus: 'in_app' | 'email' | 'push' | 'failed';
    channels: ('in_app' | 'email' | 'sms' | 'push')[];
    createdAt: Date;
    updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        type: { type: String, enum: NOTIFICATION_TYPES, default: 'system' },
        title: { type: String, required: true, trim: true, maxlength: 150 },
        message: { type: String, required: true, trim: true, maxlength: 1000 },
        link: { type: String, trim: true },
        item: { type: Schema.Types.ObjectId, ref: 'Item' },
        claim: { type: Schema.Types.ObjectId, ref: 'Claim' },
        isRead: { type: Boolean, default: false },
        readAt: { type: Date },
        deliveryStatus: { type: String, enum: ['in_app', 'email', 'push', 'failed'], default: 'in_app' },
        channels: {
            type: [String],
            enum: ['in_app', 'email', 'sms', 'push'],
            default: ['in_app'],
        },
    },
    { timestamps: true }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

export const Notification: Model<INotification> =
    (mongoose.models.Notification as Model<INotification>) ??
    mongoose.model<INotification>('Notification', notificationSchema);
