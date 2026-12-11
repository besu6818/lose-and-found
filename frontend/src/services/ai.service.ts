import { get, post } from './api';

export interface AiColor {
    name: string;
    hex: string;
    ratio: number;
}

export interface AiAnalysis {
    engine: string;
    width: number;
    height: number;
    orientation: string;
    brightness: number;
    sharpness: number;
    edgeDensity: number;
    colors: AiColor[];
    tags: string[];
    caption: string;
}

export interface DescribePayload {
    itemType: 'LOST' | 'FOUND';
    itemName: string;
    category?: string;
    color?: string;
    brand?: string;
    location?: string;
    eventDate?: string;
    notes?: string;
}

export const aiService = {
    async status(): Promise<boolean> {
        const response = await get<{ available: boolean }>('/ai/health');
        return Boolean(response.data?.available);
    },

    async analyzeImage(file: File): Promise<AiAnalysis> {
        const form = new FormData();
        form.append('images', file, file.name);
        const response = await post<AiAnalysis>('/ai/analyze', form);
        return response.data!;
    },

    async describe(payload: DescribePayload): Promise<string> {
        const response = await post<{ description: string }>('/ai/describe', payload);
        return response.data!.description;
    },
};
