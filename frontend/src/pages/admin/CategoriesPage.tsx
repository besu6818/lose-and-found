import { useEffect, useMemo, useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react';
import { categoryService } from '@/services/reference.service';
import { errorMessage } from '@/services/api';
import type { Category } from '@/services/types';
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
import { categorySchema, type CategoryValues } from '@/utils/schemas';

type CategoryInput = z.input<typeof categorySchema>;

export default function CategoriesPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [refreshToken, setRefreshToken] = useState(0);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState<Category | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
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
    } = useForm<CategoryInput, unknown, CategoryValues>({
        resolver: zodResolver(categorySchema),
        defaultValues: { name: '', description: '', icon: '', isActive: true },
    });

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        categoryService
            .list(true)
            .then((result) => {
                if (active) setCategories(result);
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
        if (!term) return categories;
        return categories.filter((category) =>
            [category.name, category.slug, category.description ?? ''].some((value) =>
                value.toLowerCase().includes(term)
            )
        );
    }, [categories, debouncedSearch]);

    const retry = () => setRefreshToken((value) => value + 1);

    const openCreate = () => {
        setEditing(null);
        reset({ name: '', description: '', icon: '', isActive: true });
        setModalOpen(true);
    };

    const openEdit = (category: Category) => {
        setEditing(category);
        reset({
            name: category.name,
            description: category.description ?? '',
            icon: category.icon ?? '',
            isActive: category.isActive,
        });
        setModalOpen(true);
    };

    const onSubmit = async (values: CategoryValues) => {
        setSubmitting(true);
        try {
            const payload = {
                name: values.name,
                description: values.description || undefined,
                icon: values.icon || undefined,
                isActive: values.isActive,
            };
            if (editing) {
                await categoryService.update(editing.id, payload);
                toast.success('Category updated');
            } else {
                await categoryService.create(payload);
                toast.success('Category created');
            }
            setModalOpen(false);
            retry();
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleActive = async (category: Category) => {
        setTogglingId(category.id);
        try {
            await categoryService.update(category.id, { isActive: !category.isActive });
            toast.success(category.isActive ? 'Category deactivated' : 'Category activated');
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
            await categoryService.remove(deleteTarget.id);
            toast.success('Category deleted');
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
                title="Categories"
                description="Manage the categories members use when reporting items."
                actions={
                    <>
                        <Button variant="outline" onClick={retry}>
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                        </Button>
                        <Button onClick={openCreate}>
                            <Plus className="h-4 w-4" />
                            Add category
                        </Button>
                    </>
                }
            />

            <Card>
                <CardContent className="p-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="category-search">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="category-search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Name, slug or description"
                                className="pl-9"
                            />
                        </div>
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState title="Unable to load categories" message={error} onRetry={retry} />
            ) : loading && categories.length === 0 ? (
                <TableSkeleton rows={6} />
            ) : visible.length === 0 ? (
                <EmptyState
                    title={categories.length === 0 ? 'No categories yet' : 'No categories match your search'}
                    description={
                        categories.length === 0
                            ? 'Create the first category so members can classify their reports.'
                            : 'Try a different search term.'
                    }
                    action={
                        categories.length === 0 ? (
                            <Button onClick={openCreate}>
                                <Plus className="h-4 w-4" />
                                Add category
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
                                        <th className="px-4 py-3 font-semibold">Slug</th>
                                        <th className="px-4 py-3 font-semibold">Description</th>
                                        <th className="px-4 py-3 font-semibold">Icon</th>
                                        <th className="px-4 py-3 font-semibold">Active</th>
                                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {visible.map((category) => (
                                        <tr key={category.id}>
                                            <td className="px-4 py-3 font-medium">{category.name}</td>
                                            <td className="px-4 py-3 text-muted-foreground">{category.slug}</td>
                                            <td className="max-w-sm px-4 py-3 text-muted-foreground">
                                                {category.description || '—'}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {category.icon || '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <Switch
                                                        checked={category.isActive}
                                                        onChange={() => void handleToggleActive(category)}
                                                        disabled={togglingId === category.id}
                                                    />
                                                    <Badge tone={category.isActive ? 'success' : 'neutral'}>
                                                        {category.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        title="Edit category"
                                                        aria-label="Edit category"
                                                        onClick={() => openEdit(category)}
                                                    >
                                                        <Pencil className="h-4 w-4" />
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        className="text-destructive"
                                                        title="Delete category"
                                                        aria-label="Delete category"
                                                        onClick={() => setDeleteTarget(category)}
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
                title={editing ? 'Edit category' : 'Add category'}
                description={
                    editing
                        ? 'The slug is regenerated from the name when the name changes.'
                        : 'The slug is generated from the name.'
                }
                footer={
                    <>
                        <Button variant="outline" onClick={() => setModalOpen(false)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button type="submit" form="category-form" isLoading={submitting}>
                            {editing ? 'Save changes' : 'Create category'}
                        </Button>
                    </>
                }
            >
                <form id="category-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                        <Label htmlFor="category-name">Name</Label>
                        <Input id="category-name" {...register('name')} />
                        {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="category-icon">Icon</Label>
                        <Input id="category-icon" placeholder="Smartphone" {...register('icon')} />
                        {errors.icon && <p className="text-sm text-destructive">{errors.icon.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="category-description">Description</Label>
                        <Textarea id="category-description" {...register('description')} />
                        {errors.description && (
                            <p className="text-sm text-destructive">{errors.description.message}</p>
                        )}
                    </div>
                    <Switch
                        checked={Boolean(watch('isActive'))}
                        onChange={(checked) => setValue('isActive', checked)}
                        label="Active"
                        description="Inactive categories are hidden from the reporting forms."
                    />
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => void handleDelete()}
                title="Delete category"
                description={
                    deleteTarget
                        ? `Delete ${deleteTarget.name}? Categories already used by items cannot be deleted.`
                        : ''
                }
                confirmLabel="Delete"
                variant="destructive"
                isLoading={submitting}
            />
        </div>
    );
}
