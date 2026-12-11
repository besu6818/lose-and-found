import { get, post, put, toPaginated, upload, type Paginated } from './api';
import { API_ORIGIN } from '../utils/format';
import type { Claim, ClaimMessage, ClaimStatus } from './types';

export interface ClaimQuery {
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
}

export interface CreateClaimPayload {
    item: string;
    explanation: string;
    purchaseDate?: string;
    privateDetails: string;
    additionalInfo?: string;
}

export interface ReviewClaimPayload {
    status: 'under_review' | 'approved' | 'rejected';
    reason?: string;
    infoRequest?: string;
}

export const claimService = {
    async create(payload: CreateClaimPayload, files: File[] = []): Promise<Claim> {
        const formData = new FormData();
        formData.append('item', payload.item);
        formData.append('explanation', payload.explanation);
        formData.append('privateDetails', payload.privateDetails);
        if (payload.purchaseDate) formData.append('purchaseDate', payload.purchaseDate);
        if (payload.additionalInfo) formData.append('additionalInfo', payload.additionalInfo);
        files.forEach((file) => formData.append('evidence', file));

        const response = await upload<Claim>('/claims', formData);
        return response.data!;
    },

    async myClaims(query: ClaimQuery = {}): Promise<Paginated<Claim>> {
        return toPaginated(await get<Claim[]>('/claims/my', query as Record<string, unknown>));
    },

    async list(query: ClaimQuery = {}): Promise<Paginated<Claim>> {
        return toPaginated(await get<Claim[]>('/claims', query as Record<string, unknown>));
    },

    async detail(id: string): Promise<Claim> {
        const response = await get<Claim>(`/claims/${id}`);
        return response.data!;
    },

    async review(id: string, payload: ReviewClaimPayload): Promise<Claim> {
        const response = await put<Claim>(`/claims/${id}/review`, payload);
        return response.data!;
    },

    async respondToInfoRequest(id: string, response: string): Promise<Claim> {
        const result = await put<Claim>(`/claims/${id}/info`, { response });
        return result.data!;
    },

    async messages(id: string): Promise<ClaimMessage[]> {
        const response = await get<ClaimMessage[]>(`/claims/${id}/messages`);
        return response.data ?? [];
    },

    async sendMessage(id: string, message: string): Promise<ClaimMessage> {
        const response = await post<ClaimMessage>(`/claims/${id}/messages`, { message });
        return response.data!;
    },

    evidenceUrl(claimId: string, filename: string): string {
        return `${API_ORIGIN}/api/v1/claims/${claimId}/evidence/${filename}`;
    },
};

export function claimStatusLabel(status: ClaimStatus): string {
    return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}
