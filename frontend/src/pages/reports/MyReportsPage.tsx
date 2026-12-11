import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { Ban, Eye, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { errorMessage, EMPTY_META, type PaginationMeta } from '@/services/api';
import { itemService, type UpdateItemPayload } from '@/services/item.service';
import { categoryService, locationService } from '@/services/reference.service';
import type { Category, Item, Location } from '@/services/types';
import { CONTACT_PREFERENCE_LABELS, ITEM_CONDITION_LABELS, ITEM_TYPE_LABELS } from '@/utils/constants';
import { formatDate, imageUrl, toDateInput } from '@/utils/format';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Pagination } from '@/components/ui/pagination';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { ItemStatusBadge } from '@/components/items/StatusBadges';

const PAGE_SIZE = 10;
const EDITABLE_STATUSES = ['open', 'matched'];

function localToday(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${now.getFullYear()}-${month}-${day}`;
}

function isFutureDate(value: string): boolean {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return false;
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);
    return date.getTime() > endOfToday.getTime();
}

interface EditItemValues {
    itemName: string;
    category: string;
    description: string;
    color: string;
    brand: string;
    eventDate: string;
    location: string;
    privateDetails: string;
    contactPreference: string;
    itemCondition: string;
    custodyLocation: string;
    handedToSecurity: boolean;
}

function EditItemForm({
    item,
    categories,
    locations,
    onSaved,
    onCancel,
}: {
    item: Item;
    categories: Category[];
    locations: Location[];
    onSaved: (updated: Item) => void;
    onCancel: () => void;
}) {
    const {
        register,
        handleSubmit,
        watch,
        setValue,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<EditItemValues>({
        defaultValues: {
            itemName: item.itemName,
            category: item.category?.id ?? '',
            description: item.description,
            color: item.color,
            brand: item.brand ?? '',
            eventDate: toDateInput(item.eventDate),
            location: item.location?.id ?? '',
            privateDetails: item.privateDetails ?? '',
            contactPreference: item.contactPreference ?? 'in_app',
            itemCondition: item.itemCondition ?? '',
            custodyLocation: item.custodyLocation ?? '',
            handedToSecurity: item.handedToSecurity,
        },
    });

    const handedToSecurity = watch('handedToSecurity');

    const onSubmit = async (values: EditItemValues) => {
        if (isFutureDate(values.eventDate)) {
            setError('eventDate', { message: 'Date cannot be in the future' });
            return;
        }

        const payload: UpdateItemPayload = {
            itemName: values.itemName.trim(),
            category: values.category,
            description: values.description.trim(),
            color: values.color.trim(),
            brand: values.brand.trim(),
            eventDate: values.eventDate,
            location: values.location,
            privateDetails: values.privateDetails.trim(),
        };

        if (item.itemType === 'LOST') {
            payload.contactPreference = values.contactPreference;
        } else {
            payload.itemCondition = values.itemCondition || undefined;
            payload.custodyLocation = values.custodyLocation.trim();
            payload.handedToSecurity = values.handedToSecurity;
        }

        try {
            const updated = await itemService.update(item.id, payload);
            toast.success('Report updated');
            onSaved(updated);
        } catch (error) {
            toast.error(errorMessage(error));
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                    <Label htmlFor="edit-itemName">Item name</Label>
                    <Input
                        id="edit-itemName"
                        {...register('itemName', {
                            required: 'Item name is required',
                            minLength: { value: 2, message: 'Item name must be at least 2 characters' },
                            maxLength: { value: 120, message: 'Item name must be at most 120 characters' },
                        })}
                    />
                    {errors.itemName && <p className="text-sm text-destructive">{errors.itemName.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="edit-category">Category</Label>
                    <Select id="edit-category" {...register('category', { required: 'Select a category' })}>
                        <option value="">Select a category</option>
                        {categories.map((category) => (
                            <option key={category.id} value={category.id}>
                                {category.name}
                            </option>
                        ))}
                    </Select>
                    {errors.category && <p className="text-sm text-destructive">{errors.category.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="edit-color">Colour</Label>
                    <Input
                        id="edit-color"
                        {...register('color', {
                            required: 'Colour is required',
                            maxLength: { value: 40, message: 'Colour must be at most 40 characters' },
                        })}
                    />
                    {errors.color && <p className="text-sm text-destructive">{errors.color.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="edit-brand">Brand</Label>
                    <Input
                        id="edit-brand"
                        {...register('brand', {
                            maxLength: { value: 80, message: 'Brand must be at most 80 characters' },
                        })}
                    />
                    {errors.brand && <p className="text-sm text-destructive">{errors.brand.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="edit-eventDate">
                        {item.itemType === 'LOST' ? 'Date lost' : 'Date found'}
                    </Label>
                    <Input
                        id="edit-eventDate"
                        type="date"
                        max={localToday()}
                        {...register('eventDate', { required: 'Select the date' })}
                    />
                    {errors.eventDate && <p className="text-sm text-destructive">{errors.eventDate.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="edit-location">Location</Label>
                    <Select id="edit-location" {...register('location', { required: 'Select a location' })}>
                        <option value="">Select a location</option>
                        {locations.map((location) => (
                            <option key={location.id} value={location.id}>
                                {location.name}
                            </option>
                        ))}
                    </Select>
                    {errors.location && <p className="text-sm text-destructive">{errors.location.message}</p>}
                </div>
            </div>

            <div className="space-y-1.5">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                    id="edit-description"
                    rows={4}
                    {...register('description', {
                        required: 'Description is required',
                        minLength: { value: 10, message: 'Description must be at least 10 characters' },
                        maxLength: { value: 2000, message: 'Description must be at most 2000 characters' },
                    })}
                />
                {errors.description && <p className="text-sm text-destructive">{errors.description.message}</p>}
            </div>

            <div className="space-y-1.5">
                <Label htmlFor="edit-privateDetails">Private details (hidden from the public)</Label>
                <Textarea
                    id="edit-privateDetails"
                    rows={3}
                    {...register('privateDetails', {
                        maxLength: {
                            value: 1500,
                            message: 'Private details must be at most 1500 characters',
                        },
                    })}
                />
                {errors.privateDetails && (
                    <p className="text-sm text-destructive">{errors.privateDetails.message}</p>
                )}
            </div>

            {item.itemType === 'LOST' ? (
                <div className="space-y-1.5">
                    <Label htmlFor="edit-contactPreference">Contact preference</Label>
                    <Select id="edit-contactPreference" {...register('contactPreference')}>
                        {Object.entries(CONTACT_PREFERENCE_LABELS).map(([value, label]) => (
                            <option key={value} value={value}>
                                {label}
                            </option>
                        ))}
                    </Select>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-itemCondition">Condition</Label>
                            <Select id="edit-itemCondition" {...register('itemCondition')}>
                                <option value="">Not specified</option>
                                {Object.entries(ITEM_CONDITION_LABELS).map(([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                ))}
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-custodyLocation">Custody location</Label>
                            <Input
                                id="edit-custodyLocation"
                                {...register('custodyLocation', {
                                    maxLength: {
                                        value: 200,
                                        message: 'Custody location must be at most 200 characters',
                                    },
                                })}
                            />
                            {errors.custodyLocation && (
                                <p className="text-sm text-destructive">{errors.custodyLocation.message}</p>
                            )}
                        </div>
                    </div>
                    <Switch
                        checked={handedToSecurity}
                        onChange={(value) => setValue('handedToSecurity', value, { shouldDirty: true })}
                        label="Handed to security"
                        description="The item is already with the security office."
                    />
                </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button type="submit" isLoading={isSubmitting}>
                    Save changes
                </Button>
            </div>
        </form>
    );
}

export default function MyReportsPage() {
    const [typeFilter, setTypeFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const [items, setItems] = useState<Item[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [categories, setCategories] = useState<Category[]>([]);
    const [locations, setLocations] = useState<Location[]>([]);
    const [editing, setEditing] = useState<Item | null>(null);
    const [withdrawing, setWithdrawing] = useState<Item | null>(null);
    const [deleting, setDeleting] = useState<Item | null>(null);
    const [actionLoading, setActionLoading] = useState(false);

    useEffect(() => {
        let active = true;
        Promise.all([categoryService.list(), locationService.list()])
            .then(([categoryList, locationList]) => {
                if (!active) return;
                setCategories(categoryList);
                setLocations(locationList);
            })
            .catch(() => {
                if (!active) return;
                setCategories([]);
                setLocations([]);
            });
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        itemService
            .myReports({
                type: typeFilter === 'LOST' || typeFilter === 'FOUND' ? typeFilter : undefined,
                status: statusFilter || undefined,
                page,
                limit: PAGE_SIZE,
            })
            .then((result) => {
                if (!active) return;
                setItems(result.data);
                setMeta(result.meta);
            })
            .catch((requestError: unknown) => {
                if (!active) return;
                setItems([]);
                setMeta(EMPTY_META);
                setError(errorMessage(requestError));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [typeFilter, statusFilter, page, reloadKey]);

    const handleWithdraw = async () => {
        if (!withdrawing) return;
        setActionLoading(true);
        try {
            const updated = await itemService.withdraw(withdrawing.id);
            setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
            setWithdrawing(null);
            toast.success('Report withdrawn');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setActionLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!deleting) return;
        const targetId = deleting.id;
        setActionLoading(true);
        try {
            await itemService.remove(targetId);
            setItems((current) => current.filter((item) => item.id !== targetId));
            setMeta((current) => ({ ...current, total: Math.max(0, current.total - 1) }));
            setDeleting(null);
            if (items.length === 1 && page > 1) setPage((current) => current - 1);
            toast.success('Report deleted');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setActionLoading(false);
        }
    };

    const clearFilters = () => {
        setTypeFilter('');
        setStatusFilter('');
        setPage(1);
    };

    const hasFilters = typeFilter !== '' || statusFilter !== '';

    return (
        <div className="space-y-6">
            <PageHeader
                title="My reports"
                description="Every lost and found item you have reported."
                actions={
                    <>
                        <Link to="/report/lost" className={buttonVariants({ variant: 'outline' })}>
                            <Plus className="h-4 w-4" />
                            Report lost item
                        </Link>
                        <Link to="/report/found" className={buttonVariants()}>
                            <Plus className="h-4 w-4" />
                            Report found item
                        </Link>
                    </>
                }
            />

            <Card>
                <CardContent className="grid gap-4 p-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                        <Label htmlFor="filter-type">Type</Label>
                        <Select
                            id="filter-type"
                            value={typeFilter}
                            onChange={(event) => {
                                setTypeFilter(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">Lost &amp; found</option>
                            <option value="LOST">Lost</option>
                            <option value="FOUND">Found</option>
                        </Select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="filter-status">Status</Label>
                        <Select
                            id="filter-status"
                            value={statusFilter}
                            onChange={(event) => {
                                setStatusFilter(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">Any status</option>
                            <option value="open">Open</option>
                            <option value="matched">Possible match</option>
                            <option value="claim_pending">Claim pending</option>
                            <option value="approved">Claim approved</option>
                            <option value="returned">Returned</option>
                            <option value="closed">Closed</option>
                            <option value="withdrawn">Withdrawn</option>
                        </Select>
                    </div>

                    <div className="flex items-end">
                        <Button
                            variant="outline"
                            className="w-full"
                            onClick={clearFilters}
                            disabled={!hasFilters}
                        >
                            <RotateCcw className="h-4 w-4" />
                            Clear filters
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {loading && <TableSkeleton rows={5} />}

            {!loading && error && (
                <ErrorState
                    title="Could not load your reports"
                    message={error}
                    onRetry={() => setReloadKey((value) => value + 1)}
                />
            )}

            {!loading && !error && items.length === 0 && (
                <EmptyState
                    title={hasFilters ? 'No reports match these filters' : 'You have not reported anything yet'}
                    description={
                        hasFilters
                            ? 'Clear the filters to see all of your reports.'
                            : 'Report a lost item or something you found to start tracking it here.'
                    }
                    action={
                        hasFilters ? (
                            <Button variant="outline" onClick={clearFilters}>
                                Clear filters
                            </Button>
                        ) : (
                            <div className="flex flex-wrap justify-center gap-2">
                                <Link to="/report/lost" className={buttonVariants({ variant: 'outline' })}>
                                    Report lost item
                                </Link>
                                <Link to="/report/found" className={buttonVariants()}>
                                    Report found item
                                </Link>
                            </div>
                        )
                    }
                />
            )}

            {!loading && !error && items.length > 0 && (
                <div className="overflow-x-auto rounded-lg border bg-card">
                    <table className="w-full text-sm">
                        <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3">Item</th>
                                <th className="px-4 py-3">Type</th>
                                <th className="px-4 py-3">Status</th>
                                <th className="px-4 py-3">Date</th>
                                <th className="px-4 py-3">Location</th>
                                <th className="px-4 py-3 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {items.map((item) => {
                                const editable = EDITABLE_STATUSES.includes(item.itemStatus);
                                return (
                                    <tr key={item.id} className="transition-colors hover:bg-muted/30">
                                        <td className="px-4 py-3">
                                            <div className="flex items-center gap-3">
                                                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border bg-muted">
                                                    {item.images?.[0] ? (
                                                        <img
                                                            src={imageUrl(item.images[0])}
                                                            alt={item.itemName}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full items-center justify-center text-[10px] text-muted-foreground">
                                                            No image
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium">{item.itemName}</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {item.reportRef}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">
                                            <Badge tone={item.itemType === 'LOST' ? 'danger' : 'success'}>
                                                {ITEM_TYPE_LABELS[item.itemType]}
                                            </Badge>
                                        </td>
                                        <td className="px-4 py-3">
                                            <ItemStatusBadge status={item.itemStatus} />
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {formatDate(item.eventDate)}
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground">
                                            {item.location?.name ?? item.locationName}
                                        </td>
                                        <td className="px-4 py-3">
                                            <div className="flex justify-end gap-2">
                                                <Link
                                                    to={`/items/${item.id}`}
                                                    className={buttonVariants({ variant: 'outline', size: 'sm' })}
                                                >
                                                    <Eye className="h-4 w-4" />
                                                    View
                                                </Link>
                                                {editable && (
                                                    <>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setEditing(item)}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => setWithdrawing(item)}
                                                        >
                                                            <Ban className="h-4 w-4" />
                                                            Withdraw
                                                        </Button>
                                                    </>
                                                )}
                                                <Button
                                                    variant="destructive"
                                                    size="sm"
                                                    onClick={() => setDeleting(item)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                    Delete
                                                </Button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {!loading && !error && items.length > 0 && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}

            <Modal
                open={editing !== null}
                onClose={() => setEditing(null)}
                title="Edit report"
                description={editing ? `Update the details of report ${editing.reportRef}.` : undefined}
                size="lg"
            >
                {editing && (
                    <EditItemForm
                        item={editing}
                        categories={categories}
                        locations={locations}
                        onCancel={() => setEditing(null)}
                        onSaved={(updated) => {
                            setItems((current) =>
                                current.map((item) => (item.id === updated.id ? updated : item))
                            );
                            setEditing(null);
                        }}
                    />
                )}
            </Modal>

            <ConfirmDialog
                open={withdrawing !== null}
                onClose={() => setWithdrawing(null)}
                onConfirm={handleWithdraw}
                title="Withdraw this report?"
                description={
                    withdrawing
                        ? `Report ${withdrawing.reportRef} will be removed from the public listings and any suggested matches will be deleted.`
                        : undefined
                }
                confirmLabel="Withdraw report"
                variant="destructive"
                isLoading={actionLoading}
            />

            <ConfirmDialog
                open={deleting !== null}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                title="Delete this report?"
                description={
                    deleting
                        ? `Report ${deleting.reportRef} will be permanently deleted. This cannot be undone.`
                        : undefined
                }
                confirmLabel="Delete report"
                variant="destructive"
                isLoading={actionLoading}
            />
        </div>
    );
}
