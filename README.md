# Lost and Found Management System

A full-stack web application for universities, schools and organisations to manage lost and found belongings: report lost items, report found items, search listings, receive possible-match suggestions, submit ownership claims and track item returns.

- **Frontend:** React 18 + TypeScript + Vite 5, Tailwind CSS, React Router, Axios, React Hook Form + Zod, Recharts, Framer Motion, React Hot Toast, Lucide icons, Leaflet, Socket.IO client, PWA (vite-plugin-pwa)
- **Backend:** Node.js + Express 4 + TypeScript, Mongoose 8, JWT (httpOnly cookie), bcrypt, Multer, express-validator, Helmet, CORS, rate limiting, Socket.IO
- **AI service:** Python 3.10+ / FastAPI + Pillow + NumPy (offline image analysis, description drafts, image similarity)
- **Database:** MongoDB (local server or MongoDB Atlas through `MONGODB_URI`)

Database schema and relationships: [docs/DATABASE.md](docs/DATABASE.md)
Backup and recovery guide: [docs/BACKUP.md](docs/BACKUP.md)

## Roles

| Role | Capabilities |
| --- | --- |
| Guest | Browse and search public found-item listings, filter by category/location, view public item details, register and sign in |
| Registered user | Report lost/found items with images, manage own reports, view possible matches, submit and track ownership claims, notifications, profile and settings |
| Security officer | Assigned items and custody status, register items received by the security office, review claims and private evidence, approve/reject with a reason, schedule and complete returns |
| Administrator | Everything above plus user management, item management, categories, locations, claim management, security officers, analytics, audit logs, notifications broadcast and system settings |

Role-based access control is enforced on both the API (`protect` + `authorize` middleware) and the frontend (`ProtectedRoute` with allowed roles).

## Project structure

```
backend/
  src/
    config/        env, database connection, constants
    controllers/   request handlers
    middleware/    auth, validation, uploads, rate limiting, error handling
    models/        Mongoose models (User, Item, Category, Location, Claim, Match,
                   Notification, ItemReturn, AuditLog, SystemSetting, Feedback)
    routes/        /api/v1 routers
    services/      matching, AI client, notifications, Socket.IO, chatbot, audit
                   log, settings, report references, QR tokens
    utils/         AppError, asyncHandler, helpers, serializers, token, seed script
    app.ts         Express app
    server.ts      HTTP server + Socket.IO entry point
  uploads/         item images (public), avatars and claim evidence (private)
  .env.example
frontend/
  src/
    assets/        global styles
    components/    ui, layout, shared (ChatWidget), items, charts
    context/       AuthContext, ThemeContext
    hooks/         useAuth, useDebounce, useHealth
    layouts/       PublicLayout, DashboardLayout, AuthLayout
    pages/         home, auth, items, reports, dashboard, matches, claims,
                   notifications, map, feedback, profile, settings, security,
                   admin (incl. verifications, feedback, analytics)
    routes/        AppRoutes, ProtectedRoute
    services/      axios client + one service per resource, Socket.IO client
    utils/         cn, format, constants, zod schemas
  public/icons/    PWA icons
  .env.example
ai-service/
  app.py           FastAPI app (/health, /analyze, /describe, /similarity)
  vision.py        Pillow/NumPy heuristic engine
  requirements.txt
  .env.example     Optional host/port/upload-limit configuration
docs/
  DATABASE.md
  BACKUP.md
```

## Prerequisites

- Node.js 18 or newer
- MongoDB 6+ (local service or an Atlas cluster)
- Python 3.10+ (only for the optional AI service)

## Setup

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env        # then edit the values
npm run seed                # optional demo data (npm run seed:reset wipes and reseeds)
npm run dev                 # http://localhost:5000
```

Environment variables (`backend/.env`):

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default 5000) |
| `MONGODB_URI` | MongoDB connection string (local or Atlas) |
| `CORS_ORIGIN` | Allowed frontend origin(s), comma separated |
| `JWT_SECRET` | Token signing secret (required in production) |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `7d` |
| `COOKIE_NAME` | Auth cookie name (default `lf_token`) |
| `RESET_TOKEN_EXPIRES_MINUTES` | Password reset token lifetime |
| `UPLOAD_DIR` | Upload folder (default `uploads`) |
| `MAX_UPLOAD_SIZE_MB` | Maximum image size (default 5) |
| `MATCH_THRESHOLD` | Minimum score for a match suggestion (default 45) |
| `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_MAX` | Global rate limiting |
| `AI_SERVICE_URL` | Base URL of the FastAPI AI service (default `http://127.0.0.1:8000`) |

### 2. AI service (optional)

```bash
cd ai-service
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

When this service is not running the rest of the system keeps working: image analysis is
skipped, the AI buttons report "unavailable", and matching uses text factors only. Host, port
and upload limit can be changed through the variables in `ai-service/.env.example`.

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env        # VITE_API_BASE_URL=http://localhost:5000/api/v1
npm run dev                 # http://localhost:5173
```

### Scripts

| Location | Command | Description |
| --- | --- | --- |
| backend | `npm run dev` | Development server with reload |
| backend | `npm run build` / `npm start` | Compile to `dist/` and run the build |
| backend | `npm run typecheck` | Type checking |
| backend | `npm run seed` / `npm run seed:reset` | Demo data |
| frontend | `npm run dev` | Vite dev server |
| frontend | `npm run build` | Type check + production build |
| frontend | `npm run preview` | Preview the production build |
| frontend | `npm run typecheck` | Type checking |

## Demo accounts (after `npm run seed`)

| Role | Email | Password |
| --- | --- | --- |
| Administrator | `admin@lostfound.edu` | `Admin@123` |
| Security officer | `security@lostfound.edu` | `Security@123` |
| Student | `student@lostfound.edu` | `Student@123` |

## API

All endpoints are prefixed with `/api/v1`. Responses use `{ success, message?, data?, meta?, errors? }`.

| Area | Endpoints |
| --- | --- |
| Health | `GET /health` |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Users | `GET /users/profile`, `PUT /users/profile`, `PUT /users/password`, `POST /users/university-id`, `GET /users/officers` |
| Items | `GET /items`, `GET /items/my`, `POST /items/lost`, `POST /items/found`, `GET /items/:id`, `PUT /items/:id`, `PUT /items/:id/withdraw`, `PUT /items/:id/custody`, `PUT /items/:id/assign`, `PUT /items/:id/flag`, `DELETE /items/:id`, `GET /items/:id/qr` |
| AI | `GET /ai/matching-settings`, `POST /ai/analyze`, `POST /ai/describe`, `POST /ai/similarity` (forwarded to the FastAPI service) |
| Chatbot | `POST /chatbot` |
| Categories | `GET /categories`, `GET /categories/:id`, `POST /categories`, `PUT /categories/:id`, `DELETE /categories/:id` |
| Locations | `GET /locations`, `GET /locations/map`, `GET /locations/:id`, `POST /locations`, `PUT /locations/:id`, `DELETE /locations/:id` |
| Matching | `GET /matches`, `POST /matches/run`, `PUT /matches/:id/dismiss` |
| Claims | `POST /claims`, `GET /claims/my`, `GET /claims`, `GET /claims/:id`, `PUT /claims/:id/review`, `PUT /claims/:id/info`, `GET /claims/:id/evidence/:filename` |
| Returns | `POST /returns`, `GET /returns`, `PUT /returns/:id/status`, `PUT /returns/:id/complete` |
| Notifications | `GET /notifications` (returns `meta.unreadCount`), `GET /notifications/unread-count`, `PUT /notifications/:id/read`, `PUT /notifications/read-all`; live delivery over Socket.IO (`notification` event) |
| Feedback | `POST /feedback`, `GET /feedback/mine` |
| Dashboards | `GET /dashboard` (role aware), `GET /settings` (public settings) |
| Admin | `GET /admin/dashboard`, `GET /admin/analytics`, `GET /admin/users`, `POST /admin/users`, `PUT /admin/users/:id`, `GET /admin/verifications`, `PATCH /admin/verifications/:id`, `GET /admin/feedback`, `PATCH /admin/feedback/:id`, `GET /admin/audit-logs`, `GET /admin/settings`, `PUT /admin/settings`, `GET /admin/notifications`, `POST /admin/notifications/broadcast` |

## Security and privacy

- Passwords are hashed with bcrypt; the hash and reset token are never returned.
- Authentication uses a signed JWT stored in an **httpOnly cookie** (no token in `localStorage`); `Authorization: Bearer` is also accepted for API clients.
- Every mutating endpoint is validated with express-validator; errors return field-level messages.
- Rate limiting is applied to the whole API and more strictly to credential endpoints.
- Uploads are limited to JPG/PNG/WEBP, 5 MB and 5 files; executable uploads are rejected.
- Item `privateDetails`, contact preferences and claim evidence are stripped from public responses. Claim evidence files are only served through an authenticated endpoint to the claimant and staff.
- Private contact information is never exposed publicly.
- Administrative and security actions are written to the audit log.

## Possible-match algorithm

When a lost or found item is reported, it is compared with open reports of the other type
using a weighted score. When **both** items already carry AI fingerprints (64-bit dHash and
a 24-bin HSV colour profile produced at upload time), the text score is normalized to 85%
and image similarity contributes 15%:

| Factor | Weight |
| --- | --- |
| Category | 25% |
| Item name | 25% |
| Colour | 15% |
| Location | 15% |
| Date proximity | 10% |
| Description keywords | 10% |
| **Image fingerprint** (only when both items were analyzed) | **15% of total by default; text factors scaled to 85%. Editable 0–50% in Admin → System settings** |

Image similarity combines dHash Hamming agreement (60%) and HSV histogram intersection (40%).
Without stored fingerprints the score is the plain 100% text score, so matching never breaks
when the AI service is offline.

Suggestions above `matchThreshold` are stored as `Match` documents and the reporter is notified.
Users can report a suggestion as incorrect. **Matches are suggestions only — they never approve
a claim or release an item.**

## Other feature notes

- **PWA:** the frontend builds a manifest and Workbox service worker; OSM map tiles are cached
  with a CacheFirst strategy for seven days so the campus map keeps working offline.
- **Real-time notifications:** Socket.IO authenticates with the same `lf_token` cookie and
  pushes new notifications to the recipient's `user:<id>` room; the header bell updates and a
  toast appears immediately.
- **Campus map:** `/map` renders Leaflet/OpenStreetMap with one marker per location and its
  currently held found items; coordinates are editable from the admin Locations page.
- **University ID verification:** users submit an ID on the profile page, staff review it under
  Admin → ID Verifications, and the decision is delivered as an in-app notification.
- **Feedback and ratings:** users rate the service 1–5 with a topic and message; staff answer
  under Admin → Feedback and the response reaches the user as a notification. When a return is
  completed the user is linked to `/feedback?return=<id>`, and each completed return can be
  rated once (duplicate and non-owner submissions are rejected).
- **Notification preferences:** Settings lets each user switch in-app notifications off and
  record an email preference; suppressed in-app messages are not stored or pushed. Delivery
  transport is recorded on every notification (`deliveryStatus: in_app`).
- **Match scores:** each suggestion stores the text metadata score, the image similarity score
  and the combined score, all visible on the matches page next to each matched report pair.
- **AI photo insights:** both report forms can analyze the first uploaded photo through the local
  AI service, show dominant colours, tags and a caption, and apply the suggested colour to the
  form. The offline heuristic engine does not recognise object categories, so the category and
  name stay under the reporter's control.
- **Report exports:** Admin → Item management filters by date range, category, location, type,
  status and search, exports the filtered records to CSV and prints the table; the analytics
  page also exports its aggregate report to CSV and prints it.
- **Offline awareness:** a global banner appears when the browser loses its connection, and the
  PWA service worker keeps the shell and OSM map tiles cached. Data changes still require a
  live API connection; the UI never reports success for a request that did not reach the server.
- **Analytics:** `/admin/analytics` shows live totals, monthly trends, claim/return processing
  times, feedback satisfaction and ID verification counts, with CSV export and a print layout.

## Notes

- The project is written in TypeScript (frontend and backend) instead of plain JavaScript, reusing the original project skeleton.
- `MONGODB_URI` makes the database swappable: the default points at a local MongoDB service, an Atlas URI works without code changes.
- Eleven models back the app: `User`, `Item`, `Category`, `Location`, `Claim`, `Match`, `Notification`, `ItemReturn`, `AuditLog`, `SystemSetting` and `Feedback`.
- Password reset links are returned in the API response because email delivery is not configured; adding an email provider only requires changing `auth.controller.ts`.
- Notifications are delivered in-app and in real time (Socket.IO). Email and browser push transports are not configured; the `Notification` model is ready for an email adapter if one is added later.
