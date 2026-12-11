import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import {
    ArrowLeft,
    Calendar,
    CheckCircle2,
    Lock,
    MapPin,
    Package,
    ShieldCheck,
    Tag,
    User,
} from 'lucide-react';
import { ApiRequestError, errorMessage } from '@/services/api';
import { itemService, type UpdateItemPayload } from '@/services/item.service';
import { claimService } from '@/services/claim.service';
import { categoryService, locationService } from '@/services/reference.service';
import type { Category, Claim, Item, Location } from '@/services/types';
import { useAuthContext } from '@/context/AuthContext';
import { claimSchema, type ClaimValues } from '@/utils/schemas';
import { CONTACT_PREFERENCE_LABELS, ITEM_CONDITION_LABELS, MAX_IMAGES } from '@/utils/constants';
import { formatDate, formatDateTime, imageUrl, toDateInput } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Modal } from '@/components/ui/modal';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { ErrorState } from '@/components/ui/states';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ImageUploader } from '@/components/shared/ImageUploader';
import { ClaimStatusBadge, CustodyStatusBadge, ItemStatusBadge } from '@/components/items/StatusBadges';

const EDITABLE_STATUSES = ['open', 'matched'];
const CLAIMABLE_STATUSES = ['open', 'matched'];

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

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-1 border-b border-border/60 py-2.5 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className="text-sm font-medium">{children}</span>
        </div>
    );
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

function ClaimForm({
    itemId,
    onSubmitted,
    onCancel,
}: {
    itemId: string;
    onSubmitted: (claim: Claim) => void;
    onCancel: () => void;
}) {
    const [files, setFiles] = useState<File[]>([]);
    const {
        register,
        handleSubmit,
        setError,
        formState: { errors, isSubmitting },
    } = useForm<ClaimValues>({
        resolver: zodResolver(claimSchema),
        defaultValues: {
            explanation: '',
            purchaseDate: '',
            privateDetails: '',
            additionalInfo: '',
        },
    });

    const onSubmit = async (values: ClaimValues) => {
        if (values.purchaseDate && isFutureDate(values.purchaseDate)) {
            setError('purchaseDate', { message: 'Purchase date cannot be in the future' });
            return;
        }
        try {
            const claim = await claimService.create(
                {
                    item: itemId,
                    explanation: values.explanation,
                    privateDetails: values.privateDetails,
                    purchaseDate: values.purchaseDate || undefined,
                    additionalInfo: values.additionalInfo || undefined,
                },
                files
            );
            toast.success('Ownership claim submitted');
            onSubmitted(claim);
        } catch (error) {
            toast.error(errorMessage(error));
        }
    };

    return (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
                <Label htmlFor="claim-explanation">How do you know this item is yours?</Label>
                <Textarea
                    id="claim-explanation"
                    rows={4}
                    placeholder="Describe when and where you lost it and what makes it identifiable."
                    {...register('explanation')}
                />
                {errors.explanation && (
                    <p className="text-sm text-destructive">{errors.explanation.message}</p>
                )}
            </div>

            <div className="space-y-1.5">
                <Label htmlFor="claim-purchaseDate">Purchase date (optional)</Label>
                <Input id="claim-purchaseDate" type="date" max={localToday()} {...register('purchaseDate')} />
                {errors.purchaseDate && (
                    <p className="text-sm text-destructive">{errors.purchaseDate.message}</p>
                )}
            </div>

            <div className="space-y-1.5">
                <Label htmlFor="claim-privateDetails">Private identifying details</Label>
                <Textarea
                    id="claim-privateDetails"
                    rows={3}
                    placeholder="Serial number, contents, markings — only staff can read this."
                    {...register('privateDetails')}
                />
                {errors.privateDetails && (
                    <p className="text-sm text-destructive">{errors.privateDetails.message}</p>
                )}
            </div>

            <div className="space-y-1.5">
                <Label htmlFor="claim-additionalInfo">Additional information (optional)</Label>
                <Textarea id="claim-additionalInfo" rows={2} {...register('additionalInfo')} />
                {errors.additionalInfo && (
                    <p className="text-sm text-destructive">{errors.additionalInfo.message}</p>
                )}
            </div>

            <ImageUploader
                value={files}
                onChange={setFiles}
                max={MAX_IMAGES}
                label="Supporting evidence"
                helper="Upload receipts, previous photos or any proof of ownership."
            />

            <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
                    Cancel
                </Button>
                <Button type="submit" isLoading={isSubmitting}>
                    Submit claim
                </Button>
            </div>
        </form>
    );
}

export default function ItemDetailPage() {
    const { id } = useParams<{ id: string }>();
    const { user } = useAuthContext();
    const location = useLocation();

    const [item, setItem] = useState<Item | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [requiresAuth, setRequiresAuth] = useState(false);
    const [reloadKey, setReloadKey] = useState(0);
    const [activeImage, setActiveImage] = useState(0);
    const [existingClaim, setExistingClaim] = useState<Claim | null>(null);
    const [submittedClaim, setSubmittedClaim] = useState<Claim | null>(null);
    const [claimOpen, setClaimOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [withdrawOpen, setWithdrawOpen] = useState(false);
    const [withdrawing, setWithdrawing] = useState(false);
    const [categories, setCategories] = useState<Category[]>([]);
    const [locations, setLocations] = useState<Location[]>([]);

    useEffect(() => {
        if (!id) return;
        let active = true;
        setLoading(true);
        setError(null);
        setRequiresAuth(false);
        itemService
            .detail(id)
            .then((result) => {
                if (!active) return;
                setItem(result);
                setActiveImage(0);
            })
            .catch((requestError: unknown) => {
                if (!active) return;
                setItem(null);
                if (requestError instanceof ApiRequestError && requestError.status === 401) {
                    setRequiresAuth(true);
                } else {
                    setError(errorMessage(requestError));
                }
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [id, reloadKey]);

    useEffect(() => {
        if (!user) {
            setCategories([]);
            setLocations([]);
            return;
        }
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
    }, [user]);

    useEffect(() => {
        if (!user || !item || item.itemType !== 'FOUND' || item.isOwner) {
            setExistingClaim(null);
            return;
        }
        let active = true;
        claimService
            .myClaims({ limit: 50 })
            .then((result) => {
                if (!active) return;
                setExistingClaim(result.data.find((claim) => claim.item.id === item.id) ?? null);
            })
            .catch(() => {
                if (active) setExistingClaim(null);
            });
        return () => {
            active = false;
        };
    }, [user, item]);

    const handleWithdraw = async () => {
        if (!item) return;
        setWithdrawing(true);
        try {
            const updated = await itemService.withdraw(item.id);
            setItem(updated);
            setWithdrawOpen(false);
            toast.success('Report withdrawn');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setWithdrawing(false);
        }
    };

    if (loading) {
        return (
            <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                <Skeleton className="h-4 w-32" />
                <div className="mt-6 grid gap-6 lg:grid-cols-12">
                    <div className="space-y-4 lg:col-span-7">
                        <Skeleton className="h-[360px] w-full" />
                        <div className="flex gap-3">
                            {Array.from({ length: 4 }).map((_, index) => (
                                <Skeleton key={index} className="h-20 w-20" />
                            ))}
                        </div>
                    </div>
                    <div className="space-y-4 lg:col-span-5">
                        <Skeleton className="h-64 w-full" />
                        <Skeleton className="h-40 w-full" />
                    </div>
                </div>
            </div>
        );
    }

    if (requiresAuth) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
                <Card>
                    <CardContent className="flex flex-col items-center gap-4 py-14 text-center">
                        <div className="rounded-full bg-muted p-3 text-muted-foreground">
                            <Lock className="h-6 w-6" />
                        </div>
                        <div>
                            <h1 className="text-lg font-semibold">Sign in to view this report</h1>
                            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                                Lost item reports are only visible to signed-in members. Sign in to see the
                                full report and its details.
                            </p>
                        </div>
                        <div className="flex flex-wrap justify-center gap-3">
                            <Link to="/login" state={{ from: location.pathname }} className={buttonVariants()}>
                                Sign in
                            </Link>
                            <Link to="/items" className={buttonVariants({ variant: 'outline' })}>
                                Browse items
                            </Link>
                        </div>
                    </CardContent>
                </Card>
            </div>
        );
    }

    if (error || !item) {
        return (
            <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
                <ErrorState
                    title="Could not load this report"
                    message={error ?? 'The report could not be found.'}
                    onRetry={() => setReloadKey((value) => value + 1)}
                />
                <div className="mt-4 text-center">
                    <Link to="/items" className={buttonVariants({ variant: 'outline' })}>
                        Back to browse
                    </Link>
                </div>
            </div>
        );
    }

    const images = item.images ?? [];
    const cover = images[activeImage] ?? images[0];
    const isEditable = EDITABLE_STATUSES.includes(item.itemStatus);
    const canClaim =
        Boolean(user) &&
        !item.isOwner &&
        item.itemType === 'FOUND' &&
        CLAIMABLE_STATUSES.includes(item.itemStatus);
    const showClaimButton = canClaim && (!existingClaim || existingClaim.status === 'rejected');

    return (
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
            <Link
                to="/items"
                className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to browse
            </Link>

            <div className="mt-6 grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                    <div className="overflow-hidden rounded-lg border bg-muted">
                        {cover ? (
                            <img
                                src={imageUrl(cover)}
                                alt={item.itemName}
                                className="h-[360px] w-full object-cover"
                            />
                        ) : (
                            <div className="flex h-[360px] items-center justify-center text-sm text-muted-foreground">
                                No images provided
                            </div>
                        )}
                    </div>

                    {images.length > 1 && (
                        <div className="flex flex-wrap gap-3">
                            {images.map((image, index) => (
                                <button
                                    key={image}
                                    type="button"
                                    onClick={() => setActiveImage(index)}
                                    className={cn(
                                        'h-20 w-20 overflow-hidden rounded-md border transition-opacity',
                                        index === activeImage
                                            ? 'ring-2 ring-primary'
                                            : 'opacity-70 hover:opacity-100'
                                    )}
                                    aria-label={`Show image ${index + 1}`}
                                >
                                    <img
                                        src={imageUrl(image)}
                                        alt={`${item.itemName} ${index + 1}`}
                                        className="h-full w-full object-cover"
                                    />
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <div className="space-y-4 lg:col-span-5">
                    <Card>
                        <CardHeader className="space-y-3">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge tone={item.itemType === 'LOST' ? 'danger' : 'success'}>
                                    {item.itemType === 'LOST' ? 'Lost' : 'Found'}
                                </Badge>
                                <ItemStatusBadge status={item.itemStatus} />
                                {item.itemType === 'FOUND' && (
                                    <CustodyStatusBadge status={item.custodyStatus} />
                                )}
                            </div>
                            <CardTitle className="text-2xl">{item.itemName}</CardTitle>
                            <p className="text-sm text-muted-foreground">Reference {item.reportRef}</p>
                        </CardHeader>

                        <CardContent className="space-y-4">
                            <p className="whitespace-pre-line text-sm leading-relaxed">{item.description}</p>

                            {user &&
                            (user.role === 'admin' || user.role === 'security') &&
                            item.ai &&
                            item.ai.tags.length > 0 ? (
                                <div className="rounded-lg border bg-muted/40 p-3">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                        AI image analysis
                                    </p>
                                    <div className="mt-2 flex flex-wrap gap-1.5">
                                        {item.ai.tags.map((tag) => (
                                            <Badge key={tag}>{tag}</Badge>
                                        ))}
                                        {item.ai.colors.slice(0, 3).map((color) => (
                                            <Badge key={color.hex}>
                                                <span
                                                    className="h-2 w-2 rounded-full border"
                                                    style={{ backgroundColor: color.hex }}
                                                />
                                                {color.name}
                                            </Badge>
                                        ))}
                                    </div>
                                    {item.ai.caption ? (
                                        <p className="mt-2 text-xs text-muted-foreground">{item.ai.caption}</p>
                                    ) : null}
                                </div>
                            ) : null}

                            <div className="border-t pt-2">
                                <DetailRow label="Category">
                                    <span className="inline-flex items-center gap-1.5">
                                        <Tag className="h-3.5 w-3.5 text-muted-foreground" />
                                        {item.category?.name ?? 'Uncategorised'}
                                    </span>
                                </DetailRow>
                                <DetailRow label="Colour">{item.color}</DetailRow>
                                {item.brand && <DetailRow label="Brand">{item.brand}</DetailRow>}
                                <DetailRow label="Location">
                                    <span className="inline-flex items-center gap-1.5">
                                        <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                                        {item.location?.name ?? item.locationName}
                                    </span>
                                </DetailRow>
                                <DetailRow
                                    label={item.itemType === 'LOST' ? 'Date lost' : 'Date found'}
                                >
                                    <span className="inline-flex items-center gap-1.5">
                                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                                        {formatDate(item.eventDate)}
                                    </span>
                                </DetailRow>
                                {item.itemType === 'FOUND' && (
                                    <>
                                        <DetailRow label="Condition">
                                            {item.itemCondition
                                                ? ITEM_CONDITION_LABELS[item.itemCondition]
                                                : 'Not specified'}
                                        </DetailRow>
                                        <DetailRow label="Custody">
                                            <CustodyStatusBadge status={item.custodyStatus} />
                                        </DetailRow>
                                        <DetailRow label="Custody location">
                                            {item.custodyLocation ?? 'Not specified'}
                                        </DetailRow>
                                        <DetailRow label="Handed to security">
                                            {item.handedToSecurity ? 'Yes' : 'No'}
                                        </DetailRow>
                                    </>
                                )}
                                {item.reportedBy?.fullName && (
                                    <DetailRow label="Reported by">
                                        <span className="inline-flex items-center gap-1.5">
                                            <User className="h-3.5 w-3.5 text-muted-foreground" />
                                            {item.reportedBy.fullName}
                                        </span>
                                    </DetailRow>
                                )}
                                <DetailRow label="Reported on">{formatDateTime(item.createdAt)}</DetailRow>
                            </div>
                        </CardContent>
                    </Card>

                    {item.privateDetails && (
                        <Card className="border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/40">
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Lock className="h-4 w-4" />
                                    Private details — visible only to you and staff
                                </CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="whitespace-pre-line text-sm">{item.privateDetails}</p>
                            </CardContent>
                        </Card>
                    )}

                    {item.isOwner && (
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <Package className="h-4 w-4" />
                                    Manage your report
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {isEditable ? (
                                    <div className="flex flex-wrap gap-2">
                                        <Button variant="outline" onClick={() => setEditOpen(true)}>
                                            Edit report
                                        </Button>
                                        <Button variant="destructive" onClick={() => setWithdrawOpen(true)}>
                                            Withdraw report
                                        </Button>
                                    </div>
                                ) : (
                                    <p className="text-sm text-muted-foreground">
                                        This report is no longer editable because it is already{' '}
                                        {item.itemStatus.replace(/_/g, ' ')}.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {item.itemType === 'FOUND' && !item.isOwner && (
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <ShieldCheck className="h-4 w-4" />
                                    Ownership claim
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {submittedClaim && (
                                    <div className="flex items-start gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-900 dark:bg-emerald-950">
                                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                                        <div className="space-y-1 text-sm">
                                            <p className="font-medium">
                                                Claim submitted — reference {submittedClaim.claimRef}
                                            </p>
                                            <p className="text-muted-foreground">
                                                The security office will review your claim and notify you.
                                            </p>
                                            <Link
                                                to="/my-claims"
                                                className="font-medium text-primary hover:underline"
                                            >
                                                View my claims →
                                            </Link>
                                        </div>
                                    </div>
                                )}

                                {existingClaim && (
                                    <div className="space-y-2 rounded-lg border bg-muted/40 p-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <p className="text-sm font-medium">
                                                Your claim {existingClaim.claimRef}
                                            </p>
                                            <ClaimStatusBadge status={existingClaim.status} />
                                        </div>
                                        <p className="text-sm text-muted-foreground">
                                            Submitted {formatDateTime(existingClaim.submittedAt)}
                                        </p>
                                        <Link
                                            to="/my-claims"
                                            className="text-sm font-medium text-primary hover:underline"
                                        >
                                            View my claims →
                                        </Link>
                                    </div>
                                )}

                                {showClaimButton && (
                                    <div className="space-y-3">
                                        <p className="text-sm text-muted-foreground">
                                            Is this your item? Submit an ownership claim with proof and the
                                            security office will verify it.
                                        </p>
                                        <Button onClick={() => setClaimOpen(true)}>Submit ownership claim</Button>
                                    </div>
                                )}

                                {!user && (
                                    <p className="text-sm text-muted-foreground">
                                        <Link to="/login" className="font-medium text-primary hover:underline">
                                            Sign in
                                        </Link>{' '}
                                        to submit an ownership claim for this item.
                                    </p>
                                )}

                                {user && !canClaim && !existingClaim && (
                                    <p className="text-sm text-muted-foreground">
                                        This item is no longer open for claims.
                                    </p>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>

            <Modal
                open={editOpen}
                onClose={() => setEditOpen(false)}
                title="Edit report"
                description={`Update the details of report ${item.reportRef}.`}
                size="lg"
            >
                <EditItemForm
                    item={item}
                    categories={categories}
                    locations={locations}
                    onCancel={() => setEditOpen(false)}
                    onSaved={(updated) => {
                        setItem(updated);
                        setEditOpen(false);
                    }}
                />
            </Modal>

            <Modal
                open={claimOpen}
                onClose={() => setClaimOpen(false)}
                title="Submit an ownership claim"
                description={`Claim ${item.itemName} (${item.reportRef}). Staff will review your evidence.`}
                size="lg"
            >
                <ClaimForm
                    itemId={item.id}
                    onCancel={() => setClaimOpen(false)}
                    onSubmitted={(claim) => {
                        setSubmittedClaim(claim);
                        setExistingClaim(claim);
                        setClaimOpen(false);
                        setReloadKey((value) => value + 1);
                    }}
                />
            </Modal>

            <ConfirmDialog
                open={withdrawOpen}
                onClose={() => setWithdrawOpen(false)}
                onConfirm={handleWithdraw}
                title="Withdraw this report?"
                description={`Report ${item.reportRef} will be removed from the public listings and any suggested matches will be deleted. You can report the item again later.`}
                confirmLabel="Withdraw report"
                variant="destructive"
                isLoading={withdrawing}
            />
        </div>
    );
}
