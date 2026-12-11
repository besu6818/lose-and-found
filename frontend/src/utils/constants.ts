import type { ClaimStatus, CustodyStatus, ItemCondition, ItemStatus, ItemType, UserRole } from '@/services/types';

export const ROLE_LABELS: Record<UserRole, string> = {
    user: 'Student / Member',
    security: 'Security Officer',
    admin: 'Administrator',
};

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
    LOST: 'Lost',
    FOUND: 'Found',
};

export const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
    open: 'Open',
    matched: 'Possible match',
    claim_pending: 'Claim pending',
    approved: 'Claim approved',
    returned: 'Returned',
    closed: 'Closed',
    withdrawn: 'Withdrawn',
};

export const ITEM_STATUS_TONES: Record<ItemStatus, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
    open: 'info',
    matched: 'warning',
    claim_pending: 'warning',
    approved: 'success',
    returned: 'success',
    closed: 'neutral',
    withdrawn: 'neutral',
};

export const CUSTODY_STATUS_LABELS: Record<CustodyStatus, string> = {
    with_finder: 'With the finder',
    handed_to_security: 'Handed to security',
    security_office: 'At the security office',
    released: 'Released to owner',
};

export const ITEM_CONDITION_LABELS: Record<ItemCondition, string> = {
    new: 'New',
    good: 'Good',
    fair: 'Fair',
    poor: 'Poor',
    damaged: 'Damaged',
};

export const CLAIM_STATUS_LABELS: Record<ClaimStatus, string> = {
    pending: 'Pending',
    under_review: 'Under review',
    approved: 'Approved',
    rejected: 'Rejected',
    completed: 'Completed',
};

export const CLAIM_STATUS_TONES: Record<ClaimStatus, 'neutral' | 'info' | 'warning' | 'success' | 'danger'> = {
    pending: 'warning',
    under_review: 'info',
    approved: 'success',
    rejected: 'danger',
    completed: 'success',
};

export const RETURN_STATUS_LABELS: Record<string, string> = {
    scheduled: 'Scheduled',
    ready_for_collection: 'Ready for collection',
    completed: 'Completed',
    cancelled: 'Cancelled',
};

export const CONTACT_PREFERENCE_LABELS: Record<string, string> = {
    email: 'Email',
    phone: 'Phone',
    in_app: 'In-app notifications',
};

export const MATCH_FACTOR_LABELS: Record<string, string> = {
    category: 'Category',
    name: 'Item name',
    color: 'Colour',
    location: 'Location',
    date: 'Date proximity',
    description: 'Description',
};

export const MAX_IMAGES = 5;
export const MAX_IMAGE_SIZE_MB = 5;

export const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
    service: 'Overall service',
    claim_process: 'Claim process',
    website: 'Website experience',
    custody: 'Item custody',
    other: 'Other',
};

export const FEEDBACK_STATUS_LABELS: Record<string, string> = {
    new: 'New',
    reviewed: 'Reviewed',
    resolved: 'Resolved',
};
