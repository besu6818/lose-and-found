export interface Pagination {
    page: number;
    limit: number;
    skip: number;
}

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
}

export function parsePagination(
    query: Record<string, unknown>,
    defaultLimit = 12,
    maxLimit = 50
): Pagination {
    const page = Math.max(1, parseInt(String(query.page ?? '1'), 10) || 1);
    const requested = parseInt(String(query.limit ?? defaultLimit), 10) || defaultLimit;
    const limit = Math.min(maxLimit, Math.max(1, requested));
    return { page, limit, skip: (page - 1) * limit };
}

export function buildMeta(total: number, page: number, limit: number): PaginationMeta {
    return { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Multipart form fields arrive as strings, so booleans need normalising. */
export function toBool(value: unknown): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'string') return ['true', '1', 'yes', 'on'].includes(value.toLowerCase());
    return false;
}

export function parseOptionalDate(value: unknown): Date | undefined {
    if (typeof value !== 'string' || value.trim() === '') return undefined;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? undefined : date;
}

export function isFutureDate(value: unknown): boolean {
    const date = parseOptionalDate(value);
    if (!date) return false;
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return date.getTime() > endOfToday.getTime();
}
