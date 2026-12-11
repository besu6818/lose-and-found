import axios, { type AxiosError } from 'axios';

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000/api/v1';

export const api = axios.create({
    baseURL,
    withCredentials: true,
    timeout: 20000,
});

export interface FieldError {
    field: string;
    message: string;
}

export interface PaginationMeta {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    unreadCount?: number;
}

export interface ApiResponse<T> {
    success: boolean;
    message?: string;
    data?: T;
    errors?: FieldError[];
    meta?: PaginationMeta;
}

export interface Paginated<T> {
    data: T[];
    meta: PaginationMeta;
}

export const EMPTY_META: PaginationMeta = { total: 0, page: 1, limit: 12, totalPages: 1 };

export class ApiRequestError extends Error {
    public readonly status: number;
    public readonly errors: FieldError[];

    constructor(message: string, status = 500, errors: FieldError[] = []) {
        super(message);
        this.name = 'ApiRequestError';
        this.status = status;
        this.errors = errors;
    }
}

function readCookie(name: string): string | null {
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`));
    return match ? decodeURIComponent(match[1]) : null;
}

api.interceptors.request.use((config) => {
    if (typeof document !== 'undefined') {
        const token = readCookie('lf_csrf');
        if (token) config.headers.set('X-CSRF-Token', token);
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error: AxiosError<ApiResponse<unknown>>) => {
        if (error.response) {
            const { status, data } = error.response;
            return Promise.reject(
                new ApiRequestError(data?.message ?? 'Request failed', status, data?.errors ?? [])
            );
        }
        if (error.request) {
            return Promise.reject(
                new ApiRequestError('Unable to reach the server. Check your connection.', 0)
            );
        }
        return Promise.reject(new ApiRequestError(error.message, 500));
    }
);

export async function get<T>(url: string, params?: Record<string, unknown>): Promise<ApiResponse<T>> {
    const response = await api.get<ApiResponse<T>>(url, { params });
    return response.data;
}

export async function post<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
    const response = await api.post<ApiResponse<T>>(url, body);
    return response.data;
}

export async function put<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
    const response = await api.put<ApiResponse<T>>(url, body);
    return response.data;
}

export async function patch<T>(url: string, body?: unknown): Promise<ApiResponse<T>> {
    const response = await api.patch<ApiResponse<T>>(url, body);
    return response.data;
}

export async function del<T>(url: string): Promise<ApiResponse<T>> {
    const response = await api.delete<ApiResponse<T>>(url);
    return response.data;
}

export async function upload<T>(url: string, formData: FormData): Promise<ApiResponse<T>> {
    const response = await api.post<ApiResponse<T>>(url, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
}

export function toPaginated<T>(response: ApiResponse<T[]>): Paginated<T> {
    return { data: response.data ?? [], meta: response.meta ?? EMPTY_META };
}

export function errorMessage(error: unknown): string {
    if (error instanceof ApiRequestError) return error.message;
    if (error instanceof Error) return error.message;
    return 'Something went wrong';
}
