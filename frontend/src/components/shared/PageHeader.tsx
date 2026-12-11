import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

interface PageHeaderProps {
    title: string;
    description?: string;
    actions?: ReactNode;
    className?: string;
}

export function PageHeader({ title, description, actions, className }: PageHeaderProps) {
    return (
        <div className={cn('flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between', className)}>
            <div className="flex items-start gap-3">
                <span className="mt-1.5 hidden h-8 w-1 shrink-0 rounded-full bg-gradient-to-b from-emerald-400 to-teal-500 sm:block" />
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight sm:text-[1.65rem]">{title}</h1>
                    {description && (
                        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
                    )}
                </div>
            </div>
            {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
    );
}
