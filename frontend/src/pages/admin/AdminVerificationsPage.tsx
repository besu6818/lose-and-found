import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw, ShieldCheck, XCircle } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { User } from '@/services/types';
import { useAuthContext } from '@/context/AuthContext';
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
import { formatDate } from '@/utils/format';

const PAGE_LIMIT = 15;

function statusTone(status?: string): 'neutral' | 'warning' | 'success' | 'danger' {
    if (status === 'verified') return 'success';
    if (status === 'pending') return 'warning';
    if (status === 'rejected') return 'danger';
    return 'neutral';
}

export default function AdminVerificationsPage() {
    const { user: currentUser } = useAuthContext();
    const [users, setUsers] = useState<User[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [status, setStatus] = useState('pending');
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const [pendingId, setPendingId] = useState<string | null>(null);
    const [rejecting, setRejecting] = useState<User | null>(null);
    const [rejectNote, setRejectNote] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .listVerifications({ status, page, limit: PAGE_LIMIT })
            .then((result) => {
                if (!active) return;
                setUsers(result.data);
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

    const replaceUser = (updated: User) => {
        setUsers((current) => current.map((entry) => (entry.id === updated.id ? updated : entry)));
    };

    const review = async (entry: User, decision: 'verified' | 'rejected', note?: string) => {
        setPendingId(entry.id);
        try {
            const updated = await adminService.reviewVerification(entry.id, decision, note);
            replaceUser(updated);
            toast.success(
                decision === 'verified'
                    ? `${entry.fullName}'s university ID verified`
                    : `${entry.fullName}'s verification rejected`
            );
            setRejecting(null);
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setPendingId(null);
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="ID verifications"
                description="Review university ID submissions from students and officers."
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
                        <Label htmlFor="verification-status">Status</Label>
                        <Select
                            id="verification-status"
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="pending">Pending review</option>
                            <option value="verified">Verified</option>
                            <option value="rejected">Rejected</option>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState
                    title="Unable to load verifications"
                    message={error}
                    onRetry={() => setRefreshToken((value) => value + 1)}
                />
            ) : loading && users.length === 0 ? (
                <TableSkeleton rows={5} />
            ) : users.length === 0 ? (
                <EmptyState
                    title="Nothing to review"
                    description="There are no university ID submissions with this status."
                />
            ) : (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[860px] text-sm">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="px-4 py-3 font-semibold">User</th>
                                        <th className="px-4 py-3 font-semibold">University ID</th>
                                        <th className="px-4 py-3 font-semibold">Status</th>
                                        <th className="px-4 py-3 font-semibold">Note</th>
                                        <th className="px-4 py-3 font-semibold">Created</th>
                                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {users.map((entry) => {
                                        const busy = pendingId === entry.id;
                                        return (
                                            <tr key={entry.id}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium">{entry.fullName}</span>
                                                        {entry.id === currentUser?.id && (
                                                            <Badge tone="info">You</Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">{entry.email}</p>
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs">
                                                    {entry.universityId || '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge tone={statusTone(entry.verificationStatus)}>
                                                        {(entry.verificationStatus ?? 'unverified').replace(/_/g, ' ')}
                                                    </Badge>
                                                </td>
                                                <td className="max-w-[220px] px-4 py-3 text-muted-foreground">
                                                    <span className="line-clamp-2">{entry.verificationNote || '—'}</span>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {formatDate(entry.createdAt)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            size="sm"
                                                            onClick={() => void review(entry, 'verified')}
                                                            disabled={busy || entry.verificationStatus === 'verified'}
                                                            isLoading={busy}
                                                        >
                                                            <ShieldCheck className="h-4 w-4" />
                                                            Approve
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => {
                                                                setRejecting(entry);
                                                                setRejectNote('');
                                                            }}
                                                            disabled={busy}
                                                        >
                                                            <XCircle className="h-4 w-4" />
                                                            Reject
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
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
                open={Boolean(rejecting)}
                onClose={() => setRejecting(null)}
                title="Reject verification"
                description={rejecting ? `${rejecting.fullName} · ${rejecting.universityId}` : undefined}
                footer={
                    <>
                        <Button
                            variant="outline"
                            onClick={() => setRejecting(null)}
                            disabled={submitting}
                        >
                            Cancel
                        </Button>
                        <Button
                            onClick={() => {
                                if (!rejecting) return;
                                setSubmitting(true);
                                void review(rejecting, 'rejected', rejectNote.trim() || undefined);
                            }}
                            isLoading={submitting}
                        >
                            Reject verification
                        </Button>
                    </>
                }
            >
                <div className="space-y-1.5">
                    <Label htmlFor="reject-note">Reason (optional)</Label>
                    <Textarea
                        id="reject-note"
                        rows={3}
                        maxLength={300}
                        placeholder="Explain why the university ID could not be verified."
                        value={rejectNote}
                        onChange={(event) => setRejectNote(event.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">
                        The reason is shown to the user and recorded in the audit log.
                    </p>
                </div>
            </Modal>
        </div>
    );
}
