import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Lock, Mail } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuthContext } from '@/context/AuthContext';
import { loginSchema, type LoginValues } from '@/utils/schemas';
import { errorMessage } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const demoAccounts = [
    { labelKey: 'auth.administrator', email: 'admin@lostfound.edu', password: 'Admin@123' },
    { labelKey: 'auth.securityOfficer', email: 'security@lostfound.edu', password: 'Security@123' },
    { labelKey: 'auth.student', email: 'student@lostfound.edu', password: 'Student@123' },
];

export default function LoginPage() {
    const { t } = useTranslation();
    const { login } = useAuthContext();
    const navigate = useNavigate();
    const location = useLocation();
    const [submitting, setSubmitting] = useState(false);

    const {
        register,
        handleSubmit,
        setValue,
        formState: { errors },
    } = useForm<LoginValues>({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: '', password: '' },
    });

    const onSubmit = async (values: LoginValues) => {
        setSubmitting(true);
        try {
            const user = await login(values);
            toast.success(t('auth.welcomeBack', { name: user.fullName }));
            const from = (location.state as { from?: string } | null)?.from;
            navigate(from ?? '/dashboard', { replace: true });
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            <div className="mb-6 text-center">
                <h1 className="text-xl font-semibold">{t('auth.signIn')}</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    {t('auth.signInSubtitle')}
                </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                    <Label htmlFor="email">{t('auth.emailAddress')}</Label>
                    <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input id="email" type="email" autoComplete="email" className="pl-9" {...register('email')} />
                    </div>
                    {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <Label htmlFor="password">{t('auth.password')}</Label>
                        <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                            {t('auth.forgotPassword')}
                        </Link>
                    </div>
                    <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            id="password"
                            type="password"
                            autoComplete="current-password"
                            className="pl-9"
                            {...register('password')}
                        />
                    </div>
                    {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
                </div>

                <Button type="submit" className="w-full" isLoading={submitting}>
                    {t('auth.signIn')}
                </Button>
            </form>

            <div className="mt-6 rounded-lg border bg-muted/40 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('auth.demoAccounts')}</p>
                <div className="mt-2 space-y-1">
                    {demoAccounts.map((account) => (
                        <button
                            key={account.email}
                            type="button"
                            onClick={() => {
                                setValue('email', account.email);
                                setValue('password', account.password);
                            }}
                            className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted"
                        >
                            <span className="font-medium">{t(account.labelKey)}</span>
                            <span className="text-muted-foreground">{account.email}</span>
                        </button>
                    ))}
                </div>
            </div>

            <p className="mt-6 text-center text-sm text-muted-foreground">
                {t('auth.newHere')}{' '}
                <Link to="/register" className="font-medium text-primary hover:underline">
                    {t('auth.createAccount')}
                </Link>
            </p>
        </div>
    );
}
