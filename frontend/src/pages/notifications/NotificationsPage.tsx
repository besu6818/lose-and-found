import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import { notificationService } from '@/services/notification.service';
import { EMPTY_META, errorMessage, type PaginationMeta } from '@/services/api';
import type { Notification } from '@/services/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Pagination } from '@/components/ui/pagination';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { cn } from '@/utils/cn';
import { formatDateTime, humanise, relativeTime } from '@/utils/format';

const PAGE_SIZE = 15;

export default function NotificationsPage() {
    const navigate = useNavigate();
    const [unreadOnly, setUnreadOnly] = useState(false);
    const [page, setPage] = useState(1);
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [markingId, setMarkingId] = useState<string | null>(null);
    const [markingAll, setMarkingAll] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const result = await notificationService.list({ unreadOnly, page, limit: PAGE_SIZE });
            setNotifications(result.data);
            setMeta(result.meta);
        } catch (requestError) {
            setError(errorMessage(requestError));
        } finally {
            setLoading(false);
        }
    }, [unreadOnly, page]);

    useEffect(() => {
        void load();
    }, [load]);

    const handleMarkRead = async (id: string) => {
        setMarkingId(id);
        try {
            await notificationService.markRead(id);
            toast.success('Notification marked as read');
            await load();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setMarkingId(null);
        }
    };

    const handleMarkAllRead = async () => {
        setMarkingAll(true);
        try {
            await notificationService.markAllRead();
            toast.success('All notifications marked as read');
            await load();
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setMarkingAll(false);
        }
    };

    const unreadCount = meta.unreadCount ?? 0;

    return (
        <div className="space-y-6">
            <PageHeader
                title="Notifications"
                description="Updates about your reports, matches, claims and collections."
                actions={
                    <Button
                        variant="outline"
                        onClick={() => void handleMarkAllRead()}
                        isLoading={markingAll}
                        disabled={unreadCount === 0}
                    >
                        <CheckCheck className="h-4 w-4" />
                        Mark all as read
                    </Button>
                }
            />

            <Card>
                <CardContent className="p-4">
                    <Switch
                        checked={unreadOnly}
                        onChange={(checked) => {
                            setUnreadOnly(checked);
                            setPage(1);
                        }}
                        label="Unread only"
                        description={`${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`}
                    />
                </CardContent>
            </Card>

            {loading && (
                <div className="space-y-3">
                    {Array.from({ length: 5 }).map((_, index) => (
                        <Skeleton key={index} className="h-24 w-full" />
                    ))}
                </div>
            )}

            {!loading && error && (
                <ErrorState
                    title="Unable to load notifications"
                    message={error}
                    onRetry={() => void load()}
                />
            )}

            {!loading && !error && notifications.length === 0 && (
                <EmptyState
                    title={unreadOnly ? 'No unread notifications' : 'No notifications yet'}
                    description={
                        unreadOnly
                            ? 'You are all caught up.'
                            : 'Updates about your reports, matches and claims will appear here.'
                    }
                    icon={<Bell className="h-6 w-6" />}
                    action={
                        unreadOnly ? (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setUnreadOnly(false);
                                    setPage(1);
                                }}
                            >
                                Show all notifications
                            </Button>
                        ) : undefined
                    }
                />
            )}

            {!loading && !error && notifications.length > 0 && (
                <>
                    <Card>
                        <CardContent className="divide-y p-0">
                            {notifications.map((notification) => (
                                <div
                                    key={notification.id}
                                    className={cn(
                                        'flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between',
                                        !notification.isRead && 'bg-primary/5'
                                    )}
                                >
                                    <div className="min-w-0 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {!notification.isRead && (
                                                <span
                                                    className="h-2 w-2 rounded-full bg-primary"
                                                    aria-label="Unread"
                                                />
                                            )}
                                            <p
                                                className={cn(
                                                    'text-sm',
                                                    notification.isRead ? 'font-medium' : 'font-semibold'
                                                )}
                                            >
                                                {notification.title}
                                            </p>
                                            <Badge tone="neutral">{humanise(notification.type)}</Badge>
                                        </div>
                                        <p className="text-sm text-muted-foreground">{notification.message}</p>
                                        <p
                                            className="text-xs text-muted-foreground"
                                            title={formatDateTime(notification.createdAt)}
                                        >
                                            {relativeTime(notification.createdAt)} ·{' '}
                                            {formatDateTime(notification.createdAt)}
                                        </p>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
                                        {notification.link && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() => {
                                                    if (notification.link) navigate(notification.link);
                                                }}
                                            >
                                                <ExternalLink className="h-4 w-4" />
                                                Open
                                            </Button>
                                        )}
                                        {!notification.isRead && (
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                isLoading={markingId === notification.id}
                                                onClick={() => void handleMarkRead(notification.id)}
                                            >
                                                Mark as read
                                            </Button>
                                        )}
                                    </div>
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
        </div>
    );
}
