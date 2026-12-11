import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ILocation extends Document {
    name: string;
    code?: string;
    building?: string;
    description?: string;
    latitude?: number;
    longitude?: number;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const locationSchema = new Schema<ILocation>(
    {
        name: { type: String, required: true, unique: true, trim: true, maxlength: 120 },
        code: { type: String, trim: true, uppercase: true, maxlength: 20 },
        building: { type: String, trim: true, maxlength: 120 },
        description: { type: String, trim: true, maxlength: 300 },
        latitude: { type: Number, min: -90, max: 90 },
        longitude: { type: Number, min: -180, max: 180 },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

export const Location: Model<ILocation> =
    (mongoose.models.Location as Model<ILocation>) ??
    mongoose.model<ILocation>('Location', locationSchema);
