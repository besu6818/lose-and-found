import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { authService } from '@/services/auth.service';
import { errorMessage } from '@/services/api';
import { resetPasswordSchema, type ResetPasswordValues } from '@/utils/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function ResetPasswordPage() {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);
    const token = searchParams.get('token') ?? '';

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<ResetPasswordValues>({
        resolver: zodResolver(resetPasswordSchema),
        defaultValues: { password: '', confirmPassword: '' },
    });

    const onSubmit = async (values: ResetPasswordValues) => {
        setSubmitting(true);
        try {
            await authService.resetPassword({ token, ...values });
            toast.success('Password updated. You can sign in now.');
            navigate('/login', { replace: true });
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setSubmitting(false);
        }
    };

    if (!token) {
        return (
            <div className="space-y-4 text-center">
                <h1 className="text-xl font-semibold">Reset link is invalid</h1>
                <p className="text-sm text-muted-foreground">
                    The reset link is missing its token. Request a new link to continue.
                </p>
                <Link to="/forgot-password">
                    <Button variant="outline" className="w-full">
                        Request a new link
                    </Button>
                </Link>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6 text-center">
                <h1 className="text-xl font-semibold">Choose a new password</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Enter and confirm your new password below.
                </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                    <Label htmlFor="password">New password</Label>
                    <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
                    {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">Confirm new password</Label>
                    <Input
                        id="confirmPassword"
                        type="password"
                        autoComplete="new-password"
                        {...register('confirmPassword')}
                    />
                    {errors.confirmPassword && (
                        <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
                    )}
                </div>
                <Button type="submit" className="w-full" isLoading={submitting}>
                    Update password
                </Button>
            </form>
        </div>
    );
}
