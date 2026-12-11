import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { MATCH_STATUSES } from '../config/constants';

export type MatchStatus = (typeof MATCH_STATUSES)[number];

export interface MatchingFactors {
    category: number;
    name: number;
    color: number;
    location: number;
    date: number;
    description: number;
    image?: number;
}

export interface IMatch extends Document {
    lostItem: Types.ObjectId;
    foundItem: Types.ObjectId;
    matchScore: number;
    metadataScore: number;
    imageSimilarityScore?: number;
    combinedScore: number;
    matchingFactors: MatchingFactors;
    matchStatus: MatchStatus;
    dismissedBy?: Types.ObjectId;
    dismissReason?: string;
    createdAt: Date;
    updatedAt: Date;
}

const factorSchema = new Schema<MatchingFactors>(
    {
        category: { type: Number, required: true, min: 0, max: 1 },
        name: { type: Number, required: true, min: 0, max: 1 },
        color: { type: Number, required: true, min: 0, max: 1 },
        location: { type: Number, required: true, min: 0, max: 1 },
        date: { type: Number, required: true, min: 0, max: 1 },
        description: { type: Number, required: true, min: 0, max: 1 },
        image: { type: Number, min: 0, max: 1 },
    },
    { _id: false }
);

const matchSchema = new Schema<IMatch>(
    {
        lostItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
        foundItem: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
        matchScore: { type: Number, required: true, min: 0, max: 100 },
        metadataScore: { type: Number, min: 0, max: 100, default: 0 },
        imageSimilarityScore: { type: Number, min: 0, max: 100 },
        combinedScore: { type: Number, min: 0, max: 100, default: 0 },
        matchingFactors: { type: factorSchema, required: true },
        matchStatus: { type: String, enum: MATCH_STATUSES, default: 'suggested' },
        dismissedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        dismissReason: { type: String, trim: true, maxlength: 500 },
    },
    { timestamps: true }
);

matchSchema.index({ lostItem: 1, foundItem: 1 }, { unique: true });
matchSchema.index({ lostItem: 1, matchScore: -1 });
matchSchema.index({ foundItem: 1, matchScore: -1 });

export const Match: Model<IMatch> =
    (mongoose.models.Match as Model<IMatch>) ?? mongoose.model<IMatch>('Match', matchSchema);
