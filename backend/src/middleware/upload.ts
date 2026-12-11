import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const itemImageDir = path.join(env.uploadDir, 'items');
export const evidenceDir = path.join(env.uploadDir, 'evidence');
export const avatarDir = path.join(env.uploadDir, 'avatars');

fs.mkdirSync(itemImageDir, { recursive: true });
fs.mkdirSync(evidenceDir, { recursive: true });
fs.mkdirSync(avatarDir, { recursive: true });

function fileFilter(
    _req: Express.Request,
    file: Express.Multer.File,
    cb: multer.FileFilterCallback
): void {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
        cb(new AppError(400, 'Only JPG, PNG and WEBP images are allowed'));
        return;
    }
    cb(null, true);
}

// Uploads are buffered in memory and persisted by storage.service (local disk or S3).
const limits = { fileSize: env.maxUploadSizeMb * 1024 * 1024, files: 5 };
const memory = multer.memoryStorage();

export const uploadItemImages = multer({ storage: memory, fileFilter, limits }).array('images', 5);

export const uploadEvidence = multer({ storage: memory, fileFilter, limits }).array('evidence', 5);

export const uploadAvatar = multer({
    storage: memory,
    fileFilter,
    limits: { fileSize: env.maxUploadSizeMb * 1024 * 1024, files: 1 },
}).single('avatar');

// AI analysis does not persist the uploads; keep them in memory only.
export const uploadAiImages = multer({
    storage: memory,
    fileFilter,
    limits: { fileSize: env.maxUploadSizeMb * 1024 * 1024, files: 2 },
}).array('images', 2);
