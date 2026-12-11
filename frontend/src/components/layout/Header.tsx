import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, Globe, LogOut, Menu, Moon, Search, Settings, Sun, UserCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ROLE_LABELS } from '@/utils/constants';
import { imageUrl, initials } from '@/utils/format';
import { authService } from '@/services/auth.service';
import { setLanguage, SUPPORTED_LANGUAGES, type SupportedLanguage } from '@/i18n';

interface HeaderProps {
    title?: string;
    breadcrumb?: string;
    unreadCount?: number;
    onMenuClick?: () => void;
}

export function Header({ title, breadcrumb, unreadCount = 0, onMenuClick }: HeaderProps) {
    const { t, i18n } = useTranslation();
    const { user, logout, setUser } = useAuthContext();
    const { theme, toggleTheme } = useTheme();
    const navigate = useNavigate();
    const [menuOpen, setMenuOpen] = useState(false);
    const [search, setSearch] = useState('');
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) setMenuOpen(false);
        };
        document.addEventListener('mousedown', onClickOutside);
        return () => document.removeEventListener('mousedown', onClickOutside);
    }, []);

    const handleSearch = (event: React.FormEvent) => {
        event.preventDefault();
        navigate(`/items?search=${encodeURIComponent(search.trim())}`);
    };

    return (
        <header className="sticky top-0 z-30 flex h-16 print:hidden items-center gap-2 border-b bg-card/80 px-4 backdrop-blur-xl sm:gap-3 sm:px-6">
            {onMenuClick && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden"
                    onClick={onMenuClick}
                    aria-label="Open navigation"
                >
                    <Menu className="h-5 w-5" />
                </Button>
            )}
            {title && (
                <div className="hidden min-w-0 items-center gap-2 sm:flex">
                    <div className="min-w-0 leading-tight">
                        <p className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            {breadcrumb ? `${breadcrumb} / ` : ''}
                            {title}
                        </p>
                        <h1 className="truncate text-base font-semibold tracking-tight">{title}</h1>
                    </div>
                    {user && (
                        <span className="hidden rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary lg:inline">
                            {ROLE_LABELS[user.role]}
                        </span>
                    )}
                </div>
            )}

            <form onSubmit={handleSearch} className="relative ml-auto w-full max-w-xs sm:max-w-sm">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={t('header.searchPlaceholder')}
                    className="h-10 rounded-full border-transparent bg-muted/70 pl-10 pr-3 transition-colors focus:border-input focus:bg-background"
                />
            </form>

            <div className="mx-1 hidden h-6 w-px bg-border sm:block" />

            <label className="relative hidden items-center sm:flex" aria-label={t('settings.language')}>
                <Globe className="pointer-events-none absolute left-2 h-4 w-4 text-muted-foreground" />
                <select
                    value={i18n.language}
                    onChange={async (event) => {
                        const language = event.target.value as SupportedLanguage;
                        setLanguage(language);
                        if (user) {
                            try {
                                setUser(await authService.updateProfile({ language }));
                            } catch {
                                // UI language still applies for this device.
                            }
                        }
                    }}
                    className="h-9 cursor-pointer appearance-none rounded-full border bg-background py-1 pl-8 pr-6 text-xs font-medium outline-none transition-colors hover:bg-muted"
                >
                    {SUPPORTED_LANGUAGES.map((code) => (
                        <option key={code} value={code}>
                            {t(`settings.languageNames.${code}`)}
                        </option>
                    ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-muted-foreground" />
            </label>

            <Button
                variant="ghost"
                size="icon"
                onClick={toggleTheme}
                aria-label={t('header.toggleTheme')}
                className="rounded-full text-muted-foreground hover:text-foreground"
            >
                {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </Button>

            <Link to="/notifications" className="relative">
                <Button variant="ghost" size="icon" aria-label={t('header.notifications')} className="rounded-full">
                    <Bell className="h-5 w-5" />
                </Button>
                {unreadCount > 0 && (
                    <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground ring-2 ring-card">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </Link>

            <div className="relative" ref={menuRef}>
                <button
                    type="button"
                    onClick={() => setMenuOpen((value) => !value)}
                    className="flex items-center gap-2 rounded-full border bg-background py-1 pl-1 pr-2 text-sm transition-colors hover:bg-muted"
                >
                    <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-xs font-bold text-white">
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
                    <span className="hidden max-w-[120px] truncate font-medium sm:inline">{user?.fullName}</span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                </button>

                {menuOpen && (
                    <div className="absolute right-0 mt-2 w-60 overflow-hidden rounded-xl border bg-card shadow-xl">
                        <div className="flex items-center gap-3 border-b p-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-sm font-bold text-white">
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
                            <div className="min-w-0">
                                <p className="truncate text-sm font-semibold">{user?.fullName}</p>
                                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                                <p className="mt-1.5 inline-flex rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">
                                    {user ? ROLE_LABELS[user.role] : ''}
                                </p>
                            </div>
                        </div>
                        <div className="p-1">
                            <Link
                                to="/profile"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
                            >
                                <UserCircle className="h-4 w-4" />
                                {t('header.profile')}
                            </Link>
                            <Link
                                to="/settings"
                                onClick={() => setMenuOpen(false)}
                                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted"
                            >
                                <Settings className="h-4 w-4" />
                                {t('header.settings')}
                            </Link>
                            <button
                                type="button"
                                onClick={async () => {
                                    setMenuOpen(false);
                                    await logout();
                                    navigate('/login');
                                }}
                                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-destructive hover:bg-muted"
                            >
                                <LogOut className="h-4 w-4" />
                                {t('header.logout')}
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </header>
    );
}
