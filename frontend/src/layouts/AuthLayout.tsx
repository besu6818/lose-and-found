import { Link, Outlet } from 'react-router-dom';
import { PackageCheck } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

export function AuthLayout() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-muted/40 px-4 py-10">
            <Link to="/" className="mb-6 flex items-center gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                    <PackageCheck className="h-5 w-5" />
                </div>
                <span className="text-base font-semibold">Lost &amp; Found</span>
            </Link>
            <Card className="w-full max-w-md">
                <CardContent className="p-6 sm:p-8">
                    <Outlet />
                </CardContent>
            </Card>
            <p className="mt-6 text-xs text-muted-foreground">
                Secure access · Lost and Found Management System
            </p>
        </div>
    );
}
