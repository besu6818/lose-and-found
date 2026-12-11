import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Camera, BadgeCheck, KeyRound, Mail, ShieldCheck, UserCircle } from 'lucide-react';
import { authService } from '@/services/auth.service';
import { errorMessage } from '@/services/api';
import { useAuthContext } from '@/context/AuthContext';
import { PageHeader } from '@/components/shared/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LoadingState } from '@/components/ui/states';
import { ROLE_LABELS } from '@/utils/constants';
import { formatDate, formatDateTime, imageUrl, initials } from '@/utils/format';
import {
    changePasswordSchema,
    profileSchema,
    type ChangePasswordValues,
    type ProfileValues,
} from '@/utils/schemas';

export default function ProfilePage() {
    const { user, refresh } = useAuthContext();
    const [savingProfile, setSavingProfile] = useState(false);
    const [savingPassword, setSavingPassword] = useState(false);
    const [uploadingAvatar, setUploadingAvatar] = useState(false);
    const [savingUniversityId, setSavingUniversityId] = useState(false);
    const [universityId, setUniversityId] = useState('');
    const avatarInputRef = useRef<HTMLInputElement>(null);

    const profileForm = useForm<ProfileValues>({
        resolver: zodResolver(profileSchema),
        defaultValues: { fullName: '', phone: '', organizationId: '' },
    });

    const passwordForm = useForm<ChangePasswordValues>({
        resolver: zodResolver(changePasswordSchema),
        defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
    });

    const {
        register: registerProfile,
        handleSubmit: handleProfileSubmit,
        reset: resetProfile,
        formState: { errors: profileErrors },
    } = profileForm;

    const {
        register: registerPassword,
        handleSubmit: handlePasswordSubmit,
        reset: resetPassword,
        formState: { errors: passwordErrors },
    } = passwordForm;

    useEffect(() => {
        if (!user) return;
        resetProfile({
            fullName: user.fullName,
            phone: user.phone,
            organizationId: user.organizationId ?? '',
        });
        setUniversityId(user.universityId ?? '');
    }, [user, resetProfile]);

    const onUniversityIdSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        const value = universityId.trim().toUpperCase();
        if (value.length < 4) {
            toast.error('Enter your university ID (at least 4 characters)');
            return;
        }
        setSavingUniversityId(true);
        try {
            await authService.submitUniversityId(value);
            await refresh();
            toast.success('University ID submitted for verification');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSavingUniversityId(false);
        }
    };

    const onProfileSubmit = async (values: ProfileValues) => {
        setSavingProfile(true);
        try {
            await authService.updateProfile({
                fullName: values.fullName,
                phone: values.phone,
                organizationId: values.organizationId || undefined,
            });
            await refresh();
            toast.success('Profile updated');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSavingProfile(false);
        }
    };

    const onAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setUploadingAvatar(true);
        try {
            await authService.uploadAvatar(file);
            await refresh();
            toast.success('Profile picture updated');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setUploadingAvatar(false);
        }
    };

    const onPasswordSubmit = async (values: ChangePasswordValues) => {
        setSavingPassword(true);
        try {
            await authService.changePassword(values);
            resetPassword();
            toast.success('Password updated');
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSavingPassword(false);
        }
    };

    if (!user) return <LoadingState label="Loading your profile…" />;

    return (
        <div className="space-y-6">
            <PageHeader
                title="Profile"
                description="Update your personal details and keep your account secure."
            />

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Personal details</CardTitle>
                            <CardDescription>
                                These details are used when you report items and submit claims.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={handleProfileSubmit(onProfileSubmit)}
                                className="space-y-4"
                                noValidate
                            >
                                <div className="space-y-1.5">
                                    <Label htmlFor="fullName">Full name</Label>
                                    <Input
                                        id="fullName"
                                        autoComplete="name"
                                        {...registerProfile('fullName')}
                                    />
                                    {profileErrors.fullName && (
                                        <p className="text-sm text-destructive">
                                            {profileErrors.fullName.message}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="phone">Phone number</Label>
                                        <Input
                                            id="phone"
                                            autoComplete="tel"
                                            placeholder="+1 555 0100"
                                            {...registerProfile('phone')}
                                        />
                                        {profileErrors.phone && (
                                            <p className="text-sm text-destructive">
                                                {profileErrors.phone.message}
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="organizationId">University / organisation ID</Label>
                                        <Input
                                            id="organizationId"
                                            placeholder="Optional"
                                            {...registerProfile('organizationId')}
                                        />
                                        {profileErrors.organizationId && (
                                            <p className="text-sm text-destructive">
                                                {profileErrors.organizationId.message}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <Button type="submit" isLoading={savingProfile}>
                                    Save changes
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <KeyRound className="h-4 w-4 text-primary" />
                                Change password
                            </CardTitle>
                            <CardDescription>
                                Passwords must be at least 8 characters and include a letter and a number.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form
                                onSubmit={handlePasswordSubmit(onPasswordSubmit)}
                                className="space-y-4"
                                noValidate
                            >
                                <div className="space-y-1.5">
                                    <Label htmlFor="currentPassword">Current password</Label>
                                    <Input
                                        id="currentPassword"
                                        type="password"
                                        autoComplete="current-password"
                                        {...registerPassword('currentPassword')}
                                    />
                                    {passwordErrors.currentPassword && (
                                        <p className="text-sm text-destructive">
                                            {passwordErrors.currentPassword.message}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="newPassword">New password</Label>
                                        <Input
                                            id="newPassword"
                                            type="password"
                                            autoComplete="new-password"
                                            {...registerPassword('newPassword')}
                                        />
                                        {passwordErrors.newPassword && (
                                            <p className="text-sm text-destructive">
                                                {passwordErrors.newPassword.message}
                                            </p>
                                        )}
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="confirmPassword">Confirm new password</Label>
                                        <Input
                                            id="confirmPassword"
                                            type="password"
                                            autoComplete="new-password"
                                            {...registerPassword('confirmPassword')}
                                        />
                                        {passwordErrors.confirmPassword && (
                                            <p className="text-sm text-destructive">
                                                {passwordErrors.confirmPassword.message}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <Button type="submit" variant="outline" isLoading={savingPassword}>
                                    Update password
                                </Button>
                            </form>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Camera className="h-4 w-4 text-primary" />
                                Profile picture
                            </CardTitle>
                            <CardDescription>Shown in the header and sidebar on every dashboard.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex items-center gap-4">
                            <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-xl font-bold text-white ring-4 ring-muted">
                                {user.avatarUrl ? (
                                    <img
                                        src={imageUrl(user.avatarUrl)}
                                        alt={user.fullName}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    initials(user.fullName)
                                )}
                            </span>
                            <div className="space-y-2">
                                <input
                                    ref={avatarInputRef}
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={onAvatarChange}
                                />
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    isLoading={uploadingAvatar}
                                    onClick={() => avatarInputRef.current?.click()}
                                >
                                    <Camera className="h-4 w-4" />
                                    {user.avatarUrl ? 'Change photo' : 'Upload photo'}
                                </Button>
                                <p className="text-xs text-muted-foreground">JPG, PNG or WEBP, up to 5 MB.</p>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <BadgeCheck className="h-4 w-4 text-primary" />
                                University ID verification
                            </CardTitle>
                            <CardDescription>
                                Submit your Haramaya University ID so security staff can verify your account.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Status
                                </span>
                                <Badge
                                    tone={
                                        user.verificationStatus === 'verified'
                                            ? 'success'
                                            : user.verificationStatus === 'pending'
                                              ? 'warning'
                                              : user.verificationStatus === 'rejected'
                                                ? 'danger'
                                                : 'neutral'
                                    }
                                >
                                    {(user.verificationStatus ?? 'unverified').replace(/_/g, ' ')}
                                </Badge>
                            </div>

                            {user.verificationStatus === 'rejected' && user.verificationNote && (
                                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                                    {user.verificationNote}
                                </p>
                            )}

                            <form onSubmit={onUniversityIdSubmit} className="space-y-2">
                                <Label htmlFor="universityId">University ID</Label>
                                <Input
                                    id="universityId"
                                    placeholder="e.g. HU/1234/14"
                                    value={universityId}
                                    onChange={(event) => setUniversityId(event.target.value)}
                                    maxLength={30}
                                />
                                <Button type="submit" size="sm" variant="outline" isLoading={savingUniversityId}>
                                    {user.universityId ? 'Resubmit for verification' : 'Submit for verification'}
                                </Button>
                            </form>
                            <p className="text-xs text-muted-foreground">
                                {user.verificationStatus === 'verified'
                                    ? 'Your university ID has been verified.'
                                    : 'Verification is reviewed by administrators.'}
                            </p>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <UserCircle className="h-4 w-4 text-primary" />
                                Account information
                            </CardTitle>
                            <CardDescription>Details managed by your organisation.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Email address
                                </p>
                                <p className="flex items-center gap-2 text-sm">
                                    <Mail className="h-4 w-4 text-muted-foreground" />
                                    {user.email}
                                </p>
                            </div>

                            <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Role
                                </p>
                                <Badge tone="info">
                                    <ShieldCheck className="h-3.5 w-3.5" />
                                    {ROLE_LABELS[user.role]}
                                </Badge>
                            </div>

                            <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Member since
                                </p>
                                <p className="text-sm">{formatDate(user.createdAt)}</p>
                            </div>

                            <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Last login
                                </p>
                                <p className="text-sm">{formatDateTime(user.lastLoginAt)}</p>
                            </div>

                            <div className="space-y-1">
                                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                                    Account status
                                </p>
                                <Badge tone={user.isActive ? 'success' : 'danger'}>
                                    {user.isActive ? 'Active' : 'Inactive'}
                                </Badge>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
