import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
    Calendar,
    History,
    MapPin,
    PackagePlus,
    Printer,
    QrCode,
    RotateCcw,
    Search,
    UserCheck,
} from 'lucide-react';
import { itemService, type ItemQrCode } from '@/services/item.service';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { CustodyHistoryEntry, CustodyStatus, Item, ItemStatus, User } from '@/services/types';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Switch } from '@/components/ui/switch';
import { CustodyStatusBadge, ItemStatusBadge } from '@/components/items/StatusBadges';
import { CUSTODY_STATUS_LABELS, ITEM_STATUS_LABELS } from '@/utils/constants';
import { formatDate, imageUrl } from '@/utils/format';

const PAGE_SIZE = 10;

const ITEM_STATUS_OPTIONS = Object.entries(ITEM_STATUS_LABELS) as [ItemStatus, string][];
const CUSTODY_STATUS_OPTIONS = Object.entries(CUSTODY_STATUS_LABELS) as [CustodyStatus, string][];

function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
        switch (character) {
            case '&':
                return '&amp;';
            case '<':
                return '&lt;';
            case '>':
                return '&gt;';
            case '"':
                return '&quot;';
            default:
                return '&#39;';
        }
    });
}

export default function AssignedItemsPage() {
    const [items, setItems] = useState<Item[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const [search, setSearch] = useState('');
    const [status, setStatus] = useState('');
    const [custodyStatus, setCustodyStatus] = useState('');
    const [onlyAssignedToMe, setOnlyAssignedToMe] = useState(false);
    const [includeClosed, setIncludeClosed] = useState(false);
    const [page, setPage] = useState(1);

    const debouncedSearch = useDebounce(search);

    const [officers, setOfficers] = useState<User[]>([]);
    const [officersError, setOfficersError] = useState<string | null>(null);

    const [custodyItem, setCustodyItem] = useState<Item | null>(null);
    const [formCustodyStatus, setFormCustodyStatus] = useState<CustodyStatus>('security_office');
    const [formCustodyLocation, setFormCustodyLocation] = useState('');
    const [formAssignedTo, setFormAssignedTo] = useState('');
    const [formNote, setFormNote] = useState('');
    const [saving, setSaving] = useState(false);

    const [historyItem, setHistoryItem] = useState<Item | null>(null);
    const [historyEntries, setHistoryEntries] = useState<CustodyHistoryEntry[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [historyError, setHistoryError] = useState<string | null>(null);

    const [qrItem, setQrItem] = useState<Item | null>(null);
    const [qrData, setQrData] = useState<ItemQrCode | null>(null);
    const [qrLoading, setQrLoading] = useState(false);
    const [qrError, setQrError] = useState<string | null>(null);

    const requestRef = useRef(0);

    const load = useCallback(async () => {
        const requestId = requestRef.current + 1;
        requestRef.current = requestId;

        setLoading(true);
        setError(null);
        try {
            const result = await itemService.list({
                type: 'FOUND',
                status: status || undefined,
                custodyStatus: custodyStatus || undefined,
                assignedTo: onlyAssignedToMe ? 'me' : undefined,
                search: debouncedSearch.trim() || undefined,
                sort: 'newest',
                includeClosed,
                page,
                limit: PAGE_SIZE,
            });
            if (requestRef.current !== requestId) return;
            setItems(result.data);
            setMeta(result.meta);
        } catch (requestError) {
            if (requestRef.current !== requestId) return;
            setItems([]);
            setMeta(EMPTY_META);
            setError(errorMessage(requestError));
        } finally {
            if (requestRef.current === requestId) setLoading(false);
        }
    }, [status, custodyStatus, onlyAssignedToMe, debouncedSearch, includeClosed, page]);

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

    const resetFilters = () => {
        setSearch('');
        setStatus('');
        setCustodyStatus('');
        setOnlyAssignedToMe(false);
        setIncludeClosed(false);
        setPage(1);
    };

    const openCustodyModal = (item: Item) => {
        setCustodyItem(item);
        setFormCustodyStatus(item.custodyStatus);
        setFormCustodyLocation(item.custodyLocation ?? '');
        setFormAssignedTo(item.assignedTo?.id ?? '');
        setFormNote('');
    };

    const closeCustodyModal = () => {
        if (saving) return;
        setCustodyItem(null);
    };

    const openHistory = async (item: Item) => {
        setHistoryItem(item);
        setHistoryEntries([]);
        setHistoryError(null);
        setHistoryLoading(true);
        try {
            setHistoryEntries(await itemService.custodyHistory(item.id));
        } catch (requestError) {
            setHistoryError(errorMessage(requestError));
        } finally {
            setHistoryLoading(false);
        }
    };

    const openQr = async (item: Item) => {
        setQrItem(item);
        setQrData(null);
        setQrError(null);
        setQrLoading(true);
        try {
            setQrData(await itemService.qrCode(item.id));
        } catch (requestError) {
            setQrError(errorMessage(requestError));
        } finally {
            setQrLoading(false);
        }
    };

    const printQr = () => {
        if (!qrData) return;
        const win = window.open('', '_blank', 'width=480,height=680');
        if (!win) {
            toast.error('Allow pop-ups to print the QR code');
            return;
        }
        win.document.write(
            `<html><head><title>${escapeHtml(qrData.reportRef)}</title></head>` +
                '<body style="font-family:system-ui,sans-serif;text-align:center;padding:32px">' +
                `<h2 style="margin:0 0 4px">${escapeHtml(qrData.itemName)}</h2>` +
                `<p style="margin:0 0 20px;color:#475569">${escapeHtml(qrData.reportRef)}</p>` +
                `<img src="${qrData.dataUrl}" alt="QR code" style="width:320px;height:320px" />` +
                `<p style="margin-top:16px;font-family:monospace;font-size:12px">${escapeHtml(qrData.token)}</p>` +
                '</body></html>'
        );
        win.document.close();
        win.focus();
        win.print();
    };

    const submitCustody = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!custodyItem) return;

        setSaving(true);
        try {
            await itemService.updateCustody(custodyItem.id, {
                custodyStatus: formCustodyStatus,
                custodyLocation: formCustodyLocation.trim() || undefined,
                assignedTo: formAssignedTo || undefined,
                note: formNote.trim() || undefined,
            });
            toast.success(`Custody updated for ${custodyItem.reportRef}`);
            setCustodyItem(null);
            await load();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Assigned items"
                description="Track the found items held in custody, record where they are stored and review items that were returned or closed."
                actions={
                    <Link to="/report/found" className={buttonVariants()}>
                        <PackagePlus className="h-4 w-4" />
                        Register item received
                    </Link>
                }
            />

            <Card>
                <CardContent className="space-y-4 p-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="assigned-search">Search</Label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    id="assigned-search"
                                    value={search}
                                    onChange={(event) => {
                                        setSearch(event.target.value);
                                        setPage(1);
                                    }}
                                    placeholder="Search by item name, reference, brand or colour"
                                    className="pl-9"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="assigned-status">Report status</Label>
                            <Select
                                id="assigned-status"
                                value={status}
                                onChange={(event) => {
                                    setStatus(event.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">All active reports</option>
                                {ITEM_STATUS_OPTIONS.map(([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                ))}
                            </Select>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="assigned-custody">Custody status</Label>
                            <Select
                                id="assigned-custody"
                                value={custodyStatus}
                                onChange={(event) => {
                                    setCustodyStatus(event.target.value);
                                    setPage(1);
                                }}
                            >
                                <option value="">Any custody status</option>
                                {CUSTODY_STATUS_OPTIONS.map(([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                ))}
                            </Select>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                        <div className="grid gap-4 sm:grid-cols-2">
                            <Switch
                                checked={onlyAssignedToMe}
                                onChange={(checked) => {
                                    setOnlyAssignedToMe(checked);
                                    setPage(1);
                                }}
                                label="Only items assigned to me"
                            />
                            <Switch
                                checked={includeClosed}
                                onChange={(checked) => {
                                    setIncludeClosed(checked);
                                    setPage(1);
                                }}
                                label="Include closed and withdrawn"
                            />
                        </div>
                        <Button variant="outline" onClick={resetFilters}>
                            <RotateCcw className="h-4 w-4" />
                            Clear filters
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {loading ? (
                <div className="space-y-3">
                    {Array.from({ length: 4 }).map((_, index) => (
                        <Skeleton key={index} className="h-28 w-full" />
                    ))}
                </div>
            ) : error ? (
                <ErrorState
                    title="Unable to load custody items"
                    message={error ?? undefined}
                    onRetry={() => void load()}
                />
            ) : items.length === 0 ? (
                <EmptyState
                    title="No found items match these filters"
                    description="Adjust the filters, or register an item that was handed in at the security office."
                    action={
                        <Button variant="outline" onClick={resetFilters}>
                            Clear filters
                        </Button>
                    }
                />
            ) : (
                <div className="space-y-3">
                    {items.map((item) => (
                        <Card key={item.id}>
                            <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
                                    {item.images?.[0] ? (
                                        <img
                                            src={imageUrl(item.images[0])}
                                            alt={item.itemName}
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                                            No image
                                        </div>
                                    )}
                                </div>

                                <div className="min-w-0 flex-1 space-y-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Link
                                            to={`/items/${item.id}`}
                                            className="text-base font-semibold hover:underline"
                                        >
                                            {item.itemName}
                                        </Link>
                                        <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                            {item.reportRef}
                                        </span>
                                        <CustodyStatusBadge status={item.custodyStatus} />
                                        <ItemStatusBadge status={item.itemStatus} />
                                    </div>
                                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                                        <span className="flex items-center gap-1.5">
                                            <MapPin className="h-3.5 w-3.5" />
                                            {item.custodyLocation || 'No custody location recorded'}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <UserCheck className="h-3.5 w-3.5" />
                                            {item.assignedTo?.fullName ?? 'Unassigned'}
                                        </span>
                                        <span className="flex items-center gap-1.5">
                                            <Calendar className="h-3.5 w-3.5" />
                                            {formatDate(item.eventDate)}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                    <Button variant="ghost" size="sm" onClick={() => void openHistory(item)}>
                                        <History className="h-4 w-4" />
                                        History
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => void openQr(item)}>
                                        <QrCode className="h-4 w-4" />
                                        QR
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={() => openCustodyModal(item)}>
                                        Update custody
                                    </Button>
                                    <Link
                                        to={`/items/${item.id}`}
                                        className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                                    >
                                        View
                                    </Link>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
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
                open={Boolean(custodyItem)}
                onClose={closeCustodyModal}
                title="Update custody"
                description={
                    custodyItem ? `${custodyItem.itemName} (${custodyItem.reportRef})` : undefined
                }
                footer={
                    <>
                        <Button variant="outline" onClick={closeCustodyModal} disabled={saving}>
                            Cancel
                        </Button>
                        <Button type="submit" form="custody-form" isLoading={saving}>
                            Save custody
                        </Button>
                    </>
                }
            >
                <form id="custody-form" className="space-y-4" onSubmit={submitCustody}>
                    <div className="space-y-1.5">
                        <Label htmlFor="custody-status">Custody status</Label>
                        <Select
                            id="custody-status"
                            value={formCustodyStatus}
                            onChange={(event) => setFormCustodyStatus(event.target.value as CustodyStatus)}
                        >
                            {CUSTODY_STATUS_OPTIONS.map(([value, label]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="custody-location">Custody location</Label>
                        <Input
                            id="custody-location"
                            value={formCustodyLocation}
                            onChange={(event) => setFormCustodyLocation(event.target.value)}
                            placeholder="e.g. Security office, locker B4"
                            maxLength={200}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="custody-officer">Assigned officer</Label>
                        {officers.length > 0 ? (
                            <Select
                                id="custody-officer"
                                value={formAssignedTo}
                                onChange={(event) => setFormAssignedTo(event.target.value)}
                            >
                                <option value="">Keep the current assignment</option>
                                {officers.map((officer) => (
                                    <option key={officer.id} value={officer.id}>
                                        {officer.fullName}
                                    </option>
                                ))}
                            </Select>
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {officersError
                                    ? `The officer list is unavailable (${officersError}). The current assignment will be kept.`
                                    : 'No security officers are available to assign. The current assignment will be kept.'}
                            </p>
                        )}
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="custody-note">Custody note (optional)</Label>
                        <Textarea
                            id="custody-note"
                            value={formNote}
                            onChange={(event) => setFormNote(event.target.value)}
                            placeholder="e.g. Verified and stored in locker B4"
                            maxLength={500}
                        />
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(historyItem)}
                onClose={() => setHistoryItem(null)}
                title="Custody history"
                description={
                    historyItem ? `${historyItem.itemName} (${historyItem.reportRef})` : undefined
                }
            >
                {historyLoading ? (
                    <div className="space-y-3">
                        {Array.from({ length: 3 }).map((_, index) => (
                            <Skeleton key={index} className="h-16 w-full" />
                        ))}
                    </div>
                ) : historyError ? (
                    <ErrorState
                        title="Unable to load custody history"
                        message={historyError}
                        onRetry={() => historyItem && void openHistory(historyItem)}
                    />
                ) : historyEntries.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                        No custody changes have been recorded for this item yet.
                    </p>
                ) : (
                    <ol className="ml-2 space-y-5 border-l border-border pl-5">
                        {historyEntries.map((entry, index) => (
                            <li key={entry.id || index} className="relative">
                                <span className="absolute -left-[1.55rem] top-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-sm font-medium">
                                        {CUSTODY_STATUS_LABELS[entry.custodyStatus]}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {formatDate(entry.createdAt)}
                                    </span>
                                </div>
                                {entry.custodyLocation ? (
                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                        Location: {entry.custodyLocation}
                                    </p>
                                ) : null}
                                {entry.assignedToName ? (
                                    <p className="text-xs text-muted-foreground">
                                        Officer: {entry.assignedToName}
                                    </p>
                                ) : null}
                                {entry.note ? <p className="mt-1 text-sm">{entry.note}</p> : null}
                                <p className="mt-1 text-xs text-muted-foreground">
                                    Recorded by {entry.actorName ?? 'system'}
                                </p>
                            </li>
                        ))}
                    </ol>
                )}
            </Modal>

            <Modal
                open={Boolean(qrItem)}
                onClose={() => setQrItem(null)}
                title="Item QR code"
                description={qrItem ? `${qrItem.itemName} (${qrItem.reportRef})` : undefined}
                footer={
                    qrData ? (
                        <>
                            <Button variant="outline" onClick={printQr}>
                                <Printer className="h-4 w-4" />
                                Print
                            </Button>
                            <a
                                className={buttonVariants()}
                                href={qrData.dataUrl}
                                download={`${qrData.reportRef}.png`}
                            >
                                Download PNG
                            </a>
                        </>
                    ) : undefined
                }
            >
                {qrLoading ? (
                    <div className="flex justify-center py-6">
                        <Skeleton className="h-52 w-52" />
                    </div>
                ) : qrError ? (
                    <ErrorState
                        title="Unable to load the QR code"
                        message={qrError}
                        onRetry={() => qrItem && void openQr(qrItem)}
                    />
                ) : qrData ? (
                    <div className="space-y-4 text-center">
                        <img
                            src={qrData.dataUrl}
                            alt={`QR code for ${qrData.reportRef}`}
                            className="mx-auto h-52 w-52 rounded-md border bg-white p-2"
                        />
                        <p className="text-sm text-muted-foreground">
                            Attach this code to the item or its storage tag. Security staff can scan it to
                            open the item record and update custody.
                        </p>
                        <code className="block break-all rounded-md bg-muted px-3 py-2 text-xs">
                            {qrData.token}
                        </code>
                    </div>
                ) : null}
            </Modal>
        </div>
    );
}
