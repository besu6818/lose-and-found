import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import toast from 'react-hot-toast';
import { Header } from '@/components/layout/Header';
import { Sidebar } from '@/components/layout/Sidebar';
import { Button } from '@/components/ui/button';
import { notificationService } from '@/services/notification.service';
import { disconnectSocket, getSocket } from '@/services/socket';
import { ChatWidget } from '@/components/shared/ChatWidget';
import { useAuthContext } from '@/context/AuthContext';
import { cn } from '@/utils/cn';

const titles: Record<string, string> = {
    '/dashboard': 'Dashboard',
    '/items': 'Browse Items',
    '/map': 'Campus Map',
    '/report/lost': 'Report Lost Item',
    '/report/found': 'Report Found Item',
    '/my-reports': 'My Reports',
    '/matches': 'Possible Matches',
    '/my-claims': 'My Claims',
    '/notifications': 'Notifications',
    '/feedback': 'Feedback & Ratings',
    '/profile': 'Profile',
    '/settings': 'Settings',
    '/security/assigned-items': 'Assigned Items',
    '/security/scan': 'QR Scanner',
    '/security/claims': 'Claim Verification',
    '/security/returns': 'Item Returns',
    '/admin/users': 'User Management',
    '/admin/verifications': 'ID Verifications',
    '/admin/feedback': 'Feedback',
    '/admin/items': 'Item Management',
    '/admin/categories': 'Categories',
    '/admin/locations': 'Locations',
    '/admin/claims': 'Claim Management',
    '/admin/officers': 'Security Officers',
    '/admin/analytics': 'Analytics',
    '/admin/audit-logs': 'Audit Logs',
    '/admin/notifications': 'Notification Management',
    '/admin/settings': 'System Settings',
};

const SIDEBAR_KEY = 'lf.sidebar.collapsed';

function resolveTitle(pathname: string): string {
    if (titles[pathname]) return titles[pathname];
    if (pathname.startsWith('/items/')) return 'Item Details';
    const match = Object.keys(titles).find((path) => pathname.startsWith(`${path}/`));
    return match ? titles[match] : 'Dashboard';
}

function resolveBreadcrumb(pathname: string): string {
    if (pathname.startsWith('/admin')) return 'Administration';
    if (pathname.startsWith('/security')) return 'Security Office';
    return 'Workspace';
}

export function DashboardLayout() {
    const { user } = useAuthContext();
    const location = useLocation();
    const [collapsed, setCollapsed] = useState(() => {
        try {
            return window.localStorage.getItem(SIDEBAR_KEY) === '1';
        } catch {
            return false;
        }
    });
    const [mobileOpen, setMobileOpen] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        try {
            window.localStorage.setItem(SIDEBAR_KEY, collapsed ? '1' : '0');
        } catch {
            // storage can be unavailable in private mode; the sidebar still works
        }
    }, [collapsed]);

    useEffect(() => {
        window.scrollTo({ top: 0 });
    }, [location.pathname]);

    useEffect(() => {
        let active = true;
        const load = async () => {
            try {
                const count = await notificationService.unreadCount();
                if (active) setUnreadCount(count);
            } catch {
                if (active) setUnreadCount(0);
            }
        };
        void load();
        const timer = window.setInterval(load, 60000);
        return () => {
            active = false;
            window.clearInterval(timer);
        };
    }, [location.pathname]);

    useEffect(() => {
        if (!user) {
            disconnectSocket();
            return;
        }

        disconnectSocket();
        const socket = getSocket();
        const handleNotification = (notification: { title?: string; message?: string }) => {
            setUnreadCount((count) => count + 1);
            toast(notification.title ?? 'New notification');
        };
        socket.on('notification', handleNotification);

        return () => {
            socket.off('notification', handleNotification);
        };
    }, [user?.id]);

    if (!user) return null;

    return (
        <div className="min-h-screen bg-muted/40">
            <div className="fixed inset-y-0 left-0 z-40 hidden lg:block print:hidden">
                <Sidebar
                    collapsed={collapsed}
                    onToggle={() => setCollapsed((value) => !value)}
                    unreadCount={unreadCount}
                />
            </div>

            <div className="fixed inset-y-0 left-0 z-40 hidden md:block lg:hidden print:hidden">
                <Sidebar collapsed onToggle={() => undefined} unreadCount={unreadCount} showToggle={false} />
            </div>

            {mobileOpen && (
                <div className="fixed inset-0 z-50 flex md:hidden">
                    <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
                    <div className="relative z-10 h-full">
                        <Sidebar
                            collapsed={false}
                            onToggle={() => setMobileOpen(false)}
                            unreadCount={unreadCount}
                            onNavigate={() => setMobileOpen(false)}
                        />
                    </div>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="relative z-10 ml-2 mt-3 text-white hover:bg-white/10"
                        onClick={() => setMobileOpen(false)}
                        aria-label="Close navigation"
                    >
                        <X className="h-5 w-5" />
                    </Button>
                </div>
            )}

            <div
                className={cn(
                    'flex min-h-screen flex-col transition-[padding] duration-200 md:pl-20 print:pl-0',
                    collapsed ? 'lg:pl-20' : 'lg:pl-72'
                )}
            >
                <Header
                    title={resolveTitle(location.pathname)}
                    breadcrumb={resolveBreadcrumb(location.pathname)}
                    unreadCount={unreadCount}
                    onMenuClick={() => setMobileOpen(true)}
                />
                <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
                    <div className="mx-auto w-full max-w-[1600px]">
                        <Outlet />
                    </div>
                </main>
            </div>

            <ChatWidget />
        </div>
    );
}
