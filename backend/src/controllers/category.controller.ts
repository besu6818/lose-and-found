import type { Response } from 'express';
import { Category, Item } from '../models';
import { AppError, asyncHandler, toBool } from '../utils';
import type { AuthRequest } from '../middleware/auth';
import { logAudit } from '../services';

function slugify(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export const listCategories = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const includeInactive = toBool(req.query.includeInactive) && req.user?.role === 'admin';
    const filter = includeInactive ? {} : { isActive: true };

    const categories = await Category.find(filter).sort({ name: 1 });
    res.json({ success: true, data: categories });
});

export const getCategory = asyncHandler(async (req, res: Response) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new AppError(404, 'Category not found');

    res.json({ success: true, data: category });
});

export const createCategory = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { name, description, icon, isActive } = req.body;
    const slug = slugify(name);

    if (await Category.exists({ $or: [{ name }, { slug }] })) {
        throw new AppError(409, 'A category with this name already exists');
    }

    const category = await Category.create({
        name,
        slug,
        description,
        icon,
        isActive: isActive === undefined ? true : toBool(isActive),
    });

    await logAudit({
        actor: req.user,
        action: 'category.created',
        targetType: 'Category',
        targetId: category.id,
        metadata: { name },
        req,
    });

    res.status(201).json({ success: true, message: 'Category created', data: category });
});

export const updateCategory = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new AppError(404, 'Category not found');

    const { name, description, icon, isActive } = req.body;
    if (name !== undefined && name !== category.name) {
        const slug = slugify(name);
        if (await Category.exists({ _id: { $ne: category._id }, $or: [{ name }, { slug }] })) {
            throw new AppError(409, 'A category with this name already exists');
        }
        category.name = name;
        category.slug = slug;
    }
    if (description !== undefined) category.description = description;
    if (icon !== undefined) category.icon = icon;
    if (isActive !== undefined) category.isActive = toBool(isActive);

    await category.save();

    await logAudit({
        actor: req.user,
        action: 'category.updated',
        targetType: 'Category',
        targetId: category.id,
        req,
    });

    res.json({ success: true, message: 'Category updated', data: category });
});

export const deleteCategory = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const category = await Category.findById(req.params.id);
    if (!category) throw new AppError(404, 'Category not found');

    const itemCount = await Item.countDocuments({ category: category._id });
    if (itemCount > 0) {
        throw new AppError(
            409,
            `This category is used by ${itemCount} item(s). Deactivate it instead of deleting.`
        );
    }

    await category.deleteOne();

    await logAudit({
        actor: req.user,
        action: 'category.deleted',
        targetType: 'Category',
        targetId: category.id,
        metadata: { name: category.name },
        req,
    });

    res.json({ success: true, message: 'Category deleted' });
});
