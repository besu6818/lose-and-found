import { MATCH_IMAGE_WEIGHT, MATCH_WEIGHTS } from '../config/constants';
import { Item, Match, type IItem, type MatchingFactors } from '../models';
import { createNotification } from './notification.service';
import { getSettings } from './settings.service';

const STOP_WORDS = new Set([
    'the', 'a', 'an', 'and', 'or', 'of', 'in', 'on', 'at', 'to', 'for', 'with', 'my', 'i', 'was',
    'is', 'it', 'this', 'that', 'very', 'lost', 'found', 'item', 'please', 'near', 'somewhere',
]);

const DAY_MS = 24 * 60 * 60 * 1000;
const OPEN_LOST_STATUSES = ['open', 'matched'];
const OPEN_FOUND_STATUSES = ['open', 'matched', 'claim_pending'];

function tokenize(text?: string): string[] {
    if (!text) return [];
    return text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function jaccard(a: string[], b: string[]): number {
    if (a.length === 0 || b.length === 0) return 0;
    const setA = new Set(a);
    const setB = new Set(b);
    let intersection = 0;
    for (const token of setA) if (setB.has(token)) intersection += 1;
    const union = setA.size + setB.size - intersection;
    return union === 0 ? 0 : intersection / union;
}

function textSimilarity(a?: string, b?: string, containmentWeight = 0.25): number {
    const left = (a ?? '').toLowerCase().trim();
    const right = (b ?? '').toLowerCase().trim();
    if (!left || !right) return 0;
    if (left === right) return 1;

    const overlap = jaccard(tokenize(left), tokenize(right));
    const contained = left.includes(right) || right.includes(left) ? 1 : 0;
    return Math.min(1, overlap * (1 - containmentWeight) + contained * containmentWeight);
}

function colorSimilarity(a?: string, b?: string): number {
    const left = (a ?? '').toLowerCase().trim();
    const right = (b ?? '').toLowerCase().trim();
    if (!left || !right) return 0;
    if (left === right) return 1;
    if (left.includes(right) || right.includes(left)) return 0.75;
    return jaccard(tokenize(left), tokenize(right)) * 0.8;
}

function locationSimilarity(lost: IItem, found: IItem): number {
    if (String(lost.location) === String(found.location)) return 1;
    return textSimilarity(lost.locationName, found.locationName) * 0.8;
}

function dateProximity(lostDate: Date, foundDate: Date): number {
    const diffDays = Math.abs(lostDate.getTime() - foundDate.getTime()) / DAY_MS;
    if (diffDays <= 3) return 1;
    if (diffDays <= 7) return 0.85;
    if (diffDays <= 14) return 0.7;
    if (diffDays <= 30) return 0.45;
    if (diffDays <= 60) return 0.2;
    return 0;
}

function descriptionSimilarity(lost: IItem, found: IItem): number {
    const left = `${lost.description} ${lost.brand ?? ''} ${lost.ocrText ?? ''}`;
    const right = `${found.description} ${found.brand ?? ''} ${found.ocrText ?? ''}`;
    return jaccard(tokenize(left), tokenize(right));
}

function hammingSimilarity(a?: string, b?: string): number | null {
    if (!a || !b || a.length !== b.length || !/^[0-9a-f]+$/i.test(a) || !/^[0-9a-f]+$/i.test(b)) {
        return null;
    }
    let distance = 0;
    for (let index = 0; index < a.length; index += 1) {
        const xor = parseInt(a[index], 16) ^ parseInt(b[index], 16);
        distance += xor.toString(2).split('1').length - 1;
    }
    return Math.max(0, 1 - distance / (a.length * 4));
}

function profileSimilarity(a?: number[], b?: number[]): number | null {
    if (!a?.length || !b?.length || a.length !== b.length || a.length % 8 !== 0) return null;
    const channels = a.length / 8;
    let total = 0;
    for (let channel = 0; channel < channels; channel += 1) {
        let intersection = 0;
        for (let bin = channel * 8; bin < channel * 8 + 8; bin += 1) {
            intersection += Math.min(a[bin], b[bin]);
        }
        total += intersection;
    }
    return Math.min(1, total / channels);
}

/** Similarity from stored AI fingerprints; null when the pair cannot be compared. */
function imageSimilarity(lost: IItem, found: IItem): number | null {
    const hash = hammingSimilarity(lost.ai?.dhash, found.ai?.dhash);
    const profile = profileSimilarity(lost.ai?.colorProfile, found.ai?.colorProfile);
    if (hash === null && profile === null) return null;
    if (hash !== null && profile !== null) return Math.round((hash * 0.6 + profile * 0.4) * 100) / 100;
    return Math.round(((hash ?? profile) as number) * 100) / 100;
}

export interface MatchResult {
    score: number;
    metadataScore: number;
    imageSimilarityScore?: number;
    factors: MatchingFactors;
}

export function computeMatch(
    lost: IItem,
    found: IItem,
    imageWeight: number = MATCH_IMAGE_WEIGHT
): MatchResult {
    const factors: MatchingFactors = {
        category: String(lost.category) === String(found.category) ? 1 : 0,
        name: textSimilarity(lost.itemName, found.itemName, 0.3),
        color: colorSimilarity(lost.color, found.color),
        location: locationSimilarity(lost, found),
        date: dateProximity(lost.eventDate, found.eventDate),
        description: descriptionSimilarity(lost, found),
    };

    const textScore =
        factors.category * MATCH_WEIGHTS.category +
        factors.name * MATCH_WEIGHTS.name +
        factors.color * MATCH_WEIGHTS.color +
        factors.location * MATCH_WEIGHTS.location +
        factors.date * MATCH_WEIGHTS.date +
        factors.description * MATCH_WEIGHTS.description;

    const metadataScore = Math.round(textScore);
    const image = imageSimilarity(lost, found);
    if (image === null) {
        return { score: metadataScore, metadataScore, factors };
    }

    const weight = Math.min(50, Math.max(0, imageWeight));
    factors.image = image;
    const imageSimilarityScore = Math.round(image * 100);
    const score = Math.round((metadataScore * (100 - weight) + imageSimilarityScore * weight) / 100);
    return { score, metadataScore, imageSimilarityScore, factors };
}

interface CandidateResult extends MatchResult {
    other: IItem;
}

async function persistMatches(
    anchor: IItem,
    candidates: IItem[],
    threshold: number,
    imageWeight: number
): Promise<CandidateResult[]> {
    const scored = candidates
        .map((other) => ({ other, ...computeMatch(anchor, other, imageWeight) }))
        .filter((entry) => entry.score >= threshold)
        .sort((a, b) => b.score - a.score)
        .slice(0, 20);

    const created: CandidateResult[] = [];

    for (const entry of scored) {
        const lostItem = anchor.itemType === 'LOST' ? anchor._id : entry.other._id;
        const foundItem = anchor.itemType === 'FOUND' ? anchor._id : entry.other._id;

        const existing = await Match.findOne({ lostItem, foundItem }).select('_id');
        await Match.findOneAndUpdate(
            { lostItem, foundItem },
            {
                $set: {
                    matchScore: entry.score,
                    metadataScore: entry.metadataScore,
                    imageSimilarityScore: entry.imageSimilarityScore,
                    combinedScore: entry.score,
                    matchingFactors: entry.factors,
                },
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        );

        if (!existing) created.push(entry);
    }

    return created;
}

async function notifyLostReporter(lost: IItem, matches: CandidateResult[]): Promise<void> {
    if (matches.length === 0) return;

    if (lost.itemStatus === 'open') {
        lost.itemStatus = 'matched';
        await lost.save();
    }

    const best = matches[0];
    await createNotification({
        user: lost.reportedBy,
        type: 'match_found',
        title: 'Possible match found',
        message:
            matches.length === 1
                ? `A found item looks like your lost ${lost.itemName} (${best.score}% match). Review it and submit a claim if it is yours.`
                : `${matches.length} found items look like your lost ${lost.itemName}. The strongest is a ${best.score}% match.`,
        link: '/matches',
        item: lost._id,
    });
}

/** Compares a newly reported lost item against every available found item. */
export async function runMatchingForLostItem(lostItemId: string): Promise<number> {
    const lost = await Item.findById(lostItemId).select('+ocrText');
    if (!lost || lost.itemType !== 'LOST') return 0;
    if (!OPEN_LOST_STATUSES.includes(lost.itemStatus)) return 0;

    const { matchThreshold, imageMatchWeight } = await getSettings();
    const candidates = await Item.find({
        itemType: 'FOUND',
        itemStatus: { $in: OPEN_FOUND_STATUSES },
        deletedAt: null,
        archivedAt: null,
    }).select('+ocrText');

    const created = await persistMatches(lost, candidates, matchThreshold, imageMatchWeight);
    await notifyLostReporter(lost, created);

    return created.length;
}

/** Compares a newly reported found item against every open lost item. */
export async function runMatchingForFoundItem(foundItemId: string): Promise<number> {
    const found = await Item.findById(foundItemId).select('+ocrText');
    if (!found || found.itemType !== 'FOUND') return 0;
    if (!OPEN_FOUND_STATUSES.includes(found.itemStatus)) return 0;

    const { matchThreshold, imageMatchWeight } = await getSettings();
    const lostItems = await Item.find({
        itemType: 'LOST',
        itemStatus: { $in: OPEN_LOST_STATUSES },
        deletedAt: null,
        archivedAt: null,
    }).select('+ocrText');

    const created = await persistMatches(found, lostItems, matchThreshold, imageMatchWeight);

    for (const entry of created) {
        const lost = entry.other;
        if (lost.itemStatus === 'open') {
            lost.itemStatus = 'matched';
            await lost.save();
        }
        await createNotification({
            user: lost.reportedBy,
            type: 'match_found',
            title: 'Possible match found',
            message: `A found item looks like your lost ${lost.itemName} (${entry.score}% match). Review it and submit a claim if it is yours.`,
            link: '/matches',
            item: lost._id,
        });
    }

    return created.length;
}

export async function runMatchingForAllOpenLostItems(): Promise<number> {
    const lostItems = await Item.find({
        itemType: 'LOST',
        itemStatus: { $in: OPEN_LOST_STATUSES },
        deletedAt: null,
        archivedAt: null,
    }).select('_id');

    let total = 0;
    for (const item of lostItems) {
        total += await runMatchingForLostItem(item.id);
    }
    return total;
}
