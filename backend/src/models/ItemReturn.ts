import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { RETURN_STATUSES } from '../config/constants';

export type ReturnStatus = (typeof RETURN_STATUSES)[number];

export interface ReturnHistoryEntry {
    status: ReturnStatus;
    at: Date;
    by?: Types.ObjectId;
    note?: string;
}

export interface IItemReturn extends Document {
    returnRef: string;
    item: Types.ObjectId;
    claim: Types.ObjectId;
    returnedTo: Types.ObjectId;
    handledBy: Types.ObjectId;
    collectionLocation: string;
    scheduledDate: Date;
    completedAt?: Date;
    collectedBy?: Types.ObjectId;
    feedbackReference?: Types.ObjectId;
    status: ReturnStatus;
    notes?: string;
    history: ReturnHistoryEntry[];
    createdAt: Date;
    updatedAt: Date;
}

const historySchema = new Schema<ReturnHistoryEntry>(
    {
        status: { type: String, enum: RETURN_STATUSES, required: true },
        at: { type: Date, default: Date.now },
        by: { type: Schema.Types.ObjectId, ref: 'User' },
        note: { type: String, trim: true, maxlength: 500 },
    },
    { _id: false }
);

const itemReturnSchema = new Schema<IItemReturn>(
    {
        returnRef: { type: String, required: true, unique: true, uppercase: true, trim: true },
        item: { type: Schema.Types.ObjectId, ref: 'Item', required: true },
        claim: { type: Schema.Types.ObjectId, ref: 'Claim', required: true },
        returnedTo: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        handledBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        collectionLocation: { type: String, required: true, trim: true, maxlength: 200 },
        scheduledDate: { type: Date, required: true },
        completedAt: { type: Date },
        collectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        feedbackReference: { type: Schema.Types.ObjectId, ref: 'Feedback' },
        status: { type: String, enum: RETURN_STATUSES, default: 'scheduled' },
        notes: { type: String, trim: true, maxlength: 500 },
        history: { type: [historySchema], default: [] },
    },
    { timestamps: true }
);

itemReturnSchema.index({ item: 1, status: 1 });
itemReturnSchema.index({ returnedTo: 1, createdAt: -1 });
itemReturnSchema.index({ handledBy: 1, status: 1 });

export const ItemReturn: Model<IItemReturn> =
    (mongoose.models.ItemReturn as Model<IItemReturn>) ??
    mongoose.model<IItemReturn>('ItemReturn', itemReturnSchema);
