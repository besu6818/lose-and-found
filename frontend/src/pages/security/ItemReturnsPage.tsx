import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Calendar, MapPin, Phone, RotateCcw, UserCheck } from 'lucide-react';
import { returnService } from '@/services/return.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { ItemReturn, ReturnStatus } from '@/services/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Textarea } from '@/components/ui/textarea';
import { ReturnStatusBadge } from '@/components/items/StatusBadges';
import { RETURN_STATUS_LABELS } from '@/utils/constants';
import { formatDate, formatDateTime, imageUrl } from '@/utils/format';

const PAGE_SIZE = 10;

const RETURN_STATUS_OPTIONS = Object.entries(RETURN_STATUS_LABELS) as [ReturnStatus, string][];

type ActionKind = 'ready' | 'complete' | 'cancel';

const ACTION_COPY: Record<
    ActionKind,
    { title: string; description: string; confirmLabel: string; variant: 'default' | 'destructive' }
> = {
    ready: {
        title: 'Mark ready for collection',
        description: 'The claimant is notified that the item is ready to collect.',
        confirmLabel: 'Mark ready',
        variant: 'default',
    },
    complete: {
        title: 'Confirm item returned',
        description: 'This completes the return, marks the item as returned and closes the claim.',
        confirmLabel: 'Confirm return',
        variant: 'default',
    },
    cancel: {
        title: 'Cancel this return',
        description: 'The claimant is notified that the collection has been cancelled.',
        confirmLabel: 'Cancel return',
        variant: 'destructive',
    },
};

interface RefLike {
    id?: string;
    _id?: string;
}

function refId(ref?: RefLike | null): string | undefined {
    if (!ref) return undefined;
    return ref.id ?? ref._id;
}

export default function ItemReturnsPage() {
    const [returns, setReturns] = useState<ItemReturn[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);

    const [pendingAction, setPendingAction] = useState<{ kind: ActionKind; item: ItemReturn } | null>(null);
    const [note, setNote] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const requestRef = useRef(0);

    const load = useCallback(async () => {
        const requestId = requestRef.current + 1;
        requestRef.current = requestId;

        setLoading(true);
        setError(null);
        try {
            const result = await returnService.list({
                status: status || undefined,
                page,
                limit: PAGE_SIZE,
            });
            if (requestRef.current !== requestId) return;
            setReturns(result.data);
            setMeta(result.meta);
        } catch (requestError) {
            if (requestRef.current !== requestId) return;
            setReturns([]);
            setMeta(EMPTY_META);
            setError(errorMessage(requestError));
        } finally {
            if (requestRef.current === requestId) setLoading(false);
        }
    }, [status, page]);

    useEffect(() => {
        void load();
    }, [load]);

    const openAction = (kind: ActionKind, item: ItemReturn) => {
        setNote('');
        setPendingAction({ kind, item });
    };

    const closeAction = () => {
        if (submitting) return;
        setPendingAction(null);
        setNote('');
    };

    const confirmAction = async () => {
        if (!pendingAction) return;
        const { kind, item } = pendingAction;
        const notes = note.trim() || undefined;

        setSubmitting(true);
        try {
            if (kind === 'ready') {
                const updated = await returnService.updateStatus(item.id, 'ready_for_collection', notes);
                toast.success(`${updated.returnRef} marked ready for collection`);
            } else if (kind === 'complete') {
                const updated = await returnService.complete(item.id, notes);
                toast.success(`${updated.returnRef} completed. The item is now marked as returned.`);
            } else {
                const updated = await returnService.updateStatus(item.id, 'cancelled', notes);
                toast.success(`${updated.returnRef} cancelled`);
            }
            setPendingAction(null);
            setNote('');
            await load();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Item returns"
                description="Manage scheduled collections, confirm handovers and keep a record of every status change."
            />

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="return-status">Return status</Label>
                        <Select
                            id="return-status"
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">Any status</option>
                            {RETURN_STATUS_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="flex items-end">
                        <Button
                            variant="outline"
                            className="w-full"
                            onClick={() => {
                                setStatus('');
                                setPage(1);
                            }}
                        >
                            <RotateCcw className="h-4 w-4" />
                            Clear filters
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {loading ? (
                <div className="space-y-3">
                    {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton key={index} className="h-56 w-full" />
                    ))}
                </div>
            ) : error ? (
                <ErrorState
                    title="Unable to load returns"
                    message={error ?? undefined}
                    onRetry={() => void load()}
                />
            ) : returns.length === 0 ? (
                <EmptyState
                    title="No returns to show"
                    description="Returns appear here once a collection has been scheduled for an approved claim."
                    action={
                        <Button
                            variant="outline"
                            onClick={() => {
                                setStatus('');
                                setPage(1);
                            }}
                        >
                            Clear filters
                        </Button>
                    }
                />
            ) : (
                <div className="space-y-4">
                    {returns.map((item) => {
                        const itemId = refId(item.item);
                        const history = item.history ?? [];
                        const actionable = item.status === 'scheduled' || item.status === 'ready_for_collection';

                        return (
                            <Card key={item.id}>
                                <CardContent className="space-y-4 p-4">
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-base font-semibold">{item.returnRef}</span>
                                            <ReturnStatusBadge status={item.status} />
                                            {item.claim?.claimRef && (
                                                <span className="text-xs text-muted-foreground">
                                                    Claim {item.claim.claimRef}
                                                </span>
                                            )}
                                        </div>
                                        <span className="text-xs text-muted-foreground">
                                            Created {formatDateTime(item.createdAt)}
                                        </span>
                                    </div>

                                    <div className="grid gap-4 lg:grid-cols-3">
                                        <div className="flex gap-3">
                                            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-muted">
                                                {item.item?.images?.[0] ? (
                                                    <img
                                                        src={imageUrl(item.item.images[0])}
                                                        alt={item.item.itemName ?? 'Returned item'}
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="flex h-full items-center justify-center text-[11px] text-muted-foreground">
                                                        No image
                                                    </div>
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                    Item
                                                </p>
                                                {itemId ? (
                                                    <Link
                                                        to={`/items/${itemId}`}
                                                        className="font-medium text-primary hover:underline"
                                                    >
                                                        {item.item.itemName ?? 'View item'}
                                                    </Link>
                                                ) : (
                                                    <p className="font-medium">{item.item?.itemName ?? 'Unknown item'}</p>
                                                )}
                                                <p className="text-sm text-muted-foreground">
                                                    {item.item?.reportRef ?? '—'}
                                                </p>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                Returned to
                                            </p>
                                            <p className="font-medium">{item.returnedTo?.fullName ?? 'Unknown claimant'}</p>
                                            <p className="text-sm text-muted-foreground">
                                                {item.returnedTo?.email ?? '—'}
                                            </p>
                                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                                <Phone className="h-3.5 w-3.5" />
                                                {item.returnedTo?.phone ?? '—'}
                                            </p>
                                        </div>

                                        <div className="space-y-1">
                                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                                Collection
                                            </p>
                                            <p className="flex items-center gap-1.5 text-sm">
                                                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                                                {item.collectionLocation}
                                            </p>
                                            <p className="flex items-center gap-1.5 text-sm">
                                                <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                                                {formatDate(item.scheduledDate)}
                                            </p>
                                            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                                                <UserCheck className="h-3.5 w-3.5" />
                                                {item.handledBy?.fullName ?? 'Unassigned'}
                                            </p>
                                        </div>
                                    </div>

                                    {item.notes && (
                                        <p className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
                                            Notes: {item.notes}
                                        </p>
                                    )}

                                    <div>
                                        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                            History
                                        </p>
                                        {history.length === 0 ? (
                                            <p className="text-sm text-muted-foreground">No history recorded.</p>
                                        ) : (
                                            <ol className="space-y-3 border-l border-border pl-4">
                                                {history.map((entry, index) => (
                                                    <li
                                                        key={`${entry.status}-${entry.at}-${index}`}
                                                        className="relative"
                                                    >
                                                        <span className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                                                        <p className="text-sm font-medium">
                                                            {RETURN_STATUS_LABELS[entry.status] ?? entry.status}
                                                        </p>
                                                        <p className="text-xs text-muted-foreground">
                                                            {formatDateTime(entry.at)}
                                                        </p>
                                                        {entry.note && (
                                                            <p className="text-xs text-muted-foreground">
                                                                Note: {entry.note}
                                                            </p>
                                                        )}
                                                    </li>
                                                ))}
                                            </ol>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        {actionable ? (
                                            <>
                                                {item.status === 'scheduled' && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() => openAction('ready', item)}
                                                    >
                                                        Mark ready for collection
                                                    </Button>
                                                )}
                                                <Button size="sm" onClick={() => openAction('complete', item)}>
                                                    Confirm item returned
                                                </Button>
                                                <Button
                                                    variant="destructive"
                                                    size="sm"
                                                    onClick={() => openAction('cancel', item)}
                                                >
                                                    Cancel
                                                </Button>
                                            </>
                                        ) : (
                                            <span className="text-sm text-muted-foreground">
                                                This return is closed and no further action is available.
                                            </span>
                                        )}
                                        {itemId && (
                                            <Link
                                                to={`/items/${itemId}`}
                                                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                                            >
                                                View item
                                            </Link>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}

            {!loading && !error && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}

            <Modal
                open={Boolean(pendingAction)}
                onClose={closeAction}
                title={pendingAction ? ACTION_COPY[pendingAction.kind].title : ''}
                description={pendingAction ? `${pendingAction.item.returnRef}` : undefined}
                size="sm"
                footer={
                    pendingAction ? (
                        <>
                            <Button variant="outline" onClick={closeAction} disabled={submitting}>
                                Keep as is
                            </Button>
                            <Button
                                variant={ACTION_COPY[pendingAction.kind].variant}
                                onClick={() => void confirmAction()}
                                isLoading={submitting}
                            >
                                {ACTION_COPY[pendingAction.kind].confirmLabel}
                            </Button>
                        </>
                    ) : undefined
                }
            >
                {pendingAction && (
                    <div className="space-y-4">
                        <p className="text-sm text-muted-foreground">{ACTION_COPY[pendingAction.kind].description}</p>
                        <div className="space-y-1.5">
                            <Label htmlFor="return-action-note">Note (optional)</Label>
                            <Textarea
                                id="return-action-note"
                                value={note}
                                onChange={(event) => setNote(event.target.value)}
                                maxLength={500}
                                placeholder="Recorded in the return history"
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </div>
    );
}
