import { Router } from 'express';
import { authorize, optionalAuth, protect, validate } from '../middleware';
import {
    createLocation,
    deleteLocation,
    getCampusMap,
    getLocation,
    listLocations,
    updateLocation,
} from '../controllers/location.controller';
import {
    createLocationRules,
    locationIdParamRules,
    updateLocationRules,
} from '../utils/validators';

const router = Router();

router.get('/', optionalAuth, listLocations);
router.get('/map', protect, getCampusMap);
router.get('/:id', validate(locationIdParamRules), getLocation);

router.post('/', protect, authorize('admin'), validate(createLocationRules), createLocation);
router.put('/:id', protect, authorize('admin'), validate(updateLocationRules), updateLocation);
router.delete('/:id', protect, authorize('admin'), validate(locationIdParamRules), deleteLocation);

export default router;
