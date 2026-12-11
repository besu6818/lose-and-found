import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import { errorMessage } from '@/services/api';
import { locationService } from '@/services/reference.service';
import type { CampusMapData, CampusMapLocation } from '@/services/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ErrorState, LoadingState } from '@/components/ui/states';
import { cn } from '@/utils/cn';

function markerIcon(count: number): L.DivIcon {
    const background = count > 0 ? '#0f172a' : '#94a3b8';
    return L.divIcon({
        className: '',
        html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px;background:${background};color:#fff;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);font:600 13px/1 system-ui;">${count}</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
        popupAnchor: [0, -16],
    });
}

function statusTone(status: string): 'neutral' | 'info' | 'success' | 'warning' {
    if (status === 'approved' || status === 'returned') return 'success';
    if (status === 'claim_pending' || status === 'matched') return 'warning';
    if (status === 'withdrawn' || status === 'closed') return 'neutral';
    return 'info';
}

function FlyTo({ target }: { target: CampusMapLocation | null }) {
    const map = useMap();
    useEffect(() => {
        if (target && target.latitude !== null && target.longitude !== null) {
            map.flyTo([target.latitude, target.longitude], 17, { duration: 0.8 });
        }
    }, [target, map]);
    return null;
}

export default function CampusMapPage() {
    const [data, setData] = useState<CampusMapData | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [reloadKey, setReloadKey] = useState(0);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        setLoading(true);
        setError(null);
        locationService
            .campusMap()
            .then((response) => {
                if (active) setData(response);
            })
            .catch((requestError: unknown) => {
                if (active) setError(errorMessage(requestError));
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => {
            active = false;
        };
    }, [reloadKey]);

    const mapped = useMemo(
        () => (data?.locations ?? []).filter((place) => place.latitude !== null && place.longitude !== null),
        [data]
    );
    const selected = mapped.find((place) => place.id === selectedId) ?? null;
    const totalItems = mapped.reduce((sum, place) => sum + place.items.length, 0);

    return (
        <div className="space-y-6">
            <PageHeader
                title="Campus map"
                description="Locations where found items were reported across the Haramaya University campus."
            />

            {loading && <LoadingState label="Loading campus map…" />}

            {!loading && error && (
                <ErrorState
                    title="Could not load the campus map"
                    message={error}
                    onRetry={() => setReloadKey((value) => value + 1)}
                />
            )}

            {!loading && !error && data && (
                <Card className="overflow-hidden">
                    <CardContent className="grid gap-0 p-0 lg:grid-cols-[320px_1fr]">
                        <div className="border-b lg:border-b-0 lg:border-r">
                            <div className="border-b bg-muted/40 px-4 py-3">
                                <p className="text-sm font-semibold">{totalItems} active found items</p>
                                <p className="text-xs text-muted-foreground">
                                    across {mapped.length} mapped locations
                                </p>
                            </div>
                            <div className="max-h-[68vh] overflow-y-auto">
                                {mapped.map((place) => (
                                    <button
                                        key={place.id}
                                        type="button"
                                        onClick={() => setSelectedId(place.id)}
                                        className={cn(
                                            'flex w-full items-start gap-3 border-b px-4 py-3 text-left transition-colors hover:bg-muted/50',
                                            selectedId === place.id && 'bg-muted/60'
                                        )}
                                    >
                                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                                            <MapPin className="h-4 w-4" />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">{place.name}</span>
                                            <span className="block truncate text-xs text-muted-foreground">
                                                {place.building || 'Campus location'}
                                            </span>
                                        </span>
                                        <Badge tone={place.items.length > 0 ? 'info' : 'neutral'}>
                                            {place.items.length}
                                        </Badge>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="relative h-[68vh] min-h-[420px]">
                            <MapContainer
                                center={[data.center.latitude, data.center.longitude]}
                                zoom={16}
                                scrollWheelZoom
                                className="h-full w-full"
                            >
                                <TileLayer
                                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                                />
                                <FlyTo target={selected} />
                                {mapped.map((place) => (
                                    <Marker
                                        key={place.id}
                                        position={[place.latitude!, place.longitude!]}
                                        icon={markerIcon(place.items.length)}
                                        eventHandlers={{ click: () => setSelectedId(place.id) }}
                                    >
                                        <Popup>
                                            <div className="min-w-[220px] space-y-1">
                                                <p className="text-sm font-semibold">{place.name}</p>
                                                {place.building && (
                                                    <p className="text-xs text-muted-foreground">{place.building}</p>
                                                )}
                                                {place.items.length === 0 ? (
                                                    <p className="text-xs text-muted-foreground">
                                                        No active found items here.
                                                    </p>
                                                ) : (
                                                    <div className="space-y-1">
                                                        {place.items.map((item) => (
                                                            <Link
                                                                key={item.id}
                                                                to={`/items/${item.id}`}
                                                                className="flex items-center justify-between gap-2 rounded border px-2 py-1 text-xs hover:bg-muted"
                                                            >
                                                                <span className="truncate">{item.itemName}</span>
                                                                <Badge tone={statusTone(item.itemStatus)}>
                                                                    {item.itemStatus.replace(/_/g, ' ')}
                                                                </Badge>
                                                            </Link>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </Popup>
                                    </Marker>
                                ))}
                            </MapContainer>
                            <div className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-lg border bg-background/95 px-3 py-2 text-xs shadow-sm">
                                <p className="font-medium">Marker badges</p>
                                <p className="text-muted-foreground">Number of active found items at that location</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
