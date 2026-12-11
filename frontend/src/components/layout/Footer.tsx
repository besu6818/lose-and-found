import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, PackageCheck } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { useAuthContext } from '@/context/AuthContext';

const exploreLinks = [
    { label: 'Home', to: '/' },
    { label: 'Browse found items', to: '/items' },
    { label: 'How it works', to: '/#how-it-works' },
    { label: 'About', to: '/#about' },
    { label: 'Contact', to: '/#contact' },
];

export function Footer() {
    const { user } = useAuthContext();
    const [contactEmail, setContactEmail] = useState('lostfound@university.edu');

    useEffect(() => {
        let active = true;
        adminService
            .publicSettings()
            .then((settings) => {
                if (active && settings.contactEmail) setContactEmail(settings.contactEmail);
            })
            .catch(() => {
                // keep the default office email when settings are unavailable
            });
        return () => {
            active = false;
        };
    }, []);

    return (
        <footer className="border-t bg-card">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
                <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
                    <div className="lg:col-span-2">
                        <div className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-teal-600 text-slate-950 shadow-lg shadow-emerald-500/20">
                                <PackageCheck className="h-5 w-5" />
                            </div>
                            <div className="leading-tight">
                                <p className="text-sm font-semibold">Lost &amp; Found</p>
                                <p className="text-[11px] text-muted-foreground">University Management System</p>
                            </div>
                        </div>
                        <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
                            A secure, centralised platform for reporting lost belongings, publishing found items,
                            verifying ownership claims and tracking every return across campus.
                        </p>
                    </div>

                    <div>
                        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            Explore
                        </h3>
                        <ul className="mt-4 space-y-2.5 text-sm">
                            {exploreLinks.map((link) => (
                                <li key={link.to}>
                                    <Link to={link.to} className="text-muted-foreground transition-colors hover:text-foreground">
                                        {link.label}
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    </div>

                    <div>
                        <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                            Contact
                        </h3>
                        <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                            <li className="flex items-start gap-2">
                                <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                                <a href={`mailto:${contactEmail}`} className="transition-colors hover:text-foreground">
                                    {contactEmail}
                                </a>
                            </li>
                            <li className="flex items-start gap-2">
                                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                                Campus Security Office, Main Administration Building
                            </li>
                            <li className="flex items-start gap-2">
                                <Clock className="mt-0.5 h-4 w-4 shrink-0" />
                                Mon – Fri, 8:00 – 17:00
                            </li>
                        </ul>
                    </div>
                </div>

                <div className="mt-10 flex flex-col gap-3 border-t pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                    <p>© {new Date().getFullYear()} Lost &amp; Found Management System. All rights reserved.</p>
                    <nav className="flex flex-wrap items-center gap-4">
                        {user ? (
                            <>
                                <Link to="/dashboard" className="transition-colors hover:text-foreground">
                                    Dashboard
                                </Link>
                                <Link to="/settings" className="transition-colors hover:text-foreground">
                                    Settings
                                </Link>
                            </>
                        ) : (
                            <>
                                <Link to="/login" className="transition-colors hover:text-foreground">
                                    Login
                                </Link>
                                <Link to="/register" className="transition-colors hover:text-foreground">
                                    Create account
                                </Link>
                            </>
                        )}
                    </nav>
                </div>
            </div>
        </footer>
    );
}
