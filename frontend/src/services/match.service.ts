import { get, post, put, toPaginated, type Paginated } from './api';
import type { Match } from './types';

export interface MatchQuery {
    status?: string;
    minScore?: number;
    page?: number;
    limit?: number;
}

export const matchService = {
    async list(query: MatchQuery = {}): Promise<Paginated<Match>> {
        return toPaginated(await get<Match[]>('/matches', query as Record<string, unknown>));
    },

    async run(payload: { lostItemId?: string; foundItemId?: string } = {}): Promise<number> {
        const response = await post<{ created: number }>('/matches/run', payload);
        return response.data?.created ?? 0;
    },

    async dismiss(id: string, reason?: string): Promise<void> {
        await put(`/matches/${id}/dismiss`, { reason });
    },
};
