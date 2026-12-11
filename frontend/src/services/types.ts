export type UserRole = "user" | "security" | "admin";
export type VerificationStatus =
  "unverified" | "pending" | "verified" | "rejected";

export interface User {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  organizationId?: string;
  role: UserRole;
  isActive: boolean;
  avatarUrl?: string;
  universityId?: string;
  verificationStatus?: VerificationStatus;
  verificationNote?: string;
  notificationPreferences?: {
    inApp: boolean;
    email: boolean;
    sms?: boolean;
    push?: boolean;
  };
  language?: "en" | "am" | "om";
  createdAt: string;
  lastLoginAt?: string;
}

export type ItemType = "LOST" | "FOUND";
export type ItemStatus =
  | "open"
  | "matched"
  | "claim_pending"
  | "approved"
  | "returned"
  | "closed"
  | "withdrawn";
export type CustodyStatus =
  "with_finder" | "handed_to_security" | "security_office" | "released";
export type ItemCondition = "new" | "good" | "fair" | "poor" | "damaged";
export type ContactPreference = "email" | "phone" | "in_app";

export interface CategoryRef {
  id: string;
  name?: string;
  slug?: string;
  icon?: string;
}

export interface LocationRef {
  id: string;
  name?: string;
  code?: string;
  building?: string;
}

export interface CustodyHistoryEntry {
  id: string;
  custodyStatus: CustodyStatus;
  custodyLocation?: string;
  assignedToName?: string;
  note?: string;
  actorName?: string;
  createdAt: string;
}

export interface Item {
  id: string;
  reportRef: string;
  itemType: ItemType;
  itemName: string;
  category: CategoryRef;
  description: string;
  color: string;
  brand?: string;
  images: string[];
  location: LocationRef;
  locationName: string;
  eventDate: string;
  itemCondition?: ItemCondition;
  handedToSecurity: boolean;
  custodyStatus: CustodyStatus;
  custodyLocation?: string;
  custodyHistory?: CustodyHistoryEntry[];
  itemStatus: ItemStatus;
  isOwner: boolean;
  createdAt: string;
  updatedAt: string;
  reportedBy: { id: string; fullName?: string };
  assignedTo?: { id: string; fullName?: string; email?: string } | null;
  isSuspicious?: boolean;
  flagReason?: string;
  deletedAt?: string | null;
  archivedAt?: string | null;
  ai?: {
    tags: string[];
    colors: { name: string; hex: string; ratio: number }[];
    caption?: string;
  } | null;
  privateDetails?: string;
  contactPreference?: ContactPreference;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
  isActive: boolean;
}

export interface Location {
  id: string;
  name: string;
  code?: string;
  building?: string;
  description?: string;
  latitude?: number;
  longitude?: number;
  isActive: boolean;
}

export interface CampusMapItem {
  id: string;
  itemName: string;
  itemStatus: ItemStatus;
  reportRef: string;
}

export interface CampusMapLocation {
  id: string;
  name: string;
  building?: string;
  latitude: number | null;
  longitude: number | null;
  items: CampusMapItem[];
}

export interface CampusMapData {
  center: { latitude: number; longitude: number };
  locations: CampusMapLocation[];
}

export type FeedbackCategory =
  "service" | "claim_process" | "website" | "custody" | "other";
export type FeedbackStatus = "new" | "reviewed" | "resolved";

export interface FeedbackEntry {
  id: string;
  rating: number;
  category: FeedbackCategory;
  message: string;
  status: FeedbackStatus;
  response?: string;
  createdAt: string;
  updatedAt?: string;
  user?: { id: string; fullName: string; email: string; role: UserRole } | null;
}

export type ClaimStatus =
  "pending" | "under_review" | "approved" | "rejected" | "completed";

export interface ClaimMessage {
  id: string;
  body: string;
  mine: boolean;
  senderName: string;
  senderRole: UserRole;
  createdAt: string;
}

export interface Claim {
  id: string;
  claimRef: string;
  status: ClaimStatus;
  submittedAt: string;
  reviewedAt?: string;
  createdAt: string;
  isOwner: boolean;
  item: {
    id: string;
    reportRef?: string;
    itemName?: string;
    itemStatus?: string;
    images?: string[];
    locationName?: string;
    eventDate?: string;
    category?: { id: string; name?: string } | null;
  };
  claimant: {
    id: string;
    fullName?: string;
    email?: string;
    phone?: string;
    organizationId?: string;
  };
  explanation?: string;
  purchaseDate?: string;
  privateDetails?: string;
  additionalInfo?: string;
  evidenceImages?: string[];
  evidenceUrls?: string[];
  reviewedBy?: { id: string; fullName?: string; role?: string } | null;
  reviewReason?: string;
  infoRequest?: string;
  infoRequestedAt?: string;
  infoResponse?: string;
  infoRespondedAt?: string;
}

export interface MatchingFactors {
  category: number;
  name: number;
  color: number;
  location: number;
  date: number;
  description: number;
  image?: number;
}

export interface Match {
  id: string;
  matchScore: number;
  metadataScore: number;
  imageSimilarityScore?: number;
  combinedScore: number;
  matchingFactors: MatchingFactors;
  matchStatus: "suggested" | "dismissed" | "confirmed";
  dismissReason?: string;
  createdAt: string;
  lostItem: Item;
  foundItem: Item;
}

export type NotificationType =
  | "report_submitted"
  | "match_found"
  | "claim_submitted"
  | "claim_under_review"
  | "claim_info_requested"
  | "claim_approved"
  | "claim_rejected"
  | "item_ready_for_collection"
  | "return_completed"
  | "system";

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  user?: { id: string; fullName?: string; email?: string; role?: string };
}

export type ReturnStatus =
  "scheduled" | "ready_for_collection" | "completed" | "cancelled";

export interface ReturnHistoryEntry {
  status: ReturnStatus;
  at: string;
  note?: string;
}

export interface ItemReturn {
  id: string;
  returnRef: string;
  status: ReturnStatus;
  collectionLocation: string;
  scheduledDate: string;
  completedAt?: string;
  notes?: string;
  history: ReturnHistoryEntry[];
  createdAt: string;
  item: {
    id: string;
    reportRef?: string;
    itemName?: string;
    itemStatus?: string;
    images?: string[];
  };
  claim: { id: string; claimRef?: string; status?: string };
  returnedTo: { id: string; fullName?: string; email?: string; phone?: string };
  handledBy: { id: string; fullName?: string; email?: string; role?: string };
  collectedBy?: { id: string; fullName?: string; email?: string; role?: string } | null;
  feedbackReference?: string;
}

export interface AuditLog {
  id: string;
  actor?: string;
  actorName?: string;
  actorRole?: string;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: string;
}

export interface SystemSettings {
  id: string;
  organizationName: string;
  allowRegistration: boolean;
  matchThreshold: number;
  imageMatchWeight: number;
  maxImagesPerItem: number;
  claimAutoCloseDays: number;
  contactEmail: string;
  maintenanceNotice: string;
  updatedAt: string;
}

export interface PublicSettings {
  organizationName: string;
  allowRegistration: boolean;
  maintenanceNotice: string;
  contactEmail: string;
}

export interface MonthlyBucket {
  label: string;
  month: string;
  lost: number;
  found: number;
  returned: number;
  total: number;
}

export interface CategoryStat {
  _id: string;
  name?: string;
  lost: number;
  found: number;
  total: number;
}

export interface LocationStat {
  _id: string;
  name?: string;
  lost: number;
  found: number;
  total: number;
}

export interface ClaimStats {
  pending: number;
  underReview: number;
  approved: number;
  rejected: number;
  completed: number;
  total: number;
}

export interface RecentClaim {
  id: string;
  claimRef: string;
  status: ClaimStatus;
  createdAt: string;
  item?: {
    id: string;
    reportRef?: string;
    itemName?: string;
    itemStatus?: string;
    images?: string[];
  };
  claimant?: { id: string; fullName?: string };
}

export interface RecentReturn {
  id: string;
  returnRef: string;
  status: ReturnStatus;
  scheduledDate: string;
  collectionLocation: string;
  item?: { id: string; reportRef?: string; itemName?: string };
  returnedTo?: { id: string; fullName?: string };
}

export interface AdminDashboard {
  role: "admin";
  stats: {
    lostItems: number;
    foundItems: number;
    returnedItems: number;
    pendingClaims: number;
    activeReports: number;
    totalUsers: number;
    securityOfficers: number;
    suspiciousReports: number;
    returnRate: number;
    recoveryRate: number;
  };
  claimStats: ClaimStats;
  monthlyStats: MonthlyBucket[];
  categoryStats: CategoryStat[];
  recentLost: Item[];
  recentFound: Item[];
  recentClaims: RecentClaim[];
  recentActivities: AuditLog[];
}

export interface UserDashboard {
  role: "user";
  stats: {
    myLost: number;
    myFound: number;
    myReturned: number;
    myPendingClaims: number;
    possibleMatches: number;
  };
  recentReports: Item[];
  recentNotifications: Notification[];
  monthlyStats: MonthlyBucket[];
}

export interface SecurityDashboard {
  role: "security";
  stats: {
    assignedItems: number;
    pendingClaims: number;
    scheduledReturns: number;
    readyForCollection: number;
    completedReturns: number;
  };
  recentAssigned: Item[];
  claimsToReview: RecentClaim[];
  recentReturns: RecentReturn[];
}

export type RoleDashboard = AdminDashboard | UserDashboard | SecurityDashboard;

export interface Analytics {
  totals: {
    lostItems: number;
    foundItems: number;
    returnedItems: number;
    unresolvedItems: number;
    totalUsers: number;
  };
  claims: ClaimStats;
  returnSuccessRate: number;
  recoveryRate: number;
  processingTimes: {
    avgClaimReviewHours: number;
    avgClaimReviewDays: number;
    avgReturnHours: number;
    avgReturnDays: number;
  };
  feedback: {
    averageRating: number;
    total: number;
    responded: number;
  };
  verification: {
    verified: number;
    pending: number;
  };
  topLostCategories: { _id: string; name?: string; count: number }[];
  monthlyTrends: MonthlyBucket[];
  topLocations: LocationStat[];
  custodyBreakdown: { _id: string; count: number }[];
}
