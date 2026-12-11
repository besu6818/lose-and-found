import { api, get, post, put, toPaginated, type Paginated } from './api';
import type { Notification } from './types';

export interface PushCapability {
    available: boolean;
    publicKey: string | null;
}

export interface NotificationQuery {
    unreadOnly?: boolean;
    page?: number;
    limit?: number;
}

interface RawNotification extends Omit<Notification, 'id'> {
    _id: string;
}

export const notificationService = {
    async list(query: NotificationQuery = {}): Promise<Paginated<Notification>> {
        const response = await get<RawNotification[]>('/notifications', query as Record<string, unknown>);
        const paginated = toPaginated(response);
        return {
            data: paginated.data.map(({ _id, ...rest }) => ({ id: _id, ...rest })),
            meta: paginated.meta,
        };
    },

    async unreadCount(): Promise<number> {
        const response = await get<RawNotification[]>('/notifications', { limit: 1 });
        return response.meta?.unreadCount ?? 0;
    },

    async markRead(id: string): Promise<void> {
        await put(`/notifications/${id}/read`);
    },

    async markAllRead(): Promise<void> {
        await put('/notifications/read-all');
    },

    async pushCapability(): Promise<PushCapability> {
        const response = await get<PushCapability>('/notifications/push/public-key');
        return response.data ?? { available: false, publicKey: null };
    },

    async subscribePush(subscription: PushSubscriptionJSON): Promise<void> {
        await post('/notifications/push/subscribe', { subscription });
    },

    async unsubscribePush(endpoint: string): Promise<void> {
        await api.delete('/notifications/push/subscribe', { data: { endpoint } });
    },
};
