import type { Response } from 'express';
import { Item, Location } from '../models';
import { AppError, asyncHandler, toBool } from '../utils';
import type { AuthRequest } from '../middleware/auth';
import { logAudit } from '../services';
import { PUBLIC_ITEM_STATUSES } from '../config/constants';

export const listLocations = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const includeInactive = toBool(req.query.includeInactive) && req.user?.role === 'admin';
    const filter = includeInactive ? {} : { isActive: true };

    const locations = await Location.find(filter).sort({ name: 1 });
    res.json({ success: true, data: locations });
});

export const getCampusMap = asyncHandler<AuthRequest>(async (_req, res: Response) => {
    const [locations, foundItems] = await Promise.all([
        Location.find({ isActive: true }).sort({ name: 1 }),
        Item.find({ itemType: 'FOUND', itemStatus: { $in: PUBLIC_ITEM_STATUSES } })
            .select('itemName itemStatus reportRef location')
            .sort({ createdAt: -1 })
            .limit(500),
    ]);

    const grouped = new Map<
        string,
        { id: string; itemName: string; itemStatus: string; reportRef: string }[]
    >();
    for (const item of foundItems) {
        const key = String(item.location);
        const entry = grouped.get(key) ?? [];
        entry.push({
            id: item.id,
            itemName: item.itemName,
            itemStatus: item.itemStatus,
            reportRef: item.reportRef,
        });
        grouped.set(key, entry);
    }

    res.json({
        success: true,
        data: {
            center: { latitude: 9.4146, longitude: 42.0335 },
            locations: locations.map((location) => ({
                id: location.id,
                name: location.name,
                building: location.building,
                latitude: location.latitude ?? null,
                longitude: location.longitude ?? null,
                items: grouped.get(location.id) ?? [],
            })),
        },
    });
});

export const getLocation = asyncHandler(async (req, res: Response) => {
    const location = await Location.findById(req.params.id);
    if (!location) throw new AppError(404, 'Location not found');

    res.json({ success: true, data: location });
});

export const createLocation = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const { name, code, building, description, latitude, longitude, isActive } = req.body;

    if (await Location.exists({ name })) {
        throw new AppError(409, 'A location with this name already exists');
    }

    const location = await Location.create({
        name,
        code,
        building,
        description,
        latitude,
        longitude,
        isActive: isActive === undefined ? true : toBool(isActive),
    });

    await logAudit({
        actor: req.user,
        action: 'location.created',
        targetType: 'Location',
        targetId: location.id,
        metadata: { name },
        req,
    });

    res.status(201).json({ success: true, message: 'Location created', data: location });
});

export const updateLocation = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const location = await Location.findById(req.params.id);
    if (!location) throw new AppError(404, 'Location not found');

    const { name, code, building, description, latitude, longitude, isActive } = req.body;
    if (name !== undefined && name !== location.name) {
        if (await Location.exists({ _id: { $ne: location._id }, name })) {
            throw new AppError(409, 'A location with this name already exists');
        }
        location.name = name;
    }
    if (code !== undefined) location.code = code;
    if (building !== undefined) location.building = building;
    if (description !== undefined) location.description = description;
    if (latitude !== undefined) location.latitude = latitude ?? undefined;
    if (longitude !== undefined) location.longitude = longitude ?? undefined;
    if (isActive !== undefined) location.isActive = toBool(isActive);

    await location.save();

    await logAudit({
        actor: req.user,
        action: 'location.updated',
        targetType: 'Location',
        targetId: location.id,
        req,
    });

    res.json({ success: true, message: 'Location updated', data: location });
});

export const deleteLocation = asyncHandler<AuthRequest>(async (req, res: Response) => {
    const location = await Location.findById(req.params.id);
    if (!location) throw new AppError(404, 'Location not found');

    const itemCount = await Item.countDocuments({ location: location._id });
    if (itemCount > 0) {
        throw new AppError(
            409,
            `This location is used by ${itemCount} item(s). Deactivate it instead of deleting.`
        );
    }

    await location.deleteOne();

    await logAudit({
        actor: req.user,
        action: 'location.deleted',
        targetType: 'Location',
        targetId: location.id,
        metadata: { name: location.name },
        req,
    });

    res.json({ success: true, message: 'Location deleted' });
});
