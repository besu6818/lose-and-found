import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { locationService } from '@/services/reference.service';
import { errorMessage } from '@/services/api';
import type { Location } from '@/services/types';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Switch } from '@/components/ui/switch';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Textarea } from '@/components/ui/textarea';
import { useDebounce } from '@/hooks/useDebounce';
import { locationSchema, type LocationValues } from '@/utils/schemas';

type LocationInput = z.input<typeof locationSchema>;

export default function LocationsPage() {
    const [locations, setLocations] = useState<Location[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [refreshToken, setRefreshToken] = useState(0);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<Location | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Location | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const debouncedSearch = useDebounce(search);

    const {
        register,
        handleSubmit,
        reset,
        watch,
        setValue,
        formState: { errors },
    } = useForm<LocationInput, unknown, LocationValues>({
        resolver: zodResolver(locationSchema),
        defaultValues: { name: '', code: '', building: '', description: '', isActive: true },
    });

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        locationService
            .list(true)
            .then((result) => {
                if (active) setLocations(result);
            })
            .catch((err: unknown) => {
                if (active) setError(errorMessage(err));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [refreshToken]);

    const visible = useMemo(() => {
        const term = debouncedSearch.trim().toLowerCase();
        if (!term) return locations;
        return locations.filter((location) =>
            [location.name, location.code ?? '', location.building ?? '', location.description ?? ''].some(
                (value) => value.toLowerCase().includes(term)
            )
        );
    }, [locations, debouncedSearch]);

    const retry = () => setRefreshToken((value) => value + 1);

    const openCreate = () => {
        setEditing(null);
        reset({ name: '', code: '', building: '', description: '', isActive: true });
        setModalOpen(true);
    };

    const openEdit = (location: Location) => {
        setEditing(location);
        reset({
            name: location.name,
            code: location.code ?? '',
            building: location.building ?? '',
            description: location.description ?? '',
            isActive: location.isActive,
        });
        setModalOpen(true);
    };

    const onSubmit = async (values: LocationValues) => {
        setSubmitting(true);
        try {
            const payload = {
                name: values.name,
                code: values.code || undefined,
                building: values.building || undefined,
                description: values.description || undefined,
                isActive: values.isActive,
            };
            if (editing) {
                await locationService.update(editing.id, payload);
                toast.success('Location updated');
            } else {
                await locationService.create(payload);
                toast.success('Location created');
            }
            setModalOpen(false);
            retry();
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleActive = async (location: Location) => {
        setTogglingId(location.id);
        try {
            await locationService.update(location.id, { isActive: !location.isActive });
            toast.success(location.isActive ? 'Location deactivated' : 'Location activated');
            retry();
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setTogglingId(null);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setSubmitting(true);
        try {
            await locationService.remove(deleteTarget.id);
            toast.success('Location deleted');
            setDeleteTarget(null);
            retry();
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Locations"
                description="Manage the places members can select when reporting an item."
                actions={
                    <>
                        <Button variant="outline" onClick={retry}>
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                        </Button>
                        <Button onClick={openCreate}>
                            <Plus className="h-4 w-4" />
                            Add location
                        </Button>
                    </>
                }
            />

            <Card>
                <CardContent className="p-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="location-search">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="location-search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Name, code, building or description"
                                className="pl-9"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState title="Unable to load locations" message={error} onRetry={retry} />
            ) : loading && locations.length === 0 ? (
                <TableSkeleton rows={6} />
            ) : visible.length === 0 ? (
                <EmptyState
                    title={locations.length === 0 ? 'No locations yet' : 'No locations match your search'}
                    description={
                        locations.length === 0
                            ? 'Create the first location so members can describe where an item was lost or found.'
                            : 'Try a different search term.'
                    }
                    action={
                        locations.length === 0 ? (
                            <Button onClick={openCreate}>
                                <Plus className="h-4 w-4" />
                                Add location
                            </Button>
                        ) : (
                            <Button variant="outline" onClick={() => setSearch('')}>
                                Clear search
                            </Button>
                        )
                    }
                />
            ) : (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[820px] text-sm">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="px-4 py-3 font-semibold">Name</th>
                                        <th className="px-4 py-3 font-semibold">Code</th>
                                        <th className="px-4 py-3 font-semibold">Building</th>
                                        <th className="px-4 py-3 font-semibold">Description</th>
                                        <th className="px-4 py-3 font-semibold">Active</th>
                                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {visible.map((location) => (
                                        <tr key={location.id}>
                                            <td className="px-4 py-3 font-medium">{location.name}</td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {location.code || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {location.building || '—'}
                                            </td>
                                            <td className="max-w-sm px-4 py-3 text-muted-foreground">
                                                {location.description || '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <Switch
                                                        checked={location.isActive}
                                                        onChange={() => void handleToggleActive(location)}
                                                        disabled={togglingId === location.id}
                                                    />
                                                    <Badge tone={location.isActive ? 'success' : 'neutral'}>
                                                        {location.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        title="Edit location"
                                                        aria-label="Edit location"
                                                        onClick={() => openEdit(location)}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        className="text-destructive"
                                                        title="Delete location"
                                                        aria-label="Delete location"
                                                        onClick={() => setDeleteTarget(location)}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editing ? 'Edit location' : 'Add location'}
                description="Location names must be unique."
                footer={
                    <>
                        <Button variant="outline" onClick={() => setModalOpen(false)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button type="submit" form="location-form" isLoading={submitting}>
                            {editing ? 'Save changes' : 'Create location'}
                        </Button>
                    </>
                }
            >
                <form id="location-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                        <Label htmlFor="location-name">Name</Label>
                        <Input id="location-name" {...register('name')} />
                        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="location-code">Code</Label>
                            <Input id="location-code" placeholder="LIB" {...register('code')} />
                            {errors.code && <p className="text-sm text-destructive">{errors.code.message}</p>}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="location-building">Building</Label>
                            <Input id="location-building" {...register('building')} />
                            {errors.building && (
                                <p className="text-sm text-destructive">{errors.building.message}</p>
                            )}
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="location-description">Description</Label>
                        <Textarea id="location-description" {...register('description')} />
                        {errors.description && (
                            <p className="text-sm text-destructive">{errors.description.message}</p>
                        )}
                    </div>
                    <Switch
                        checked={Boolean(watch('isActive'))}
                        onChange={(checked) => setValue('isActive', checked)}
                        label="Active"
                        description="Inactive locations are hidden from the reporting forms."
                    />
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => void handleDelete()}
                title="Delete location"
                description={
                    deleteTarget
                        ? `Delete ${deleteTarget.name}? Locations already used by items cannot be deleted.`
                        : ''
                }
                confirmLabel="Delete"
                variant="destructive"
                isLoading={submitting}
            />
        </div>
    );
}
