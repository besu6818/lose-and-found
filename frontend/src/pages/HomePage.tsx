import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
    ArrowRight,
    BadgeCheck,
    BarChart3,
    Building2,
    Calendar,
    Clock,
    ClipboardCheck,
    Lock,
    Mail,
    MapPin,
    PackageCheck,
    PlusCircle,
    ScrollText,
    Search,
    ShieldCheck,
    Sparkles,
    Upload,
    Users,
} from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { itemService } from '@/services/item.service';
import { categoryService, locationService } from '@/services/reference.service';
import type { Item } from '@/services/types';
import { ItemCard } from '@/components/items/ItemCard';
import { CardSkeleton } from '@/components/ui/skeleton';
import { buttonVariants } from '@/components/ui/button';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '@/context/AuthContext';
import { formatDate, imageUrl } from '@/utils/format';
import { cn } from '@/utils/cn';

const steps = [
    { key: 'home.steps.one', icon: Upload },
    { key: 'home.steps.two', icon: Search },
    { key: 'home.steps.three', icon: ShieldCheck },
];

const features = [
    { key: 'home.features.one', icon: BadgeCheck },
    { key: 'home.features.two', icon: Lock },
    { key: 'home.features.three', icon: ShieldCheck },
    { key: 'home.features.four', icon: PackageCheck },
    { key: 'home.features.five', icon: ScrollText },
    { key: 'home.features.six', icon: Users },
];

const roles = [
    { key: 'home.roles.students', icon: Users, pointKeys: ['one', 'two', 'three'] },
    { key: 'home.roles.security', icon: ClipboardCheck, pointKeys: ['one', 'two', 'three'] },
    { key: 'home.roles.admins', icon: BarChart3, pointKeys: ['one', 'two', 'three'] },
];

export default function HomePage() {
    const { t } = useTranslation();
    const { user } = useAuthContext();
    const navigate = useNavigate();
    const location = useLocation();
    const [query, setQuery] = useState('');
    const [items, setItems] = useState<Item[]>([]);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState({ found: 0, open: 0, categories: 0, locations: 0 });
    const [statsLoading, setStatsLoading] = useState(true);
    const [contactEmail, setContactEmail] = useState('lostfound@university.edu');

    useEffect(() => {
        let active = true;
        adminService
            .publicSettings()
            .then((settings) => {
                if (active && settings.contactEmail) setContactEmail(settings.contactEmail);
            })
            .catch(() => {
                // contact section falls back to the default office email
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!location.hash) return;
        const target = document.getElementById(location.hash.slice(1));
        if (!target) return;
        const timer = window.setTimeout(() => {
            target.scrollIntoView({ block: 'start' });
        }, 60);
        return () => window.clearTimeout(timer);
    }, [location.hash]);

    useEffect(() => {
        let active = true;
        Promise.all([
            itemService.list({ type: 'FOUND', limit: 6, sort: 'newest' }),
            itemService.list({ type: 'FOUND', status: 'open', limit: 1 }),
            categoryService.list(),
            locationService.list(),
        ])
            .then(([recent, open, categories, locations]) => {
                if (!active) return;
                setItems(recent.data);
                setStats({
                    found: recent.meta.total,
                    open: open.meta.total,
                    categories: categories.length,
                    locations: locations.length,
                });
            })
            .catch(() => {
                if (active) setItems([]);
            })
            .finally(() => {
                if (active) {
                    setLoading(false);
                    setStatsLoading(false);
                }
            });
        return () => {
            active = false;
        };
    }, []);

    const preview = items[0];

    const submitSearch = (event: React.FormEvent) => {
        event.preventDefault();
        navigate(`/items?search=${encodeURIComponent(query.trim())}`);
    };

    const heroStats = [
        { label: 'Found items listed', value: stats.found },
        { label: 'Available to claim', value: stats.open },
        { label: 'Campus locations', value: stats.locations },
        { label: 'Item categories', value: stats.categories },
    ];

    return (
        <div>
            <section className="relative overflow-hidden border-b">
                <div aria-hidden className="pointer-events-none absolute inset-0">
                    <div className="absolute -left-24 -top-32 h-80 w-80 rounded-full bg-emerald-400/25 blur-3xl dark:bg-emerald-500/10" />
                    <div className="absolute right-[-8rem] top-10 h-96 w-96 rounded-full bg-teal-400/20 blur-3xl dark:bg-teal-500/10" />
                    <div className="absolute bottom-0 left-1/3 h-64 w-96 rounded-full bg-sky-300/20 blur-3xl dark:bg-sky-500/5" />
                </div>

                <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
                    <motion.div
                        initial={{ opacity: 0, y: 16 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.4 }}
                    >
                        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200/70 bg-emerald-50/80 px-3 py-1 text-xs font-medium text-emerald-800 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200">
                            <Sparkles className="h-3.5 w-3.5" />
                            {t('home.badge')}
                        </span>
                        <h1 className="mt-6 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                            {t('home.heroQuestion')}
                            <br />
                            {t('home.heroGetIt')}{' '}
                            <span className="bg-gradient-to-r from-emerald-500 to-teal-500 bg-clip-text text-transparent">
                                {t('home.heroFound')}
                            </span>
                            {t('home.heroAgain')}
                        </h1>
                        <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
                            {t('home.heroSubtitle')}
                        </p>

                        <form onSubmit={submitSearch} className="mt-7 flex max-w-xl items-center gap-2 rounded-full border bg-card p-1.5 shadow-sm">
                            <Search className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
                            <input
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                placeholder={t('home.searchPlaceholder')}
                                className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                                aria-label={t('home.searchPlaceholder')}
                            />
                            <button
                                type="submit"
                                className={cn(buttonVariants({ size: 'sm' }), 'rounded-full px-4')}
                            >
                                {t('common.search')}
                            </button>
                        </form>

                        <div className="mt-6 flex flex-wrap items-center gap-3">
                            <Link to={user ? '/report/lost' : '/login'} className={buttonVariants({ size: 'lg' })}>
                                <PlusCircle className="h-4 w-4" />
                                {t('home.reportLost')}
                            </Link>
                            <Link to="/items" className={buttonVariants({ variant: 'outline', size: 'lg' })}>
                                <Search className="h-4 w-4" />
                                {t('home.browseFound')}
                            </Link>
                        </div>
                        {!user && (
                            <p className="mt-3 text-xs text-muted-foreground">
                                {t('home.alreadyMember')}{' '}
                                <Link to="/login" className="font-medium text-primary hover:underline">
                                    {t('auth.signIn')}
                                </Link>{' '}
                                {t('home.or')}{' '}
                                <Link to="/register" className="font-medium text-primary hover:underline">
                                    {t('home.createFreeAccount')}
                                </Link>{' '}
                                {t('home.memberPrompt')}
                            </p>
                        )}

                        <dl className="mt-10 grid max-w-xl grid-cols-2 gap-4 sm:grid-cols-4">
                            {heroStats.map((stat) => (
                                <div key={stat.label} className="rounded-xl border bg-card/70 p-3 backdrop-blur">
                                    <dd className="text-2xl font-semibold tabular-nums">
                                        {statsLoading ? '—' : stat.value}
                                    </dd>
                                    <dt className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                                        {stat.label}
                                    </dt>
                                </div>
                            ))}
                        </dl>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.5, delay: 0.1 }}
                        className="relative mx-auto w-full max-w-md lg:max-w-none"
                    >
                        <div className="absolute -inset-4 rounded-[2rem] bg-gradient-to-br from-emerald-400/25 via-teal-300/10 to-transparent blur-2xl" />
                        <div className="relative rounded-2xl border bg-card p-3 shadow-xl">
                            <div className="flex items-center justify-between px-2 pb-3">
                                <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    <span className="relative flex h-2 w-2">
                                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                                        <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                                    </span>
                                    Live listings
                                </span>
                                <Link
                                    to="/items"
                                    className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1')}
                                >
                                    View all
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </div>

                            {loading ? (
                                <div className="h-72 animate-pulse rounded-xl bg-muted" />
                            ) : preview ? (
                                <Link to={`/items/${preview.id}`} className="group block">
                                    <div className="relative h-56 w-full overflow-hidden rounded-xl bg-muted">
                                        {preview.images?.[0] ? (
                                            <img
                                                src={imageUrl(preview.images[0])}
                                                alt={preview.itemName}
                                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                            />
                                        ) : (
                                            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                                No image uploaded
                                            </div>
                                        )}
                                        <span className="absolute left-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-white shadow-sm">
                                            Found
                                        </span>
                                    </div>
                                    <div className="space-y-1 px-2 pb-1 pt-3">
                                        <div className="flex items-center justify-between gap-3">
                                            <h3 className="truncate text-base font-semibold">{preview.itemName}</h3>
                                            <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                                                {preview.category?.name ?? 'Item'}
                                            </span>
                                        </div>
                                        <p className="flex items-center gap-3 text-xs text-muted-foreground">
                                            <span className="flex items-center gap-1">
                                                <MapPin className="h-3.5 w-3.5" />
                                                {preview.location?.name ?? 'Unknown location'}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                <Calendar className="h-3.5 w-3.5" />
                                                {formatDate(preview.eventDate)}
                                            </span>
                                        </p>
                                    </div>
                                </Link>
                            ) : (
                                <div className="flex h-72 flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-center">
                                    <PackageCheck className="h-8 w-8 text-muted-foreground" />
                                    <p className="text-sm text-muted-foreground">
                                        No found items have been published yet.
                                    </p>
                                </div>
                            )}

                            <div className="mt-3 grid grid-cols-3 gap-2 border-t pt-3">
                                {[
                                    { icon: BadgeCheck, label: 'Auto matching' },
                                    { icon: Lock, label: 'Private evidence' },
                                    { icon: ShieldCheck, label: 'Verified claims' },
                                ].map((feature) => (
                                    <div
                                        key={feature.label}
                                        className="flex flex-col items-center gap-1 rounded-lg bg-muted/50 px-2 py-2 text-center"
                                    >
                                        <feature.icon className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                                        <span className="text-[10px] font-medium text-muted-foreground">
                                            {feature.label}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                </div>
            </section>

            <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6">
                <div className="max-w-2xl">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{t('home.howItWorks')}</p>
                    <h2 className="mt-2 text-3xl font-semibold tracking-tight">{t('home.howItWorksHeading')}</h2>
                    <p className="mt-2 text-muted-foreground">
                        {t('home.howItWorksSubtitle')}
                    </p>
                </div>
                <div className="mt-10 grid gap-6 md:grid-cols-3">
                    {steps.map((step, index) => (
                        <div
                            key={step.key}
                            className="group relative rounded-2xl border bg-card p-6 shadow-soft transition-shadow hover:shadow-md"
                        >
                            <span className="absolute right-5 top-5 text-4xl font-bold text-muted-foreground/15">
                                0{index + 1}
                            </span>
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-500/20">
                                <step.icon className="h-5 w-5" />
                            </div>
                            <h3 className="mt-5 text-base font-semibold">{t(`${step.key}.title`)}</h3>
                            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                {t(`${step.key}.description`)}
                            </p>
                        </div>
                    ))}
                </div>
            </section>

            <section id="about" className="border-y bg-muted/30">
                <div className="mx-auto max-w-7xl scroll-mt-24 px-4 py-16 sm:px-6">
                    <div className="max-w-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{t('home.aboutSystem')}</p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight">
                            {t('home.aboutHeading')}
                        </h2>
                        <p className="mt-2 text-muted-foreground">
                            {t('home.aboutSubtitle')}
                        </p>
                    </div>
                    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {features.map((feature) => (
                            <div key={feature.key} className="rounded-2xl border bg-card p-5 shadow-soft">
                                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300">
                                    <feature.icon className="h-5 w-5" />
                                </div>
                                <h3 className="mt-4 text-sm font-semibold">{t(`${feature.key}.title`)}</h3>
                                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                                    {t(`${feature.key}.description`)}
                                </p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="border-b bg-background">
                <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
                    <div className="max-w-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                            {t('home.whoItServes')}
                        </p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight">
                            {t('home.whoItServesHeading')}
                        </h2>
                    </div>
                    <div className="mt-10 grid gap-6 md:grid-cols-3">
                        {roles.map((role) => (
                            <div key={role.key} className="rounded-2xl border bg-card p-6 shadow-soft">
                                <div className="flex items-center gap-3">
                                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                                        <role.icon className="h-5 w-5" />
                                    </div>
                                    <h3 className="text-base font-semibold">{t(`${role.key}.title`)}</h3>
                                </div>
                                <ul className="mt-4 space-y-2.5">
                                    {role.pointKeys.map((pointKey) => (
                                        <li
                                            key={pointKey}
                                            className="flex items-start gap-2 text-sm text-muted-foreground"
                                        >
                                            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                                            {t(`${role.key}.points.${pointKey}`)}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                            Recently found
                        </p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Items waiting for an owner</h2>
                        <p className="mt-1 text-sm text-muted-foreground">
                            Browse what was found on campus and open a listing to submit a claim.
                        </p>
                    </div>
                    <Link to="/items" className={cn(buttonVariants({ variant: 'outline' }), 'gap-1')}>
                        Browse all items
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                </div>

                <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {loading
                        ? Array.from({ length: 6 }).map((_, index) => <CardSkeleton key={index} />)
                        : items.map((item) => <ItemCard key={item.id} item={item} />)}
                </div>

                {!loading && items.length === 0 && (
                    <p className="mt-8 rounded-xl border border-dashed py-10 text-center text-sm text-muted-foreground">
                        No found items have been published yet. Check back soon.
                    </p>
                )}
            </section>

            <section id="contact" className="border-y bg-muted/30">
                <div className="mx-auto grid max-w-7xl scroll-mt-24 gap-10 px-4 py-16 sm:px-6 lg:grid-cols-2">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Contact</p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight">Talk to the lost &amp; found office</h2>
                        <p className="mt-2 max-w-lg text-muted-foreground">
                            Collections, claim questions and custody enquiries are handled by the campus security
                            office. Use the details below or sign in to track your report online.
                        </p>
                        <dl className="mt-8 space-y-4 text-sm">
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-emerald-600 shadow-sm ring-1 ring-border dark:text-emerald-300">
                                    <Mail className="h-4 w-4" />
                                </div>
                                <div>
                                    <dt className="font-medium">Email</dt>
                                    <dd>
                                        <a href={`mailto:${contactEmail}`} className="text-muted-foreground hover:text-primary hover:underline">
                                            {contactEmail}
                                        </a>
                                    </dd>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-emerald-600 shadow-sm ring-1 ring-border dark:text-emerald-300">
                                    <Building2 className="h-4 w-4" />
                                </div>
                                <div>
                                    <dt className="font-medium">Office</dt>
                                    <dd className="text-muted-foreground">Campus Security Office, Main Administration Building</dd>
                                </div>
                            </div>
                            <div className="flex items-start gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card text-emerald-600 shadow-sm ring-1 ring-border dark:text-emerald-300">
                                    <Clock className="h-4 w-4" />
                                </div>
                                <div>
                                    <dt className="font-medium">Opening hours</dt>
                                    <dd className="text-muted-foreground">Monday to Friday, 8:00 – 17:00</dd>
                                </div>
                            </div>
                        </dl>
                    </div>

                    <div className="rounded-2xl border bg-card p-6 shadow-soft sm:p-8">
                        <h3 className="text-lg font-semibold">Ready to get started?</h3>
                        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                            Create a free account to report lost or found items, receive automatic match alerts and
                            follow your claim from submission to collection.
                        </p>
                        <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
                            {[
                                'Report items with photos and private details',
                                'Receive match suggestions from the system',
                                'Submit claims with evidence kept confidential',
                                'Track collection and handover online',
                            ].map((point) => (
                                <li key={point} className="flex items-start gap-2">
                                    <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                                    {point}
                                </li>
                            ))}
                        </ul>
                        <div className="mt-6 flex flex-wrap gap-3">
                            {user ? (
                                <Link to="/dashboard" className={buttonVariants()}>
                                    Go to dashboard
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                            ) : (
                                <>
                                    <Link to="/register" className={buttonVariants()}>
                                        Create account
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                    <Link to="/login" className={buttonVariants({ variant: 'outline' })}>
                                        Sign in
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 pb-16 pt-16 sm:px-6">
                <div className="relative overflow-hidden rounded-3xl bg-slate-950 px-6 py-12 text-center sm:px-12">
                    <div aria-hidden className="pointer-events-none absolute inset-0">
                        <div className="absolute -left-16 top-0 h-64 w-64 rounded-full bg-emerald-500/20 blur-3xl" />
                        <div className="absolute bottom-0 right-0 h-64 w-64 rounded-full bg-teal-500/20 blur-3xl" />
                    </div>
                    <div className="relative">
                        <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                            Lost or found something today?
                        </h2>
                        <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
                            Members can report items, upload photos and claim ownership. Guests can browse every
                            public listing without an account.
                        </p>
                        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                            {user ? (
                                <>
                                    <Link to="/report/lost" className={buttonVariants({ size: 'lg' })}>
                                        Report a lost item
                                    </Link>
                                    <Link
                                        to="/report/found"
                                        className={buttonVariants({ variant: 'outline', size: 'lg' })}
                                    >
                                        Report a found item
                                    </Link>
                                </>
                            ) : (
                                <>
                                    <Link to="/register" className={buttonVariants({ size: 'lg' })}>
                                        Create a free account
                                        <ArrowRight className="h-4 w-4" />
                                    </Link>
                                    <Link
                                        to="/items"
                                        className={buttonVariants({ variant: 'outline', size: 'lg' })}
                                    >
                                        Browse found items
                                    </Link>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
