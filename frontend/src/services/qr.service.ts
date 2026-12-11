import { get } from './api';
import type { Item } from './types';

export const qrService = {
    async resolve(token: string): Promise<Item> {
        const response = await get<Item>(`/qr/${encodeURIComponent(token)}`);
        return response.data!;
    },
};
