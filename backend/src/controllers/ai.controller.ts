import type { Request, Response } from 'express';
import { AppError, asyncHandler } from '../utils';
import {
    analyzeImageBuffer,
    compareImageBuffers,
    describeItem,
    getSettings,
    isAiAvailable,
} from '../services';
import type { AuthRequest } from '../middleware';

export const getAiStatus = asyncHandler(async (_req: Request, res: Response) => {
    res.json({ success: true, data: { available: await isAiAvailable() } });
});

export const getMatchingSettings = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    const settings = await getSettings();
    res.json({
        success: true,
        data: {
            matchThreshold: settings.matchThreshold,
            imageMatchWeight: settings.imageMatchWeight,
            metadataWeight: 100 - settings.imageMatchWeight,
        },
    });
});

export const analyzeUpload = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const file = (req.files as Express.Multer.File[] | undefined)?.[0];
    if (!file) throw new AppError(400, 'Upload one image in the "images" field');

    const analysis = await analyzeImageBuffer(file.buffer, file.originalname);
    if (!analysis) {
        throw new AppError(503, 'The AI service is unavailable right now.');
    }

    res.json({ success: true, data: analysis });
});

export const compareUploads = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (files.length !== 2) {
        throw new AppError(400, 'Upload exactly two images in the "images" field');
    }

    const similarity = await compareImageBuffers(files[0].buffer, files[1].buffer);
    if (!similarity) {
        throw new AppError(503, 'The AI service is unavailable right now.');
    }

    res.json({ success: true, data: similarity });
});

export const generateDescription = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { itemType, itemName, category, color, brand, location, eventDate, notes } = req.body;

    const description = await describeItem({
        itemType,
        itemName,
        category,
        color,
        brand,
        location,
        eventDate,
        notes,
    });

    if (!description) {
        throw new AppError(
            503,
            'The AI service is unavailable right now. Please write the description manually.'
        );
    }

    res.json({ success: true, data: { description } });
});
