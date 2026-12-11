import { cn } from '@/utils/cn';

interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label?: string;
    description?: string;
    disabled?: boolean;
}

export function Switch({ checked, onChange, label, description, disabled }: SwitchProps) {
    return (
        <div className="flex items-start justify-between gap-4">
            {(label || description) && (
                <div>
                    {label && <p className="text-sm font-medium">{label}</p>}
                    {description && <p className="text-sm text-muted-foreground">{description}</p>}
                </div>
            )}
            <button
                type="button"
                role="switch"
                aria-checked={checked}
                disabled={disabled}
                onClick={() => onChange(!checked)}
                className={cn(
                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
                    checked ? 'bg-primary' : 'bg-input'
                )}
            >
                <span
                    className={cn(
                        'inline-block h-5 w-5 transform rounded-full bg-background shadow transition-transform',
                        checked ? 'translate-x-5' : 'translate-x-1'
                    )}
                />
            </button>
        </div>
    );
}
