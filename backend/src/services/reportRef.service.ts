import crypto from 'crypto';
import type { Model } from 'mongoose';
import { Item, Claim, ItemReturn } from '../models';
import { AppError } from '../utils/AppError';

type RefTarget = 'item' | 'claim' | 'return';

const TARGETS: Record<RefTarget, { model: Model<never>; field: string; prefix: string }> = {
    item: { model: Item as unknown as Model<never>, field: 'reportRef', prefix: 'LF' },
    claim: { model: Claim as unknown as Model<never>, field: 'claimRef', prefix: 'CL' },
    return: { model: ItemReturn as unknown as Model<never>, field: 'returnRef', prefix: 'RT' },
};

/** Generates a human-friendly, collision-checked reference such as LF-20261208-A1B2C3. */
export async function generateRef(target: RefTarget): Promise<string> {
    const { model, field, prefix } = TARGETS[target];
    const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    for (let attempt = 0; attempt < 6; attempt += 1) {
        const random = crypto.randomBytes(3).toString('hex').toUpperCase();
        const ref = `${prefix}-${datePart}-${random}`;
        const exists = await model.exists({ [field]: ref } as never);
        if (!exists) return ref;
    }

    throw new AppError(500, 'Unable to generate a unique reference number');
}
