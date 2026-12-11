import { api, get, patch, post, put, toPaginated, type Paginated } from './api';
import type {
    AdminDashboard,
    Analytics,
    AuditLog,
    FeedbackEntry,
    Notification,
    PublicSettings,
    RecentClaim,
    RecentReturn,
    RoleDashboard,
    SecurityDashboard,
    SystemSettings,
    User,
    UserDashboard,
} from './types';

export interface UserQuery {
    role?: string;
    search?: string;
    page?: number;
    limit?: number;
}

export interface AuditQuery {
    action?: string;
    actorRole?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
}

export interface VerificationQuery {
    status?: string;
    page?: number;
    limit?: number;
}

export interface StaffPayload {
    fullName: string;
    email: string;
    phone: string;
    organizationId?: string;
    role: 'security' | 'admin';
    password: string;
}

export interface UpdateUserPayload {
    role?: string;
    isActive?: boolean;
    fullName?: string;
    phone?: string;
}

export interface SettingsPayload {
    organizationName?: string;
    allowRegistration?: boolean;
    matchThreshold?: number;
    maxImagesPerItem?: number;
    claimAutoCloseDays?: number;
    contactEmail?: string;
    maintenanceNotice?: string;
}

export interface BroadcastPayload {
    title: string;
    message: string;
    role?: string;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function mapRecentClaim(raw: any): RecentClaim {
    return {
        id: String(raw._id),
        claimRef: raw.claimRef,
        status: raw.status,
        createdAt: raw.createdAt,
        item: raw.item
            ? {
                  id: String(raw.item._id),
                  reportRef: raw.item.reportRef,
                  itemName: raw.item.itemName,
                  itemStatus: raw.item.itemStatus,
                  images: raw.item.images,
              }
            : undefined,
        claimant: raw.claimant
            ? { id: String(raw.claimant._id), fullName: raw.claimant.fullName }
            : undefined,
    };
}

function mapRecentReturn(raw: any): RecentReturn {
    return {
        id: String(raw._id),
        returnRef: raw.returnRef,
        status: raw.status,
        scheduledDate: raw.scheduledDate,
        collectionLocation: raw.collectionLocation,
        item: raw.item
            ? { id: String(raw.item._id), reportRef: raw.item.reportRef, itemName: raw.item.itemName }
            : undefined,
        returnedTo: raw.returnedTo
            ? { id: String(raw.returnedTo._id), fullName: raw.returnedTo.fullName }
            : undefined,
    };
}

function mapAuditLog(raw: any): AuditLog {
    return { ...raw, id: String(raw._id ?? raw.id) };
}

function mapSettings(raw: any): SystemSettings {
    return { ...raw, id: String(raw._id) };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export const adminService = {
    async roleDashboard(): Promise<RoleDashboard> {
        const response = await get<RoleDashboard>('/dashboard');
        const data = response.data!;

        if (data.role === 'admin') {
            const dashboard = data as AdminDashboard;
            return {
                ...dashboard,
                recentClaims: (dashboard.recentClaims ?? []).map(mapRecentClaim),
                recentActivities: (dashboard.recentActivities ?? []).map(mapAuditLog),
            };
        }

        if (data.role === 'security') {
            const dashboard = data as SecurityDashboard;
            return {
                ...dashboard,
                claimsToReview: (dashboard.claimsToReview ?? []).map(mapRecentClaim),
                recentReturns: (dashboard.recentReturns ?? []).map(mapRecentReturn),
            };
        }

        const dashboard = data as UserDashboard;
        return {
            ...dashboard,
            recentNotifications: (dashboard.recentNotifications ?? []).map((notification) => ({
                ...notification,
                id: String((notification as unknown as { _id: string })._id),
            })),
        };
    },

    async analytics(): Promise<Analytics> {
        const response = await get<Analytics>('/admin/analytics');
        return response.data!;
    },

    async listUsers(query: UserQuery = {}): Promise<Paginated<User>> {
        return toPaginated(await get<User[]>('/admin/users', query as Record<string, unknown>));
    },

    async listOfficers(): Promise<User[]> {
        const response = await get<User[]>('/users/officers');
        return response.data ?? [];
    },

    async createStaff(payload: StaffPayload): Promise<User> {
        const response = await post<User>('/admin/users', payload);
        return response.data!;
    },

    async updateUser(id: string, payload: UpdateUserPayload): Promise<User> {
        const response = await put<User>(`/admin/users/${id}`, payload);
        return response.data!;
    },

    async listVerifications(query: VerificationQuery = {}): Promise<Paginated<User>> {
        return toPaginated(await get<User[]>('/admin/verifications', query as Record<string, unknown>));
    },

    async reviewVerification(
        id: string,
        decision: 'verified' | 'rejected',
        note?: string
    ): Promise<User> {
        const response = await patch<User>(`/admin/verifications/${id}`, { decision, note });
        return response.data!;
    },

    async listFeedback(query: { status?: string; page?: number; limit?: number } = {}): Promise<
        Paginated<FeedbackEntry>
    > {
        return toPaginated(await get<FeedbackEntry[]>('/admin/feedback', query as Record<string, unknown>));
    },

    async respondFeedback(
        id: string,
        payload: { status?: string; response?: string }
    ): Promise<void> {
        await patch(`/admin/feedback/${id}`, payload);
    },

    async listAuditLogs(query: AuditQuery = {}): Promise<Paginated<AuditLog>> {
        return toPaginated(await get<AuditLog[]>('/admin/audit-logs', query as Record<string, unknown>));
    },

    async getSettings(): Promise<SystemSettings> {
        const response = await get<SystemSettings>('/admin/settings');
        return mapSettings(response.data);
    },

    async updateSettings(payload: SettingsPayload): Promise<SystemSettings> {
        const response = await put<SystemSettings>('/admin/settings', payload);
        return mapSettings(response.data);
    },

    async publicSettings(): Promise<PublicSettings> {
        const response = await get<PublicSettings>('/settings');
        return response.data!;
    },

    async listNotifications(query: { search?: string; page?: number; limit?: number } = {}): Promise<
        Paginated<Notification>
    > {
        const response = await get<Notification[]>('/admin/notifications', query as Record<string, unknown>);
        const paginated = toPaginated(response);
        return {
            data: paginated.data.map((notification) => ({
                ...notification,
                id: String((notification as unknown as { _id: string })._id),
            })),
            meta: paginated.meta,
        };
    },

    async broadcast(payload: BroadcastPayload): Promise<number> {
        const response = await post<{ recipients: number }>('/admin/notifications/broadcast', payload);
        return response.data?.recipients ?? 0;
    },

    async downloadExport(path: string, filename: string): Promise<void> {
        const response = await api.get<Blob>(path, { responseType: 'blob' });
        const url = URL.createObjectURL(response.data);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    },

    exportItemsCsv(): Promise<void> {
        return this.downloadExport('/admin/exports/items.csv', `items-${new Date().toISOString().slice(0, 10)}.csv`);
    },

    exportClaimsCsv(): Promise<void> {
        return this.downloadExport('/admin/exports/claims.csv', `claims-${new Date().toISOString().slice(0, 10)}.csv`);
    },

    exportAnalyticsPdf(): Promise<void> {
        return this.downloadExport('/admin/exports/analytics.pdf', `analytics-${new Date().toISOString().slice(0, 10)}.pdf`);
    },

    async retentionStatus(): Promise<RetentionStatus> {
        const response = await get<RetentionStatus>('/admin/retention/status');
        return response.data!;
    },

    async runRetention(): Promise<{ archived: number; candidates: number; dryRun: boolean }> {
        const response = await post<{ archived: number; candidates: number; dryRun: boolean }>(
            '/admin/retention/run'
        );
        return response.data!;
    },
};

export interface RetentionStatus {
    enabled: boolean;
    days: number;
    candidates: number;
}
