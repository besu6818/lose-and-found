import { Claim } from '../models/Claim';
import { Item } from '../models/Item';
import { Match } from '../models/Match';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export interface ChatbotItemRef {
    id: string;
    itemName: string;
    itemType: string;
    itemStatus: string;
    reportRef: string;
}

export interface ChatbotReply {
    reply: string;
    suggestions: string[];
    items: ChatbotItemRef[];
}

const USER_SUGGESTIONS = [
    'How do I report a lost item?',
    'How do I claim an item?',
    'Where do I collect an item?',
    'How many found items are available?',
];

const STAFF_SUGGESTIONS = [
    'How many pending claims are there?',
    'How many items are in custody?',
    'How do I verify a claim?',
    'How do I update an item custody?',
];

const PUBLIC_STATUSES = ['open', 'matched', 'claim_pending', 'approved'];

async function buildLiveContext(user: { id: string; role: string }): Promise<string> {
    const lines: string[] = [];
    const [foundAvailable, custodyCount] = await Promise.all([
        Item.countDocuments({
            itemType: 'FOUND',
            itemStatus: { $in: PUBLIC_STATUSES },
            deletedAt: null,
            archivedAt: null,
        }),
        Item.countDocuments({ itemType: 'FOUND', custodyStatus: { $ne: 'released' }, deletedAt: null }),
    ]);
    lines.push(`Found items available to search: ${foundAvailable}`);
    lines.push(`Found items in custody: ${custodyCount}`);

    if (user.role === 'user') {
        const [myClaims, myItems] = await Promise.all([
            Claim.find({ claimant: user.id }).sort({ createdAt: -1 }).limit(3).select('claimRef status'),
            Item.find({ reportedBy: user.id, deletedAt: null }).select('_id'),
        ]);
        lines.push(
            `My claims: ${
                myClaims.length
                    ? myClaims.map((claim) => `${claim.claimRef} (${claim.status})`).join(', ')
                    : 'none'
            }`
        );
        const matchCount = await Match.countDocuments({
            lostItem: { $in: myItems.map((item) => item._id) },
            matchStatus: 'suggested',
        });
        lines.push(`Suggested matches for my reports: ${matchCount}`);
    } else {
        const [pendingClaims, underReview] = await Promise.all([
            Claim.countDocuments({ status: 'pending' }),
            Claim.countDocuments({ status: 'under_review' }),
        ]);
        lines.push(`Claims pending review: ${pendingClaims}`);
        lines.push(`Claims under review: ${underReview}`);
    }

    return lines.join('\n');
}

/** Optional LLM reply (OpenAI-compatible endpoint). Returns null when unavailable. */
async function tryLlmReply(
    user: { id: string; role: string; fullName: string },
    rawMessage: string
): Promise<string | null> {
    if (!env.llm.apiKey) return null;
    try {
        const context = await buildLiveContext(user);
        const response = await fetch(`${env.llm.baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${env.llm.apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: env.llm.model,
                temperature: 0.4,
                max_tokens: 300,
                messages: [
                    {
                        role: 'system',
                        content:
                            'You are the Haramaya University Lost & Found assistant. Help students, finders, security officers and administrators. ' +
                            'Answer briefly (max 120 words) and in the same language as the user (English, Amharic or Afaan Oromoo). ' +
                            'Never invent personal data, never reveal other users private details or claim evidence, and never promise that a claim is approved. ' +
                            'Use the live context for counts and statuses. If you are unsure, point the user to the relevant page (Report Lost, Browse Items, My Claims, Possible Matches, Claim Verification).\n\n' +
                            `Signed-in user: ${user.fullName} (${user.role}).\nLive context:\n${context}`,
                    },
                    { role: 'user', content: rawMessage },
                ],
            }),
            signal: AbortSignal.timeout(env.llm.timeoutMs),
        });
        if (!response.ok) {
            logger.warn({ status: response.status }, 'LLM reply failed');
            return null;
        }
        const data = (await response.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
        };
        const reply = data.choices?.[0]?.message?.content?.trim();
        return reply || null;
    } catch (error) {
        logger.warn({ error: String(error) }, 'LLM assistant unavailable; using rule-based replies');
        return null;
    }
}

function suggestionsFor(role: string): string[] {
    return role === 'user' ? USER_SUGGESTIONS : STAFF_SUGGESTIONS;
}

function escapeRegex(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function extractSearchTerm(text: string): string {
    return text
        .replace(
            /\b(do you (have|got)|i am looking for|i'm looking for|looking for|search for|search|find|any|a|an|the|please|item|items)\b/g,
            ' '
        )
        .replace(/[?.!,:;]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

async function chatReply(
    user: { id: string; role: string; fullName: string },
    rawMessage: string
): Promise<ChatbotReply> {
    const text = rawMessage.toLowerCase().trim();
    const suggestions = suggestionsFor(user.role);
    const base = { suggestions, items: [] as ChatbotItemRef[] };

    if (!text) {
        return { ...base, reply: 'Ask me about lost and found reports, claims, matches or item collection.' };
    }

    if (/[\u1200-\u137F]/.test(rawMessage)) {
        const llm = await tryLlmReply(user, rawMessage);
        if (llm) return { ...base, reply: llm };
    }

    if (/^(hi|hello|hey|greetings|good (morning|afternoon|evening))\b/.test(text)) {
        return {
            ...base,
            reply: `Hello ${user.fullName.split(' ')[0]}! I can help with reporting items, checking claims, finding possible matches and explaining collection steps. What would you like to know?`,
        };
    }

    if (/^(thanks|thank you|ok|okay|great)\b/.test(text)) {
        return { ...base, reply: 'You are welcome. Anything else I can help you with?' };
    }

    // Claim status
    if (text.includes('claim') && /\b(my|status|track|progress|state)\b/.test(text)) {
        if (user.role === 'user') {
            const claims = await Claim.find({ claimant: user.id })
                .sort({ createdAt: -1 })
                .limit(3)
                .populate<{ item: { itemName?: string } }>('item', 'itemName');
            if (claims.length === 0) {
                return {
                    ...base,
                    reply: 'You have not submitted any claims yet. Open a found item you recognise and use "Submit a claim".',
                };
            }
            const summary = claims
                .map((claim) => {
                    const status = claim.status.replace(/_/g, ' ');
                    const name = claim.item?.itemName ?? 'item';
                    return `- ${claim.claimRef} (${name}): ${status}`;
                })
                .join('\n');
            return {
                ...base,
                reply: `Your latest claims:\n${summary}\n\nYou can also check My Claims for details.`,
            };
        }
        const [pending, underReview] = await Promise.all([
            Claim.countDocuments({ status: 'pending' }),
            Claim.countDocuments({ status: 'under_review' }),
        ]);
        return {
            ...base,
            reply: `${pending} claim(s) are pending and ${underReview} are under review. Open Claim Verification to process them.`,
        };
    }

    // Claim how-to
    if (text.includes('claim')) {
        if (/how many|count|pending|waiting/.test(text)) {
            const pending = await Claim.countDocuments({ status: { $in: ['pending', 'under_review'] } });
            return { ...base, reply: `There are ${pending} claim(s) waiting for review right now.` };
        }
        return {
            ...base,
            reply:
                'To claim a found item: 1) open the item and choose "Submit a claim", 2) describe the item and provide private details only the owner would know, 3) the security office reviews your claim, 4) once approved, schedule collection from My Claims.',
        };
    }

    // Report help
    if (/\b(lost|missing)\b/.test(text) && /report|register|what should|how do i|where do i/.test(text)) {
        return {
            ...base,
            reply:
                'To report a lost item: open "Report Lost Item", describe the item (name, category, colour, brand), add the date and location you lost it, then submit. The system immediately searches for possible matches.',
        };
    }
    if (/\b(found)\b/.test(text) && /report|register|hand|security/.test(text)) {
        return {
            ...base,
            reply:
                'To report a found item: open "Report Found Item", describe the item, add where you found it and whether you handed it to security. Staff can track custody and show a QR code for the item.',
        };
    }

    // Collection / office
    if (/collect|pick ?up|hand over|security office|where.*item/.test(text)) {
        return {
            ...base,
            reply:
                'Approved items are collected at the security office. After your claim is approved, open My Claims and schedule a collection slot; staff mark the item as returned when you collect it.',
        };
    }

    // Matches
    if (/\bmatch(es)?\b/.test(text)) {
        if (text.includes('my')) {
            const myItems = await Item.find({ reportedBy: user.id }).select('_id');
            const total = await Match.countDocuments({
                lostItem: { $in: myItems.map((item) => item._id) },
                matchStatus: 'suggested',
            });
            return {
                ...base,
                reply:
                    total > 0
                        ? `You have ${total} suggested match(es). Open Possible Matches to review them and confirm the right one.`
                        : 'There are no suggested matches for your reports yet. We will notify you as soon as a found item matches.',
            };
        }
        return {
            ...base,
            reply:
                'Possible matches are created automatically when a lost report looks like a found item. Open Possible Matches to confirm or dismiss them. Confirming a match helps you file a claim faster.',
        };
    }

    // Staff verification help
    if (/verify|verification|review claim|process claim/.test(text)) {
        return {
            ...base,
            reply:
                'Security officers review claims in Claim Verification: compare the claim explanation and private details with the physical item, then approve or reject with a reason. Approval unlocks collection scheduling.',
        };
    }

    if (/custody|assigned items|handed/.test(text)) {
        return {
            ...base,
            reply:
                'Custody is tracked per found item. In Assigned Items, officers can move items between the finder, security office and lockers, record notes and view the full custody history timeline. Each found item also has a QR code for quick lookup.',
        };
    }

    // How-many stats
    if (/how many|how much|count|total|statistics|stats/.test(text)) {
        if (text.includes('claim')) {
            const pending = await Claim.countDocuments({ status: { $in: ['pending', 'under_review'] } });
            return { ...base, reply: `There are ${pending} claim(s) waiting for review right now.` };
        }
        if (text.includes('custody')) {
            const custody = await Item.countDocuments({ itemType: 'FOUND', custodyStatus: { $ne: 'released' } });
            return { ...base, reply: `${custody} found item(s) are currently in custody.` };
        }
        if (text.includes('found')) {
            const found = await Item.countDocuments({ itemType: 'FOUND', itemStatus: { $in: PUBLIC_STATUSES } });
            return { ...base, reply: `There are ${found} found item(s) available to search right now.` };
        }
        if (text.includes('lost')) {
            const lost = await Item.countDocuments({ itemType: 'LOST', itemStatus: { $in: PUBLIC_STATUSES } });
            return { ...base, reply: `${lost} lost item report(s) are currently active.` };
        }
        return {
            ...base,
            reply: 'You can see live totals with charts on the dashboard and Analytics page.',
        };
    }

    // Item search
    if (/search|find|looking for|do you have/.test(text) || text.split(/\s+/).length <= 4) {
        const term = extractSearchTerm(text);
        if (term.length < 2) {
            return {
                ...base,
                reply: 'What item are you looking for? For example: "search black wallet" or "find blue water bottle".',
            };
        }
        const regex = new RegExp(escapeRegex(term), 'i');
        const items = await Item.find({
            itemType: 'FOUND',
            itemStatus: { $in: PUBLIC_STATUSES },
            $or: [{ itemName: regex }, { description: regex }, { color: regex }, { brand: regex }],
        })
            .sort({ createdAt: -1 })
            .limit(3)
            .select('reportRef itemName itemType itemStatus');

        if (items.length === 0) {
            return {
                ...base,
                reply: `I could not find any found items matching "${term}". Try a different word, or report it as lost so we can match it automatically.`,
            };
        }
        return {
            ...base,
            items: items.map((item) => ({
                id: item.id,
                itemName: item.itemName,
                itemType: item.itemType,
                itemStatus: item.itemStatus,
                reportRef: item.reportRef,
            })),
            reply: `I found ${items.length} found item(s) matching "${term}":`,
        };
    }

    const llm = await tryLlmReply(user, rawMessage);
    if (llm) return { ...base, reply: llm };

    return {
        ...base,
        reply:
            'I can help with reporting lost or found items, finding items, checking claims, matches and collection steps. Try one of the suggestions below.',
    };
}

export default chatReply;
