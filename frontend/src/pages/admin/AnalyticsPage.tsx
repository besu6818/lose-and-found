import { useEffect, useState } from 'react';
import {
    AlertCircle,
    Archive,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Download,
    Package,
    Printer,
    RefreshCw,
    Search,
    ShieldCheck,
    Star,
    TrendingUp,
    Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { adminService } from '@/services/admin.service';
import { errorMessage } from '@/services/api';
import type { Analytics } from '@/services/types';
import { CLAIM_STATUS_LABELS } from '@/utils/constants';
import { humanise } from '@/utils/format';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatCard } from '@/components/shared/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/states';
import { CategoryBarChart, MonthlyTrendChart } from '@/components/charts/TrendCharts';
import { StatusPieChart } from '@/components/charts/StatusPieChart';

function formatPercent(value: number): string {
    if (!Number.isFinite(value)) return '0%';
    return `${Number(value.toFixed(1))}%`;
}

function formatHours(hours: number): string {
    if (!hours) return '—';
    if (hours < 24) return `${Number(hours.toFixed(1))} h`;
    return `${Number((hours / 24).toFixed(1))} d`;
}

function csvCell(value: string | number): string {
    const text = String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function exportCsv(data: Analytics): void {
    const rows: (string | number)[][] = [
        ['Metric', 'Value'],
        ['Lost reports', data.totals.lostItems],
        ['Found reports', data.totals.foundItems],
        ['Returned items', data.totals.returnedItems],
        ['Unresolved items', data.totals.unresolvedItems],
        ['Registered users', data.totals.totalUsers],
        ['Return success rate (%)', data.returnSuccessRate],
        ['Recovery rate (%)', data.recoveryRate],
        ['Avg claim review (hours)', data.processingTimes.avgClaimReviewHours],
        ['Avg return processing (hours)', data.processingTimes.avgReturnHours],
        ['Avg feedback rating', data.feedback.averageRating],
        ['Feedback responses', data.feedback.total],
        ['Feedback responded', data.feedback.responded],
        ['Verified university IDs', data.verification.verified],
        ['Pending ID verifications', data.verification.pending],
        [],
        ['Claim status', 'Count'],
        ['Pending', data.claims.pending],
        ['Under review', data.claims.underReview],
        ['Approved', data.claims.approved],
        ['Rejected', data.claims.rejected],
        ['Completed', data.claims.completed],
        ['Total', data.claims.total],
        [],
        ['Month', 'Lost', 'Found', 'Returned', 'Total'],
        ...data.monthlyTrends.map((bucket) => [bucket.label, bucket.lost, bucket.found, bucket.returned, bucket.total]),
        [],
        ['Lost category', 'Reports'],
        ...data.topLostCategories.map((entry) => [entry.name ?? 'Uncategorised', entry.count]),
        [],
        ['Location', 'Lost', 'Found', 'Total'],
        ...data.topLocations.map((entry) => [entry.name ?? 'Unknown location', entry.lost, entry.found, entry.total]),
        [],
        ['Custody status', 'Count'],
        ...data.custodyBreakdown.map((entry) => [humanise(entry._id), entry.count]),
    ];

    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob([`\ufeff${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `lost-and-found-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
}

function AnalyticsSkeleton() {
    return (
        <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                {Array.from({ length: 5 }).map((_, index) => (
                    <Skeleton key={index} className="h-24 w-full" />
                ))}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, index) => (
                    <Skeleton key={index} className="h-24 w-full" />
                ))}
            </div>
            <Skeleton className="h-80 w-full" />
            <div className="grid gap-4 lg:grid-cols-2">
                <Skeleton className="h-80 w-full" />
                <Skeleton className="h-80 w-full" />
            </div>
        </div>
    );
}

export default function AnalyticsPage() {
    const [data, setData] = useState<Analytics | null>(null);
    const [retention, setRetention] = useState<{ enabled: boolean; days: number; candidates: number } | null>(
        null
    );
    const [retentionBusy, setRetentionBusy] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .analytics()
            .then((result) => {
                if (active) setData(result);
            })
            .catch((err: unknown) => {
                if (!active) return;
                setError(errorMessage(err));
                setData(null);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [reloadToken]);

    useEffect(() => {
        adminService
            .retentionStatus()
            .then(setRetention)
            .catch(() => setRetention(null));
    }, [reloadToken]);

    const handleRunRetention = async () => {
        setRetentionBusy(true);
        try {
            const result = await adminService.runRetention();
            toast.success(
                result.archived
                    ? `${result.archived} unclaimed item(s) archived`
                    : 'No unclaimed items matched the retention policy'
            );
            setRetention(await adminService.retentionStatus());
            setReloadToken((value) => value + 1);
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setRetentionBusy(false);
        }
    };

    const categoryData = (data?.topLostCategories ?? []).map((entry) => ({
        name: entry.name ?? 'Uncategorised',
        count: entry.count,
    }));

    const claimData = data
        ? [
              { name: CLAIM_STATUS_LABELS.pending, count: data.claims.pending },
              { name: CLAIM_STATUS_LABELS.under_review, count: data.claims.underReview },
              { name: CLAIM_STATUS_LABELS.approved, count: data.claims.approved },
              { name: CLAIM_STATUS_LABELS.rejected, count: data.claims.rejected },
              { name: CLAIM_STATUS_LABELS.completed, count: data.claims.completed },
          ]
        : [];

    const custodyData = (data?.custodyBreakdown ?? []).map((entry) => ({
        name: humanise(entry._id),
        count: entry.count,
    }));

    return (
        <div className="space-y-6">
            <PageHeader
                title="Analytics"
                description="Live reporting metrics across items, claims and returns."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" onClick={() => setReloadToken((value) => value + 1)}>
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                        </Button>
                        <Button variant="outline" onClick={() => data && exportCsv(data)} disabled={!data}>
                            <Download className="h-4 w-4" />
                            Summary CSV
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => void adminService.exportItemsCsv().catch((err) => toast.error(errorMessage(err)))}
                        >
                            <Download className="h-4 w-4" />
                            Items CSV
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => void adminService.exportClaimsCsv().catch((err) => toast.error(errorMessage(err)))}
                        >
                            <Download className="h-4 w-4" />
                            Claims CSV
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => void adminService.exportAnalyticsPdf().catch((err) => toast.error(errorMessage(err)))}
                        >
                            <Download className="h-4 w-4" />
                            PDF report
                        </Button>
                        <Button variant="outline" onClick={() => window.print()} disabled={!data}>
                            <Printer className="h-4 w-4" />
                            Print
                        </Button>
                    </div>
                }
            />

            <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            <Archive className="h-4 w-4" />
                        </span>
                        <div>
                            <p className="text-sm font-medium">Retention policy</p>
                            <p className="text-xs text-muted-foreground">
                                {retention
                                    ? retention.enabled
                                        ? `Unclaimed found items older than ${retention.days} days are archived. ${retention.candidates} item(s) currently qualify.`
                                        : 'Automatic retention is disabled on this server.'
                                    : 'Retention status unavailable.'}
                            </p>
                        </div>
                    </div>
                    <Button
                        variant="outline"
                        onClick={() => void handleRunRetention()}
                        isLoading={retentionBusy}
                        disabled={!retention?.enabled}
                    >
                        Run cleanup now
                    </Button>
                </CardContent>
            </Card>

            {loading && <AnalyticsSkeleton />}

            {!loading && error && (
                <ErrorState
                    title="Could not load analytics"
                    message={error}
                    onRetry={() => setReloadToken((value) => value + 1)}
                />
            )}

            {!loading && !error && data && (
                <>
                    <section className="space-y-3">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                            Items and users
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                            <StatCard
                                label="Lost reports"
                                value={data.totals.lostItems}
                                icon={<Search className="h-5 w-5" />}
                                tone="danger"
                            />
                            <StatCard
                                label="Found reports"
                                value={data.totals.foundItems}
                                icon={<Package className="h-5 w-5" />}
                                tone="success"
                            />
                            <StatCard
                                label="Returned items"
                                value={data.totals.returnedItems}
                                icon={<CheckCircle2 className="h-5 w-5" />}
                                tone="info"
                            />
                            <StatCard
                                label="Unresolved items"
                                value={data.totals.unresolvedItems}
                                icon={<AlertCircle className="h-5 w-5" />}
                                tone="warning"
                            />
                            <StatCard
                                label="Registered users"
                                value={data.totals.totalUsers}
                                icon={<Users className="h-5 w-5" />}
                            />
                        </div>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                            Claims and returns
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <StatCard
                                label="Pending claims"
                                value={data.claims.pending}
                                icon={<ClipboardCheck className="h-5 w-5" />}
                                tone="warning"
                            />
                            <StatCard
                                label="Under review"
                                value={data.claims.underReview}
                                icon={<ClipboardCheck className="h-5 w-5" />}
                                tone="info"
                            />
                            <StatCard
                                label="Approved claims"
                                value={data.claims.approved}
                                icon={<ClipboardCheck className="h-5 w-5" />}
                                tone="success"
                            />
                            <StatCard
                                label="Rejected claims"
                                value={data.claims.rejected}
                                icon={<ClipboardCheck className="h-5 w-5" />}
                                tone="danger"
                            />
                            <StatCard
                                label="Completed claims"
                                value={data.claims.completed}
                                icon={<ClipboardCheck className="h-5 w-5" />}
                                tone="success"
                            />
                            <StatCard
                                label="Total claims"
                                value={data.claims.total}
                                icon={<ClipboardCheck className="h-5 w-5" />}
                            />
                            <StatCard
                                label="Return success rate"
                                value={formatPercent(data.returnSuccessRate)}
                                hint="Returned items as a share of found reports"
                                icon={<TrendingUp className="h-5 w-5" />}
                                tone="info"
                            />
                            <StatCard
                                label="Recovery rate"
                                value={formatPercent(data.recoveryRate)}
                                hint="Returned items as a share of lost reports"
                                icon={<TrendingUp className="h-5 w-5" />}
                                tone="success"
                            />
                        </div>
                    </section>

                    <section className="space-y-3">
                        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                            Performance and satisfaction
                        </h2>
                        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
                            <StatCard
                                label="Avg claim review time"
                                value={formatHours(data.processingTimes.avgClaimReviewHours)}
                                hint="From submission to staff decision"
                                icon={<Clock className="h-5 w-5" />}
                                tone="info"
                            />
                            <StatCard
                                label="Avg return processing"
                                value={formatHours(data.processingTimes.avgReturnHours)}
                                hint="From return scheduling to handover"
                                icon={<Clock className="h-5 w-5" />}
                                tone="info"
                            />
                            <StatCard
                                label="Average feedback rating"
                                value={
                                    data.feedback.total > 0
                                        ? `${data.feedback.averageRating.toFixed(1)} / 5`
                                        : '—'
                                }
                                hint={`${data.feedback.total} response(s), ${data.feedback.responded} answered`}
                                icon={<Star className="h-5 w-5" />}
                                tone="warning"
                            />
                            <StatCard
                                label="Verified university IDs"
                                value={data.verification.verified}
                                hint={`${data.verification.pending} pending review`}
                                icon={<ShieldCheck className="h-5 w-5" />}
                                tone="success"
                            />
                        </div>
                    </section>

                    <Card>
                        <CardHeader>
                            <CardTitle>Reports over the last 12 months</CardTitle>
                            <CardDescription>Lost and found reports created each month.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {data.monthlyTrends.length === 0 ? (
                                <p className="py-12 text-center text-sm text-muted-foreground">
                                    No monthly data available yet.
                                </p>
                            ) : (
                                <MonthlyTrendChart data={data.monthlyTrends} />
                            )}
                        </CardContent>
                    </Card>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Most reported lost categories</CardTitle>
                                <CardDescription>Categories with the highest number of lost reports.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                {categoryData.length === 0 ? (
                                    <p className="py-12 text-center text-sm text-muted-foreground">
                                        No lost reports have been categorised yet.
                                    </p>
                                ) : (
                                    <CategoryBarChart data={categoryData} />
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Claims by status</CardTitle>
                                <CardDescription>Distribution of every claim in the system.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <StatusPieChart data={claimData} />
                            </CardContent>
                        </Card>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Found item custody</CardTitle>
                                <CardDescription>Where found items are currently held.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <StatusPieChart data={custodyData} />
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <CardTitle>Top locations</CardTitle>
                                <CardDescription>Locations with the most activity.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0">
                                {data.topLocations.length === 0 ? (
                                    <p className="px-6 pb-6 text-sm text-muted-foreground">
                                        No location activity recorded yet.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-sm">
                                            <thead className="border-y bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                                <tr>
                                                    <th className="px-4 py-3 font-medium">Location</th>
                                                    <th className="px-4 py-3 text-right font-medium">Lost</th>
                                                    <th className="px-4 py-3 text-right font-medium">Found</th>
                                                    <th className="px-4 py-3 text-right font-medium">Total</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y">
                                                {data.topLocations.map((location) => (
                                                    <tr key={location._id} className="hover:bg-muted/30">
                                                        <td className="px-4 py-3">
                                                            {location.name ?? 'Unknown location'}
                                                        </td>
                                                        <td className="px-4 py-3 text-right">{location.lost}</td>
                                                        <td className="px-4 py-3 text-right">{location.found}</td>
                                                        <td className="px-4 py-3 text-right font-medium">
                                                            {location.total}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </>
            )}
        </div>
    );
}
