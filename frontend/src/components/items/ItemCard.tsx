import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, MapPin, Tag } from 'lucide-react';
import type { Item } from '@/services/types';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ItemStatusBadge } from './StatusBadges';
import { formatDate, imageUrl } from '@/utils/format';
import { cn } from '@/utils/cn';

interface ItemCardProps {
    item: Item;
    to?: string;
}

export function ItemCard({ item, to }: ItemCardProps) {
    const link = to ?? `/items/${item.id}`;
    const cover = item.images?.[0];

    return (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
            <Card className="group h-full overflow-hidden transition-shadow hover:shadow-lg">
                <Link to={link} className="block h-full">
                    <div className="relative h-44 w-full overflow-hidden bg-muted">
                        {cover ? (
                            <img
                                src={imageUrl(cover)}
                                alt={item.itemName}
                                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                            />
                        ) : (
                            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                                No image
                            </div>
                        )}
                        <Badge
                            tone={item.itemType === 'LOST' ? 'danger' : 'success'}
                            className="absolute left-3 top-3 shadow-sm"
                        >
                            {item.itemType === 'LOST' ? 'Lost' : 'Found'}
                        </Badge>
                    </div>
                    <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-1 text-base font-semibold">{item.itemName}</h3>
                            <ItemStatusBadge status={item.itemStatus} />
                        </div>
                        <p className={cn('line-clamp-2 text-sm text-muted-foreground')}>{item.description}</p>
                        <div className="space-y-1 text-xs text-muted-foreground">
                            <p className="flex items-center gap-1.5">
                                <Tag className="h-3.5 w-3.5" />
                                {item.category?.name ?? 'Uncategorised'}
                            </p>
                            <p className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5" />
                                {item.location?.name ?? 'Unknown location'}
                            </p>
                            <p className="flex items-center gap-1.5">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatDate(item.eventDate)}
                            </p>
                        </div>
                        <span className="inline-block text-sm font-medium text-primary group-hover:underline">
                            View details →
                        </span>
                    </CardContent>
                </Link>
            </Card>
        </motion.div>
    );
}
