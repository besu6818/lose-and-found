export const API_PREFIX = '/api';
export const API_VERSION = 'v1';

export const ROLES = ['user', 'security', 'admin'] as const;
export const VERIFICATION_STATUSES = ['unverified', 'pending', 'verified', 'rejected'] as const;
export const FEEDBACK_CATEGORIES = ['service', 'claim_process', 'website', 'custody', 'other'] as const;
export const FEEDBACK_STATUSES = ['new', 'reviewed', 'resolved'] as const;
export const ITEM_TYPES = ['LOST', 'FOUND'] as const;
export const ITEM_STATUSES = [
    'open',
    'matched',
    'claim_pending',
    'approved',
    'returned',
    'closed',
    'withdrawn',
] as const;
export const CUSTODY_STATUSES = ['with_finder', 'handed_to_security', 'security_office', 'released'] as const;
export const ITEM_CONDITIONS = ['new', 'good', 'fair', 'poor', 'damaged'] as const;
export const CONTACT_PREFERENCES = ['email', 'phone', 'in_app'] as const;
export const CLAIM_STATUSES = ['pending', 'under_review', 'approved', 'rejected', 'completed'] as const;
export const RETURN_STATUSES = ['scheduled', 'ready_for_collection', 'completed', 'cancelled'] as const;
export const MATCH_STATUSES = ['suggested', 'dismissed', 'confirmed'] as const;
export const NOTIFICATION_TYPES = [
    'report_submitted',
    'match_found',
    'claim_submitted',
    'claim_under_review',
    'claim_info_requested',
    'claim_approved',
    'claim_rejected',
    'item_ready_for_collection',
    'return_completed',
    'system',
] as const;

export const MATCH_WEIGHTS = {
    category: 25,
    name: 25,
    color: 15,
    location: 15,
    date: 10,
    description: 10,
} as const;

// When both items carry AI fingerprints (dHash + HSV profile), the text factors
// keep 85% of their normalized score and the image similarity adds 15%.
export const MATCH_IMAGE_WEIGHT = 15;

export const PUBLIC_ITEM_STATUSES = ['open', 'matched', 'claim_pending', 'approved'];

export const DEFAULT_CATEGORIES = [
    { name: 'Electronics', slug: 'electronics', icon: 'Smartphone', description: 'Phones, laptops, tablets, chargers and accessories' },
    { name: 'Documents & IDs', slug: 'documents-ids', icon: 'FileText', description: 'ID cards, passports, certificates and paperwork' },
    { name: 'Bags & Luggage', slug: 'bags-luggage', icon: 'Backpack', description: 'Backpacks, handbags, suitcases and pouches' },
    { name: 'Keys', slug: 'keys', icon: 'KeyRound', description: 'House keys, car keys and key rings' },
    { name: 'Wallets & Purses', slug: 'wallets-purses', icon: 'Wallet', description: 'Wallets, purses and card holders' },
    { name: 'Clothing', slug: 'clothing', icon: 'Shirt', description: 'Jackets, hoodies, uniforms and other clothing' },
    { name: 'Books & Stationery', slug: 'books-stationery', icon: 'BookOpen', description: 'Textbooks, notebooks and study material' },
    { name: 'Jewellery & Watches', slug: 'jewellery-watches', icon: 'Watch', description: 'Rings, chains, bracelets and watches' },
    { name: 'Sports Equipment', slug: 'sports-equipment', icon: 'Dumbbell', description: 'Balls, rackets, bottles and gym gear' },
    { name: 'Other', slug: 'other', icon: 'Package', description: 'Anything that does not fit another category' },
];

export const DEFAULT_LOCATIONS = [
    { name: 'Main Library', code: 'LIB', building: 'Library Block', description: 'Reading halls, study rooms and the entrance desk' },
    { name: 'Security Office', code: 'SEC', building: 'Administration Block', description: 'Central lost and found collection point' },
    { name: 'Student Union', code: 'SU', building: 'Student Centre', description: 'Common room, cafeteria and society offices' },
    { name: 'Science Block A', code: 'SCI-A', building: 'Science Block A', description: 'Lecture theatres and laboratories' },
    { name: 'Engineering Block B', code: 'ENG-B', building: 'Engineering Block B', description: 'Workshops, labs and lecture rooms' },
    { name: 'Computer Centre', code: 'CC', building: 'Computer Centre', description: 'Computer labs and server room corridor' },
    { name: 'Sports Complex', code: 'SPT', building: 'Sports Complex', description: 'Gymnasium, courts and changing rooms' },
    { name: 'Cafeteria', code: 'CAF', building: 'Student Centre', description: 'Main dining hall and outdoor seating' },
    { name: 'Bus Stop', code: 'BUS', building: 'Main Gate', description: 'Campus shuttle stop and main gate' },
    { name: 'Hostel Block C', code: 'HOS-C', building: 'Hostel Block C', description: 'Residence rooms and common area' },
];
