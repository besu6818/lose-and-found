import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Pencil, Plus, RefreshCw } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { errorMessage } from '@/services/api';
import type { User } from '@/services/types';
import { useAuthContext } from '@/context/AuthContext';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { formatDateTime } from '@/utils/format';
import { profileSchema, staffSchema, type StaffValues } from '@/utils/schemas';

const editOfficerSchema = profileSchema.pick({ fullName: true, phone: true });
type EditOfficerValues = z.infer<typeof editOfficerSchema>;

export default function SecurityOfficersPage() {
    const { user: currentUser } = useAuthContext();
    const [officers, setOfficers] = useState<User[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [refreshToken, setRefreshToken] = useState(0);
    const [createOpen, setCreateOpen] = useState(false);
    const [editing, setEditing] = useState<User | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [pendingId, setPendingId] = useState<string | null>(null);

    const createForm = useForm<StaffValues>({
        resolver: zodResolver(staffSchema),
        defaultValues: {
            fullName: '',
            email: '',
            phone: '',
            organizationId: '',
            role: 'security',
            password: '',
        },
    });

    const editForm = useForm<EditOfficerValues>({
        resolver: zodResolver(editOfficerSchema),
        defaultValues: { fullName: '', phone: '' },
    });

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .listOfficers()
            .then((result) => {
                if (active) setOfficers(result);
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

    const retry = () => setRefreshToken((value) => value + 1);

    const openCreate = () => {
        createForm.reset({
            fullName: '',
            email: '',
            phone: '',
            organizationId: '',
            role: 'security',
            password: '',
        });
        setCreateOpen(true);
    };

    const openEdit = (officer: User) => {
        setEditing(officer);
        editForm.reset({ fullName: officer.fullName, phone: officer.phone });
    };

    const onCreateSubmit = async (values: StaffValues) => {
        setSubmitting(true);
        try {
            const created = await adminService.createStaff({
                fullName: values.fullName,
                email: values.email,
                phone: values.phone,
                organizationId: values.organizationId || undefined,
                role: 'security',
                password: values.password,
            });
            toast.success(`Security officer ${created.fullName} created`);
            setCreateOpen(false);
            retry();
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const onEditSubmit = async (values: EditOfficerValues) => {
        if (!editing) return;
        setSubmitting(true);
        try {
            const updated = await adminService.updateUser(editing.id, {
                fullName: values.fullName,
                phone: values.phone,
            });
            setOfficers((current) =>
                current.map((entry) => (entry.id === updated.id ? { ...entry, ...updated } : entry))
            );
            toast.success('Officer details updated');
            setEditing(null);
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleActive = async (officer: User) => {
        setPendingId(officer.id);
        try {
            const updated = await adminService.updateUser(officer.id, { isActive: !officer.isActive });
            setOfficers((current) =>
                current.map((entry) => (entry.id === updated.id ? { ...entry, ...updated } : entry))
            );
            toast.success(updated.isActive ? 'Officer activated' : 'Officer deactivated');
        } catch (err) {
            toast.error(errorMessage(err));
        } finally {
            setPendingId(null);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Security officers"
                description="Create officer accounts and control who can handle items, claims and returns."
                actions={
                    <>
                        <Button variant="outline" onClick={retry}>
                            <RefreshCw className="h-4 w-4" />
                            Refresh
                        </Button>
                        <Button onClick={openCreate}>
                            <Plus className="h-4 w-4" />
                            Add security officer
                        </Button>
                    </>
                }
            />

            {error ? (
                <ErrorState title="Unable to load security officers" message={error} onRetry={retry} />
            ) : loading && officers.length === 0 ? (
                <TableSkeleton rows={6} />
            ) : officers.length === 0 ? (
                <EmptyState
                    title="No security officers yet"
                    description="Create an officer account so items can be assigned and claims reviewed."
                    action={
                        <Button onClick={openCreate}>
                            <Plus className="h-4 w-4" />
                            Add security officer
                        </Button>
                    }
                />
            ) : (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[900px] text-sm">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                        <th className="px-4 py-3 font-semibold">Name</th>
                                        <th className="px-4 py-3 font-semibold">Email</th>
                                        <th className="px-4 py-3 font-semibold">Phone</th>
                                        <th className="px-4 py-3 font-semibold">Organisation ID</th>
                                        <th className="px-4 py-3 font-semibold">Status</th>
                                        <th className="px-4 py-3 font-semibold">Last login</th>
                                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {officers.map((officer) => {
                                        const isSelf = officer.id === currentUser?.id;
                                        const busy = pendingId === officer.id;
                                        return (
                                            <tr key={officer.id}>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium">{officer.fullName}</span>
                                                        {isSelf && <Badge tone="info">You</Badge>}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">{officer.email}</td>
                                                <td className="px-4 py-3 text-muted-foreground">{officer.phone}</td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {officer.organizationId || '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <Badge tone={officer.isActive ? 'success' : 'neutral'}>
                                                        {officer.isActive ? 'Active' : 'Inactive'}
                                                    </Badge>
                                                </td>
                                                <td className="px-4 py-3 text-muted-foreground">
                                                    {formatDateTime(officer.lastLoginAt)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center justify-end gap-2">
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => openEdit(officer)}
                                                            disabled={busy}
                                                        >
                                                            <Pencil className="h-4 w-4" />
                                                            Edit
                                                        </Button>
                                                        <Button
                                                            variant={officer.isActive ? 'outline' : 'default'}
                                                            size="sm"
                                                            onClick={() => void handleToggleActive(officer)}
                                                            disabled={isSelf || busy}
                                                            isLoading={busy}
                                                            title={
                                                                isSelf
                                                                    ? 'You cannot deactivate your own account'
                                                                    : undefined
                                                            }
                                                        >
                                                            {officer.isActive ? 'Deactivate' : 'Activate'}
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

            <Modal
                open={createOpen}
                onClose={() => setCreateOpen(false)}
                title="Add security officer"
                description="The account is created with the security officer role."
                footer={
                    <>
                        <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button type="submit" form="create-officer-form" isLoading={submitting}>
                            Create officer
                        </Button>
                    </>
                }
            >
                <form
                    id="create-officer-form"
                    onSubmit={createForm.handleSubmit(onCreateSubmit)}
                    className="space-y-4"
                    noValidate
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="officer-full-name">Full name</Label>
                        <Input id="officer-full-name" autoComplete="name" {...createForm.register('fullName')} />
                        {createForm.formState.errors.fullName && (
                            <p className="text-sm text-destructive">
                                {createForm.formState.errors.fullName.message}
                            </p>
                        )}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="officer-email">Email address</Label>
                        <Input
                            id="officer-email"
                            type="email"
                            autoComplete="email"
                            {...createForm.register('email')}
                        />
                        {createForm.formState.errors.email && (
                            <p className="text-sm text-destructive">
                                {createForm.formState.errors.email.message}
                            </p>
                        )}
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="officer-phone">Phone number</Label>
                            <Input id="officer-phone" autoComplete="tel" {...createForm.register('phone')} />
                            {createForm.formState.errors.phone && (
                                <p className="text-sm text-destructive">
                                    {createForm.formState.errors.phone.message}
                                </p>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="officer-organisation">University / organisation ID</Label>
                            <Input
                                id="officer-organisation"
                                placeholder="Optional"
                                {...createForm.register('organizationId')}
                            />
                            {createForm.formState.errors.organizationId && (
                                <p className="text-sm text-destructive">
                                    {createForm.formState.errors.organizationId.message}
                                </p>
                            )}
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="officer-password">Temporary password</Label>
                        <Input
                            id="officer-password"
                            type="password"
                            autoComplete="new-password"
                            {...createForm.register('password')}
                        />
                        {createForm.formState.errors.password && (
                            <p className="text-sm text-destructive">
                                {createForm.formState.errors.password.message}
                            </p>
                        )}
                        <p className="text-xs text-muted-foreground">
                            At least 8 characters with a letter and a number.
                        </p>
                    </div>
                </form>
            </Modal>

            <Modal
                open={Boolean(editing)}
                onClose={() => setEditing(null)}
                title="Edit security officer"
                description={editing ? `${editing.fullName} · ${editing.email}` : undefined}
                footer={
                    <>
                        <Button variant="outline" onClick={() => setEditing(null)} disabled={submitting}>
                            Cancel
                        </Button>
                        <Button type="submit" form="edit-officer-form" isLoading={submitting}>
                            Save changes
                        </Button>
                    </>
                }
            >
                <form
                    id="edit-officer-form"
                    onSubmit={editForm.handleSubmit(onEditSubmit)}
                    className="space-y-4"
                    noValidate
                >
                    <div className="space-y-1.5">
                        <Label htmlFor="edit-officer-name">Full name</Label>
                        <Input id="edit-officer-name" autoComplete="name" {...editForm.register('fullName')} />
                        {editForm.formState.errors.fullName && (
                            <p className="text-sm text-destructive">
                                {editForm.formState.errors.fullName.message}
                            </p>
                        )}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="edit-officer-phone">Phone number</Label>
                        <Input id="edit-officer-phone" autoComplete="tel" {...editForm.register('phone')} />
                        {editForm.formState.errors.phone && (
                            <p className="text-sm text-destructive">
                                {editForm.formState.errors.phone.message}
                            </p>
                        )}
                    </div>
                </form>
            </Modal>
        </div>
    );
}
