import fs from 'fs/promises';
import path from 'path';
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { Response } from 'express';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export type UploadFolder = 'items' | 'avatars' | 'evidence';

export interface StoredUpload {
    filename: string;
    url: string;
}

const MIME_EXTENSIONS: Record<string, string> = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
};
const ALLOWED_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

let s3: S3Client | null = null;

function getS3(): S3Client {
    if (!s3) {
        s3 = new S3Client({
            region: env.s3.region,
            endpoint: env.s3.endpoint,
            forcePathStyle: Boolean(env.s3.endpoint),
            credentials:
                env.s3.accessKeyId && env.s3.secretAccessKey
                    ? { accessKeyId: env.s3.accessKeyId, secretAccessKey: env.s3.secretAccessKey }
                    : undefined,
        });
    }
    return s3;
}

function uniqueFilename(file: Express.Multer.File): string {
    const rawExt = path.extname(file.originalname).toLowerCase();
    const ext = ALLOWED_EXTENSIONS.includes(rawExt)
        ? rawExt
        : MIME_EXTENSIONS[file.mimetype] ?? '.jpg';
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    return `${unique}${ext}`;
}

function s3Url(folder: UploadFolder, filename: string): string {
    if (env.s3.publicBaseUrl) return `${env.s3.publicBaseUrl}/${folder}/${filename}`;
    return `https://${env.s3.bucket}.s3.${env.s3.region}.amazonaws.com/${folder}/${filename}`;
}

/** Persists one multer memory upload to local disk or S3, returning its public URL. */
export async function persistUpload(
    folder: UploadFolder,
    file: Express.Multer.File
): Promise<StoredUpload> {
    const filename = uniqueFilename(file);

    if (env.storageDriver === 's3') {
        if (!env.s3.bucket) throw new Error('S3_BUCKET is not configured');
        await getS3().send(
            new PutObjectCommand({
                Bucket: env.s3.bucket,
                Key: `${folder}/${filename}`,
                Body: file.buffer,
                ContentType: file.mimetype,
                CacheControl: folder === 'evidence' ? 'no-store' : 'public, max-age=604800',
            })
        );
        return { filename, url: s3Url(folder, filename) };
    }

    const destination = path.join(env.uploadDir, folder);
    await fs.mkdir(destination, { recursive: true });
    await fs.writeFile(path.join(destination, filename), file.buffer);
    return { filename, url: `/uploads/${folder}/${filename}` };
}

export async function persistUploads(
    folder: UploadFolder,
    files: Express.Multer.File[] | undefined
): Promise<StoredUpload[]> {
    return Promise.all((files ?? []).map((file) => persistUpload(folder, file)));
}

export async function removeUpload(folder: UploadFolder, filename: string): Promise<void> {
    const safe = path.basename(filename);
    try {
        if (env.storageDriver === 's3') {
            await getS3().send(
                new DeleteObjectCommand({ Bucket: env.s3.bucket, Key: `${folder}/${safe}` })
            );
            return;
        }
        await fs.unlink(path.join(env.uploadDir, folder, safe));
    } catch (error) {
        const code = (error as { code?: string }).code;
        if (code !== 'ENOENT' && code !== 'NoSuchKey') {
            logger.warn({ error: String(error), folder, filename: safe }, 'File removal failed');
        }
    }
}

/** Removes a stored file referenced by a URL (local /uploads/... or S3 public URL). */
export async function removeByUrl(url?: string): Promise<void> {
    if (!url) return;
    const localMatch = /^\/uploads\/(items|avatars|evidence)\/([^/]+)$/.exec(url);
    if (localMatch) {
        await removeUpload(localMatch[1] as UploadFolder, localMatch[2]);
        return;
    }
    if (env.s3.publicBaseUrl && url.startsWith(`${env.s3.publicBaseUrl}/`)) {
        const relative = url.slice(env.s3.publicBaseUrl.length + 1);
        const [folder, ...rest] = relative.split('/');
        if (['items', 'avatars', 'evidence'].includes(folder) && rest.length) {
            await removeUpload(folder as UploadFolder, rest.join('/'));
        }
    }
}

/** Streams (local) or redirects to a 5-minute signed URL (S3) for private evidence. */
export async function sendEvidenceFile(res: Response, filename: string): Promise<void> {
    const safe = path.basename(filename);
    if (env.storageDriver === 's3') {
        const signed = await getSignedUrl(
            getS3(),
            new GetObjectCommand({ Bucket: env.s3.bucket, Key: `evidence/${safe}` }),
            { expiresIn: 300 }
        );
        res.redirect(signed);
        return;
    }
    res.sendFile(path.join(env.uploadDir, 'evidence', safe));
}

export function storageMode(): 'local' | 's3' {
    return env.storageDriver;
}
