import type { Response } from 'express';
import { Item } from '../models';
import { AppError, asyncHandler } from '../utils';
import { ITEM_POPULATE, serializeItem, type ItemLike } from '../utils/serializers';
import { buildQrDataUrl, generateQrToken, logAudit } from '../services';
import type { AuthRequest } from '../middleware';

export const getItemQr = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new AppError(404, 'Item not found');
    if (item.itemType !== 'FOUND') {
        throw new AppError(400, 'QR codes are available for found items only');
    }

    if (!item.qrToken) {
        item.qrToken = generateQrToken();
        await item.save();
    }

    const dataUrl = await buildQrDataUrl(item.qrToken);

    await logAudit({
        actor: req.user,
        action: 'qr.generated',
        targetType: 'Item',
        targetId: item.id,
        metadata: { reportRef: item.reportRef },
        req,
    });

    res.json({
        success: true,
        data: {
            token: item.qrToken,
            dataUrl,
            reportRef: item.reportRef,
            itemName: item.itemName,
        },
    });
});

export const resolveQr = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const token = String(req.params.token ?? '').trim();
    if (!/^[a-f0-9]{32}$/.test(token)) throw new AppError(400, 'Invalid QR code');

    const item = await Item.findOne({ qrToken: token })
        .select('+privateDetails')
        .populate(ITEM_POPULATE)
        .lean();
    if (!item) throw new AppError(404, 'This QR code does not match any item');

    await logAudit({
        actor: req.user,
        action: 'qr.scanned',
        targetType: 'Item',
        targetId: String(item._id),
        metadata: { reportRef: item.reportRef },
        req,
    });

    res.json({ success: true, data: serializeItem(item as unknown as ItemLike, req.user) });
});
