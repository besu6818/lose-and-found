import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';

export default function NotFoundPage() {
    return (
        <div className="mx-auto flex max-w-xl flex-col items-center justify-center px-4 py-24 text-center">
            <p className="text-6xl font-bold text-primary">404</p>
            <h1 className="mt-4 text-2xl font-semibold">Page not found</h1>
            <p className="mt-2 text-sm text-muted-foreground">
                The page you are looking for does not exist or may have been moved.
            </p>
            <div className="mt-6 flex gap-3">
                <Link to="/" className={buttonVariants()}>
                    Back to home
                </Link>
                <Link to="/items" className={buttonVariants({ variant: 'outline' })}>
                    Browse items
                </Link>
            </div>
        </div>
    );
}
