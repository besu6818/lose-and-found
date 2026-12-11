import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { CalendarClock, Eye, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { claimService } from '@/services/claim.service';
import { returnService } from '@/services/return.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { Claim, User } from '@/services/types';
import { CLAIM_STATUS_LABELS, RETURN_STATUS_LABELS } from '@/utils/constants';
import { formatDate, formatDateTime, imageUrl, relativeTime } from '@/utils/format';
import {
    claimReviewSchema,
    returnScheduleSchema,
    type ClaimReviewValues,
    type ReturnScheduleValues,
} from '@/utils/schemas';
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
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { Textarea } from '@/components/ui/textarea';
import { ClaimStatusBadge } from '@/components/items/StatusBadges';

const PAGE_LIMIT = 10;

function DetailBlock({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <div className="mt-1 text-sm text-foreground">{children}</div>
        </div>
    );
}

interface ClaimDetailModalProps {
    claimId: string;
    onClose: () => void;
    onReviewed: () => void;
    onSchedule: (claim: Claim) => void;
}

function ClaimDetailModal({ claimId, onClose, onReviewed, onSchedule }: ClaimDetailModalProps) {
    const [claim, setClaim] = useState<Claim | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    const {
        register,
        handleSubmit,
        reset,
        watch,
        formState: { errors, isSubmitting },
    } = useForm<ClaimReviewValues>({
        resolver: zodResolver(claimReviewSchema),
        defaultValues: { status: 'under_review', reason: '', infoRequest: '' },
    });

    const selectedStatus = watch('status');

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        claimService
            .detail(claimId)
            .then((result) => {
                if (!active) return;
                setClaim(result);
                reset({
                    status:
                        result.status === 'approved' || result.status === 'rejected'
                            ? result.status
                            : 'under_review',
                    reason: result.reviewReason ?? '',
                    infoRequest: result.infoRequest ?? '',
                });
            })
            .catch((err: unknown) => {
                if (!active) return;
                setError(errorMessage(err));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [claimId, reloadToken, reset]);

    const submitReview = async (values: ClaimReviewValues) => {
        if (!claim) return;
        try {
            const updated = await claimService.review(claim.id, {
                status: values.status,
                reason: values.reason || undefined,
                infoRequest: values.infoRequest || undefined,
            });
            setClaim(updated);
            reset({
                status:
                    updated.status === 'approved' || updated.status === 'rejected'
                        ? updated.status
                        : 'under_review',
                reason: updated.reviewReason ?? '',
                infoRequest: updated.infoRequest ?? '',
            });
            toast.success(`Claim ${updated.claimRef} updated to ${CLAIM_STATUS_LABELS[updated.status]}`);
            onReviewed();
        } catch (err) {
            toast.error(errorMessage(err));
        }
    };

    const evidence = claim?.evidenceImages ?? [];
    const cover = imageUrl(claim?.item.images?.[0]);

    return (
        <Modal
            open
            onClose={onClose}
            size="xl"
            title={claim ? `Claim ${claim.claimRef}` : 'Claim details'}
            description={
                claim
                    ? `Submitted ${formatDateTime(claim.submittedAt)} by ${claim.claimant.fullName ?? 'Unknown claimant'}`
                    : undefined
            }
            footer={
                <>
                    <Button variant="outline" onClick={onClose}>
                        Close
                    </Button>
                    {claim?.status === 'approved' && (
                        <Button onClick={() => onSchedule(claim)}>
                            <CalendarClock className="h-4 w-4" />
                            Schedule collection
                        </Button>
                    )}
                </>
            }
        >
            {loading && <LoadingState label="Loading claim record…" />}

            {!loading && error && (
                <ErrorState title="Could not load this claim" message={error} onRetry={() => setReloadToken((value) => value + 1)} />
            )}

            {!loading && !error && claim && (
                <div className="space-y-6">
                    <div className="flex flex-wrap items-center gap-3">
                        <ClaimStatusBadge status={claim.status} />
                        <span className="text-xs text-muted-foreground">
                            {relativeTime(claim.submittedAt)}
                        </span>
                        {claim.reviewedAt && (
                            <span className="text-xs text-muted-foreground">
                                Reviewed {formatDateTime(claim.reviewedAt)}
                            </span>
                        )}
                    </div>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <DetailBlock label="Item">
                            <div className="flex items-start gap-3">
                                {cover && (
                                    <img
                                        src={cover}
                                        alt={claim.item.itemName ?? 'Claimed item'}
                                        className="h-14 w-14 rounded-md border object-cover"
                                    />
                                )}
                                <div>
                                    <Link
                                        to={`/items/${claim.item.id}`}
                                        className="font-medium text-primary hover:underline"
                                    >
                                        {claim.item.itemName ?? 'View item'}
                                    </Link>
                                    <p className="text-xs text-muted-foreground">
                                        {claim.item.reportRef ?? '—'}
                                        {claim.item.locationName ? ` · ${claim.item.locationName}` : ''}
                                    </p>
                                    {claim.item.category?.name && (
                                        <p className="text-xs text-muted-foreground">{claim.item.category.name}</p>
                                    )}
                                </div>
                            </div>
                        </DetailBlock>

                        <DetailBlock label="Claimant contact">
                            <p className="font-medium">{claim.claimant.fullName ?? 'Unknown claimant'}</p>
                            <p className="text-xs text-muted-foreground">{claim.claimant.email ?? 'No email'}</p>
                            <p className="text-xs text-muted-foreground">{claim.claimant.phone ?? 'No phone'}</p>
                            {claim.claimant.organizationId && (
                                <p className="text-xs text-muted-foreground">
                                    ID: {claim.claimant.organizationId}
                                </p>
                            )}
                        </DetailBlock>
                    </div>

                    <DetailBlock label="Explanation">
                        <p className="whitespace-pre-line">{claim.explanation ?? '—'}</p>
                    </DetailBlock>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <DetailBlock label="Purchase date">{formatDate(claim.purchaseDate)}</DetailBlock>
                        <DetailBlock label="Reviewed by">
                            {claim.reviewedBy?.fullName ?? 'Not reviewed yet'}
                            {claim.reviewedBy?.role ? ` (${claim.reviewedBy.role})` : ''}
                        </DetailBlock>
                    </div>

                    <DetailBlock label="Private identifying details">
                        <p className="whitespace-pre-line">{claim.privateDetails ?? '—'}</p>
                    </DetailBlock>

                    {claim.additionalInfo && (
                        <DetailBlock label="Additional information">
                            <p className="whitespace-pre-line">{claim.additionalInfo}</p>
                        </DetailBlock>
                    )}

                    {claim.infoRequest && (
                        <DetailBlock label="Information requested">
                            <p className="whitespace-pre-line">{claim.infoRequest}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                                Requested {formatDateTime(claim.infoRequestedAt)}
                            </p>
                            {claim.infoResponse && (
                                <p className="mt-2 rounded-md border bg-muted/40 p-3 whitespace-pre-line">
                                    {claim.infoResponse}
                                </p>
                            )}
                        </DetailBlock>
                    )}

                    {claim.reviewReason && (
                        <DetailBlock label="Review reason">
                            <p className="whitespace-pre-line">{claim.reviewReason}</p>
                        </DetailBlock>
                    )}

                    <DetailBlock label="Evidence">
                        {evidence.length === 0 ? (
                            <p className="text-muted-foreground">No evidence images were uploaded.</p>
                        ) : (
                            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                {evidence.map((filename, index) => (
                                    <a
                                        key={filename}
                                        href={claimService.evidenceUrl(claim.id, filename)}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="block overflow-hidden rounded-md border"
                                    >
                                        <img
                                            src={claimService.evidenceUrl(claim.id, filename)}
                                            alt={`Evidence ${index + 1} for claim ${claim.claimRef}`}
                                            className="h-28 w-full object-cover"
                                        />
                                    </a>
                                ))}
                            </div>
                        )}
                    </DetailBlock>

                    {claim.status === 'completed' ? (
                        <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
                            This claim is completed and can no longer be reviewed.
                        </p>
                    ) : (
                        <form onSubmit={handleSubmit(submitReview)} className="space-y-4 border-t pt-5" noValidate>
                            <h3 className="text-base font-semibold">Review decision</h3>

                            <div className="space-y-1.5">
                                <Label htmlFor="review-status">Decision</Label>
                                <Select id="review-status" {...register('status')}>
                                    <option value="under_review">Mark as under review</option>
                                    <option value="approved">Approve claim</option>
                                    <option value="rejected">Reject claim</option>
                                </Select>
                                {errors.status && (
                                    <p className="text-sm text-destructive">{errors.status.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="review-reason">Reason</Label>
                                <Textarea
                                    id="review-reason"
                                    placeholder="Explain the decision for the claimant"
                                    {...register('reason')}
                                />
                                {errors.reason && (
                                    <p className="text-sm text-destructive">{errors.reason.message}</p>
                                )}
                            </div>

                            {selectedStatus === 'under_review' && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="review-info-request">Request more information</Label>
                                    <Textarea
                                        id="review-info-request"
                                        placeholder="Ask the claimant for details that help verify ownership"
                                        {...register('infoRequest')}
                                    />
                                    {errors.infoRequest && (
                                        <p className="text-sm text-destructive">{errors.infoRequest.message}</p>
                                    )}
                                </div>
                            )}

                            <div className="flex justify-end">
                                <Button type="submit" isLoading={isSubmitting}>
                                    Save decision
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            )}
        </Modal>
    );
}

interface ScheduleCollectionModalProps {
    claim: Claim;
    onClose: () => void;
    onScheduled: () => void;
}

function ScheduleCollectionModal({ claim, onClose, onScheduled }: ScheduleCollectionModalProps) {
    const [officers, setOfficers] = useState<User[]>([]);
    const [loadingOfficers, setLoadingOfficers] = useState(true);
    const [officersError, setOfficersError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    const {
        register,
        handleSubmit,
        formState: { errors, isSubmitting },
    } = useForm<ReturnScheduleValues>({
        resolver: zodResolver(returnScheduleSchema),
        defaultValues: {
            collectionLocation: claim.item.locationName ?? '',
            scheduledDate: '',
            handledBy: '',
            notes: '',
        },
    });

    useEffect(() => {
        let active = true;
        setLoadingOfficers(true);
        setOfficersError(null);
        adminService
            .listOfficers()
            .then((result) => {
                if (active) setOfficers(result);
            })
            .catch((err: unknown) => {
                if (active) setOfficersError(errorMessage(err));
            })
            .finally(() => {
                if (active) setLoadingOfficers(false);
            });
        return () => {
            active = false;
        };
    }, [reloadToken]);

    const submitSchedule = async (values: ReturnScheduleValues) => {
        try {
            const created = await returnService.create({
                claim: claim.id,
                collectionLocation: values.collectionLocation,
                scheduledDate: values.scheduledDate,
                handledBy: values.handledBy || undefined,
                notes: values.notes || undefined,
            });
            toast.success(
                `Collection ${created.returnRef} is ${RETURN_STATUS_LABELS[created.status].toLowerCase()}`
            );
            onScheduled();
        } catch (err) {
            toast.error(errorMessage(err));
        }
    };

    return (
        <Modal
            open
            onClose={onClose}
            size="md"
            title="Schedule collection"
            description={`Hand over "${claim.item.itemName ?? 'the item'}" for claim ${claim.claimRef}.`}
        >
            <form onSubmit={handleSubmit(submitSchedule)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                    <Label htmlFor="collection-location">Collection location</Label>
                    <Input
                        id="collection-location"
                        placeholder="Security office, main reception…"
                        {...register('collectionLocation')}
                    />
                    {errors.collectionLocation && (
                        <p className="text-sm text-destructive">{errors.collectionLocation.message}</p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="scheduled-date">Collection date</Label>
                    <Input id="scheduled-date" type="date" {...register('scheduledDate')} />
                    {errors.scheduledDate && (
                        <p className="text-sm text-destructive">{errors.scheduledDate.message}</p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="handled-by">Security officer</Label>
                    {loadingOfficers && <p className="text-sm text-muted-foreground">Loading officers…</p>}
                    {!loadingOfficers && officersError && (
                        <div className="flex items-center gap-2 text-sm text-destructive">
                            <span>{officersError}</span>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setReloadToken((value) => value + 1)}
                            >
                                Retry
                            </Button>
                        </div>
                    )}
                    {!loadingOfficers && !officersError && (
                        <Select id="handled-by" {...register('handledBy')}>
                            <option value="">Assign to me</option>
                            {officers.map((officer) => (
                                <option key={officer.id} value={officer.id}>
                                    {officer.fullName}
                                    {officer.email ? ` (${officer.email})` : ''}
                                </option>
                            ))}
                        </Select>
                    )}
                    {errors.handledBy && (
                        <p className="text-sm text-destructive">{errors.handledBy.message}</p>
                    )}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="schedule-notes">Notes</Label>
                    <Textarea id="schedule-notes" placeholder="Optional instructions for the claimant" {...register('notes')} />
                    {errors.notes && <p className="text-sm text-destructive">{errors.notes.message}</p>}
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" onClick={onClose} disabled={isSubmitting}>
                        Cancel
                    </Button>
                    <Button type="submit" isLoading={isSubmitting}>
                        Schedule collection
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

export default function ClaimsPage() {
    const [claims, setClaims] = useState<Claim[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [page, setPage] = useState(1);
    const [status, setStatus] = useState('');
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);
    const [detailClaimId, setDetailClaimId] = useState<string | null>(null);
    const [scheduleClaim, setScheduleClaim] = useState<Claim | null>(null);

    const debouncedSearch = useDebounce(search, 400);

    useEffect(() => {
        setPage(1);
    }, [status, debouncedSearch]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        claimService
            .list({
                status: status || undefined,
                search: debouncedSearch.trim() || undefined,
                page,
                limit: PAGE_LIMIT,
            })
            .then((result) => {
                if (!active) return;
                setClaims(result.data);
                setMeta(result.meta);
            })
            .catch((err: unknown) => {
                if (!active) return;
                setError(errorMessage(err));
                setClaims([]);
                setMeta(EMPTY_META);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [status, debouncedSearch, page, reloadToken]);

    const filtersActive = status !== '' || search !== '';
    const clearFilters = () => {
        setStatus('');
        setSearch('');
        setPage(1);
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Claim management"
                description="Review ownership claims, request more information and schedule collections."
                actions={
                    <Button variant="outline" onClick={() => setReloadToken((value) => value + 1)}>
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <Card>
                <CardContent className="flex flex-col gap-3 p-4 lg:flex-row lg:items-end">
                    <div className="flex-1 space-y-1.5">
                        <Label htmlFor="claim-search">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="claim-search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Claim reference, item name or report reference"
                                className="pl-9"
                            />
                        </div>
                    </div>
                    <div className="w-full space-y-1.5 lg:w-56">
                        <Label htmlFor="claim-status">Status</Label>
                        <Select
                            id="claim-status"
                            value={status}
                            onChange={(event) => setStatus(event.target.value)}
                        >
                            <option value="">All statuses</option>
                            {Object.entries(CLAIM_STATUS_LABELS).map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </Select>
                    </div>
                    <Button variant="outline" onClick={clearFilters} disabled={!filtersActive}>
                        <RotateCcw className="h-4 w-4" />
                        Clear filters
                    </Button>
                </CardContent>
            </Card>

            {loading && (
                <Card>
                    <CardContent className="p-4">
                        <TableSkeleton rows={6} />
                    </CardContent>
                </Card>
            )}

            {!loading && error && (
                <ErrorState
                    title="Could not load claims"
                    message={error}
                    onRetry={() => setReloadToken((value) => value + 1)}
                />
            )}

            {!loading && !error && claims.length === 0 && (
                <EmptyState
                    title="No claims found"
                    description={
                        filtersActive
                            ? 'No claims match the current filters.'
                            : 'No ownership claims have been submitted yet.'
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

            {!loading && !error && claims.length > 0 && (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Claim</th>
                                        <th className="px-4 py-3 font-medium">Item</th>
                                        <th className="px-4 py-3 font-medium">Claimant</th>
                                        <th className="px-4 py-3 font-medium">Submitted</th>
                                        <th className="px-4 py-3 font-medium">Reviewed by</th>
                                        <th className="px-4 py-3 font-medium">Status</th>
                                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {claims.map((claim) => (
                                        <tr key={claim.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-3 font-medium">{claim.claimRef}</td>
                                            <td className="px-4 py-3">
                                                <Link
                                                    to={`/items/${claim.item.id}`}
                                                    className="font-medium text-primary hover:underline"
                                                >
                                                    {claim.item.itemName ?? 'View item'}
                                                </Link>
                                                <p className="text-xs text-muted-foreground">
                                                    {claim.item.reportRef ?? '—'}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p>{claim.claimant.fullName ?? 'Unknown'}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {claim.claimant.email ?? '—'}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p>{formatDateTime(claim.submittedAt)}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {relativeTime(claim.submittedAt)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {claim.reviewedBy?.fullName ?? '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <ClaimStatusBadge status={claim.status} />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => setDetailClaimId(claim.id)}
                                                >
                                                    <Eye className="h-4 w-4" />
                                                    {claim.status === 'pending' || claim.status === 'under_review'
                                                        ? 'Review'
                                                        : 'View'}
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

            {!loading && !error && claims.length > 0 && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}

            {detailClaimId && (
                <ClaimDetailModal
                    claimId={detailClaimId}
                    onClose={() => setDetailClaimId(null)}
                    onReviewed={() => setReloadToken((value) => value + 1)}
                    onSchedule={(claim) => {
                        setDetailClaimId(null);
                        setScheduleClaim(claim);
                    }}
                />
            )}

            {scheduleClaim && (
                <ScheduleCollectionModal
                    claim={scheduleClaim}
                    onClose={() => setScheduleClaim(null)}
                    onScheduled={() => {
                        setScheduleClaim(null);
                        setReloadToken((value) => value + 1);
                    }}
                />
            )}
        </div>
    );
}
