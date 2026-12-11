import { del, get, put, toPaginated, upload, type Paginated } from './api';
import type { CustodyHistoryEntry, Item, ItemType } from './types';

export interface ItemQuery {
    type?: ItemType | '';
    category?: string;
    location?: string;
    status?: string;
    custodyStatus?: string;
    assignedTo?: string;
    search?: string;
    sort?: 'newest' | 'oldest';
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
    suspicious?: boolean;
    includeClosed?: boolean;
    includeDeleted?: boolean;
    includeArchived?: boolean;
}

export interface LostItemPayload {
    itemName: string;
    category: string;
    description: string;
    color: string;
    brand?: string;
    eventDate: string;
    location: string;
    privateDetails?: string;
    contactPreference?: string;
}

export interface FoundItemPayload extends LostItemPayload {
    itemCondition?: string;
    custodyLocation?: string;
    handedToSecurity: boolean;
}

export interface UpdateItemPayload {
    itemName?: string;
    category?: string;
    description?: string;
    color?: string;
    brand?: string;
    eventDate?: string;
    location?: string;
    privateDetails?: string;
    contactPreference?: string;
    itemCondition?: string;
    custodyLocation?: string;
    handedToSecurity?: boolean;
    itemStatus?: string;
    custodyStatus?: string;
}

export interface CustodyPayload {
    custodyStatus: string;
    custodyLocation?: string;
    assignedTo?: string;
    note?: string;
}

export interface ItemQrCode {
    token: string;
    dataUrl: string;
    reportRef: string;
    itemName: string;
}

function toFormData(payload: Record<string, unknown>, files: File[], field: string): FormData {
    const formData = new FormData();
    for (const [key, value] of Object.entries(payload)) {
        if (value === undefined || value === null || value === '') continue;
        formData.append(key, String(value));
    }
    files.forEach((file) => formData.append(field, file));
    return formData;
}

export const itemService = {
    async list(query: ItemQuery = {}): Promise<Paginated<Item>> {
        return toPaginated(await get<Item[]>('/items', query as Record<string, unknown>));
    },

    async myReports(query: ItemQuery = {}): Promise<Paginated<Item>> {
        return toPaginated(await get<Item[]>('/items/my', query as Record<string, unknown>));
    },

    async detail(id: string): Promise<Item> {
        const response = await get<Item>(`/items/${id}`);
        return response.data!;
    },

    async reportLost(
        payload: LostItemPayload,
        files: File[]
    ): Promise<{ item: Item; matchesCreated: number }> {
        const response = await upload<{ item: Item; matchesCreated: number }>(
            '/items/lost',
            toFormData(payload as unknown as Record<string, unknown>, files, 'images')
        );
        return response.data!;
    },

    async reportFound(
        payload: FoundItemPayload,
        files: File[]
    ): Promise<{ item: Item; matchesCreated: number }> {
        const response = await upload<{ item: Item; matchesCreated: number }>(
            '/items/found',
            toFormData(payload as unknown as Record<string, unknown>, files, 'images')
        );
        return response.data!;
    },

    async update(id: string, payload: UpdateItemPayload): Promise<Item> {
        const response = await put<Item>(`/items/${id}`, payload);
        return response.data!;
    },

    async withdraw(id: string): Promise<Item> {
        const response = await put<Item>(`/items/${id}/withdraw`);
        return response.data!;
    },

    async remove(id: string): Promise<void> {
        await del(`/items/${id}`);
    },

    async restore(id: string): Promise<Item> {
        const response = await put<Item>(`/items/${id}/restore`);
        return response.data!;
    },

    async updateCustody(id: string, payload: CustodyPayload): Promise<Item> {
        const response = await put<Item>(`/items/${id}/custody`, payload);
        return response.data!;
    },

    async custodyHistory(id: string): Promise<CustodyHistoryEntry[]> {
        const response = await get<CustodyHistoryEntry[]>(`/items/${id}/custody-history`);
        return response.data ?? [];
    },

    async qrCode(id: string): Promise<ItemQrCode> {
        const response = await get<ItemQrCode>(`/items/${id}/qr`);
        return response.data!;
    },

    async assign(id: string, officerId: string): Promise<Item> {
        const response = await put<Item>(`/items/${id}/assign`, { officerId });
        return response.data!;
    },

    async flag(id: string, isSuspicious: boolean, flagReason?: string): Promise<Item> {
        const response = await put<Item>(`/items/${id}/flag`, { isSuspicious, flagReason });
        return response.data!;
    },
};
