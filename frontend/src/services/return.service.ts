import { get, post, put, toPaginated, type Paginated } from './api';
import type { ItemReturn } from './types';

export interface ReturnQuery {
    status?: string;
    page?: number;
    limit?: number;
}

export interface CreateReturnPayload {
    claim: string;
    collectionLocation: string;
    scheduledDate: string;
    handledBy?: string;
    notes?: string;
}

export const returnService = {
    async create(payload: CreateReturnPayload): Promise<ItemReturn> {
        const response = await post<ItemReturn>('/returns', payload);
        return response.data!;
    },

    async list(query: ReturnQuery = {}): Promise<Paginated<ItemReturn>> {
        return toPaginated(await get<ItemReturn[]>('/returns', query as Record<string, unknown>));
    },

    async updateStatus(
        id: string,
        status: 'ready_for_collection' | 'cancelled',
        notes?: string
    ): Promise<ItemReturn> {
        const response = await put<ItemReturn>(`/returns/${id}/status`, { status, notes });
        return response.data!;
    },

    async complete(id: string, notes?: string): Promise<ItemReturn> {
        const response = await put<ItemReturn>(`/returns/${id}/complete`, { notes });
        return response.data!;
    },
};
