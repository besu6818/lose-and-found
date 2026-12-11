import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { z } from 'zod';
import { ExternalLink, Megaphone, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { adminService } from '@/services/admin.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { Notification } from '@/services/types';
import { ROLE_LABELS } from '@/utils/constants';
import { formatDateTime, humanise, relativeTime } from '@/utils/format';
import { broadcastSchema, type BroadcastValues } from '@/utils/schemas';
import { useDebounce } from '@/hooks/useDebounce';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Pagination } from '@/components/ui/pagination';
import { Select } from '@/components/ui/select';
import { TableSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';

const PAGE_LIMIT = 20;

type BroadcastInput = z.input<typeof broadcastSchema>;

function roleLabel(role?: string): string {
    if (!role) return '—';
    return (ROLE_LABELS as Record<string, string>)[role] ?? humanise(role);
}

export default function NotificationsPage() {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [page, setPage] = useState(1);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadToken, setReloadToken] = useState(0);

    const debouncedSearch = useDebounce(search, 400);

    const {
        register,
        handleSubmit,
        reset,
        formState: { errors, isSubmitting },
    } = useForm<BroadcastInput, unknown, BroadcastValues>({
        resolver: zodResolver(broadcastSchema),
        defaultValues: { title: '', message: '', role: 'all' },
    });

    useEffect(() => {
        setPage(1);
    }, [debouncedSearch]);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        adminService
            .listNotifications({
                search: debouncedSearch.trim() || undefined,
                page,
                limit: PAGE_LIMIT,
            })
            .then((result) => {
                if (!active) return;
                setNotifications(result.data);
                setMeta(result.meta);
            })
            .catch((err: unknown) => {
                if (!active) return;
                setError(errorMessage(err));
                setNotifications([]);
                setMeta(EMPTY_META);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [debouncedSearch, page, reloadToken]);

    const sendBroadcast = async (values: BroadcastValues) => {
        try {
            const recipients = await adminService.broadcast({
                title: values.title,
                message: values.message,
                role: values.role,
            });
            toast.success(
                `Notification sent to ${recipients} recipient${recipients === 1 ? '' : 's'}`
            );
            reset({ title: '', message: '', role: values.role });
            setPage(1);
            setReloadToken((value) => value + 1);
        } catch (err) {
            toast.error(errorMessage(err));
        }
    };

    const filtersActive = search !== '';

    return (
        <div className="space-y-6">
            <PageHeader
                title="Notification management"
                description="Broadcast announcements and review every notification sent to users."
                actions={
                    <Button variant="outline" onClick={() => setReloadToken((value) => value + 1)}>
                        <RefreshCw className="h-4 w-4" />
                        Refresh
                    </Button>
                }
            />

            <Card>
                <CardHeader>
                    <CardTitle>Broadcast announcement</CardTitle>
                    <CardDescription>
                        Send an in-app notification to every active account in the selected role.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSubmit(sendBroadcast)} className="space-y-4" noValidate>
                        <div className="grid gap-4 sm:grid-cols-3">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="broadcast-title">Title</Label>
                                <Input
                                    id="broadcast-title"
                                    placeholder="Security office closing early"
                                    {...register('title')}
                                />
                                {errors.title && (
                                    <p className="text-sm text-destructive">{errors.title.message}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="broadcast-role">Audience</Label>
                                <Select id="broadcast-role" {...register('role')}>
                                    <option value="all">Everyone</option>
                                    <option value="user">{ROLE_LABELS.user}</option>
                                    <option value="security">{ROLE_LABELS.security}</option>
                                    <option value="admin">{ROLE_LABELS.admin}</option>
                                </Select>
                                {errors.role && (
                                    <p className="text-sm text-destructive">{errors.role.message}</p>
                                )}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="broadcast-message">Message</Label>
                            <Textarea
                                id="broadcast-message"
                                placeholder="Write the announcement shown in the notification feed"
                                {...register('message')}
                            />
                            {errors.message && (
                                <p className="text-sm text-destructive">{errors.message.message}</p>
                            )}
                        </div>

                        <div className="flex justify-end">
                            <Button type="submit" isLoading={isSubmitting}>
                                <Megaphone className="h-4 w-4" />
                                Send broadcast
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>

            <Card>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
                    <div className="flex-1 space-y-1.5">
                        <Label htmlFor="notification-search">Search</Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                id="notification-search"
                                value={search}
                                onChange={(event) => setSearch(event.target.value)}
                                placeholder="Search notification titles and messages"
                                className="pl-9"
                            />
                        </div>
                    </div>
                    <Button
                        variant="outline"
                        onClick={() => {
                            setSearch('');
                            setPage(1);
                        }}
                        disabled={!filtersActive}
                    >
                        <RotateCcw className="h-4 w-4" />
                        Clear search
                    </Button>
                </CardContent>
            </Card>

            {loading && (
                <Card>
                    <CardContent className="p-4">
                        <TableSkeleton rows={8} />
                    </CardContent>
                </Card>
            )}

            {!loading && error && (
                <ErrorState
                    title="Could not load notifications"
                    message={error}
                    onRetry={() => setReloadToken((value) => value + 1)}
                />
            )}

            {!loading && !error && notifications.length === 0 && (
                <EmptyState
                    title="No notifications found"
                    description={
                        filtersActive
                            ? 'No notifications match your search.'
                            : 'No notifications have been sent yet.'
                    }
                    action={
                        filtersActive ? (
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    setPage(1);
                                }}
                            >
                                Clear search
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {!loading && !error && notifications.length > 0 && (
                <Card>
                    <CardContent className="p-0">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                                    <tr>
                                        <th className="px-4 py-3 font-medium">Recipient</th>
                                        <th className="px-4 py-3 font-medium">Notification</th>
                                        <th className="px-4 py-3 font-medium">Type</th>
                                        <th className="px-4 py-3 font-medium">State</th>
                                        <th className="px-4 py-3 font-medium">Sent</th>
                                        <th className="px-4 py-3 text-right font-medium">Link</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {notifications.map((notification) => (
                                        <tr key={notification.id} className="hover:bg-muted/30">
                                            <td className="px-4 py-3">
                                                <p className="font-medium">
                                                    {notification.user?.fullName ?? 'Unknown recipient'}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {notification.user?.email ?? '—'}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    {roleLabel(notification.user?.role)}
                                                </p>
                                            </td>
                                            <td className="max-w-sm px-4 py-3">
                                                <p className="font-medium">{notification.title}</p>
                                                <p className="line-clamp-2 text-xs text-muted-foreground">
                                                    {notification.message}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge tone="info">{humanise(notification.type)}</Badge>
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge tone={notification.isRead ? 'success' : 'warning'}>
                                                    {notification.isRead ? 'Read' : 'Unread'}
                                                </Badge>
                                                {notification.readAt && (
                                                    <p className="mt-1 text-xs text-muted-foreground">
                                                        {formatDateTime(notification.readAt)}
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                <p>{formatDateTime(notification.createdAt)}</p>
                                                <p className="text-xs text-muted-foreground">
                                                    {relativeTime(notification.createdAt)}
                                                </p>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                {notification.link ? (
                                                    <Link
                                                        to={notification.link}
                                                        className="inline-flex items-center gap-1 text-primary hover:underline"
                                                    >
                                                        Open
                                                        <ExternalLink className="h-3.5 w-3.5" />
                                                    </Link>
                                                ) : (
                                                    <span className="text-muted-foreground">—</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            )}

            {!loading && !error && notifications.length > 0 && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}
        </div>
    );
}
