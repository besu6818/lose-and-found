import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthContext } from '@/context/AuthContext';
import { LoadingState } from '@/components/ui/states';
import type { UserRole } from '@/services/types';

export function ProtectedRoute({ roles }: { roles?: UserRole[] }) {
    const { user, loading } = useAuthContext();
    const location = useLocation();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <LoadingState label="Checking your session…" />
            </div>
        );
    }
    if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
    if (roles && !roles.includes(user.role)) return <Navigate to="/dashboard" replace />;
    return <Outlet />;
}

export function GuestRoute() {
    const { user, loading } = useAuthContext();

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center">
                <LoadingState label="Loading…" />
            </div>
        );
    }
    if (user) return <Navigate to="/dashboard" replace />;
    return <Outlet />;
}
