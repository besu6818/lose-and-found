import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import {
    CONTACT_PREFERENCES,
    CUSTODY_STATUSES,
    ITEM_CONDITIONS,
    ITEM_STATUSES,
    ITEM_TYPES,
} from '../config/constants';

export type ItemType = (typeof ITEM_TYPES)[number];
export type ItemStatus = (typeof ITEM_STATUSES)[number];
export type CustodyStatus = (typeof CUSTODY_STATUSES)[number];
export type ItemCondition = (typeof ITEM_CONDITIONS)[number];
export type ContactPreference = (typeof CONTACT_PREFERENCES)[number];

export interface ICustodyEntry {
    _id?: unknown;
    custodyStatus: CustodyStatus;
    custodyLocation?: string;
    assignedTo?: Types.ObjectId;
    assignedToName?: string;
    note?: string;
    actor?: Types.ObjectId;
    actorName?: string;
    createdAt: Date;
}

export interface IAiColor {
    name: string;
    hex: string;
    ratio: number;
}

export interface IAiAnalysis {
    engine: string;
    tags: string[];
    colors: IAiColor[];
    caption?: string;
    dhash?: string;
    colorProfile?: number[];
    analyzedAt: Date;
}

export interface IItem extends Document {
    reportRef: string;
    itemType: ItemType;
    itemName: string;
    category: Types.ObjectId;
    description: string;
    color: string;
    brand?: string;
    images: string[];
    location: Types.ObjectId;
    locationName: string;
    eventDate: Date;
    reportedBy: Types.ObjectId;
    contactPreference: ContactPreference;
    privateDetails?: string;
    itemCondition?: ItemCondition;
    handedToSecurity: boolean;
    custodyStatus: CustodyStatus;
    custodyLocation?: string;
    custodyHistory: ICustodyEntry[];
    assignedTo?: Types.ObjectId;
    qrToken?: string;
    ai?: IAiAnalysis;
    ocrText?: string;
    deletedAt?: Date;
    archivedAt?: Date;
    itemStatus: ItemStatus;
    isSuspicious: boolean;
    flagReason?: string;
    flaggedBy?: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

const custodyEntrySchema = new Schema<ICustodyEntry>(
    {
        custodyStatus: { type: String, enum: CUSTODY_STATUSES, required: true },
        custodyLocation: { type: String, trim: true, maxlength: 200 },
        assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
        assignedToName: { type: String, trim: true, maxlength: 120 },
        note: { type: String, trim: true, maxlength: 500 },
        actor: { type: Schema.Types.ObjectId, ref: 'User' },
        actorName: { type: String, trim: true, maxlength: 120 },
        createdAt: { type: Date, default: Date.now },
    },
    { _id: true }
);

const aiAnalysisSchema = new Schema<IAiAnalysis>(
    {
        engine: { type: String, trim: true, default: 'heuristic-pillow' },
        tags: { type: [String], default: [] },
        colors: {
            type: [
                new Schema<IAiColor>(
                    {
                        name: { type: String, required: true },
                        hex: { type: String, required: true },
                        ratio: { type: Number, required: true },
                    },
                    { _id: false }
                ),
            ],
            default: [],
        },
        caption: { type: String, trim: true, maxlength: 500 },
        dhash: { type: String, trim: true },
        colorProfile: { type: [Number], default: [] },
        analyzedAt: { type: Date, default: Date.now },
    },
    { _id: false }
);

const itemSchema = new Schema<IItem>(
    {
        reportRef: { type: String, required: true, unique: true, uppercase: true, trim: true },
        itemType: { type: String, enum: ITEM_TYPES, required: true },
        itemName: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
        category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
        description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
        color: { type: String, required: true, trim: true, maxlength: 40 },
        brand: { type: String, trim: true, maxlength: 80 },
        images: { type: [String], default: [] },
        location: { type: Schema.Types.ObjectId, ref: 'Location', required: true },
        locationName: { type: String, required: true, trim: true },
        eventDate: { type: Date, required: true },
        reportedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        contactPreference: { type: String, enum: CONTACT_PREFERENCES, default: 'in_app' },
        privateDetails: { type: String, trim: true, maxlength: 1500, select: false },
        itemCondition: { type: String, enum: ITEM_CONDITIONS },
        handedToSecurity: { type: Boolean, default: false },
        custodyStatus: { type: String, enum: CUSTODY_STATUSES, default: 'with_finder' },
        custodyLocation: { type: String, trim: true, maxlength: 200 },
        custodyHistory: { type: [custodyEntrySchema], default: [] },
        qrToken: { type: String, unique: true, sparse: true, trim: true },
        ai: { type: aiAnalysisSchema, default: undefined },
        ocrText: { type: String, trim: true, maxlength: 2000, select: false },
        deletedAt: { type: Date, index: true },
        archivedAt: { type: Date, index: true },
        assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
        itemStatus: { type: String, enum: ITEM_STATUSES, default: 'open' },
        isSuspicious: { type: Boolean, default: false },
        flagReason: { type: String, trim: true, maxlength: 500 },
        flaggedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

itemSchema.index({ itemType: 1, itemStatus: 1, createdAt: -1 });
itemSchema.index({ category: 1, location: 1, eventDate: -1 });
itemSchema.index({ reportedBy: 1, createdAt: -1 });
itemSchema.index({ assignedTo: 1, itemStatus: 1 });
itemSchema.index({ isSuspicious: 1, createdAt: -1 });
itemSchema.index(
    { itemName: 'text', description: 'text', brand: 'text', color: 'text', locationName: 'text' },
    {
        name: 'item_text',
        weights: { itemName: 10, description: 5, brand: 5, color: 3, locationName: 3 },
    }
);

export const Item: Model<IItem> =
    (mongoose.models.Item as Model<IItem>) ?? mongoose.model<IItem>('Item', itemSchema);
