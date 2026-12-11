import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { Button } from './button';
import { cn } from '@/utils/cn';

export function Spinner({ className }: { className?: string }) {
    return <Loader2 className={cn('h-5 w-5 animate-spin text-primary', className)} />;
}

export function LoadingState({ label = 'Loading…' }: { label?: string }) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
            <Spinner className="h-7 w-7" />
            <p className="text-sm">{label}</p>
        </div>
    );
}

export function EmptyState({
    title,
    description,
    action,
    icon,
}: {
    title: string;
    description?: string;
    action?: ReactNode;
    icon?: ReactNode;
}) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-card/60 px-6 py-14 text-center">
            <div className="rounded-full bg-muted p-3 text-muted-foreground">
                {icon ?? <Inbox className="h-6 w-6" />}
            </div>
            <div>
                <h3 className="text-base font-semibold">{title}</h3>
                {description && (
                    <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
                )}
            </div>
            {action}
        </div>
    );
}

export function ErrorState({
    title = 'Something went wrong',
    message,
    onRetry,
}: {
    title?: string;
    message?: string;
    onRetry?: () => void;
}) {
    return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-6 py-12 text-center">
            <AlertTriangle className="h-7 w-7 text-destructive" />
            <div>
                <h3 className="text-base font-semibold">{title}</h3>
                {message && <p className="mt-1 max-w-md text-sm text-muted-foreground">{message}</p>}
            </div>
            {onRetry && (
                <Button variant="outline" size="sm" onClick={onRetry}>
                    <RefreshCw className="h-4 w-4" />
                    Try again
                </Button>
            )}
        </div>
    );
}
