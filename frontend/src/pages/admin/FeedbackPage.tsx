import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw, Star } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { FeedbackEntry } from '@/services/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Textarea } from '@/components/ui/textarea';
import { FEEDBACK_CATEGORY_LABELS, FEEDBACK_STATUS_LABELS } from '@/utils/constants';
import { formatDateTime } from '@/utils/format';

const PAGE_LIMIT = 15;

function statusTone(status: string): 'info' | 'warning' | 'success' {
    if (status === 'resolved') return 'success';
    if (status === 'reviewed') return 'warning';
    return 'info';
}

export default function AdminFeedbackPage() {
    const [entries, setEntries] = useState<FeedbackEntry[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const [editing, setEditing] = useState<FeedbackEntry | null>(null);
    const [editStatus, setEditStatus] = useState('reviewed');
    const [editResponse, setEditResponse] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .listFeedback({ status: status || undefined, page, limit: PAGE_LIMIT })
            .then((result) => {
                if (!active) return;
                setEntries(result.data);
                setMeta(result.meta);
            })
            .catch((requestError: unknown) => {
                if (active) setError(errorMessage(requestError));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [status, page, refreshToken]);

    const openRespond = (entry: FeedbackEntry) => {
        setEditing(entry);
        setEditStatus(entry.status === 'new' ? 'reviewed' : entry.status);
        setEditResponse(entry.response ?? '');
    };

    const save = async () => {
        if (!editing) return;
        setSubmitting(true);
        try {
            await adminService.respondFeedback(editing.id, {
                status: editStatus,
                response: editResponse.trim() || undefined,
            });
            setEntries((current) =>
                current.map((entry) =>
                    entry.id === editing.id
                        ? {
                              ...entry,
                              status: editStatus as FeedbackEntry['status'],
                              response: editResponse.trim() || undefined,
                          }
                        : entry
                )
            );
            toast.success('Feedback updated');
            setEditing(null);
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Feedback & ratings"
                description="Read user feedback, reply and track which topics need attention."
                actions={
                    <Button
                        variant="outline"
                        onClick={() => setRefreshToken((value) => value + 1)}
                        disabled={loading}
                    >
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <Card>
                <CardContent className="pt-6">
                    <div className="max-w-xs space-y-1.5">
                        <Label htmlFor="feedback-status">Status</Label>
                        <Select
                            id="feedback-status"
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">All feedback</option>
                            <option value="new">New</option>
                            <option value="reviewed">Reviewed</option>
                            <option value="resolved">Resolved</option>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState
                    title="Unable to load feedback"
                    message={error}
                    onRetry={() => setRefreshToken((value) => value + 1)}
                />
            ) : loading && entries.length === 0 ? (
                <TableSkeleton rows={5} />
            ) : entries.length === 0 ? (
                <EmptyState title="No feedback found" description="No feedback matches the current filter." />
            ) : (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-sm">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="px-4 py-3 font-semibold">User</th>
                                        <th className="px-4 py-3 font-semibold">Rating</th>
                                        <th className="px-4 py-3 font-semibold">Topic</th>
                                        <th className="px-4 py-3 font-semibold">Message</th>
                                        <th className="px-4 py-3 font-semibold">Status</th>
                                        <th className="px-4 py-3 font-semibold">Submitted</th>
                                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {entries.map((entry) => (
                                        <tr key={entry.id}>
                                            <td className="px-4 py-3">
                                                <p className="font-medium">{entry.user?.fullName ?? 'Deleted user'}</p>
                                                <p className="text-xs text-muted-foreground">{entry.user?.email}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="inline-flex items-center gap-1">
                                                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                                                    {entry.rating} / 5
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {FEEDBACK_CATEGORY_LABELS[entry.category] ?? entry.category}
                                            </td>
                                            <td className="max-w-[280px] px-4 py-3">
                                                <p className="line-clamp-2">{entry.message}</p>
                                                {entry.response && (
                                                    <p className="mt-1 line-clamp-1 text-xs text-muted-foreground">
                                                        Reply: {entry.response}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge tone={statusTone(entry.status)}>
                                                    {FEEDBACK_STATUS_LABELS[entry.status] ?? entry.status}
                                                </Badge>
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {formatDateTime(entry.createdAt)}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button variant="outline" size="sm" onClick={() => openRespond(entry)}>
                                                    Respond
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

            {!error && (
                <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} onPageChange={setPage} />
            )}

            <Modal
                open={Boolean(editing)}
                onClose={() => setEditing(null)}
                title="Respond to feedback"
                description={editing ? `${editing.user?.fullName ?? 'User'} · ${editing.rating} / 5` : undefined}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setEditing(null)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button onClick={() => void save()} isLoading={submitting}>
                            Save response
                        </Button>
                    </>
                }
            >
                {editing && (
                    <div className="space-y-4">
                        <div className="rounded-lg border bg-muted/40 p-3 text-sm">{editing.message}</div>
                        <div className="space-y-1.5">
                            <Label htmlFor="respond-status">Status</Label>
                            <Select
                                id="respond-status"
                                value={editStatus}
                                onChange={(event) => setEditStatus(event.target.value)}
                            >
                                <option value="new">New</option>
                                <option value="reviewed">Reviewed</option>
                                <option value="resolved">Resolved</option>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="respond-message">Reply (optional)</Label>
                            <Textarea
                                id="respond-message"
                                rows={4}
                                maxLength={1000}
                                placeholder="Reply to the user. They will be notified."
                                value={editResponse}
                                onChange={(event) => setEditResponse(event.target.value)}
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
