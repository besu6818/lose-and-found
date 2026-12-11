import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
    Activity,
    AlertTriangle,
    ArrowRight,
    Bell,
    ClipboardCheck,
    FileSearch,
    FileWarning,
    FolderKanban,
    PackageCheck,
    PlusCircle,
    ScrollText,
    Search,
    Settings,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { errorMessage } from '@/services/api';
import { matchService } from '@/services/match.service';
import type {
    AdminDashboard,
    Item,
    Match,
    Notification,
    RoleDashboard,
    SecurityDashboard,
    UserDashboard,
    UserRole,
} from '@/services/types';
import { useAuthContext } from '@/context/AuthContext';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { ItemCard } from '@/components/items/ItemCard';
import { ClaimStatusBadge, ReturnStatusBadge } from '@/components/items/StatusBadges';
import { CategoryBarChart, MonthlyTrendChart } from '@/components/charts/TrendCharts';
import { StatusPieChart } from '@/components/charts/StatusPieChart';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CardSkeleton, Skeleton, TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { CLAIM_STATUS_LABELS } from '@/utils/constants';
import { cn } from '@/utils/cn';
import { formatDate, formatDateTime, humanise, relativeTime } from '@/utils/format';

const quickActionsByRole: Record<UserRole, { label: string; to: string; icon: typeof PlusCircle }[]> = {
    user: [
        { label: 'Report lost item', to: '/report/lost', icon: PlusCircle },
        { label: 'Report found item', to: '/report/found', icon: FileSearch },
        { label: 'Browse items', to: '/items', icon: Search },
        { label: 'My reports', to: '/my-reports', icon: FileWarning },
        { label: 'Possible matches', to: '/matches', icon: PackageCheck },
        { label: 'My claims', to: '/my-claims', icon: ClipboardCheck },
        { label: 'Notifications', to: '/notifications', icon: Bell },
    ],
    security: [
        { label: 'Register found item', to: '/report/found', icon: FileSearch },
        { label: 'Review claims', to: '/security/claims', icon: ClipboardCheck },
        { label: 'Manage returns', to: '/security/returns', icon: PackageCheck },
        { label: 'Assigned items', to: '/security/assigned-items', icon: ShieldCheck },
        { label: 'Browse items', to: '/items', icon: Search },
        { label: 'Notifications', to: '/notifications', icon: Bell },
    ],
    admin: [
        { label: 'Manage users', to: '/admin/users', icon: Users },
        { label: 'Item management', to: '/admin/items', icon: FolderKanban },
        { label: 'Review claims', to: '/admin/claims', icon: ClipboardCheck },
        { label: 'Analytics', to: '/admin/analytics', icon: Activity },
        { label: 'Audit logs', to: '/admin/audit-logs', icon: ScrollText },
        { label: 'System settings', to: '/admin/settings', icon: Settings },
    ],
};

function SectionHeader({
    title,
    description,
    to,
    linkLabel = 'View all',
}: {
    title: string;
    description?: string;
    to?: string;
    linkLabel?: string;
}) {
    return (
        <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
                <h2 className="text-lg font-semibold">{title}</h2>
                {description && <p className="text-sm text-muted-foreground">{description}</p>}
            </div>
            {to && (
                <Link to={to} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'gap-1')}>
                    {linkLabel}
                    <ArrowRight className="h-4 w-4" />
                </Link>
            )}
        </div>
    );
}

function ItemGrid({ items, emptyTitle, emptyDescription }: { items: Item[]; emptyTitle: string; emptyDescription: string }) {
    if (items.length === 0) {
        return <EmptyState title={emptyTitle} description={emptyDescription} />;
    }

    return (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
                <ItemCard key={item.id} item={item} />
            ))}
        </div>
    );
}

function QuickActions({ role }: { role: UserRole }) {
    return (
        <Card>
            <CardContent className="flex flex-wrap gap-2 p-4">
                {quickActionsByRole[role].map((action) => (
                    <Link
                        key={action.to}
                        to={action.to}
                        className={buttonVariants({ variant: 'outline', size: 'sm' })}
                    >
                        <action.icon className="h-4 w-4" />
                        {action.label}
                    </Link>
                ))}
            </CardContent>
        </Card>
    );
}

function DashboardSkeleton() {
    return (
        <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-28 w-full" />
                ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }).map((_, index) => (
                    <CardSkeleton key={index} />
                ))}
            </div>
            <TableSkeleton rows={4} />
        </div>
    );
}

function AdminView({ data }: { data: AdminDashboard }) {
    const {
        stats,
        claimStats,
        monthlyStats,
        categoryStats,
        recentLost,
        recentFound,
        recentClaims,
        recentActivities,
    } = data;

    const claimPie: Record<string, unknown>[] = [
        { name: CLAIM_STATUS_LABELS.pending, count: claimStats.pending },
        { name: CLAIM_STATUS_LABELS.under_review, count: claimStats.underReview },
        { name: CLAIM_STATUS_LABELS.approved, count: claimStats.approved },
        { name: CLAIM_STATUS_LABELS.rejected, count: claimStats.rejected },
        { name: CLAIM_STATUS_LABELS.completed, count: claimStats.completed },
    ];

    const categoryData = categoryStats.map((entry) => ({
        name: entry.name ?? 'Uncategorised',
        count: entry.total,
    }));

    return (
        <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard
                    label="Lost reports"
                    value={stats.lostItems}
                    hint="All time"
                    icon={<Search className="h-5 w-5" />}
                    tone="danger"
                />
                <StatCard
                    label="Found reports"
                    value={stats.foundItems}
                    hint="All time"
                    icon={<PackageCheck className="h-5 w-5" />}
                    tone="success"
                />
                <StatCard
                    label="Returned to owners"
                    value={stats.returnedItems}
                    hint={`${stats.returnRate}% of found items`}
                    icon={<ShieldCheck className="h-5 w-5" />}
                    tone="success"
                />
                <StatCard
                    label="Pending claims"
                    value={stats.pendingClaims}
                    hint="Awaiting a decision"
                    icon={<ClipboardCheck className="h-5 w-5" />}
                    tone="warning"
                />
                <StatCard
                    label="Active reports"
                    value={stats.activeReports}
                    hint="Still open or in progress"
                    icon={<FileWarning className="h-5 w-5" />}
                    tone="info"
                />
                <StatCard
                    label="Suspicious reports"
                    value={stats.suspiciousReports}
                    hint="Flagged for review"
                    icon={<AlertTriangle className="h-5 w-5" />}
                    tone="danger"
                />
                <StatCard
                    label="Registered users"
                    value={stats.totalUsers}
                    icon={<Users className="h-5 w-5" />}
                />
                <StatCard
                    label="Security officers"
                    value={stats.securityOfficers}
                    hint="Active accounts"
                    icon={<ShieldCheck className="h-5 w-5" />}
                    tone="info"
                />
                <StatCard
                    label="Return rate"
                    value={`${stats.returnRate}%`}
                    hint={`Recovery rate ${stats.recoveryRate}%`}
                    icon={<Activity className="h-5 w-5" />}
                    tone="success"
                />
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Claims by status</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <StatusPieChart data={claimPie} />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader>
                        <CardTitle>Reports by category</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {categoryData.length === 0 ? (
                            <EmptyState
                                title="No category data"
                                description="Categories appear here once items have been reported."
                            />
                        ) : (
                            <CategoryBarChart data={categoryData} />
                        )}
                    </CardContent>
                </Card>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Reporting trend</CardTitle>
                </CardHeader>
                <CardContent>
                    <MonthlyTrendChart data={monthlyStats} />
                </CardContent>
            </Card>

            <section className="space-y-4">
                <SectionHeader
                    title="Recent lost reports"
                    description="The latest items reported as lost."
                    to="/admin/items"
                />
                <ItemGrid
                    items={recentLost}
                    emptyTitle="No lost reports yet"
                    emptyDescription="Lost item reports submitted by members will appear here."
                />
            </section>

            <section className="space-y-4">
                <SectionHeader
                    title="Recent found reports"
                    description="The latest items reported as found."
                    to="/admin/items"
                />
                <ItemGrid
                    items={recentFound}
                    emptyTitle="No found reports yet"
                    emptyDescription="Found item reports submitted by members will appear here."
                />
            </section>

            <section className="space-y-4">
                <SectionHeader
                    title="Recent claims"
                    description="The most recent ownership claims."
                    to="/admin/claims"
                />
                {recentClaims.length === 0 ? (
                    <EmptyState
                        title="No claims yet"
                        description="Ownership claims submitted by members will appear here."
                    />
                ) : (
                    <Card>
                        <CardContent className="overflow-x-auto p-0">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3">Reference</th>
                                        <th className="px-4 py-3">Item</th>
                                        <th className="px-4 py-3">Claimant</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Submitted</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {recentClaims.map((claim) => (
                                        <tr key={claim.id}>
                                            <td className="whitespace-nowrap px-4 py-3 font-medium">
                                                {claim.claimRef}
                                            </td>
                                            <td className="px-4 py-3">
                                                {claim.item ? (
                                                    <Link
                                                        to={`/items/${claim.item.id}`}
                                                        className="text-primary hover:underline"
                                                    >
                                                        {claim.item.itemName ?? claim.item.reportRef ?? 'View item'}
                                                    </Link>
                                                ) : (
                                                    '—'
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {claim.claimant?.fullName ?? '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <ClaimStatusBadge status={claim.status} />
                                            </td>
                                            <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                                                {formatDate(claim.createdAt)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}
            </section>

            <section className="space-y-4">
                <SectionHeader
                    title="Recent activity"
                    description="Latest actions recorded in the audit log."
                    to="/admin/audit-logs"
                />
                {recentActivities.length === 0 ? (
                    <EmptyState
                        title="No activity recorded"
                        description="System actions will appear here as they happen."
                    />
                ) : (
                    <Card>
                        <CardContent className="divide-y p-0">
                            {recentActivities.map((log) => (
                                <div
                                    key={log.id}
                                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                                >
                                    <div>
                                        <p className="text-sm font-medium">{humanise(log.action)}</p>
                                        <p className="text-xs text-muted-foreground">
                                            {log.actorName ?? 'System'} · {log.targetType}
                                        </p>
                                    </div>
                                    <span
                                        className="text-xs text-muted-foreground"
                                        title={formatDateTime(log.createdAt)}
                                    >
                                        {relativeTime(log.createdAt)}
                                    </span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </section>
        </div>
    );
}

function SecurityView({ data }: { data: SecurityDashboard }) {
    const { stats, recentAssigned, claimsToReview, recentReturns } = data;

    return (
        <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard
                    label="Assigned items"
                    value={stats.assignedItems}
                    hint="Under your custody"
                    icon={<ShieldCheck className="h-5 w-5" />}
                    tone="info"
                />
                <StatCard
                    label="Claims to review"
                    value={stats.pendingClaims}
                    hint="Pending or under review"
                    icon={<ClipboardCheck className="h-5 w-5" />}
                    tone="warning"
                />
                <StatCard
                    label="Upcoming collections"
                    value={stats.scheduledReturns}
                    icon={<PackageCheck className="h-5 w-5" />}
                />
                <StatCard
                    label="Ready for collection"
                    value={stats.readyForCollection}
                    icon={<Bell className="h-5 w-5" />}
                    tone="warning"
                />
                <StatCard
                    label="Completed returns"
                    value={stats.completedReturns}
                    icon={<Activity className="h-5 w-5" />}
                    tone="success"
                />
            </div>

            <section className="space-y-4">
                <SectionHeader
                    title="Recently assigned items"
                    description="Items currently assigned to you."
                    to="/security/assigned-items"
                />
                <ItemGrid
                    items={recentAssigned}
                    emptyTitle="Nothing assigned to you"
                    emptyDescription="Items assigned to you by an administrator will appear here."
                />
            </section>

            <section className="space-y-4">
                <SectionHeader
                    title="Claims awaiting review"
                    description="Ownership claims that still need a decision."
                    to="/security/claims"
                    linkLabel="Review claims"
                />
                {claimsToReview.length === 0 ? (
                    <EmptyState
                        title="No claims to review"
                        description="New ownership claims will appear here as they are submitted."
                    />
                ) : (
                    <Card>
                        <CardContent className="divide-y p-0">
                            {claimsToReview.map((claim) => (
                                <div
                                    key={claim.id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium">{claim.claimRef}</p>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {claim.item?.itemName ?? claim.item?.reportRef ?? 'Item removed'} ·{' '}
                                            {claim.claimant?.fullName ?? 'Unknown claimant'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <ClaimStatusBadge status={claim.status} />
                                        <span className="text-xs text-muted-foreground">
                                            {formatDate(claim.createdAt)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </section>

            <section className="space-y-4">
                <SectionHeader
                    title="Recent returns"
                    description="Collections you are handling."
                    to="/security/returns"
                    linkLabel="Manage returns"
                />
                {recentReturns.length === 0 ? (
                    <EmptyState
                        title="No returns yet"
                        description="Returns assigned to you will appear here."
                    />
                ) : (
                    <Card>
                        <CardContent className="divide-y p-0">
                            {recentReturns.map((itemReturn) => (
                                <div
                                    key={itemReturn.id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium">{itemReturn.returnRef}</p>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {itemReturn.item?.itemName ?? itemReturn.item?.reportRef ?? 'Item removed'} ·{' '}
                                            {itemReturn.returnedTo?.fullName ?? 'Unknown recipient'} ·{' '}
                                            {itemReturn.collectionLocation}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <ReturnStatusBadge status={itemReturn.status} />
                                        <span className="text-xs text-muted-foreground">
                                            {formatDate(itemReturn.scheduledDate)}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </section>
        </div>
    );
}

function NotificationList({ notifications }: { notifications: Notification[] }) {
    if (notifications.length === 0) {
        return (
            <EmptyState
                title="No notifications"
                description="Updates about your reports, matches and claims will appear here."
            />
        );
    }

    return (
        <Card>
            <CardContent className="divide-y p-0">
                {notifications.map((notification) => (
                    <div key={notification.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                        <div className="min-w-0">
                            <p className="text-sm font-medium">
                                {notification.link ? (
                                    <Link to={notification.link} className="hover:text-primary hover:underline">
                                        {notification.title}
                                    </Link>
                                ) : (
                                    notification.title
                                )}
                            </p>
                            <p className="mt-0.5 text-sm text-muted-foreground">{notification.message}</p>
                        </div>
                        <span
                            className="shrink-0 text-xs text-muted-foreground"
                            title={formatDateTime(notification.createdAt)}
                        >
                            {relativeTime(notification.createdAt)}
                        </span>
                    </div>
                ))}
            </CardContent>
        </Card>
    );
}

function UserView({ data }: { data: UserDashboard }) {
    const { stats, recentReports, recentNotifications, monthlyStats } = data;
    const [matches, setMatches] = useState<Match[] | null>(null);

    useEffect(() => {
        let active = true;
        matchService
            .list({ status: 'suggested', limit: 3 })
            .then((result) => {
                if (active) setMatches(result.data);
            })
            .catch(() => {
                if (active) setMatches([]);
            });
        return () => {
            active = false;
        };
    }, []);

    return (
        <div className="space-y-8">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard
                    label="Lost reports"
                    value={stats.myLost}
                    icon={<Search className="h-5 w-5" />}
                    tone="danger"
                />
                <StatCard
                    label="Found reports"
                    value={stats.myFound}
                    icon={<PackageCheck className="h-5 w-5" />}
                    tone="success"
                />
                <StatCard
                    label="Items returned"
                    value={stats.myReturned}
                    icon={<ShieldCheck className="h-5 w-5" />}
                    tone="success"
                />
                <StatCard
                    label="Pending claims"
                    value={stats.myPendingClaims}
                    hint="Awaiting a decision"
                    icon={<ClipboardCheck className="h-5 w-5" />}
                    tone="warning"
                />
                <StatCard
                    label="Possible matches"
                    value={stats.possibleMatches}
                    hint="Reports with a suggested match"
                    icon={<Activity className="h-5 w-5" />}
                    tone="info"
                />
            </div>

            <section className="space-y-4">
                <SectionHeader
                    title="Possible match suggestions"
                    description="Found items that the system believes may match your lost reports."
                    to="/matches"
                    linkLabel="Review matches"
                />
                {matches === null && <Skeleton className="h-28 w-full" />}
                {matches !== null && matches.length === 0 && (
                    <EmptyState
                        title="No match suggestions yet"
                        description="When a found item resembles one of your lost reports, it will appear here."
                    />
                )}
                {matches !== null && matches.length > 0 && (
                    <Card>
                        <CardContent className="divide-y p-0">
                            {matches.map((match) => (
                                <div
                                    key={match.id}
                                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                                >
                                    <div className="min-w-0">
                                        <p className="truncate text-sm font-medium">
                                            {match.lostItem.itemName}
                                            <span className="mx-2 text-muted-foreground">→</span>
                                            <span className="text-emerald-700 dark:text-emerald-300">
                                                {match.foundItem.itemName}
                                            </span>
                                        </p>
                                        <p className="truncate text-xs text-muted-foreground">
                                            {match.foundItem.location?.name ?? 'Unknown location'} ·{' '}
                                            {formatDate(match.foundItem.eventDate)}
                                        </p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900">
                                        {Math.round(match.matchScore)}% match
                                    </span>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                )}
            </section>

            <Card>
                <CardHeader>
                    <CardTitle>My reporting trend</CardTitle>
                </CardHeader>
                <CardContent>
                    <MonthlyTrendChart data={monthlyStats} />
                </CardContent>
            </Card>

            <section className="space-y-4">
                <SectionHeader
                    title="My recent reports"
                    description="The latest items you reported."
                    to="/my-reports"
                />
                <ItemGrid
                    items={recentReports}
                    emptyTitle="You have not reported anything yet"
                    emptyDescription="Report a lost or found item to start tracking it here."
                />
            </section>

            <section className="space-y-4">
                <SectionHeader
                    title="Recent notifications"
                    description="The latest updates for your account."
                    to="/notifications"
                />
                <NotificationList notifications={recentNotifications} />
            </section>
        </div>
    );
}

export default function DashboardPage() {
    const { user } = useAuthContext();
    const [data, setData] = useState<RoleDashboard | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            setData(await adminService.roleDashboard());
        } catch (requestError) {
            setError(errorMessage(requestError));
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const role = user?.role ?? 'user';
    const description =
        role === 'admin'
            ? `Welcome back, ${user?.fullName ?? 'there'}. System-wide reports, claims, returns and recent activity at a glance.`
            : role === 'security'
              ? `Welcome back, ${user?.fullName ?? 'there'}. Your custody items, claim reviews and collection tasks for today.`
              : `Welcome back, ${user?.fullName ?? 'there'}. Here is an overview of your lost and found activity.`;

    return (
        <div className="space-y-6">
            <PageHeader title="Dashboard" description={description} />

            <QuickActions role={role} />

            {loading && <DashboardSkeleton />}

            {!loading && error && (
                <ErrorState
                    title="Unable to load your dashboard"
                    message={error}
                    onRetry={() => void load()}
                />
            )}

            {!loading && !error && data?.role === 'admin' && <AdminView data={data} />}
            {!loading && !error && data?.role === 'security' && <SecurityView data={data} />}
            {!loading && !error && data?.role === 'user' && <UserView data={data} />}
        </div>
    );
}
