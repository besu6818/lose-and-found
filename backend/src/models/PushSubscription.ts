import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IPushSubscription extends Document {
    user: Types.ObjectId;
    endpoint: string;
    p256dh: string;
    auth: string;
    userAgent?: string;
    createdAt: Date;
    updatedAt: Date;
}

const pushSubscriptionSchema = new Schema<IPushSubscription>(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
        endpoint: { type: String, required: true, unique: true },
        p256dh: { type: String, required: true },
        auth: { type: String, required: true },
        userAgent: { type: String, trim: true, maxlength: 300 },
    },
    { timestamps: true }
);

export const PushSubscription: Model<IPushSubscription> =
    (mongoose.models.PushSubscription as Model<IPushSubscription>) ??
    mongoose.model<IPushSubscription>('PushSubscription', pushSubscriptionSchema);
