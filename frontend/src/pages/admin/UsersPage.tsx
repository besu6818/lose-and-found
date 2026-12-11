import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Pencil, RefreshCw, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { User, UserRole } from '@/services/types';
import { useAuthContext } from '@/context/AuthContext';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { ROLE_LABELS } from '@/utils/constants';
import { formatDate } from '@/utils/format';
import { profileSchema } from '@/utils/schemas';

const PAGE_LIMIT = 15;
const roleOptions: UserRole[] = ['user', 'security', 'admin'];

const editUserSchema = profileSchema.pick({ fullName: true, phone: true });
type EditUserValues = z.infer<typeof editUserSchema>;

export default function UsersPage() {
    const { user: currentUser } = useAuthContext();
    const [users, setUsers] = useState<User[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [role, setRole] = useState('');
    const [page, setPage] = useState(1);
    const [refreshToken, setRefreshToken] = useState(0);
    const [pendingId, setPendingId] = useState<string | null>(null);
    const [editing, setEditing] = useState<User | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const debouncedSearch = useDebounce(search);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors },
    } = useForm<EditUserValues>({
        resolver: zodResolver(editUserSchema),
        defaultValues: { fullName: '', phone: '' },
    });

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .listUsers({ role, search: debouncedSearch.trim(), page, limit: PAGE_LIMIT })
            .then((result) => {
                if (!active) return;
                setUsers(result.data);
                setMeta(result.meta);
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
    }, [role, debouncedSearch, page, refreshToken]);

    const replaceUser = (updated: User) => {
        setUsers((current) => current.map((entry) => (entry.id === updated.id ? { ...entry, ...updated } : entry)));
    };

    const openEdit = (target: User) => {
        setEditing(target);
        reset({ fullName: target.fullName, phone: target.phone });
    };

    const handleRoleChange = async (target: User, nextRole: UserRole) => {
        if (nextRole === target.role) return;
        setPendingId(target.id);
        try {
            const updated = await adminService.updateUser(target.id, { role: nextRole });
            replaceUser(updated);
            toast.success(`${updated.fullName} is now ${ROLE_LABELS[updated.role]}`);
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setPendingId(null);
        }
    };

    const handleToggleActive = async (target: User) => {
        setPendingId(target.id);
        try {
            const updated = await adminService.updateUser(target.id, { isActive: !target.isActive });
            replaceUser(updated);
            toast.success(updated.isActive ? 'Account activated' : 'Account deactivated');
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setPendingId(null);
        }
    };

    const onEditSubmit = async (values: EditUserValues) => {
        if (!editing) return;
        setSubmitting(true);
        try {
            const updated = await adminService.updateUser(editing.id, {
                fullName: values.fullName,
                phone: values.phone,
            });
            replaceUser(updated);
            toast.success('User details updated');
            setEditing(null);
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const retry = () => setRefreshToken((value) => value + 1);

    return (
        <div className="space-y-6">
            <PageHeader
                title="User management"
                description="Review accounts, change roles and control access."
                actions={
                    <Button variant="outline" onClick={retry}>
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <Card>
                <CardContent className="grid gap-4 p-4 sm:grid-cols-[1fr_220px]">
                    <div className="space-y-1.5">
                        <Label htmlFor="user-search">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="user-search"
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                }}
                                placeholder="Name, email, phone or organisation ID"
                                className="pl-9"
                            />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="user-role">Role</Label>
                        <Select
                            id="user-role"
                            value={role}
                            onChange={(event) => {
                                setRole(event.target.value);
                                setPage(1);
                            }}
                        >
                            <option value="">All roles</option>
                            {roleOptions.map((option) => (
                                <option key={option} value={option}>
                                    {ROLE_LABELS[option]}
                                </option>
                            ))}
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {error ? (
                <ErrorState title="Unable to load users" message={error} onRetry={retry} />
            ) : loading && users.length === 0 ? (
                <TableSkeleton rows={6} />
            ) : users.length === 0 ? (
                <EmptyState
                    title="No users found"
                    description="No account matches the current search and role filter."
                    action={
                        <Button
                            variant="outline"
                            onClick={() => {
                                setSearch('');
                                setRole('');
                                setPage(1);
                            }}
                        >
                            Clear filters
                        </Button>
                    }
                />
            ) : (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[960px] text-sm">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="px-4 py-3 font-semibold">Name</th>
                                        <th className="px-4 py-3 font-semibold">Email</th>
                                        <th className="px-4 py-3 font-semibold">Phone</th>
                                        <th className="px-4 py-3 font-semibold">Organisation ID</th>
                                        <th className="px-4 py-3 font-semibold">Role</th>
                                        <th className="px-4 py-3 font-semibold">Status</th>
                                        <th className="px-4 py-3 font-semibold">Created</th>
                                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {users.map((entry) => {
                                        const isSelf = entry.id === currentUser?.id;
                                        const busy = pendingId === entry.id;
                                        return (
                                            <tr key={entry.id}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium">{entry.fullName}</span>
                                                        {isSelf && <Badge tone="info">You</Badge>}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">{entry.email}</td>
                                                <td className="px-4 py-3 text-muted-foreground">{entry.phone}</td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {entry.organizationId || '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Select
                                                        value={entry.role}
                                                        disabled={isSelf || busy}
                                                        title={
                                                            isSelf
                                                                ? 'You cannot change your own role'
                                                                : 'Change role'
                                                        }
                                                        onChange={(event) =>
                                                            void handleRoleChange(
                                                                entry,
                                                                event.target.value as UserRole
                                                            )
                                                        }
                                                        className="w-44"
                                                    >
                                                        {roleOptions.map((option) => (
                                                            <option key={option} value={option}>
                                                                {ROLE_LABELS[option]}
                                                            </option>
                                                        ))}
                                                    </Select>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge tone={entry.isActive ? 'success' : 'neutral'}>
                                                        {entry.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {formatDate(entry.createdAt)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => openEdit(entry)}
                                                            disabled={busy}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            variant={entry.isActive ? 'outline' : 'default'}
                                                            size="sm"
                                                            onClick={() => void handleToggleActive(entry)}
                                                            disabled={isSelf || busy}
                                                            isLoading={busy}
                                                            title={
                                                                isSelf
                                                                    ? 'You cannot deactivate your own account'
                                                                    : undefined
                                                            }
                                                        >
                                                            {entry.isActive ? 'Deactivate' : 'Activate'}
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
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}

            <Modal
                open={Boolean(editing)}
                onClose={() => setEditing(null)}
                title="Edit user"
                description={editing ? `${editing.fullName} · ${editing.email}` : undefined}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setEditing(null)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button type="submit" form="edit-user-form" isLoading={submitting}>
                            Save changes
                        </Button>
                    </>
                }
            >
                <form
                    id="edit-user-form"
                    onSubmit={handleSubmit(onEditSubmit)}
                    className="space-y-4"
                    noValidate
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="edit-full-name">Full name</Label>
                        <Input id="edit-full-name" autoComplete="name" {...register('fullName')} />
                        {errors.fullName && (
                            <p className="text-sm text-destructive">{errors.fullName.message}</p>
                        )}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="edit-phone">Phone number</Label>
                        <Input id="edit-phone" autoComplete="tel" {...register('phone')} />
                        {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
                    </div>
                </form>
            </Modal>
        </div>
    );
}
