import { RotateCcw, Search } from 'lucide-react';
import type { Category, Location } from '@/services/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';

export interface ItemFilterValues {
    search: string;
    category: string;
    location: string;
    itemType: string;
    status: string;
    dateFrom: string;
    dateTo: string;
    sort: string;
}

export const emptyItemFilters: ItemFilterValues = {
    search: '',
    category: '',
    location: '',
    itemType: '',
    status: '',
    dateFrom: '',
    dateTo: '',
    sort: 'newest',
};

interface ItemFiltersProps {
    values: ItemFilterValues;
    onChange: (values: ItemFilterValues) => void;
    onReset: () => void;
    categories: Category[];
    locations: Location[];
    showTypeFilter?: boolean;
    showStatusFilter?: boolean;
}

export function ItemFilters({
    values,
    onChange,
    onReset,
    categories,
    locations,
    showTypeFilter = true,
    showStatusFilter = true,
}: ItemFiltersProps) {
    const update = (key: keyof ItemFilterValues, value: string) => onChange({ ...values, [key]: value });

    return (
        <Card>
            <CardContent className="space-y-4 p-4">
                <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={values.search}
                        onChange={(event) => update('search', event.target.value)}
                        placeholder="Search by item name, description, brand or colour"
                        className="pl-9"
                    />
                </div>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="filter-category">Category</Label>
                        <Select
                            id="filter-category"
                            value={values.category}
                            onChange={(event) => update('category', event.target.value)}
                        >
                            <option value="">All categories</option>
                            {categories.map((category) => (
                                <option key={category.id} value={category.id}>
                                    {category.name}
                                </option>
                            ))}
                        </Select>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="filter-location">Location</Label>
                        <Select
                            id="filter-location"
                            value={values.location}
                            onChange={(event) => update('location', event.target.value)}
                        >
                            <option value="">All locations</option>
                            {locations.map((location) => (
                                <option key={location.id} value={location.id}>
                                    {location.name}
                                </option>
                            ))}
                        </Select>
                    </div>
                    {showTypeFilter && (
                        <div className="space-y-1.5">
                            <Label htmlFor="filter-type">Type</Label>
                            <Select
                                id="filter-type"
                                value={values.itemType}
                                onChange={(event) => update('itemType', event.target.value)}
                            >
                                <option value="">Lost &amp; found</option>
                                <option value="LOST">Lost</option>
                                <option value="FOUND">Found</option>
                            </Select>
                        </div>
                    )}
                    {showStatusFilter && (
                        <div className="space-y-1.5">
                            <Label htmlFor="filter-status">Status</Label>
                            <Select
                                id="filter-status"
                                value={values.status}
                                onChange={(event) => update('status', event.target.value)}
                            >
                                <option value="">Any status</option>
                                <option value="open">Open</option>
                                <option value="matched">Matched</option>
                                <option value="claim_pending">Claim pending</option>
                                <option value="approved">Approved</option>
                                <option value="returned">Returned</option>
                                <option value="withdrawn">Withdrawn</option>
                            </Select>
                        </div>
                    )}
                    <div className="space-y-1.5">
                        <Label htmlFor="filter-from">From date</Label>
                        <Input
                            id="filter-from"
                            type="date"
                            value={values.dateFrom}
                            onChange={(event) => update('dateFrom', event.target.value)}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="filter-to">To date</Label>
                        <Input
                            id="filter-to"
                            type="date"
                            value={values.dateTo}
                            onChange={(event) => update('dateTo', event.target.value)}
                        />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="filter-sort">Sort by</Label>
                        <Select
                            id="filter-sort"
                            value={values.sort}
                            onChange={(event) => update('sort', event.target.value)}
                        >
                            <option value="newest">Newest first</option>
                            <option value="oldest">Oldest first</option>
                        </Select>
                    </div>
                    <div className="flex items-end">
                        <Button variant="outline" className="w-full" onClick={onReset}>
                            <RotateCcw className="h-4 w-4" />
                            Clear filters
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
