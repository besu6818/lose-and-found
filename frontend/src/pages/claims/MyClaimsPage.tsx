import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Calendar, MapPin, MessageSquare } from 'lucide-react';
import { claimService } from '@/services/claim.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { Claim } from '@/services/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { ClaimStatusBadge } from '@/components/items/StatusBadges';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ClaimThread } from '@/components/claims/ClaimThread';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/states';
import { CLAIM_STATUS_LABELS } from '@/utils/constants';
import { formatDate, formatDateTime, imageUrl } from '@/utils/format';
import { infoResponseSchema } from '@/utils/schemas';

type InfoResponseValues = z.infer<typeof infoResponseSchema>;

const PAGE_SIZE = 10;

const statusOptions = [
    { value: '', label: 'All statuses' },
    { value: 'pending', label: CLAIM_STATUS_LABELS.pending },
    { value: 'under_review', label: CLAIM_STATUS_LABELS.under_review },
    { value: 'approved', label: CLAIM_STATUS_LABELS.approved },
    { value: 'rejected', label: CLAIM_STATUS_LABELS.rejected },
    { value: 'completed', label: CLAIM_STATUS_LABELS.completed },
];

function InfoResponseForm({
    claimId,
    onSubmitted,
}: {
    claimId: string;
    onSubmitted: () => Promise<void>;
}) {
    const [submitting, setSubmitting] = useState(false);
    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<InfoResponseValues>({
        resolver: zodResolver(infoResponseSchema),
        defaultValues: { response: '' },
    });

    const onSubmit = async (values: InfoResponseValues) => {
        setSubmitting(true);
        try {
            await claimService.respondToInfoRequest(claimId, values.response);
            toast.success('Your response has been sent to the security office');
            reset();
            await onSubmitted();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-2" noValidate>
            <Label htmlFor="infoResponse">Your response</Label>
            <Textarea
                id="infoResponse"
                placeholder="Provide the details the security office asked for."
                {...register('response')}
            />
            {errors.response && <p className="text-sm text-destructive">{errors.response.message}</p>}
            <Button type="submit" size="sm" isLoading={submitting}>
                Send response
            </Button>
        </form>
    );
}

function DetailField({ label, value }: { label: string; value?: string }) {
    return (
        <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
            <p className="whitespace-pre-line text-sm">{value && value.trim() ? value : '—'}</p>
        </div>
    );
}

function ClaimDetail({ claim, onSubmitted }: { claim: Claim; onSubmitted: () => Promise<void> }) {
    const cover = imageUrl(claim.item.images?.[0]);
    const evidence = claim.evidenceImages ?? [];

    return (
        <div className="space-y-6">
            <div className="flex gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
                    {cover ? (
                        <img src={cover} alt={claim.item.itemName ?? 'Claimed item'} className="h-full w-full object-cover" />
                    ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                            No image
                        </div>
                    )}
                </div>
                <div className="min-w-0 space-y-1">
                    <Link
                        to={`/items/${claim.item.id}`}
                        className="block truncate text-base font-semibold text-primary hover:underline"
                    >
                        {claim.item.itemName ?? claim.item.reportRef ?? 'View item'}
                    </Link>
                    <p className="text-xs text-muted-foreground">{claim.item.reportRef ?? '—'}</p>
                    {claim.item.locationName && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="h-3.5 w-3.5" />
                            {claim.item.locationName}
                        </p>
                    )}
                    {claim.item.eventDate && (
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5" />
                            {formatDate(claim.item.eventDate)}
                        </p>
                    )}
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
                <DetailField label="Claim reference" value={claim.claimRef} />
                <DetailField label="Submitted" value={formatDateTime(claim.submittedAt)} />
            </div>

            <DetailField label="Explanation" value={claim.explanation} />
            <DetailField label="Purchase date" value={claim.purchaseDate ? formatDate(claim.purchaseDate) : ''} />
            <DetailField label="Private identifying details" value={claim.privateDetails} />
            <DetailField label="Additional information" value={claim.additionalInfo} />

            <ClaimThread claimId={claim.id} claimRef={claim.claimRef} status={claim.status} />

            <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Evidence images
                </p>
                {evidence.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No evidence was uploaded.</p>
                ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {evidence.map((filename, index) => (
                            <a
                                key={filename}
                                href={claimService.evidenceUrl(claim.id, filename)}
                                target="_blank"
                                rel="noreferrer"
                                className="overflow-hidden rounded-md border"
                            >
                                <img
                                    src={claimService.evidenceUrl(claim.id, filename)}
                                    alt={`Evidence ${index + 1}`}
                                    className="h-28 w-full object-cover"
                                />
                            </a>
                        ))}
                    </div>
                )}
            </div>

            {claim.reviewReason && <DetailField label="Review note" value={claim.reviewReason} />}

            {claim.reviewedBy && (
                <DetailField
                    label="Reviewed by"
                    value={`${claim.reviewedBy.fullName ?? 'Staff'}${
                        claim.reviewedAt ? ` on ${formatDateTime(claim.reviewedAt)}` : ''
                    }`}
                />
            )}

            {claim.infoRequest && (
                <div className="space-y-3 rounded-md border bg-muted/40 p-4">
                    <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-primary" />
                        <p className="text-sm font-semibold">Information requested</p>
                    </div>
                    <p className="whitespace-pre-line text-sm">{claim.infoRequest}</p>
                    {claim.infoRequestedAt && (
                        <p className="text-xs text-muted-foreground">
                            Asked on {formatDateTime(claim.infoRequestedAt)}
                        </p>
                    )}

                    {claim.infoResponse?.trim() ? (
                        <div className="space-y-1 border-t pt-3">
                            <p className="text-sm font-semibold">Your response</p>
                            <p className="whitespace-pre-line text-sm">{claim.infoResponse}</p>
                            {claim.infoRespondedAt && (
                                <p className="text-xs text-muted-foreground">
                                    Sent on {formatDateTime(claim.infoRespondedAt)}
                                </p>
                            )}
                        </div>
                    ) : (
                        <div className="border-t pt-3">
                            <InfoResponseForm claimId={claim.id} onSubmitted={onSubmitted} />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default function MyClaimsPage() {
    const [status, setStatus] = useState('');
    const [page, setPage] = useState(1);
    const [claims, setClaims] = useState<Claim[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [detail, setDetail] = useState<Claim | null>(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await claimService.myClaims({
                status: status || undefined,
                page,
                limit: PAGE_SIZE,
            });
            setClaims(result.data);
            setMeta(result.meta);
        } catch (requestError) {
            setError(errorMessage(requestError));
        } finally {
            setLoading(false);
        }
    }, [status, page]);

    useEffect(() => {
        void load();
    }, [load]);

    const loadDetail = useCallback(async (id: string) => {
        setDetailLoading(true);
        setDetailError(null);
        try {
            setDetail(await claimService.detail(id));
        } catch (requestError) {
            setDetailError(errorMessage(requestError));
        } finally {
            setDetailLoading(false);
        }
    }, []);

    const openDetail = (id: string) => {
        setSelectedId(id);
        setDetail(null);
        void loadDetail(id);
    };

    const closeDetail = () => {
        setSelectedId(null);
        setDetail(null);
        setDetailError(null);
    };

    const handleResponded = async () => {
        await load();
        if (selectedId) await loadDetail(selectedId);
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="My claims"
                description="Track the ownership claims you submitted and respond to information requests."
            />

            <Card>
                <CardContent className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1.5">
                        <Label htmlFor="status">Status</Label>
                        <Select
                            id="status"
                            value={status}
                            onChange={(event) => {
                                setStatus(event.target.value);
                                setPage(1);
                            }}
                        >
                            {statusOptions.map((option) => (
                                <option key={option.value} value={option.value}>
                                    {option.label}
                                </option>
                            ))}
                        </Select>
                    </div>
                    <div className="flex items-end">
                        <Button
                            variant="outline"
                            onClick={() => {
                                setStatus('');
                                setPage(1);
                            }}
                            disabled={status === ''}
                        >
                            Reset filter
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {loading && (
                <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-24 w-full" />
                    ))}
                </div>
            )}

            {!loading && error && (
                <ErrorState title="Unable to load your claims" message={error} onRetry={() => void load()} />
            )}

            {!loading && !error && claims.length === 0 && (
                <EmptyState
                    title="No claims found"
                    description="When you submit an ownership claim for a found item it will appear here."
                    action={
                        <Link to="/items" className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                            Browse found items
                        </Link>
                    }
                />
            )}

            {!loading && !error && claims.length > 0 && (
                <>
                    <Card>
                        <CardContent className="divide-y p-0">
                            {claims.map((claim) => (
                                <div
                                    key={claim.id}
                                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold">{claim.claimRef}</p>
                                            <ClaimStatusBadge status={claim.status} />
                                        </div>
                                        <p className="truncate text-sm">
                                            <Link
                                                to={`/items/${claim.item.id}`}
                                                className="text-primary hover:underline"
                                            >
                                                {claim.item.itemName ?? claim.item.reportRef ?? 'View item'}
                                            </Link>
                                        </p>
                                        <p className="text-xs text-muted-foreground">
                                            Submitted {formatDateTime(claim.submittedAt)}
                                        </p>
                                        {claim.reviewReason && (
                                            <p className="text-xs text-muted-foreground">
                                                Review note: {claim.reviewReason}
                                            </p>
                                        )}
                                        {claim.infoRequest && !claim.infoResponse?.trim() && (
                                            <p className="text-xs font-medium text-amber-600 dark:text-amber-400">
                                                The security office has requested more information.
                                            </p>
                                        )}
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="shrink-0"
                                        onClick={() => openDetail(claim.id)}
                                    >
                                        View details
                                    </Button>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                    <Pagination
                        page={meta.page}
                        totalPages={meta.totalPages}
                        total={meta.total}
                        onPageChange={setPage}
                    />
                </>
            )}

            <Modal
                open={Boolean(selectedId)}
                onClose={closeDetail}
                title={detail ? `Claim ${detail.claimRef}` : 'Claim details'}
                size="lg"
            >
                {detailLoading && <LoadingState label="Loading claim…" />}
                {!detailLoading && detailError && (
                    <ErrorState
                        title="Unable to load this claim"
                        message={detailError}
                        onRetry={() => {
                            if (selectedId) void loadDetail(selectedId);
                        }}
                    />
                )}
                {!detailLoading && !detailError && detail && (
                    <ClaimDetail claim={detail} onSubmitted={handleResponded} />
                )}
            </Modal>
        </div>
    );
}
