/** OpenAPI 3 specification for the Lost & Found REST API. */
export const openapiSpec = {
    openapi: '3.0.3',
    info: {
        title: 'Haramaya University Lost & Found API',
        version: '1.0.0',
        description:
            'REST API for reporting lost/found items, automatic matching, ownership claims, returns, notifications, AI image analysis and administration. Authentication uses the httpOnly `lf_token` cookie (or a Bearer token). Mutating cookie-authenticated requests must echo the `lf_csrf` cookie in the `X-CSRF-Token` header when CSRF protection is enabled.',
    },
    servers: [{ url: '/api/v1', description: 'Current API version' }],
    tags: [
        { name: 'Auth' },
        { name: 'Items' },
        { name: 'Matching' },
        { name: 'Claims' },
        { name: 'Returns' },
        { name: 'Notifications' },
        { name: 'AI' },
        { name: 'Admin' },
    ],
    components: {
        securitySchemes: {
            cookieAuth: { type: 'apiKey', in: 'cookie', name: 'lf_token' },
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
        },
        schemas: {
            ApiError: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    message: { type: 'string' },
                    errors: {
                        type: 'array',
                        items: {
                            type: 'object',
                            properties: { field: { type: 'string' }, message: { type: 'string' } },
                        },
                    },
                },
            },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    fullName: { type: 'string' },
                    email: { type: 'string', format: 'email' },
                    phone: { type: 'string' },
                    role: { type: 'string', enum: ['user', 'security', 'admin'] },
                    universityId: { type: 'string' },
                    verificationStatus: {
                        type: 'string',
                        enum: ['unverified', 'pending', 'verified', 'rejected'],
                    },
                    notificationPreferences: {
                        type: 'object',
                        properties: {
                            inApp: { type: 'boolean' },
                            email: { type: 'boolean' },
                            sms: { type: 'boolean' },
                            push: { type: 'boolean' },
                        },
                    },
                    language: { type: 'string', enum: ['en', 'am', 'om'] },
                },
            },
            Item: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    reportRef: { type: 'string', example: 'IT-20261211-AB12CD' },
                    itemType: { type: 'string', enum: ['LOST', 'FOUND'] },
                    itemName: { type: 'string' },
                    description: { type: 'string' },
                    color: { type: 'string' },
                    brand: { type: 'string' },
                    images: { type: 'array', items: { type: 'string' } },
                    locationName: { type: 'string' },
                    eventDate: { type: 'string', format: 'date-time' },
                    itemStatus: {
                        type: 'string',
                        enum: [
                            'open',
                            'matched',
                            'claim_pending',
                            'approved',
                            'returned',
                            'withdrawn',
                            'closed',
                        ],
                    },
                    custodyStatus: { type: 'string' },
                    isSuspicious: { type: 'boolean' },
                },
            },
            Claim: {
                type: 'object',
                properties: {
                    id: { type: 'string' },
                    claimRef: { type: 'string' },
                    status: {
                        type: 'string',
                        enum: [
                            'pending',
                            'under_review',
                            'approved',
                            'rejected',
                            'completed',
                            'cancelled',
                        ],
                    },
                    explanation: { type: 'string' },
                    submittedAt: { type: 'string', format: 'date-time' },
                },
            },
        },
    },
    security: [{ cookieAuth: [] }],
    paths: {
        '/auth/register': {
            post: {
                tags: ['Auth'],
                summary: 'Create an account',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['fullName', 'email', 'phone', 'password'],
                                properties: {
                                    fullName: { type: 'string' },
                                    email: { type: 'string', format: 'email' },
                                    phone: { type: 'string' },
                                    organizationId: { type: 'string' },
                                    password: { type: 'string', minLength: 8 },
                                },
                            },
                        },
                    },
                },
                responses: { 201: { description: 'Account created and session cookie set' }, 400: { description: 'Validation error' } },
            },
        },
        '/auth/login': {
            post: {
                tags: ['Auth'],
                summary: 'Sign in and receive the lf_token cookie',
                security: [],
                requestBody: {
                    required: true,
                    content: {
                        'application/json': {
                            schema: {
                                type: 'object',
                                required: ['email', 'password'],
                                properties: {
                                    email: { type: 'string', format: 'email' },
                                    password: { type: 'string' },
                                },
                            },
                        },
                    },
                },
                responses: { 200: { description: 'Signed in' }, 401: { description: 'Invalid credentials' } },
            },
        },
        '/auth/me': { get: { tags: ['Auth'], summary: 'Current session user', responses: { 200: { description: 'Current user' }, 401: { description: 'Not signed in' } } } },
        '/auth/logout': { post: { tags: ['Auth'], summary: 'Clear the session cookie', responses: { 200: { description: 'Signed out' } } } },
        '/auth/forgot-password': {
            post: {
                tags: ['Auth'],
                summary: 'Request a password reset email',
                security: [],
                requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', properties: { email: { type: 'string' } } } } } },
                responses: { 200: { description: 'Generic confirmation' } },
            },
        },
        '/items': {
            get: {
                tags: ['Items'],
                summary: 'Browse items (full-text search, filters, pagination)',
                security: [{ cookieAuth: [] }, {}],
                parameters: [
                    { name: 'type', in: 'query', schema: { type: 'string', enum: ['LOST', 'FOUND'] } },
                    { name: 'status', in: 'query', schema: { type: 'string' } },
                    { name: 'category', in: 'query', schema: { type: 'string' } },
                    { name: 'location', in: 'query', schema: { type: 'string' } },
                    { name: 'search', in: 'query', schema: { type: 'string' } },
                    { name: 'page', in: 'query', schema: { type: 'integer', default: 1 } },
                    { name: 'limit', in: 'query', schema: { type: 'integer', default: 12 } },
                ],
                responses: { 200: { description: 'Paginated items' } },
            },
        },
        '/items/lost': { post: { tags: ['Items'], summary: 'Report a lost item (multipart, images field)', responses: { 201: { description: 'Created; automatic matching runs' } } } },
        '/items/found': { post: { tags: ['Items'], summary: 'Report a found item (multipart, images field)', responses: { 201: { description: 'Created; automatic matching runs' } } } },
        '/items/{id}': {
            get: { tags: ['Items'], summary: 'Item detail', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Item' }, 404: { description: 'Not found' } } },
            put: { tags: ['Items'], summary: 'Update own report or staff edit', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Updated' } } },
            delete: { tags: ['Items'], summary: 'Soft-delete an item (admin, blocked while claims exist)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Moved to trash' }, 409: { description: 'Item has claims' } } },
        },
        '/items/{id}/restore': { put: { tags: ['Items'], summary: 'Restore a soft-deleted item (admin)', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Restored' } } } },
        '/matches': { get: { tags: ['Matching'], summary: 'Possible matches for the current user', responses: { 200: { description: 'Matches' } } } },
        '/matches/run': { post: { tags: ['Matching'], summary: 'Re-run matching across open reports (staff)', responses: { 200: { description: 'Matches created' } } } },
        '/claims': { post: { tags: ['Claims'], summary: 'Submit a claim with optional evidence images', responses: { 201: { description: 'Claim submitted' }, 409: { description: 'Duplicate active claim' } } } },
        '/claims/{id}': { get: { tags: ['Claims'], summary: 'Claim detail', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Claim' } } } },
        '/claims/{id}/approve': { patch: { tags: ['Claims'], summary: 'Approve a claim (security/admin); rejects competitors', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Approved' } } } },
        '/claims/{id}/reject': { patch: { tags: ['Claims'], summary: 'Reject a claim with a reason', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Rejected' } } } },
        '/claims/{id}/messages': {
            get: { tags: ['Claims'], summary: 'Masked claim conversation', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 200: { description: 'Messages' } } },
            post: { tags: ['Claims'], summary: 'Send a message in a claim thread', parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }], responses: { 201: { description: 'Message sent' } } },
        },
        '/returns': { post: { tags: ['Returns'], summary: 'Schedule a return (security/admin)', responses: { 201: { description: 'Scheduled' } } } },
        '/notifications': { get: { tags: ['Notifications'], summary: 'List notifications', responses: { 200: { description: 'Notifications' } } } },
        '/notifications/read-all': { put: { tags: ['Notifications'], summary: 'Mark every notification read', responses: { 200: { description: 'Updated' } } } },
        '/notifications/push/public-key': { get: { tags: ['Notifications'], summary: 'VAPID public key for web push', responses: { 200: { description: 'Key or available=false' } } } },
        '/notifications/push/subscribe': {
            post: { tags: ['Notifications'], summary: 'Register a web-push subscription', responses: { 201: { description: 'Subscribed' } } },
            delete: { tags: ['Notifications'], summary: 'Remove a web-push subscription', responses: { 200: { description: 'Unsubscribed' } } },
        },
        '/ai/health': { get: { tags: ['AI'], summary: 'AI service availability', responses: { 200: { description: 'Status' } } } },
        '/ai/analyze': { post: { tags: ['AI'], summary: 'Analyse an image (multipart, images field)', responses: { 200: { description: 'Tags, colours and OCR text' } } } },
        '/ai/similarity': { post: { tags: ['AI'], summary: 'Compare two images (multipart, two images fields)', responses: { 200: { description: 'Similarity score' } } } },
        '/ai/describe': { post: { tags: ['AI'], summary: 'Draft an item description', responses: { 200: { description: 'Description' } } } },
        '/chatbot': { post: { tags: ['AI'], summary: 'Assistant reply (LLM with rule-based fallback)', responses: { 200: { description: 'Reply' } } } },
        '/admin/dashboard': { get: { tags: ['Admin'], summary: 'Admin dashboard counters', responses: { 200: { description: 'Dashboard' } } } },
        '/admin/analytics': { get: { tags: ['Admin'], summary: 'Analytics trends', responses: { 200: { description: 'Analytics' } } } },
        '/admin/settings': {
            get: { tags: ['Admin'], summary: 'Read system settings', responses: { 200: { description: 'Settings' } } },
            put: { tags: ['Admin'], summary: 'Update matching settings', responses: { 200: { description: 'Updated' } } },
        },
        '/admin/exports/items.csv': { get: { tags: ['Admin'], summary: 'Export items as CSV', responses: { 200: { description: 'CSV file' } } } },
        '/admin/exports/claims.csv': { get: { tags: ['Admin'], summary: 'Export claims as CSV', responses: { 200: { description: 'CSV file' } } } },
        '/admin/exports/analytics.pdf': { get: { tags: ['Admin'], summary: 'Export analytics summary as PDF', responses: { 200: { description: 'PDF file' } } } },
        '/admin/retention/status': { get: { tags: ['Admin'], summary: 'Retention policy status and candidate count', responses: { 200: { description: 'Status' } } } },
        '/admin/retention/run': { post: { tags: ['Admin'], summary: 'Archive unclaimed items now', responses: { 200: { description: 'Sweep result' } } } },
    },
} as const;
