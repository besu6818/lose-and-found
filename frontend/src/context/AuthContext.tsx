import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authService, type LoginPayload, type RegisterPayload } from '@/services/auth.service';
import { ApiRequestError } from '@/services/api';
import i18n, { SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/i18n';
import type { User } from '@/services/types';

interface AuthContextValue {
    user: User | null;
    loading: boolean;
    login: (payload: LoginPayload) => Promise<User>;
    register: (payload: RegisterPayload) => Promise<User>;
    logout: () => Promise<void>;
    refresh: () => Promise<void>;
    setUser: (user: User | null) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState(true);

    const refresh = useCallback(async () => {
        try {
            setUser(await authService.me());
        } catch (error) {
            if (error instanceof ApiRequestError && error.status !== 401) return;
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void refresh();
    }, [refresh]);

    useEffect(() => {
        const language = user?.language;
        if (!language || !SUPPORTED_LANGUAGES.includes(language as SupportedLanguage)) return;
        if (i18n.language === language) return;
        localStorage.setItem('lf_lang', language);
        void i18n.changeLanguage(language);
    }, [user?.language]);

    const login = useCallback(async (payload: LoginPayload) => {
        const loggedIn = await authService.login(payload);
        setUser(loggedIn);
        return loggedIn;
    }, []);

    const register = useCallback(async (payload: RegisterPayload) => {
        const created = await authService.register(payload);
        setUser(created);
        return created;
    }, []);

    const logout = useCallback(async () => {
        await authService.logout();
        setUser(null);
    }, []);

    const value = useMemo(
        () => ({ user, loading, login, register, logout, refresh, setUser }),
        [user, loading, login, register, logout, refresh]
    );

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuthContext(): AuthContextValue {
    const context = useContext(AuthContext);
    if (!context) throw new Error('useAuth must be used within AuthProvider');
    return context;
}
