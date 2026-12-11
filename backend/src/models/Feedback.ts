import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';
import { FEEDBACK_CATEGORIES, FEEDBACK_STATUSES } from '../config/constants';

export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface IFeedback extends Document {
    user: Types.ObjectId;
    return?: Types.ObjectId;
    rating: number;
    category: FeedbackCategory;
    message: string;
    status: FeedbackStatus;
    response?: string;
    respondedBy?: Types.ObjectId;
    respondedAt?: Date;
    createdAt: Date;
    updatedAt: Date;
}

const feedbackSchema = new Schema<IFeedback>(
    {
        user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        return: { type: Schema.Types.ObjectId, ref: 'ItemReturn' },
        rating: { type: Number, required: true, min: 1, max: 5 },
        category: { type: String, enum: FEEDBACK_CATEGORIES, default: 'service' },
        message: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
        status: { type: String, enum: FEEDBACK_STATUSES, default: 'new' },
        response: { type: String, trim: true, maxlength: 1000 },
        respondedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        respondedAt: { type: Date },
    },
    { timestamps: true }
);

feedbackSchema.index({ status: 1, createdAt: -1 });
feedbackSchema.index({ user: 1, createdAt: -1 });
feedbackSchema.index({ return: 1 }, { unique: true, sparse: true });

export const Feedback: Model<IFeedback> =
    (mongoose.models.Feedback as Model<IFeedback>) ??
    mongoose.model<IFeedback>('Feedback', feedbackSchema);
