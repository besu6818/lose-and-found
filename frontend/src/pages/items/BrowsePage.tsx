import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { errorMessage, EMPTY_META, type PaginationMeta } from '@/services/api';
import { itemService, type ItemQuery } from '@/services/item.service';
import { categoryService, locationService } from '@/services/reference.service';
import type { Category, Item, Location } from '@/services/types';
import { ItemCard } from '@/components/items/ItemCard';
import { ItemFilters, emptyItemFilters, type ItemFilterValues } from '@/components/items/ItemFilters';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import { CardSkeleton } from '@/components/ui/skeleton';
import { EmptyState, ErrorState } from '@/components/ui/states';
import { Pagination } from '@/components/ui/pagination';
import { useDebounce } from '@/hooks/useDebounce';
import { useAuthContext } from '@/context/AuthContext';

const PAGE_SIZE = 12;

export default function BrowsePage() {
    const { user } = useAuthContext();
    const [searchParams] = useSearchParams();
    const [filters, setFilters] = useState<ItemFilterValues>(() => ({
        ...emptyItemFilters,
        search: searchParams.get('search') ?? '',
    }));
    const [page, setPage] = useState(1);
    const [items, setItems] = useState<Item[]>([]);
    const [meta, setMeta] = useState<PaginationMeta>(EMPTY_META);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [categories, setCategories] = useState<Category[]>([]);
    const [locations, setLocations] = useState<Location[]>([]);
    const [referenceError, setReferenceError] = useState<string | null>(null);
    const [referenceKey, setReferenceKey] = useState(0);

    const debouncedSearch = useDebounce(filters.search.trim(), 400);

    useEffect(() => {
        setPage(1);
    }, [
        debouncedSearch,
        filters.category,
        filters.location,
        filters.itemType,
        filters.status,
        filters.dateFrom,
        filters.dateTo,
        filters.sort,
    ]);

    useEffect(() => {
        let active = true;
        setReferenceError(null);
        Promise.all([categoryService.list(), locationService.list()])
            .then(([categoryList, locationList]) => {
                if (!active) return;
                setCategories(categoryList);
                setLocations(locationList);
            })
            .catch((requestError: unknown) => {
                if (!active) return;
                setCategories([]);
                setLocations([]);
                setReferenceError(errorMessage(requestError));
            });
        return () => {
            active = false;
        };
    }, [referenceKey]);

    const query = useMemo<ItemQuery>(
        () => ({
            search: debouncedSearch || undefined,
            category: filters.category || undefined,
            location: filters.location || undefined,
            type:
                filters.itemType === 'LOST' || filters.itemType === 'FOUND' ? filters.itemType : undefined,
            status: filters.status || undefined,
            sort: filters.sort === 'oldest' ? 'oldest' : 'newest',
            dateFrom: filters.dateFrom || undefined,
            dateTo: filters.dateTo || undefined,
            page,
            limit: PAGE_SIZE,
        }),
        [
            debouncedSearch,
            filters.category,
            filters.location,
            filters.itemType,
            filters.status,
            filters.dateFrom,
            filters.dateTo,
            filters.sort,
            page,
        ]
    );

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        itemService
            .list(query)
            .then((result) => {
                if (!active) return;
                setItems(result.data);
                setMeta(result.meta);
            })
            .catch((requestError: unknown) => {
                if (!active) return;
                setItems([]);
                setMeta(EMPTY_META);
                setError(errorMessage(requestError));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [query, reloadKey]);

    const handleReset = () => {
        setFilters({ ...emptyItemFilters });
        setPage(1);
    };

    const hasFilters =
        filters.search.trim() !== '' ||
        filters.category !== '' ||
        filters.location !== '' ||
        filters.itemType !== '' ||
        filters.status !== '' ||
        filters.dateFrom !== '' ||
        filters.dateTo !== '';

    return (
        <div className={cn(user ? '' : 'mx-auto max-w-7xl px-4 py-10 sm:px-6')}>
            <PageHeader
                className="mb-6"
                title="Browse items"
                description="Search published lost and found reports by name, category, location or date."
            />

            <ItemFilters
                values={filters}
                onChange={setFilters}
                onReset={handleReset}
                categories={categories}
                locations={locations}
            />

            {referenceError && (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-2 text-sm">
                    <span className="text-muted-foreground">
                        Filter options could not be loaded: {referenceError}
                    </span>
                    <Button variant="outline" size="sm" onClick={() => setReferenceKey((value) => value + 1)}>
                        Retry
                    </Button>
                </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">
                    {loading
                        ? 'Searching…'
                        : `${meta.total} ${meta.total === 1 ? 'item' : 'items'} found`}
                </p>
                {!user && (
                    <p className="text-xs text-muted-foreground">
                        Guests see found items only.{' '}
                        <Link to="/login" className="font-medium text-primary hover:underline">
                            Sign in
                        </Link>{' '}
                        to browse lost reports as well.
                    </p>
                )}
            </div>

            <div className="mt-4">
                {loading && (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {Array.from({ length: 6 }).map((_, index) => (
                            <CardSkeleton key={index} />
                        ))}
                    </div>
                )}

                {!loading && error && (
                    <ErrorState
                        title="Could not load items"
                        message={error}
                        onRetry={() => setReloadKey((value) => value + 1)}
                    />
                )}

                {!loading && !error && items.length === 0 && (
                    <EmptyState
                        title="No items match your search"
                        description={
                            hasFilters
                                ? 'Try a different keyword or clear the filters to see every published report.'
                                : 'No reports have been published yet. Check back soon.'
                        }
                        action={
                            hasFilters ? (
                                <Button variant="outline" onClick={handleReset}>
                                    Clear filters
                                </Button>
                            ) : undefined
                        }
                    />
                )}

                {!loading && !error && items.length > 0 && (
                    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {items.map((item) => (
                            <ItemCard key={item.id} item={item} />
                        ))}
                    </div>
                )}
            </div>

            {!loading && !error && items.length > 0 && (
                <Pagination
                    page={meta.page}
                    totalPages={meta.totalPages}
                    total={meta.total}
                    onPageChange={setPage}
                />
            )}
        </div>
    );
}
