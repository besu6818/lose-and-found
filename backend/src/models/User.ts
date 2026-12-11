import mongoose, { Schema, type Document, type Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { ROLES, VERIFICATION_STATUSES } from '../config/constants';

export type UserRole = (typeof ROLES)[number];
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export interface NotificationPreferences {
    inApp: boolean;
    email: boolean;
    sms: boolean;
    push: boolean;
}

export interface PublicUser {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    organizationId?: string;
    role: UserRole;
    isActive: boolean;
    avatarUrl?: string;
    universityId?: string;
    verificationStatus: VerificationStatus;
    verificationNote?: string;
    notificationPreferences: NotificationPreferences;
    language: 'en' | 'am' | 'om';
    createdAt: Date;
    lastLoginAt?: Date;
}

export interface IUser extends Document {
    fullName: string;
    email: string;
    phone: string;
    organizationId?: string;
    passwordHash: string;
    role: UserRole;
    isActive: boolean;
    avatarUrl?: string;
    universityId?: string;
    verificationStatus: VerificationStatus;
    verificationNote?: string;
    notificationPreferences: NotificationPreferences;
    language: 'en' | 'am' | 'om';
    verifiedAt?: Date;
    verifiedBy?: mongoose.Types.ObjectId;
    resetPasswordToken?: string;
    resetPasswordExpires?: Date;
    lastLoginAt?: Date;
    createdAt: Date;
    updatedAt: Date;
    comparePassword(candidate: string): Promise<boolean>;
    toPublicJSON(): PublicUser;
}

const userSchema = new Schema<IUser>(
    {
        fullName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address'],
        },
        phone: { type: String, required: true, trim: true, maxlength: 20 },
        organizationId: { type: String, trim: true, maxlength: 50 },
        passwordHash: { type: String, required: true, select: false },
        role: { type: String, enum: ROLES, default: 'user', index: true },
        isActive: { type: Boolean, default: true },
        avatarUrl: { type: String, trim: true },
        universityId: { type: String, trim: true, uppercase: true, maxlength: 30, sparse: true, index: true },
        verificationStatus: { type: String, enum: VERIFICATION_STATUSES, default: 'unverified' },
        verificationNote: { type: String, trim: true, maxlength: 300 },
        notificationPreferences: {
            inApp: { type: Boolean, default: true },
            email: { type: Boolean, default: false },
            sms: { type: Boolean, default: false },
            push: { type: Boolean, default: false },
        },
        language: { type: String, enum: ['en', 'am', 'om'], default: 'en' },
        verifiedAt: { type: Date },
        verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        resetPasswordToken: { type: String, select: false },
        resetPasswordExpires: { type: Date, select: false },
        lastLoginAt: { type: Date },
    },
    { timestamps: true }
);

userSchema.methods.comparePassword = async function (this: IUser, candidate: string): Promise<boolean> {
    return bcrypt.compare(candidate, this.passwordHash);
};

userSchema.methods.toPublicJSON = function (this: IUser): PublicUser {
    return {
        id: this.id,
        fullName: this.fullName,
        email: this.email,
        phone: this.phone,
        organizationId: this.organizationId,
        role: this.role,
        isActive: this.isActive,
        avatarUrl: this.avatarUrl,
        universityId: this.universityId,
        verificationStatus: this.verificationStatus,
        verificationNote: this.verificationNote,
        notificationPreferences:
            this.notificationPreferences ?? { inApp: true, email: false, sms: false, push: false },
        language: this.language ?? 'en',
        createdAt: this.createdAt,
        lastLoginAt: this.lastLoginAt,
    };
};

export const User: Model<IUser> =
    (mongoose.models.User as Model<IUser>) ?? mongoose.model<IUser>('User', userSchema);
