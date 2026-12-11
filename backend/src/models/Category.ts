import mongoose, { Schema, type Document, type Model } from 'mongoose';

export interface ICategory extends Document {
    name: string;
    slug: string;
    description?: string;
    icon?: string;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
    {
        name: { type: String, required: true, unique: true, trim: true, maxlength: 80 },
        slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
        description: { type: String, trim: true, maxlength: 300 },
        icon: { type: String, trim: true, maxlength: 50 },
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
);

export const Category: Model<ICategory> =
    (mongoose.models.Category as Model<ICategory>) ??
    mongoose.model<ICategory>('Category', categorySchema);
