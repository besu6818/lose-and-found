import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { useAuthContext } from '@/context/AuthContext';
import { registerSchema, type RegisterValues } from '@/utils/schemas';
import { errorMessage } from '@/services/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function RegisterPage() {
    const { register: registerAccount } = useAuthContext();
    const navigate = useNavigate();
    const [submitting, setSubmitting] = useState(false);

    const {
        register,
        handleSubmit,
        formState: { errors },
    } = useForm<RegisterValues>({
        resolver: zodResolver(registerSchema),
        defaultValues: {
            fullName: '',
            email: '',
            phone: '',
            organizationId: '',
            password: '',
            confirmPassword: '',
        },
    });

    const onSubmit = async (values: RegisterValues) => {
        setSubmitting(true);
        try {
            const user = await registerAccount({
                ...values,
                organizationId: values.organizationId || undefined,
            });
            toast.success(`Account created. Welcome, ${user.fullName}`);
            navigate('/dashboard', { replace: true });
        } catch (error) {
            toast.error(errorMessage(error));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div>
            <div className="mb-6 text-center">
                <h1 className="text-xl font-semibold">Create your account</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                    Report items, claim belongings and track your requests.
                </p>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="space-y-1.5">
                    <Label htmlFor="fullName">Full name</Label>
                    <Input id="fullName" autoComplete="name" {...register('fullName')} />
                    {errors.fullName && <p className="text-sm text-destructive">{errors.fullName.message}</p>}
                </div>

                <div className="space-y-1.5">
                    <Label htmlFor="email">Email address</Label>
                    <Input id="email" type="email" autoComplete="email" {...register('email')} />
                    {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="phone">Phone number</Label>
                        <Input id="phone" autoComplete="tel" placeholder="+1 555 0100" {...register('phone')} />
                        {errors.phone && <p className="text-sm text-destructive">{errors.phone.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="organizationId">University / organisation ID</Label>
                        <Input id="organizationId" placeholder="Optional" {...register('organizationId')} />
                        {errors.organizationId && (
                            <p className="text-sm text-destructive">{errors.organizationId.message}</p>
                        )}
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="password">Password</Label>
                        <Input id="password" type="password" autoComplete="new-password" {...register('password')} />
                        {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="confirmPassword">Confirm password</Label>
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
                </div>

                <p className="text-xs text-muted-foreground">
                    Passwords must be at least 8 characters and include a letter and a number.
                </p>

                <Button type="submit" className="w-full" isLoading={submitting}>
                    Create account
                </Button>
            </form>

            <p className="mt-6 text-center text-sm text-muted-foreground">
                Already registered?{' '}
                <Link to="/login" className="font-medium text-primary hover:underline">
                    Sign in
                </Link>
            </p>
        </div>
    );
}
