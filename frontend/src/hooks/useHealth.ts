import { useCallback, useEffect, useState } from 'react';
import { get } from '@/services/api';

export interface HealthStatus {
    status: 'ok' | 'degraded';
    uptime: number;
    timestamp: string;
    database: string;
}

type HealthState = {
    data: HealthStatus | null;
    error: string | null;
    loading: boolean;
};

export function useHealth(): HealthState {
    const [state, setState] = useState<HealthState>({ data: null, error: null, loading: true });

    const load = useCallback(async () => {
        try {
            const response = await get<HealthStatus>('/health');
            setState({ data: response.data ?? null, error: null, loading: false });
        } catch (error) {
            setState({
                data: null,
                error: error instanceof Error ? error.message : 'Health check failed',
                loading: false,
            });
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    return state;
}
