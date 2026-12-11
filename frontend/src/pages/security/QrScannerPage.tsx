import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Camera, CameraOff, ScanLine } from 'lucide-react';
import { Html5Qrcode } from 'html5-qrcode';
import { qrService } from '@/services/qr.service';
import { itemService } from '@/services/item.service';
import { errorMessage } from '@/services/api';
import type { CustodyStatus, Item } from '@/services/types';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { CustodyStatusBadge, ItemStatusBadge } from '@/components/items/StatusBadges';
import { CUSTODY_STATUS_LABELS } from '@/utils/constants';
import { formatDate, imageUrl } from '@/utils/format';

const CUSTODY_STATUS_OPTIONS = Object.entries(CUSTODY_STATUS_LABELS) as [CustodyStatus, string][];

export default function QrScannerPage() {
    const [manualToken, setManualToken] = useState('');
    const [item, setItem] = useState<Item | null>(null);
    const [resolving, setResolving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [cameraActive, setCameraActive] = useState(false);
    const [cameraStarting, setCameraStarting] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const scannerRef = useRef<Html5Qrcode | null>(null);

    const [formCustodyStatus, setFormCustodyStatus] = useState<CustodyStatus>('security_office');
    const [formCustodyLocation, setFormCustodyLocation] = useState('');
    const [formNote, setFormNote] = useState('');
    const [saving, setSaving] = useState(false);

    const stopCamera = async () => {
        const scanner = scannerRef.current;
        scannerRef.current = null;
        setCameraActive(false);
        if (!scanner) return;
        try {
            await scanner.stop();
            await scanner.clear();
        } catch {
            // The camera may already be stopped; nothing to clean up.
        }
    };

    const resolveToken = async (raw: string) => {
        const token = raw.trim().toLowerCase();
        setError(null);
        setResolving(true);
        try {
            const found = await qrService.resolve(token);
            setItem(found);
            setManualToken(token);
            setFormCustodyStatus(found.custodyStatus);
            setFormCustodyLocation(found.custodyLocation ?? '');
            setFormNote('');
        } catch (requestError) {
            setItem(null);
            setError(errorMessage(requestError));
        } finally {
            setResolving(false);
        }
    };

    const startCamera = async () => {
        setCameraError(null);
        setCameraStarting(true);
        try {
            const scanner = new Html5Qrcode('qr-reader');
            scannerRef.current = scanner;
            await scanner.start(
                { facingMode: 'environment' },
                { fps: 10, qrbox: { width: 240, height: 240 } },
                (decoded) => {
                    void stopCamera();
                    void resolveToken(decoded);
                },
                () => undefined
            );
            setCameraActive(true);
        } catch {
            scannerRef.current = null;
            setCameraError(
                'The camera could not start. Grant camera permission, or enter the code from the item label below.'
            );
        } finally {
            setCameraStarting(false);
        }
    };

    useEffect(() => {
        return () => {
            const scanner = scannerRef.current;
            if (scanner) {
                scanner.stop().catch(() => undefined);
                try {
                    scanner.clear();
                } catch {
                    // The element is already detached; nothing to clean up.
                }
            }
        };
    }, []);

    const submitManual = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!manualToken.trim()) return;
        void resolveToken(manualToken);
    };

    const submitCustody = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!item) return;
        setSaving(true);
        try {
            await itemService.updateCustody(item.id, {
                custodyStatus: formCustodyStatus,
                custodyLocation: formCustodyLocation.trim() || undefined,
                note: formNote.trim() || undefined,
            });
            toast.success(`Custody updated for ${item.reportRef}`);
            await resolveToken(manualToken);
        } catch (requestError) {
            toast.error(errorMessage(requestError));
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="QR scanner"
                description="Scan an item QR code or enter its security code to open the item record and update its custody."
            />

            <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Camera scan</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div
                            id="qr-reader"
                            className="flex min-h-[240px] items-center justify-center overflow-hidden rounded-md border bg-muted/40"
                        />
                        <div className="flex flex-wrap gap-2">
                            {cameraActive ? (
                                <Button variant="outline" onClick={() => void stopCamera()}>
                                    <CameraOff className="h-4 w-4" />
                                    Stop camera
                                </Button>
                            ) : (
                                <Button onClick={() => void startCamera()} isLoading={cameraStarting}>
                                    <Camera className="h-4 w-4" />
                                    Start camera
                                </Button>
                            )}
                        </div>
                        {cameraError ? (
                            <p className="text-sm text-destructive">{cameraError}</p>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                Camera access needs permission and a secure context (HTTPS or localhost).
                            </p>
                        )}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Enter code manually</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form className="space-y-3" onSubmit={submitManual}>
                            <div className="space-y-1.5">
                                <Label htmlFor="qr-token">Security code on the item label</Label>
                                <Input
                                    id="qr-token"
                                    value={manualToken}
                                    onChange={(event) => setManualToken(event.target.value)}
                                    placeholder="32-character code printed under the QR"
                                    autoComplete="off"
                                    spellCheck={false}
                                />
                            </div>
                            <Button type="submit" isLoading={resolving}>
                                <ScanLine className="h-4 w-4" />
                                Look up item
                            </Button>
                        </form>
                        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
                    </CardContent>
                </Card>
            </div>

            {item ? (
                <div className="grid gap-6 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Item record</CardTitle>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-4 sm:flex-row">
                            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-md bg-muted">
                                {item.images?.[0] ? (
                                    <img
                                        src={imageUrl(item.images[0])}
                                        alt={item.itemName}
                                        className="h-full w-full object-cover"
                                    />
                                ) : (
                                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                                        No image
                                    </div>
                                )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-2">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-base font-semibold">{item.itemName}</h3>
                                    <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                                        {item.reportRef}
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <CustodyStatusBadge status={item.custodyStatus} />
                                    <ItemStatusBadge status={item.itemStatus} />
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    {item.custodyLocation || 'No custody location recorded'} ·{' '}
                                    {formatDate(item.eventDate)}
                                </p>
                                <Link
                                    to={`/items/${item.id}`}
                                    className="text-sm font-medium text-primary hover:underline"
                                >
                                    Open full item record →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>

                    {item.itemType === 'FOUND' ? (
                        <Card>
                            <CardHeader>
                                <CardTitle>Update custody</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form className="space-y-3" onSubmit={submitCustody}>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="scan-custody-status">Custody status</Label>
                                        <Select
                                            id="scan-custody-status"
                                            value={formCustodyStatus}
                                            onChange={(event) =>
                                                setFormCustodyStatus(event.target.value as CustodyStatus)
                                            }
                                        >
                                            {CUSTODY_STATUS_OPTIONS.map(([value, label]) => (
                                                <option key={value} value={value}>
                                                    {label}
                                                </option>
                                            ))}
                                        </Select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="scan-custody-location">Custody location</Label>
                                        <Input
                                            id="scan-custody-location"
                                            value={formCustodyLocation}
                                            onChange={(event) => setFormCustodyLocation(event.target.value)}
                                            placeholder="e.g. Security office, locker B4"
                                            maxLength={200}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="scan-custody-note">Custody note (optional)</Label>
                                        <Textarea
                                            id="scan-custody-note"
                                            value={formNote}
                                            onChange={(event) => setFormNote(event.target.value)}
                                            placeholder="Why is the item being moved?"
                                            maxLength={500}
                                        />
                                    </div>
                                    <Button type="submit" isLoading={saving}>
                                        Save custody
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}
