import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export interface IMessage extends Document {
    claim: Types.ObjectId;
    sender: Types.ObjectId;
    body: string;
    createdAt: Date;
    updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
    {
        claim: { type: Schema.Types.ObjectId, ref: 'Claim', required: true, index: true },
        sender: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        body: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    },
    { timestamps: true }
);

messageSchema.index({ claim: 1, createdAt: 1 });

export const Message: Model<IMessage> =
    (mongoose.models.Message as Model<IMessage>) ??
    mongoose.model<IMessage>('Message', messageSchema);
