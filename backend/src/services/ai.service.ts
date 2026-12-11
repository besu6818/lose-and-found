import fs from 'fs/promises';
import path from 'path';
import { env } from '../config/env';

const TIMEOUT_MS = 5000;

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
    dhash: string;
    colorProfile: number[];
    text?: string;
}

export interface DescribeInput {
    itemType: string;
    itemName: string;
    category?: string;
    color?: string;
    brand?: string;
    location?: string;
    eventDate?: string;
    notes?: string;
}

async function call<T>(pathname: string, init: RequestInit): Promise<T | null> {
    try {
        const response = await fetch(`${env.aiServiceUrl}${pathname}`, {
            ...init,
            signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!response.ok) return null;
        return (await response.json()) as T;
    } catch {
        // AI is optional: an unreachable service must never break a request.
        return null;
    }
}

export async function isAiAvailable(): Promise<boolean> {
    const result = await call<{ status: string }>('/health', { method: 'GET' });
    return result?.status === 'ok';
}

export async function analyzeImageFile(filePath: string): Promise<AiAnalysis | null> {
    try {
        const buffer = await fs.readFile(filePath);
        const form = new FormData();
        form.append('file', new Blob([new Uint8Array(buffer)]), path.basename(filePath));
        return await call<AiAnalysis>('/analyze', { method: 'POST', body: form });
    } catch {
        return null;
    }
}

export async function describeItem(input: DescribeInput): Promise<string | null> {
    const result = await call<{ description: string }>('/describe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
    });
    return result?.description ?? null;
}

export interface AiSimilarity {
    score: number;
    hashScore: number;
    colorScore: number;
    engine?: string;
    embeddingScore?: number;
}

export async function analyzeImageBuffer(buffer: Buffer, filename: string): Promise<AiAnalysis | null> {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(buffer)]), filename);
    return call<AiAnalysis>('/analyze', { method: 'POST', body: form });
}

export async function compareImageBuffers(
    first: Buffer,
    second: Buffer
): Promise<AiSimilarity | null> {
    const form = new FormData();
    form.append('first', new Blob([new Uint8Array(first)]), 'first.jpg');
    form.append('second', new Blob([new Uint8Array(second)]), 'second.jpg');
    return call<AiSimilarity>('/similarity', { method: 'POST', body: form });
}
