import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/utils/cn';
import { Card, CardContent } from '@/components/ui/card';

interface StatCardProps {
    label: string;
    value: number | string;
    hint?: string;
    icon?: ReactNode;
    tone?: 'default' | 'success' | 'warning' | 'danger' | 'info';
}

const toneClasses: Record<NonNullable<StatCardProps['tone']>, string> = {
    default: 'bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900',
    success: 'bg-emerald-100 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900',
    warning: 'bg-amber-100 text-amber-700 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900',
    danger: 'bg-red-100 text-red-700 ring-red-200 dark:bg-red-950 dark:text-red-300 dark:ring-red-900',
    info: 'bg-sky-100 text-sky-700 ring-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:ring-sky-900',
};

const barClasses: Record<NonNullable<StatCardProps['tone']>, string> = {
    default: 'from-emerald-400 to-teal-500',
    success: 'from-emerald-400 to-green-500',
    warning: 'from-amber-400 to-orange-500',
    danger: 'from-rose-400 to-red-500',
    info: 'from-sky-400 to-blue-500',
};

export function StatCard({ label, value, hint, icon, tone = 'default' }: StatCardProps) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="h-full"
        >
            <Card className="group relative h-full overflow-hidden transition-shadow hover:shadow-md">
                <span className={cn('absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r', barClasses[tone])} />
                <CardContent className="flex h-full items-start justify-between gap-4 p-5">
                    <div className="min-w-0">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                            {label}
                        </p>
                        <p className="mt-2 text-3xl font-semibold leading-none tracking-tight tabular-nums">
                            {value}
                        </p>
                        {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
                    </div>
                    {icon && (
                        <div className={cn('rounded-xl p-2.5 ring-1 ring-inset', toneClasses[tone])}>{icon}</div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    );
}
