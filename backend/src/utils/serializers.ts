import type { AuthUser } from '../middleware/auth';

interface PopulatedRef {
    _id?: unknown;
    id?: string;
    name?: string;
    slug?: string;
    icon?: string;
    code?: string;
    building?: string;
    fullName?: string;
    email?: string;
    phone?: string;
    role?: string;
    organizationId?: string;
}

export const ITEM_POPULATE = [
    { path: 'category', select: 'name slug icon' },
    { path: 'location', select: 'name code building' },
    { path: 'reportedBy', select: 'fullName role' },
    { path: 'assignedTo', select: 'fullName email role' },
];

export const CLAIM_POPULATE = [
    {
        path: 'item',
        select: 'reportRef itemName itemType itemStatus images locationName eventDate color brand',
        populate: { path: 'category', select: 'name slug icon' },
    },
    { path: 'claimant', select: 'fullName email phone organizationId' },
    { path: 'reviewedBy', select: 'fullName role' },
];

function idOf(value: unknown): string {
    if (value && typeof value === 'object') {
        const ref = value as PopulatedRef;
        return String(ref._id ?? ref.id ?? '');
    }
    return String(value ?? '');
}

function isPopulated(value: unknown, key: string): value is PopulatedRef {
    return Boolean(value && typeof value === 'object' && (value as Record<string, unknown>)[key]);
}

export interface CustodyEntryLike {
    _id?: unknown;
    custodyStatus: string;
    custodyLocation?: string;
    assignedTo?: unknown;
    assignedToName?: string;
    note?: string;
    actor?: unknown;
    actorName?: string;
    createdAt: Date;
}

export interface ItemLike {
    _id: unknown;
    reportRef: string;
    itemType: string;
    itemName: string;
    category: unknown;
    description: string;
    color: string;
    brand?: string;
    images?: string[];
    location: unknown;
    locationName: string;
    eventDate: Date;
    reportedBy: unknown;
    contactPreference?: string;
    privateDetails?: string;
    itemCondition?: string;
    handedToSecurity?: boolean;
    custodyStatus: string;
    custodyLocation?: string;
    custodyHistory?: CustodyEntryLike[];
    assignedTo?: unknown;
    itemStatus: string;
    isSuspicious?: boolean;
    flagReason?: string;
    ai?: {
        tags?: string[];
        colors?: { name: string; hex: string; ratio: number }[];
        caption?: string;
    };
    createdAt: Date;
    updatedAt: Date;
}

/** Strips private fields for guests and non-owners. */
export function serializeItem(item: ItemLike, user?: AuthUser) {
    const isStaff = user?.role === 'admin' || user?.role === 'security';
    const ownerId = idOf(item.reportedBy);
    const isOwner = Boolean(user && ownerId === user.id);
    const category = item.category as PopulatedRef;
    const location = item.location as PopulatedRef;
    const assignedTo = item.assignedTo as PopulatedRef | undefined;

    const base = {
        id: idOf(item),
        reportRef: item.reportRef,
        itemType: item.itemType,
        itemName: item.itemName,
        category: isPopulated(item.category, 'name')
            ? { id: idOf(category), name: category.name, slug: category.slug, icon: category.icon }
            : { id: idOf(item.category) },
        description: item.description,
        color: item.color,
        brand: item.brand,
        images: item.images ?? [],
        location: isPopulated(item.location, 'name')
            ? {
                  id: idOf(location),
                  name: location.name,
                  code: location.code,
                  building: location.building,
              }
            : { id: idOf(item.location) },
        locationName: item.locationName,
        eventDate: item.eventDate,
        itemCondition: item.itemCondition,
        handedToSecurity: item.handedToSecurity ?? false,
        custodyStatus: item.custodyStatus,
        custodyLocation: item.custodyLocation,
        itemStatus: item.itemStatus,
        isOwner,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
        reportedBy: user
            ? { id: ownerId, fullName: (item.reportedBy as PopulatedRef)?.fullName }
            : { id: ownerId },
    };

    if (isStaff) {
        return {
            ...base,
            assignedTo: assignedTo
                ? { id: idOf(assignedTo), fullName: assignedTo.fullName, email: assignedTo.email }
                : null,
            custodyHistory: (item.custodyHistory ?? []).map((entry) => ({
                id: String(entry._id ?? ''),
                custodyStatus: entry.custodyStatus,
                custodyLocation: entry.custodyLocation,
                assignedToName: entry.assignedToName,
                note: entry.note,
                actorName: entry.actorName,
                createdAt: entry.createdAt,
            })),
            ai: item.ai
                ? {
                      tags: item.ai.tags ?? [],
                      colors: item.ai.colors ?? [],
                      caption: item.ai.caption,
                  }
                : null,
            isSuspicious: item.isSuspicious ?? false,
            flagReason: item.flagReason,
        };
    }

    if (isOwner) {
        return {
            ...base,
            assignedTo: assignedTo ? { id: idOf(assignedTo), fullName: assignedTo.fullName } : null,
            privateDetails: item.privateDetails,
            contactPreference: item.contactPreference,
        };
    }

    return base;
}

export interface ClaimLike {
    _id: unknown;
    claimRef: string;
    item: unknown;
    claimant: unknown;
    explanation: string;
    purchaseDate?: Date;
    privateDetails: string;
    evidenceImages?: string[];
    additionalInfo?: string;
    status: string;
    reviewedBy?: unknown;
    reviewReason?: string;
    infoRequest?: string;
    infoRequestedAt?: Date;
    infoResponse?: string;
    infoRespondedAt?: Date;
    submittedAt: Date;
    reviewedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

export function serializeClaim(claim: ClaimLike, user: AuthUser) {
    const isStaff = user.role === 'admin' || user.role === 'security';
    const claimantId = idOf(claim.claimant);
    const isOwner = claimantId === user.id;
    const canSeePrivate = isStaff || isOwner;
    const claimant = claim.claimant as PopulatedRef;
    const item = claim.item as PopulatedRef & {
        reportRef?: string;
        itemName?: string;
        itemStatus?: string;
        images?: string[];
        locationName?: string;
        eventDate?: Date;
        category?: PopulatedRef;
    };
    const reviewer = claim.reviewedBy as PopulatedRef | undefined;
    const id = idOf(claim);

    return {
        id,
        claimRef: claim.claimRef,
        status: claim.status,
        submittedAt: claim.submittedAt,
        reviewedAt: claim.reviewedAt,
        createdAt: claim.createdAt,
        isOwner,
        item: isPopulated(claim.item, 'reportRef')
            ? {
                  id: idOf(item),
                  reportRef: item.reportRef,
                  itemName: item.itemName,
                  itemStatus: item.itemStatus,
                  images: item.images ?? [],
                  locationName: item.locationName,
                  eventDate: item.eventDate,
                  category: item.category ? { id: idOf(item.category), name: item.category.name } : null,
              }
            : { id: idOf(claim.item) },
        claimant: {
            id: claimantId,
            fullName: claimant?.fullName,
            ...(canSeePrivate
                ? { email: claimant?.email, phone: claimant?.phone, organizationId: claimant?.organizationId }
                : {}),
        },
        ...(canSeePrivate
            ? {
                  explanation: claim.explanation,
                  purchaseDate: claim.purchaseDate,
                  privateDetails: claim.privateDetails,
                  additionalInfo: claim.additionalInfo,
                  evidenceImages: claim.evidenceImages ?? [],
                  evidenceUrls: (claim.evidenceImages ?? []).map(
                      (filename) => `/claims/${id}/evidence/${filename}`
                  ),
              }
            : {}),
        reviewedBy: reviewer ? { id: idOf(reviewer), fullName: reviewer.fullName, role: reviewer.role } : null,
        reviewReason: claim.reviewReason,
        infoRequest: claim.infoRequest,
        infoRequestedAt: claim.infoRequestedAt,
        infoResponse: claim.infoResponse,
        infoRespondedAt: claim.infoRespondedAt,
    };
}
