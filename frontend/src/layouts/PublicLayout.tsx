import { Link, Outlet } from 'react-router-dom';
import { Menu, Moon, PackageCheck, Sun, X } from 'lucide-react';
import { useState } from 'react';
import { Footer } from '@/components/layout/Footer';
import { Button, buttonVariants } from '@/components/ui/button';
import { useAuthContext } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/utils/cn';

const links = [
    { label: 'Home', to: '/' },
    { label: 'Browse Found Items', to: '/items' },
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'About', to: '/#about' },
    { label: 'Contact', to: '/#contact' },
];

export function PublicLayout() {
    const { user } = useAuthContext();
    const { theme, toggleTheme } = useTheme();
    const [open, setOpen] = useState(false);
    const close = () => setOpen(false);

    return (
        <div className="flex min-h-screen flex-col bg-background">
            <header className="sticky top-0 z-30 border-b bg-card/90 backdrop-blur-xl">
                <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
                    <Link to="/" className="flex min-w-0 items-center gap-2.5" onClick={close}>
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/20">
                            <PackageCheck className="h-5 w-5" />
                        </div>
                        <div className="min-w-0 leading-tight">
                            <p className="truncate text-sm font-semibold tracking-tight">Lost &amp; Found</p>
                            <p className="hidden truncate text-[11px] text-muted-foreground sm:block">
                                University Management System
                            </p>
                        </div>
                    </Link>

                    <nav className="ml-6 hidden items-center gap-1 lg:flex">
                        {links.map((link) => (
                            <Link
                                key={link.to}
                                to={link.to}
                                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                                {link.label}
                            </Link>
                        ))}
                    </nav>

                    <div className="ml-auto flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleTheme}
                            aria-label="Toggle theme"
                            className="rounded-full text-muted-foreground hover:text-foreground"
                        >
                            {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                        </Button>
                        {user ? (
                            <Link to="/dashboard" className={cn(buttonVariants(), 'hidden sm:inline-flex')}>
                                Dashboard
                            </Link>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className={cn(buttonVariants({ variant: 'ghost' }), 'hidden sm:inline-flex')}
                                >
                                    Login
                                </Link>
                                <Link to="/register" className={cn(buttonVariants(), 'hidden sm:inline-flex')}>
                                    Register
                                </Link>
                            </>
                        )}
                        <Button
                            variant="ghost"
                            size="icon"
                            className="rounded-full lg:hidden"
                            onClick={() => setOpen((value) => !value)}
                            aria-label="Toggle navigation"
                            aria-expanded={open}
                        >
                            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
                        </Button>
                    </div>
                </div>

                {open && (
                    <div className="border-t bg-card px-4 py-3 lg:hidden">
                        <nav className="flex flex-col gap-1">
                            {links.map((link) => (
                                <Link
                                    key={link.to}
                                    to={link.to}
                                    onClick={close}
                                    className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                                >
                                    {link.label}
                                </Link>
                            ))}
                            <div className="mt-2 grid grid-cols-2 gap-2 border-t pt-3">
                                {user ? (
                                    <Link
                                        to="/dashboard"
                                        onClick={close}
                                        className={cn(buttonVariants(), 'col-span-2')}
                                    >
                                        Dashboard
                                    </Link>
                                ) : (
                                    <>
                                        <Link
                                            to="/login"
                                            onClick={close}
                                            className={buttonVariants({ variant: 'outline' })}
                                        >
                                            Login
                                        </Link>
                                        <Link to="/register" onClick={close} className={buttonVariants()}>
                                            Register
                                        </Link>
                                    </>
                                )}
                            </div>
                        </nav>
                    </div>
                )}
            </header>

            <main className="flex-1">
                <Outlet />
            </main>
            <Footer />
        </div>
    );
}
