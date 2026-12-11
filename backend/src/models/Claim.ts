import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { CLAIM_STATUSES } from '../config/constants';

export type ClaimStatus = (typeof CLAIM_STATUSES)[number];

export interface IClaim extends Document {
    claimRef: string;
    item: Types.ObjectId;
    claimant: Types.ObjectId;
    explanation: string;
    purchaseDate?: Date;
    privateDetails: string;
    evidenceImages: string[];
    additionalInfo?: string;
    status: ClaimStatus;
    reviewedBy?: Types.ObjectId;
    reviewReason?: string;
    infoRequest?: string;
    infoRequestedAt?: Date;
    infoResponse?: string;
    infoRespondedAt?: Date;
    submittedAt: Date;
    reviewedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const claimSchema = new Schema<IClaim>(
    {
        claimRef: { type: String, required: true, unique: true, uppercase: true, trim: true },
        item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
        claimant: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        explanation: { type: String, required: true, trim: true, minlength: 20, maxlength: 2000 },
        purchaseDate: { type: Date },
        privateDetails: { type: String, required: true, trim: true, minlength: 5, maxlength: 1500 },
        evidenceImages: { type: [String], default: [], select: false },
        additionalInfo: { type: String, trim: true, maxlength: 1000 },
        status: { type: String, enum: CLAIM_STATUSES, default: 'pending' },
        reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        reviewReason: { type: String, trim: true, maxlength: 1000 },
        infoRequest: { type: String, trim: true, maxlength: 1000 },
        infoRequestedAt: { type: Date },
        infoResponse: { type: String, trim: true, maxlength: 1500 },
        infoRespondedAt: { type: Date },
        submittedAt: { type: Date, default: Date.now },
        reviewedAt: { type: Date },
    },
    { timestamps: true }
);

claimSchema.index({ item: 1, claimant: 1 });
claimSchema.index({ claimant: 1, createdAt: -1 });
claimSchema.index({ status: 1, createdAt: -1 });

export const Claim: Model<IClaim> =
    (mongoose.models.Claim as Model<IClaim>) ?? mongoose.model<IClaim>('Claim', claimSchema);
