import { Badge } from '@/components/ui/badge';
import {
    CLAIM_STATUS_LABELS,
    CLAIM_STATUS_TONES,
    CUSTODY_STATUS_LABELS,
    ITEM_STATUS_LABELS,
    ITEM_STATUS_TONES,
    RETURN_STATUS_LABELS,
} from '@/utils/constants';
import type { ClaimStatus, CustodyStatus, ItemStatus, ReturnStatus } from '@/services/types';

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export function ItemStatusBadge({ status }: { status: ItemStatus }) {
    return <Badge tone={ITEM_STATUS_TONES[status] ?? 'neutral'}>{ITEM_STATUS_LABELS[status] ?? status}</Badge>;
}

export function CustodyStatusBadge({ status }: { status: CustodyStatus }) {
    const tone: Tone = status === 'released' ? 'success' : status === 'with_finder' ? 'warning' : 'info';
    return <Badge tone={tone}>{CUSTODY_STATUS_LABELS[status] ?? status}</Badge>;
}

export function ClaimStatusBadge({ status }: { status: ClaimStatus }) {
    return <Badge tone={CLAIM_STATUS_TONES[status] ?? 'neutral'}>{CLAIM_STATUS_LABELS[status] ?? status}</Badge>;
}

export function ReturnStatusBadge({ status }: { status: ReturnStatus }) {
    const tone: Tone = status === 'completed' ? 'success' : status === 'cancelled' ? 'danger' : 'info';
    return <Badge tone={tone}>{RETURN_STATUS_LABELS[status] ?? status}</Badge>;
}
