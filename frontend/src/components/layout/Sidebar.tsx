import { useMemo } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
    BarChart3,
    Bell,
    BellRing,
    Building2,
    ChevronLeft,
    ChevronRight,
    ClipboardCheck,
    FileSearch,
    FileWarning,
    FolderKanban,
    LayoutDashboard,
    LogOut,
    Map,
    MapPin,
    IdCard,
    MessageSquare,
    PackageCheck,
    PlusCircle,
    QrCode,
    ScrollText,
    Search,
    Settings,
    ShieldCheck,
    Star,
    UserCircle,
    Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '@/context/AuthContext';
import { cn } from '@/utils/cn';
import { Button } from '@/components/ui/button';
import { ROLE_LABELS } from '@/utils/constants';
import { imageUrl, initials } from '@/utils/format';

interface NavItem {
    labelKey: string;
    to: string;
    icon: ReactNode;
    roles?: string[];
}

const mainItems: NavItem[] = [
    { labelKey: 'nav.dashboard', to: '/dashboard', icon: <LayoutDashboard className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.browseItems', to: '/items', icon: <Search className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.campusMap', to: '/map', icon: <Map className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.reportLost', to: '/report/lost', icon: <PlusCircle className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.reportFound', to: '/report/found', icon: <FileSearch className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.myReports', to: '/my-reports', icon: <FileWarning className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.matches', to: '/matches', icon: <PackageCheck className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.myClaims', to: '/my-claims', icon: <ClipboardCheck className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.notifications', to: '/notifications', icon: <Bell className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.feedback', to: '/feedback', icon: <Star className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.profile', to: '/profile', icon: <UserCircle className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.settings', to: '/settings', icon: <Settings className="h-[18px] w-[18px]" /> },
];

const securityItems: NavItem[] = [
    { labelKey: 'nav.assignedItems', to: '/security/assigned-items', icon: <ShieldCheck className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.qrScanner', to: '/security/scan', icon: <QrCode className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.claimVerification', to: '/security/claims', icon: <ClipboardCheck className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.itemReturns', to: '/security/returns', icon: <PackageCheck className="h-[18px] w-[18px]" /> },
];

const adminItems: NavItem[] = [
    { labelKey: 'nav.userManagement', to: '/admin/users', icon: <Users className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.idVerifications', to: '/admin/verifications', icon: <IdCard className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.feedbackAdmin', to: '/admin/feedback', icon: <MessageSquare className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.itemManagement', to: '/admin/items', icon: <FolderKanban className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.categories', to: '/admin/categories', icon: <Building2 className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.locations', to: '/admin/locations', icon: <MapPin className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.claims', to: '/admin/claims', icon: <ClipboardCheck className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.officers', to: '/admin/officers', icon: <ShieldCheck className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.analytics', to: '/admin/analytics', icon: <BarChart3 className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.auditLogs', to: '/admin/audit-logs', icon: <ScrollText className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.adminNotifications', to: '/admin/notifications', icon: <BellRing className="h-[18px] w-[18px]" /> },
    { labelKey: 'nav.systemSettings', to: '/admin/settings', icon: <Settings className="h-[18px] w-[18px]" /> },
];

interface SidebarProps {
    collapsed: boolean;
    onToggle: () => void;
    unreadCount?: number;
    onNavigate?: () => void;
    showToggle?: boolean;
}

export function Sidebar({ collapsed, onToggle, unreadCount = 0, onNavigate, showToggle = true }: SidebarProps) {
    const { t } = useTranslation();
    const { user, logout } = useAuthContext();
    const navigate = useNavigate();
    const location = useLocation();

    const sections = useMemo(() => {
        const result: { title: string; items: NavItem[] }[] = [{ title: t('nav.workspace'), items: mainItems }];
        if (user?.role === 'security' || user?.role === 'admin') {
            result.push({ title: t('nav.securityOffice'), items: securityItems });
        }
        if (user?.role === 'admin') {
            result.push({ title: t('nav.administration'), items: adminItems });
        }
        return result;
    }, [user?.role, t]);

    const handleLogout = async () => {
        await logout();
        navigate('/login');
    };

    return (
        <aside
            className={cn(
                'relative flex h-full flex-col border-r border-white/10 bg-slate-950 text-slate-300 transition-[width] duration-200',
                collapsed ? 'w-20' : 'w-72'
            )}
        >
            <div className="relative flex h-16 items-center gap-2.5 border-b border-white/10 px-4">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/25">
                    <PackageCheck className="h-5 w-5" />
                </div>
                {!collapsed && (
                    <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold tracking-tight text-white">Lost &amp; Found</p>
                        <p className="truncate text-[11px] text-slate-400">Management System</p>
                    </div>
                )}
                {showToggle && !collapsed && (
                    <Button
                        variant="ghost"
                        size="icon"
                        className="hidden text-slate-400 hover:bg-white/10 hover:text-white lg:inline-flex"
                        onClick={onToggle}
                        aria-label="Collapse sidebar"
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                )}
                {showToggle && collapsed && (
                    <button
                        type="button"
                        onClick={onToggle}
                        aria-label="Expand sidebar"
                        className="absolute -right-3 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-slate-900 text-slate-300 shadow-md transition-colors hover:bg-slate-800 hover:text-white lg:inline-flex"
                    >
                        <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                )}
            </div>

            <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
                {sections.map((section, sectionIndex) => (
                    <div key={section.title}>
                        {sectionIndex > 0 && collapsed && <div className="mb-4 border-t border-white/5" />}
                        {!collapsed && (
                            <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                                {section.title}
                            </p>
                        )}
                        <ul className="space-y-1">
                            {section.items.map((item) => {
                                const active =
                                    location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                                return (
                                    <li key={item.to}>
                                        <NavLink
                                            to={item.to}
                                            onClick={onNavigate}
                                            title={collapsed ? t(item.labelKey) : undefined}
                                            aria-label={collapsed ? t(item.labelKey) : undefined}
                                            className={cn(
                                                'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                                                collapsed && 'justify-center px-0',
                                                active
                                                    ? 'bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 text-white'
                                                    : 'text-slate-400 hover:bg-white/5 hover:text-white'
                                            )}
                                        >
                                            {active && (
                                                <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-emerald-400" />
                                            )}
                                            <span
                                                className={cn(
                                                    'transition-colors',
                                                    active ? 'text-emerald-300' : 'text-slate-500 group-hover:text-emerald-300'
                                                )}
                                            >
                                                {item.icon}
                                            </span>
                                            {!collapsed && <span className="flex-1 truncate">{t(item.labelKey)}</span>}
                                            {!collapsed && item.to === '/notifications' && unreadCount > 0 && (
                                                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-bold text-slate-950">
                                                    {unreadCount > 99 ? '99+' : unreadCount}
                                                </span>
                                            )}
                                            {collapsed && item.to === '/notifications' && unreadCount > 0 && (
                                                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                            )}
                                        </NavLink>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            <div className="border-t border-white/10 p-3">
                <div
                    className={cn(
                        'flex items-center gap-3 rounded-xl bg-white/5 p-2',
                        collapsed && 'justify-center bg-transparent p-0'
                    )}
                >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-xs font-bold text-slate-950">
                        {user?.avatarUrl ? (
                            <img
                                src={imageUrl(user.avatarUrl)}
                                alt={user.fullName}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            initials(user?.fullName)
                        )}
                    </span>
                    {!collapsed && (
                        <>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-sm font-medium text-white">{user?.fullName}</p>
                                <p className="truncate text-[11px] text-slate-400">
                                    {user ? ROLE_LABELS[user.role] : ''}
                                </p>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={handleLogout}
                                aria-label="Log out"
                                title="Log out"
                                className="text-slate-400 hover:bg-white/10 hover:text-white"
                            >
                                <LogOut className="h-4 w-4" />
                            </Button>
                        </>
                    )}
                    {collapsed && (
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={handleLogout}
                            aria-label="Log out"
                            title="Log out"
                            className="mt-2 text-slate-400 hover:bg-white/10 hover:text-white"
                        >
                            <LogOut className="h-4 w-4" />
                        </Button>
                    )}
                </div>
            </div>
        </aside>
    );
}
