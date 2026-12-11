import { del, get, post, put } from './api';
import type { CampusMapData, Category, Location } from './types';

interface RawCategory {
    _id: string;
    name: string;
    slug: string;
    description?: string;
    icon?: string;
    isActive: boolean;
}

interface RawLocation {
    _id: string;
    name: string;
    code?: string;
    building?: string;
    description?: string;
    latitude?: number;
    longitude?: number;
    isActive: boolean;
}

export interface CategoryPayload {
    name: string;
    description?: string;
    icon?: string;
    isActive?: boolean;
}

export interface LocationPayload {
    name: string;
    code?: string;
    building?: string;
    description?: string;
    latitude?: number | null;
    longitude?: number | null;
    isActive?: boolean;
}

export const categoryService = {
    async list(includeInactive = false): Promise<Category[]> {
        const response = await get<RawCategory[]>('/categories', { includeInactive });
        return (response.data ?? []).map(({ _id, ...rest }) => ({ id: _id, ...rest }));
    },

    async create(payload: CategoryPayload): Promise<Category> {
        const response = await post<RawCategory>('/categories', payload);
        const { _id, ...rest } = response.data!;
        return { id: _id, ...rest };
    },

    async update(id: string, payload: Partial<CategoryPayload>): Promise<Category> {
        const response = await put<RawCategory>(`/categories/${id}`, payload);
        const { _id, ...rest } = response.data!;
        return { id: _id, ...rest };
    },

    async remove(id: string): Promise<void> {
        await del(`/categories/${id}`);
    },
};

export const locationService = {
    async list(includeInactive = false): Promise<Location[]> {
        const response = await get<RawLocation[]>('/locations', { includeInactive });
        return (response.data ?? []).map(({ _id, ...rest }) => ({ id: _id, ...rest }));
    },

    async create(payload: LocationPayload): Promise<Location> {
        const response = await post<RawLocation>('/locations', payload);
        const { _id, ...rest } = response.data!;
        return { id: _id, ...rest };
    },

    async update(id: string, payload: Partial<LocationPayload>): Promise<Location> {
        const response = await put<RawLocation>(`/locations/${id}`, payload);
        const { _id, ...rest } = response.data!;
        return { id: _id, ...rest };
    },

    async remove(id: string): Promise<void> {
        await del(`/locations/${id}`);
    },

    async campusMap(): Promise<CampusMapData> {
        const response = await get<CampusMapData>('/locations/map');
        return response.data!;
    },
};
