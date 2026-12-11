import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { authService } from '@/services/auth.service';
import { errorMessage } from '@/services/api';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/utils/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ForgotPasswordPage() {
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState<{ message: string; resetUrl?: string } | null>(null);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<ForgotPasswordValues>({
        resolver: zodResolver(forgotPasswordSchema),
        defaultValues: { email: '' },
    });

    const onSubmit = async (values: ForgotPasswordValues) => {
        setSubmitting(true);
        try {
            const response = await authService.forgotPassword(values.email);
            setResult(response);
            toast.success('Reset instructions prepared');
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            <div className="mb-6 text-center">
                <h1 className="text-xl font-semibold">Forgot your password?</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Enter your email and we will create a password reset link.
                </p>
            </div>

            {result ? (
                <div className="space-y-4">
                    <div className="rounded-lg border bg-muted/40 p-4 text-sm">{result.message}</div>
                    {result.resetUrl && (
                        <div className="space-y-1.5">
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                Reset link (email delivery is not configured)
                            </p>
                            <Link to={result.resetUrl} className="block break-all text-sm text-primary hover:underline">
                                {result.resetUrl}
                            </Link>
                        </div>
                    )}
                    <Link to="/login" className="block">
                        <Button variant="outline" className="w-full">
                            Back to sign in
                        </Button>
                    </Link>
                </div>
            ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                    <div className="space-y-1.5">
                        <Label htmlFor="email">Email address</Label>
                        <Input id="email" type="email" autoComplete="email" {...register('email')} />
                        {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
                    </div>
                    <Button type="submit" className="w-full" isLoading={submitting}>
                        Send reset link
                    </Button>
                    <p className="text-center text-sm text-muted-foreground">
                        Remembered it?{' '}
                        <Link to="/login" className="font-medium text-primary hover:underline">
                            Sign in
                        </Link>
                    </p>
                </form>
            )}
        </div>
    );
}
