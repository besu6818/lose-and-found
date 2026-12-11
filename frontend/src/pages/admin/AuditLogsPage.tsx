import { useEffect, useState } from 'react';
import { FileText, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { AuditLog } from '@/services/types';
import { ROLE_LABELS } from '@/utils/constants';
import { formatDateTime, humanise, relativeTime } from '@/utils/format';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Badge } from '@/components/ui/badge';

const PAGE_LIMIT = 20;

function roleLabel(role?: string): string {
    if (!role) return '—';
    return (ROLE_LABELS as Record<string, string>)[role] ?? humanise(role);
}

export default function AuditLogsPage() {
    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [page, setPage] = useState(1);
    const [action, setAction] = useState('');
    const [actorRole, setActorRole] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [selected, setSelected] = useState<AuditLog | null>(null);

    const debouncedAction = useDebounce(action, 400);

    useEffect(() => {
        setPage(1);
    }, [debouncedAction, actorRole, dateFrom, dateTo]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .listAuditLogs({
                action: debouncedAction.trim() || undefined,
                actorRole: actorRole || undefined,
                dateFrom: dateFrom || undefined,
                dateTo: dateTo || undefined,
                page,
                limit: PAGE_LIMIT,
            })
            .then((result) => {
                if (!active) return;
                setLogs(result.data);
                setMeta(result.meta);
            })
            .catch((err: unknown) => {
                if (!active) return;
                setError(errorMessage(err));
                setLogs([]);
                setMeta(EMPTY_META);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [debouncedAction, actorRole, dateFrom, dateTo, page, reloadToken]);

    const filtersActive = action !== '' || actorRole !== '' || dateFrom !== '' || dateTo !== '';
    const clearFilters = () => {
        setAction('');
        setActorRole('');
        setDateFrom('');
        setDateTo('');
        setPage(1);
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Audit logs"
                description="Every privileged action recorded by the system."
                actions={
                    <Button variant="outline" onClick={() => setReloadToken((value) => value + 1)}>
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="space-y-1.5">
                        <Label htmlFor="audit-action">Action</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="audit-action"
                                value={action}
                                onChange={(event) => setAction(event.target.value)}
                                placeholder="claim.approved"
                                className="pl-9"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="audit-role">Actor role</Label>
                        <Select
                            id="audit-role"
                            value={actorRole}
                            onChange={(event) => setActorRole(event.target.value)}
                        >
                            <option value="">All roles</option>
                            {Object.entries(ROLE_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="audit-from">From date</Label>
                        <Input
                            id="audit-from"
                            type="date"
                            value={dateFrom}
                            onChange={(event) => setDateFrom(event.target.value)}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="audit-to">To date</Label>
                        <Input
                            id="audit-to"
                            type="date"
                            value={dateTo}
                            onChange={(event) => setDateTo(event.target.value)}
                        />
                    </div>

                    <div className="flex items-end">
                        <Button variant="outline" className="w-full" onClick={clearFilters} disabled={!filtersActive}>
                            <RotateCcw className="h-4 w-4" />
                            Clear filters
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {loading && (
                <Card>
                    <CardContent className="p-4">
                        <TableSkeleton rows={8} />
                    </CardContent>
                </Card>
            )}

            {!loading && error && (
                <ErrorState
                    title="Could not load audit logs"
                    message={error}
                    onRetry={() => setReloadToken((value) => value + 1)}
                />
            )}

            {!loading && !error && logs.length === 0 && (
                <EmptyState
                    title="No audit entries found"
                    description={
                        filtersActive
                            ? 'No audit entries match the current filters.'
                            : 'No activity has been recorded yet.'
                    }
                    action={
                        filtersActive ? (
                            <Button variant="outline" onClick={clearFilters}>
                                Clear filters
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {!loading && !error && logs.length > 0 && (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Timestamp</th>
                                        <th className="px-4 py-3 font-medium">Actor</th>
                                        <th className="px-4 py-3 font-medium">Role</th>
                                        <th className="px-4 py-3 font-medium">Action</th>
                                        <th className="px-4 py-3 font-medium">Target</th>
                                        <th className="px-4 py-3 text-right font-medium">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {logs.map((log) => (
                                        <tr key={log.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-3">
                                                <p>{formatDateTime(log.createdAt)}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {relativeTime(log.createdAt)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium">{log.actorName ?? 'System'}</p>
                                                {log.actor && (
                                                    <p className="text-xs text-muted-foreground">{log.actor}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                {log.actorRole ? (
                                                    <Badge tone="neutral">{roleLabel(log.actorRole)}</Badge>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs">{log.action}</td>
                                            <td className="px-4 py-3">
                                                <p>{log.targetType}</p>
                                                {log.targetId && (
                                                    <p className="break-all text-xs text-muted-foreground">
                                                        {log.targetId}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button variant="outline" size="sm" onClick={() => setSelected(log)}>
                                                    <FileText className="h-4 w-4" />
                                                    Details
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {!loading && !error && logs.length > 0 && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}

            {selected && (
                <Modal
                    open
                    onClose={() => setSelected(null)}
                    size="lg"
                    title={selected.action}
                    description={`${selected.targetType}${selected.targetId ? ` · ${selected.targetId}` : ''}`}
                    footer={
                        <Button variant="outline" onClick={() => setSelected(null)}>
                            Close
                        </Button>
                    }
                >
                    <div className="space-y-4">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Actor
                                </p>
                                <p className="mt-1 text-sm">{selected.actorName ?? 'System'}</p>
                                {selected.actor && (
                                    <p className="break-all text-xs text-muted-foreground">{selected.actor}</p>
                                )}
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Role
                                </p>
                                <p className="mt-1 text-sm">{roleLabel(selected.actorRole)}</p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Recorded
                                </p>
                                <p className="mt-1 text-sm">{formatDateTime(selected.createdAt)}</p>
                            </div>
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    IP address
                                </p>
                                <p className="mt-1 text-sm">{selected.ip ?? '—'}</p>
                            </div>
                        </div>

                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Metadata
                            </p>
                            <pre className="mt-2 max-h-80 overflow-auto rounded-md border bg-muted/40 p-3 text-xs">
                                {JSON.stringify(selected.metadata ?? {}, null, 2)}
                            </pre>
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
}
