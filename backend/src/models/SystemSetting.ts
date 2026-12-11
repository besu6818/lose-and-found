import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { env } from '../config/env';

export interface ISystemSetting extends Document {
    key: string;
    organizationName: string;
    allowRegistration: boolean;
    matchThreshold: number;
    imageMatchWeight: number;
    maxImagesPerItem: number;
    claimAutoCloseDays: number;
    contactEmail: string;
    maintenanceNotice: string;
    updatedBy?: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export const DEFAULT_SETTINGS = {
    key: 'global',
    organizationName: 'University Lost and Found Office',
    allowRegistration: true,
    matchThreshold: env.matchThreshold,
    imageMatchWeight: 15,
    maxImagesPerItem: 5,
    claimAutoCloseDays: 30,
    contactEmail: 'lostandfound@university.edu',
    maintenanceNotice: '',
};

const systemSettingSchema = new Schema<ISystemSetting>(
    {
        key: { type: String, required: true, unique: true, default: 'global' },
        organizationName: { type: String, required: true, trim: true, maxlength: 150 },
        allowRegistration: { type: Boolean, default: true },
        matchThreshold: { type: Number, min: 0, max: 100, default: DEFAULT_SETTINGS.matchThreshold },
        imageMatchWeight: { type: Number, min: 0, max: 50, default: DEFAULT_SETTINGS.imageMatchWeight },
        maxImagesPerItem: { type: Number, min: 1, max: 5, default: 5 },
        claimAutoCloseDays: { type: Number, min: 1, max: 365, default: 30 },
        contactEmail: { type: String, trim: true, maxlength: 150 },
        maintenanceNotice: { type: String, trim: true, maxlength: 500, default: '' },
        updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
);

export const SystemSetting: Model<ISystemSetting> =
    (mongoose.models.SystemSetting as Model<ISystemSetting>) ??
    mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);
