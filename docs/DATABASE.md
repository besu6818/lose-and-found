# Database Documentation

Database: **MongoDB** (Mongoose 8). Connection string comes from `MONGODB_URI` in `backend/.env`.

- Local development: `mongodb://127.0.0.1:27017/lost_and_found`
- MongoDB Atlas: replace the value with your Atlas SRV URI, e.g. `mongodb+srv://<user>:<password>@cluster0.example.mongodb.net/lost_and_found?retryWrites=true&w=majority`

All models live in `backend/src/models/`. Timestamps (`createdAt`, `updatedAt`) are enabled on every schema.

## Collections overview

| Collection | Model | Purpose |
| --- | --- | --- |
| `users` | User | Accounts and roles |
| `items` | Item | Lost and found reports |
| `categories` | Category | Item categories |
| `locations` | Location | Campus / organisation locations |
| `claims` | Claim | Ownership claims on found items |
| `matches` | Match | Suggested lost ↔ found pairs |
| `notifications` | Notification | In-app notifications |
| `itemreturns` | ItemReturn | Collection scheduling and return history |
| `auditlogs` | AuditLog | Administrative and security audit trail |
| `systemsettings` | SystemSetting | Single global settings document |
| `feedbacks` | Feedback | User ratings and messages with staff responses |

## User

| Field | Type | Notes |
| --- | --- | --- |
| `fullName` | String | required, 2–100 chars |
| `email` | String | required, unique, lowercase |
| `phone` | String | required, max 20 |
| `organizationId` | String | optional university/organisation ID |
| `passwordHash` | String | bcrypt hash, `select: false` |
| `role` | Enum | `user`, `security`, `admin` (indexed) |
| `isActive` | Boolean | deactivated accounts cannot sign in |
| `avatarUrl` | String | optional |
| `universityId` | String | optional, uppercase, unique when present (sparse index) |
| `verificationStatus` | Enum | `unverified` (default), `pending`, `verified`, `rejected` |
| `verificationNote` | String | staff note, especially when rejected |
| `verifiedAt` | Date | set when an administrator approves |
| `verifiedBy` | ObjectId → User | administrator who reviewed the ID |
| `notificationPreferences` | Object | `{ inApp: true, email: false }`; in-app delivery is skipped when `inApp` is `false` |
| `lastLoginAt` | Date | updated on login |
| `resetPasswordToken` | String | hashed token, `select: false` |
| `resetPasswordExpires` | Date | `select: false` |

Methods: `comparePassword(plain)` and `toPublicJSON()` (never returns the password hash or reset token).

## Item

| Field | Type | Notes |
| --- | --- | --- |
| `reportRef` | String | unique reference, format `LF-YYYYMMDD-XXXXXX` |
| `itemType` | Enum | `LOST`, `FOUND` |
| `itemName` | String | required, 2–120 chars |
| `category` | ObjectId → Category | required |
| `description` | String | public description, 10–2000 chars |
| `color` | String | required |
| `brand` | String | optional |
| `images` | String[] | public image paths under `/uploads/items` |
| `location` | ObjectId → Location | required |
| `locationName` | String | denormalised copy for fast display |
| `eventDate` | Date | date lost or found |
| `reportedBy` | ObjectId → User | required |
| `contactPreference` | Enum | `email`, `phone`, `in_app` (hidden from other users) |
| `privateDetails` | String | `select: false` — hidden identifying information |
| `itemCondition` | Enum | `new`, `good`, `fair`, `poor`, `damaged` (found items) |
| `handedToSecurity` | Boolean | found items |
| `custodyStatus` | Enum | `with_finder`, `handed_to_security`, `security_office`, `released` |
| `custodyLocation` | String | where the item is held |
| `assignedTo` | ObjectId → User | responsible security officer |
| `qrToken` | String | unique, sparse; resolved by staff QR endpoint |
| `custodyHistory` | Array | `{status, location, actor, actorName, note, createdAt}` chain of custody |
| `ai` | Object | `{engine, tags, colors, caption, dhash, colorProfile, analyzedAt}` from the AI service |
| `itemStatus` | Enum | `open`, `matched`, `claim_pending`, `approved`, `returned`, `closed`, `withdrawn` |
| `isSuspicious` | Boolean | admin review flag |
| `flagReason` | String | reason for the flag |
| `flaggedBy` | ObjectId → User | who flagged it |

Indexes: `{itemType, itemStatus, createdAt}`, `{category, location, eventDate}`, `{reportedBy, createdAt}`, `{assignedTo, itemStatus}`, `{isSuspicious, createdAt}`.

Public visibility rules (enforced in the API):

- Guests and other users only see **FOUND** items whose status is `open`, `matched`, `claim_pending` or `approved`.
- LOST reports are visible to their owner and to staff.
- `privateDetails` and `contactPreference` are only returned to the owner and to staff.

## Category

| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | required, unique, max 80 |
| `slug` | String | required, unique, lowercase |
| `description` | String | optional |
| `icon` | String | optional icon name |
| `isActive` | Boolean | inactive categories are hidden from forms |

## Location

| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | required, unique, max 120 |
| `code` | String | optional short code |
| `building` | String | optional |
| `description` | String | optional |
| `latitude` | Number | optional, -90…90 (campus map) |
| `longitude` | Number | optional, -180…180 (campus map) |
| `isActive` | Boolean | inactive locations are hidden from forms |

## Claim

| Field | Type | Notes |
| --- | --- | --- |
| `claimRef` | String | unique reference, format `CL-YYYYMMDD-XXXXXX` |
| `item` | ObjectId → Item | required (must be a FOUND item) |
| `claimant` | ObjectId → User | required |
| `explanation` | String | required, 20–2000 chars |
| `purchaseDate` | Date | optional |
| `privateDetails` | String | required private identifying details, staff-only |
| `evidenceImages` | String[] | `select: false`, served only through an authenticated endpoint |
| `additionalInfo` | String | optional |
| `status` | Enum | `pending`, `under_review`, `approved`, `rejected`, `completed` |
| `reviewedBy` | ObjectId → User | security officer / admin |
| `reviewReason` | String | decision reason |
| `infoRequest` / `infoRequestedAt` | String / Date | officer question to the claimant |
| `infoResponse` / `infoRespondedAt` | String / Date | claimant answer |
| `submittedAt` | Date | submission time |
| `reviewedAt` | Date | decision time |

Indexes: `{item, claimant}`, `{claimant, createdAt}`, `{status, createdAt}`.

## Match

| Field | Type | Notes |
| --- | --- | --- |
| `lostItem` | ObjectId → Item | required |
| `foundItem` | ObjectId → Item | required |
| `matchScore` | Number | 0–100 combined score (kept for sorting) |
| `metadataScore` | Number | 0–100 text-only score |
| `imageSimilarityScore` | Number | 0–100 image score, only when both items have AI fingerprints |
| `combinedScore` | Number | 0–100 score after applying the configured image weight |
| `matchingFactors` | Object | `category`, `name`, `color`, `location`, `date`, `description` (each 0–1) and optional `image` |
| `matchStatus` | Enum | `suggested`, `dismissed`, `confirmed` |
| `dismissReason` | String | why a suggestion was reported as incorrect |
| `dismissedBy` | ObjectId → User | who dismissed it |

Indexes: unique `{lostItem, foundItem}`, `{lostItem, matchScore}`, `{foundItem, matchScore}`.

### Matching weights

| Factor | Weight |
| --- | --- |
| Category similarity | 25% |
| Item-name similarity | 25% |
| Colour similarity | 15% |
| Location similarity | 15% |
| Date proximity | 10% |
| Description similarity | 10% |
| Image fingerprint | `imageMatchWeight` (default 15%, admin-configurable 0–50%) when both items have stored AI fingerprints; the text factors above are then scaled to the remaining share |

Image similarity = 60% dHash Hamming agreement + 40% HSV histogram intersection. Items without
an `ai.dhash`/`ai.colorProfile` keep the plain text score.

The minimum score for a suggestion is `matchThreshold` from the system settings (default 45) and the image share is `imageMatchWeight` (default 15). Both are editable under Admin → System settings and exposed read-only at `GET /api/v1/ai/matching-settings` for staff. Matches are **suggestions only** — they never approve a claim or release an item.

## Notification

| Field | Type | Notes |
| --- | --- | --- |
| `user` | ObjectId → User | recipient |
| `type` | Enum | `report_submitted`, `match_found`, `claim_submitted`, `claim_under_review`, `claim_info_requested`, `claim_approved`, `claim_rejected`, `item_ready_for_collection`, `return_completed`, `system` |
| `title` / `message` | String | required |
| `link` | String | optional in-app link |
| `item` / `claim` | ObjectId | optional related documents |
| `isRead` / `readAt` | Boolean / Date | read state |
| `deliveryStatus` | Enum | `in_app` (default), `email`, `push`, `failed` — only in-app delivery is configured |

Index: `{user, isRead, createdAt}`.

## ItemReturn

| Field | Type | Notes |
| --- | --- | --- |
| `returnRef` | String | unique reference, format `RT-YYYYMMDD-XXXXXX` |
| `item` | ObjectId → Item | required |
| `claim` | ObjectId → Claim | required |
| `returnedTo` | ObjectId → User | the claimant |
| `handledBy` | ObjectId → User | security officer |
| `collectionLocation` | String | required |
| `scheduledDate` | Date | required |
| `completedAt` | Date | set when the item is handed over |
| `collectedBy` | ObjectId → User | person who collected the item; set on completion |
| `feedbackReference` | ObjectId → Feedback | rating left for this return, at most one |
| `status` | Enum | `scheduled`, `ready_for_collection`, `completed`, `cancelled` |
| `history` | Array | `{ status, at, by, note }` entries |
| `notes` | String | optional |

Indexes: `{item, status}`, `{returnedTo, createdAt}`, `{handledBy, status}`.

Completing a return sets the item status to `returned`, the custody status to `released` and the claim status to `completed`.

## AuditLog

| Field | Type | Notes |
| --- | --- | --- |
| `actor` | ObjectId → User | who performed the action |
| `actorName` / `actorRole` | String | denormalised for history |
| `action` | String | required, indexed |
| `targetType` / `targetId` | String / ObjectId | affected resource |
| `metadata` | Object | extra context |
| `ip` | String | request IP |

Indexes: `{createdAt}`, `{actor, createdAt}`.

## SystemSetting

A single document with `key: 'global'`.

| Field | Type | Default |
| --- | --- | --- |
| `organizationName` | String | `University Lost and Found Office` |
| `allowRegistration` | Boolean | `true` |
| `matchThreshold` | Number | `MATCH_THRESHOLD` env (45) |
| `imageMatchWeight` | Number | `15` (0–50), share of the match score taken from image fingerprints |
| `maxImagesPerItem` | Number | `5` |
| `claimAutoCloseDays` | Number | `30` |
| `contactEmail` | String | `lostandfound@university.edu` |
| `maintenanceNotice` | String | empty |
| `updatedBy` | ObjectId → User | last admin who saved |

## Feedback

| Field | Type | Notes |
| --- | --- | --- |
| `user` | ObjectId → User | required, author of the feedback |
| `rating` | Number | required, 1–5 |
| `category` | Enum | `service`, `claim_process`, `website`, `custody`, `other` (default `service`) |
| `message` | String | required, 5–1000 chars |
| `status` | Enum | `new` (default), `reviewed`, `resolved` |
| `response` | String | staff reply, max 1000 chars |
| `respondedBy` | ObjectId → User | staff member who answered |
| `respondedAt` | Date | when the reply was written |
| `return` | ObjectId → ItemReturn | optional; links the rating to one completed return (unique sparse index) |

Indexes: `{status, createdAt}`, `{user, createdAt}`, unique sparse `{return}`.

## Relationships

```
User 1───* Item            (reportedBy, assignedTo, flaggedBy)
Category 1───* Item
Location 1───* Item
Item 1───* Claim           (FOUND items only)
User 1───* Claim           (claimant, reviewedBy)
Item 1───* Match           (lostItem / foundItem)
Claim 1───* ItemReturn
Item 1───* ItemReturn
ItemReturn 1───0..1 Feedback   (feedbackReference / return)
User 1───* Notification
User 1───* AuditLog
User 1───* Feedback          (author, respondedBy)
User 1───* User              (verifiedBy reviews verificationStatus)
```

## Seed data

```
cd backend
npm run seed          # create demo data (skips existing users)
npm run seed:reset    # wipe the collections and reseed
```

Seeded accounts:

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@lostfound.edu` | `Admin@123` |
| Security officer | `security@lostfound.edu` | `Security@123` |
| Student | `student@lostfound.edu` | `Student@123` |
| Student | `liam.osei@lostfound.edu` | `Student@123` |
| Student | `priya.nair@lostfound.edu` | `Student@123` |

The seed also creates categories, locations, system settings, sample lost/found items, claims, matches, a return, notifications and audit logs.

## File storage

- Public item images: `backend/uploads/items` — served statically at `/uploads/items`.
- Private claim evidence: `backend/uploads/evidence` — **not** static; only served through `GET /api/v1/claims/:id/evidence/:filename` for the claimant and staff.
- Allowed types: JPG, PNG, WEBP. Maximum 5 files per upload, `MAX_UPLOAD_SIZE_MB` (5 MB) each.
