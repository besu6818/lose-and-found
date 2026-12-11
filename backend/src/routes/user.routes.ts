import { Router } from 'express';
import { authorize, protect, uploadAvatar, validate } from '../middleware';
import {
    changePassword,
    getProfile,
    listOfficers,
    submitUniversityId,
    updateAvatar,
    updateProfile,
} from '../controllers/user.controller';
import { changePasswordRules, universityIdRules, updateProfileRules } from '../utils/validators';

const router = Router();

router.use(protect);

router.get('/profile', getProfile);
router.put('/profile', validate(updateProfileRules), updateProfile);
router.post('/avatar', uploadAvatar, updateAvatar);
router.post('/university-id', validate(universityIdRules), submitUniversityId);
router.put('/password', validate(changePasswordRules), changePassword);
router.get('/officers', authorize('security', 'admin'), listOfficers);

export default router;
