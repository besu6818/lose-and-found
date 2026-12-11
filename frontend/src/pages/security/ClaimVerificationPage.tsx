import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { CalendarClock, ExternalLink, FileCheck2, RotateCcw, Search } from 'lucide-react';
import { claimService } from '@/services/claim.service';
import { returnService } from '@/services/return.service';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { Claim, ClaimStatus, ItemReturn, User } from '@/services/types';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ClaimThread } from '@/components/claims/ClaimThread';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Textarea } from '@/components/ui/textarea';
import { ClaimStatusBadge } from '@/components/items/StatusBadges';
import { CLAIM_STATUS_LABELS, RETURN_STATUS_LABELS } from '@/utils/constants';
import { formatDate, formatDateTime } from '@/utils/format';
import { claimReviewSchema, returnScheduleSchema, type ClaimReviewValues, type ReturnScheduleValues } from '@/utils/schemas';

const PAGE_SIZE = 10;
const RETURN_INDEX_PAGE_SIZE = 50;
const RETURN_INDEX_MAX_PAGES = 5;

const CLAIM_STATUS_OPTIONS = Object.entries(CLAIM_STATUS_LABELS) as [ClaimStatus, string][];

interface RefLike {
    id?: string;
    _id?: string;
}

function refId(ref?: RefLike | null): string | undefined {
    if (!ref) return undefined;
    return ref.id ?? ref._id;
}

export default function ClaimVerificationPage() {
    const [claims, setClaims] = useState<Claim[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [listError, setListError] = useState<string | null>(null);

    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [page, setPage] = useState(1);
    const [reloadKey, setReloadKey] = useState(0);

    const debouncedSearch = useDebounce(search);

    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [detail, setDetail] = useState<Claim | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);

    const [officers, setOfficers] = useState<User[]>([]);
    const [officersError, setOfficersError] = useState<string | null>(null);

    const [returnsByClaim, setReturnsByClaim] = useState<Map<string, ItemReturn>>(new Map());
    const [returnsLoading, setReturnsLoading] = useState(false);

    const [scheduleOpen, setScheduleOpen] = useState(false);
    const [reviewing, setReviewing] = useState(false);
    const [scheduling, setScheduling] = useState(false);

    const requestRef = useRef(0);

    const reload = () => setReloadKey((value) => value + 1);

    const load = useCallback(async () => {
        const requestId = requestRef.current + 1;
        requestRef.current = requestId;

        setLoading(true);
        setListError(null);
        try {
            const result = await claimService.list({
                status: status || undefined,
                search: debouncedSearch.trim() || undefined,
                page,
                limit: PAGE_SIZE,
            });
            if (requestRef.current !== requestId) return;
            setClaims(result.data);
            setMeta(result.meta);
        } catch (requestError) {
            if (requestRef.current !== requestId) return;
            setClaims([]);
            setMeta(EMPTY_META);
            setListError(errorMessage(requestError));
        } finally {
            if (requestRef.current === requestId) setLoading(false);
        }
    }, [status, debouncedSearch, page, reloadKey]);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        let active = true;
        adminService
            .listOfficers()
            .then((list) => {
                if (!active) return;
                setOfficers(list.filter((officer) => officer.isActive));
                setOfficersError(null);
            })
            .catch((requestError: unknown) => {
                if (!active) return;
                setOfficers([]);
                setOfficersError(errorMessage(requestError));
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!selectedId) {
            setDetail(null);
            setDetailError(null);
            return;
        }
        let active = true;
        setDetailLoading(true);
        setDetailError(null);
        claimService
            .detail(selectedId)
            .then((claim) => {
                if (active) setDetail(claim);
            })
            .catch((requestError: unknown) => {
                if (active) {
                    setDetail(null);
                    setDetailError(errorMessage(requestError));
                }
            })
            .finally(() => {
                if (active) setDetailLoading(false);
            });
        return () => {
            active = false;
        };
    }, [selectedId, reloadKey]);

    const hasApprovedClaims = useMemo(() => claims.some((claim) => claim.status === 'approved'), [claims]);

    useEffect(() => {
        if (!hasApprovedClaims) return;
        let active = true;
        setReturnsLoading(true);
        loadReturnIndex()
            .then((index) => {
                if (active) setReturnsByClaim(index);
            })
            .catch(() => {
                if (active) setReturnsByClaim(new Map());
            })
            .finally(() => {
                if (active) setReturnsLoading(false);
            });
        return () => {
            active = false;
        };
    }, [hasApprovedClaims, reloadKey]);

    const {
        register: registerReview,
        handleSubmit: handleReviewSubmit,
        setError: setReviewFieldError,
        reset: resetReview,
        formState: { errors: reviewErrors },
    } = useForm<ClaimReviewValues>({
        resolver: zodResolver(claimReviewSchema),
        defaultValues: { status: 'under_review', reason: '', infoRequest: '' },
    });

    const {
        register: registerSchedule,
        handleSubmit: handleScheduleSubmit,
        reset: resetSchedule,
        formState: { errors: scheduleErrors },
    } = useForm<ReturnScheduleValues>({
        resolver: zodResolver(returnScheduleSchema),
        defaultValues: { collectionLocation: '', scheduledDate: '', handledBy: '', notes: '' },
    });

    useEffect(() => {
        resetReview({ status: 'under_review', reason: '', infoRequest: '' });
    }, [selectedId, resetReview]);

    const closeDetail = () => {
        setSelectedId(null);
        setDetail(null);
        setScheduleOpen(false);
    };

    const onReview = handleReviewSubmit(async (values) => {
        if (!detail) return;
        if ((values.status === 'approved' || values.status === 'rejected') && !values.reason?.trim()) {
            setReviewFieldError('reason', {
                type: 'manual',
                message: 'A reason is required when approving or rejecting a claim',
            });
            return;
        }

        setReviewing(true);
        try {
            const updated = await claimService.review(detail.id, {
                status: values.status,
                reason: values.reason?.trim() || undefined,
                infoRequest: values.infoRequest?.trim() || undefined,
            });
            toast.success(`Claim ${updated.claimRef} marked as ${CLAIM_STATUS_LABELS[updated.status]}`);
            resetReview({ status: 'under_review', reason: '', infoRequest: '' });
            reload();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setReviewing(false);
        }
    });

    const openSchedule = () => {
        resetSchedule({ collectionLocation: '', scheduledDate: '', handledBy: '', notes: '' });
        setScheduleOpen(true);
    };

    const onSchedule = handleScheduleSubmit(async (values) => {
        if (!detail) return;

        setScheduling(true);
        try {
            const created = await returnService.create({
                claim: detail.id,
                collectionLocation: values.collectionLocation,
                scheduledDate: values.scheduledDate,
                handledBy: values.handledBy || undefined,
                notes: values.notes || undefined,
            });
            toast.success(`Collection ${created.returnRef} scheduled`);
            setScheduleOpen(false);
            reload();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setScheduling(false);
        }
    });

    const existingReturn = detail ? returnsByClaim.get(detail.id) : undefined;
    const hasActiveReturn =
        existingReturn?.status === 'scheduled' || existingReturn?.status === 'ready_for_collection';
    const canSchedule = detail?.status === 'approved' && !hasActiveReturn && !returnsLoading;

    const resetFilters = () => {
        setSearch('');
        setStatus('');
        setPage(1);
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Claim verification"
                description="Review ownership claims, inspect the evidence submitted by claimants and schedule collections for approved claims."
            />

            <Card>
                <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="claim-search">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="claim-search"
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                }}
                                placeholder="Search by claim reference, item name or report reference"
                                className="pl-9"
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="claim-status">Claim status</Label>
                        <Select
                            id="claim-status"
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">Any status</option>
                            {CLAIM_STATUS_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="flex items-end">
                        <Button variant="outline" className="w-full" onClick={resetFilters}>
                            <RotateCcw className="h-4 w-4" />
                            Clear filters
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {loading ? (
                <TableSkeleton rows={6} />
            ) : listError ? (
                <ErrorState
                    title="Unable to load claims"
                    message={listError ?? undefined}
                    onRetry={() => void load()}
                />
            ) : claims.length === 0 ? (
                <EmptyState
                    title="No claims to review"
                    description="Claims submitted by members appear here as soon as they are received."
                    action={
                        <Button variant="outline" onClick={resetFilters}>
                            Clear filters
                        </Button>
                    }
                />
            ) : (
                <div className="overflow-x-auto rounded-lg border bg-card">
                    <table className="w-full min-w-[760px] text-sm">
                        <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Claim</th>
                                <th className="px-4 py-3">Item</th>
                                <th className="px-4 py-3">Claimant</th>
                                <th className="px-4 py-3">Submitted</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {claims.map((claim) => (
                                <tr key={claim.id} className="align-top">
                                    <td className="px-4 py-3 font-medium">{claim.claimRef}</td>
                                    <td className="px-4 py-3">
                                        <Link
                                            to={`/items/${claim.item.id}`}
                                            className="font-medium text-primary hover:underline"
                                        >
                                            {claim.item.itemName ?? 'View item'}
                                        </Link>
                                        <p className="text-xs text-muted-foreground">{claim.item.reportRef ?? '—'}</p>
                                    </td>
                                    <td className="px-4 py-3">
                                        <p className="font-medium">{claim.claimant.fullName ?? 'Unknown claimant'}</p>
                                        <p className="text-xs text-muted-foreground">{claim.claimant.email ?? '—'}</p>
                                    </td>
                                    <td className="px-4 py-3 text-muted-foreground">{formatDateTime(claim.submittedAt)}</td>
                                    <td className="px-4 py-3">
                                        <ClaimStatusBadge status={claim.status} />
                                    </td>
                                    <td className="px-4 py-3 text-right">
                                        <Button variant="outline" size="sm" onClick={() => setSelectedId(claim.id)}>
                                            <FileCheck2 className="h-4 w-4" />
                                            Review
                                        </Button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            {!loading && !listError && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}

            <Modal
                open={Boolean(selectedId)}
                onClose={closeDetail}
                title={detail ? `Claim ${detail.claimRef}` : 'Claim'}
                description={detail?.item.itemName ? `Ownership claim for ${detail.item.itemName}` : undefined}
                size="xl"
            >
                {detailLoading ? (
                    <LoadingState label="Loading claim record…" />
                ) : detailError ? (
                    <ErrorState title="Unable to load this claim" message={detailError ?? undefined} onRetry={reload} />
                ) : detail ? (
                    <div className="space-y-6">
                        <div className="flex flex-wrap items-center gap-3">
                            <ClaimStatusBadge status={detail.status} />
                            <span className="text-sm text-muted-foreground">
                                Submitted {formatDateTime(detail.submittedAt)}
                            </span>
                            <Link
                                to={`/items/${detail.item.id}`}
                                className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                            >
                                Open item
                                <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="rounded-lg border p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Claimed item
                                </h3>
                                <p className="mt-2 font-medium">{detail.item.itemName ?? 'Unknown item'}</p>
                                <p className="text-sm text-muted-foreground">{detail.item.reportRef ?? '—'}</p>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {detail.item.locationName ?? 'Location not recorded'}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                    Reported {formatDate(detail.item.eventDate)}
                                </p>
                            </div>

                            <div className="rounded-lg border p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Claimant contact
                                </h3>
                                <p className="mt-2 font-medium">{detail.claimant.fullName ?? 'Unknown claimant'}</p>
                                <p className="text-sm text-muted-foreground">{detail.claimant.email ?? '—'}</p>
                                <p className="text-sm text-muted-foreground">{detail.claimant.phone ?? '—'}</p>
                                {detail.claimant.organizationId && (
                                    <p className="text-sm text-muted-foreground">
                                        ID: {detail.claimant.organizationId}
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-4 rounded-lg border p-4">
                            <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Explanation
                                </h3>
                                <p className="mt-1 whitespace-pre-line text-sm">{detail.explanation ?? '—'}</p>
                            </div>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Purchase date
                                    </h3>
                                    <p className="mt-1 text-sm">{formatDate(detail.purchaseDate)}</p>
                                </div>
                                <div>
                                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        Additional information
                                    </h3>
                                    <p className="mt-1 whitespace-pre-line text-sm">{detail.additionalInfo || '—'}</p>
                                </div>
                            </div>
                            <div>
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Private identifying details
                                </h3>
                                <p className="mt-1 whitespace-pre-line text-sm">{detail.privateDetails ?? '—'}</p>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Evidence
                            </h3>
                            {detail.evidenceImages && detail.evidenceImages.length > 0 ? (
                                <div className="grid gap-3 sm:grid-cols-3">
                                    {detail.evidenceImages.map((filename) => (
                                        <a
                                            key={filename}
                                            href={claimService.evidenceUrl(detail.id, filename)}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="overflow-hidden rounded-lg border bg-muted"
                                        >
                                            <img
                                                src={claimService.evidenceUrl(detail.id, filename)}
                                                alt={`Evidence for claim ${detail.claimRef}`}
                                                className="h-40 w-full object-cover"
                                            />
                                        </a>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">No evidence images were uploaded.</p>
                            )}
                        </div>

                        <ClaimThread
                            claimId={detail.id}
                            claimRef={detail.claimRef}
                            status={detail.status}
                            defaultOpen={detail.status === 'under_review'}
                        />

                        {Boolean(
                            detail.reviewedBy || detail.reviewReason || detail.infoRequest || detail.infoResponse
                        ) && (
                            <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
                                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Review history
                                </h3>
                                {detail.reviewedBy && (
                                    <p className="text-sm">
                                        Reviewed by {detail.reviewedBy.fullName ?? 'staff'} on{' '}
                                        {formatDateTime(detail.reviewedAt)}
                                    </p>
                                )}
                                {detail.reviewReason && (
                                    <p className="text-sm text-muted-foreground">Reason: {detail.reviewReason}</p>
                                )}
                                {detail.infoRequest && (
                                    <p className="text-sm text-muted-foreground">
                                        Information requested ({formatDateTime(detail.infoRequestedAt)}):{' '}
                                        {detail.infoRequest}
                                    </p>
                                )}
                                {detail.infoResponse && (
                                    <p className="text-sm text-muted-foreground">
                                        Claimant response ({formatDateTime(detail.infoRespondedAt)}):{' '}
                                        {detail.infoResponse}
                                    </p>
                                )}
                            </div>
                        )}

                        {detail.status === 'approved' && (
                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/30 bg-primary/5 p-4">
                                <div>
                                    <p className="text-sm font-medium">Collection</p>
                                    {returnsLoading ? (
                                        <p className="text-sm text-muted-foreground">
                                            Checking whether a collection is already scheduled…
                                        </p>
                                    ) : existingReturn ? (
                                        <p className="text-sm text-muted-foreground">
                                            Return {existingReturn.returnRef} is{' '}
                                            {RETURN_STATUS_LABELS[existingReturn.status] ?? existingReturn.status}.
                                        </p>
                                    ) : (
                                        <p className="text-sm text-muted-foreground">
                                            No collection has been scheduled for this claim yet.
                                        </p>
                                    )}
                                </div>
                                {canSchedule ? (
                                    <Button onClick={openSchedule}>
                                        <CalendarClock className="h-4 w-4" />
                                        Schedule collection
                                    </Button>
                                ) : (
                                    existingReturn && (
                                        <Link to="/security/returns" className={buttonVariants({ variant: 'outline' })}>
                                            Open returns
                                        </Link>
                                    )
                                )}
                            </div>
                        )}

                        {detail.status !== 'completed' && (
                            <form className="space-y-4 rounded-lg border p-4" onSubmit={onReview} noValidate>
                                <div>
                                    <h3 className="text-base font-semibold">Record a decision</h3>
                                    <p className="text-sm text-muted-foreground">
                                        The claimant is notified of the outcome and the reason you record here.
                                    </p>
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="review-status">Decision</Label>
                                    <Select id="review-status" {...registerReview('status')}>
                                        <option value="under_review">Under review</option>
                                        <option value="approved">Approve claim</option>
                                        <option value="rejected">Reject claim</option>
                                    </Select>
                                    {reviewErrors.status && (
                                        <p className="text-sm text-destructive">{reviewErrors.status.message}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="review-reason">Reason</Label>
                                    <Textarea
                                        id="review-reason"
                                        placeholder="Required when approving or rejecting a claim"
                                        maxLength={1000}
                                        {...registerReview('reason')}
                                    />
                                    {reviewErrors.reason && (
                                        <p className="text-sm text-destructive">{reviewErrors.reason.message}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="review-info">Request more information (optional)</Label>
                                    <Textarea
                                        id="review-info"
                                        placeholder="Ask the claimant for details that help verify ownership"
                                        maxLength={1000}
                                        {...registerReview('infoRequest')}
                                    />
                                    {reviewErrors.infoRequest && (
                                        <p className="text-sm text-destructive">{reviewErrors.infoRequest.message}</p>
                                    )}
                                </div>

                                <div className="flex justify-end">
                                    <Button type="submit" isLoading={reviewing}>
                                        Save decision
                                    </Button>
                                </div>
                            </form>
                        )}
                    </div>
                ) : null}
            </Modal>

            <Modal
                open={scheduleOpen}
                onClose={() => {
                    if (!scheduling) setScheduleOpen(false);
                }}
                title="Schedule collection"
                description={detail ? `Claim ${detail.claimRef} for ${detail.item.itemName ?? 'the item'}` : undefined}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setScheduleOpen(false)} disabled={scheduling}>
                            Cancel
                        </Button>
                        <Button type="submit" form="schedule-form" isLoading={scheduling}>
                            Schedule collection
                        </Button>
                    </>
                }
            >
                <form id="schedule-form" className="space-y-4" onSubmit={onSchedule} noValidate>
                    <div className="space-y-1.5">
                        <Label htmlFor="schedule-location">Collection location</Label>
                        <Input
                            id="schedule-location"
                            placeholder="e.g. Security office, main reception"
                            maxLength={200}
                            {...registerSchedule('collectionLocation')}
                        />
                        {scheduleErrors.collectionLocation && (
                            <p className="text-sm text-destructive">{scheduleErrors.collectionLocation.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="schedule-date">Collection date</Label>
                        <Input id="schedule-date" type="date" {...registerSchedule('scheduledDate')} />
                        {scheduleErrors.scheduledDate && (
                            <p className="text-sm text-destructive">{scheduleErrors.scheduledDate.message}</p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="schedule-officer">Handled by</Label>
                        {officers.length > 0 ? (
                            <Select id="schedule-officer" {...registerSchedule('handledBy')}>
                                <option value="">Assign to me</option>
                                {officers.map((officer) => (
                                    <option key={officer.id} value={officer.id}>
                                        {officer.fullName}
                                    </option>
                                ))}
                            </Select>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {officersError
                                    ? `The officer list is unavailable (${officersError}). You will be recorded as the handling officer.`
                                    : 'You will be recorded as the handling officer.'}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="schedule-notes">Notes (optional)</Label>
                        <Textarea id="schedule-notes" maxLength={500} {...registerSchedule('notes')} />
                        {scheduleErrors.notes && (
                            <p className="text-sm text-destructive">{scheduleErrors.notes.message}</p>
                        )}
                    </div>
                </form>
            </Modal>
        </div>
    );
}

async function loadReturnIndex(): Promise<Map<string, ItemReturn>> {
    const index = new Map<string, ItemReturn>();

    const first = await returnService.list({ page: 1, limit: RETURN_INDEX_PAGE_SIZE });
    for (const entry of first.data) {
        const claimId = refId(entry.claim);
        if (claimId) index.set(claimId, entry);
    }

    const lastPage = Math.min(first.meta.totalPages, RETURN_INDEX_MAX_PAGES);
    for (let current = 2; current <= lastPage; current += 1) {
        const next = await returnService.list({ page: current, limit: RETURN_INDEX_PAGE_SIZE });
        for (const entry of next.data) {
            const claimId = refId(entry.claim);
            if (claimId) index.set(claimId, entry);
        }
    }

    return index;
}
