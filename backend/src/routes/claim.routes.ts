import { Router } from 'express';
import { authorize, protect, uploadEvidence, validate } from '../middleware';
import {
    createClaim,
    getClaimById,
    getEvidenceFile,
    getMyClaims,
    listClaimMessages,
    listClaims,
    postClaimMessage,
    respondToInfoRequest,
    reviewClaim,
} from '../controllers/claim.controller';
import {
    claimIdParamRules,
    createClaimRules,
    listClaimsRules,
    respondInfoRules,
    reviewClaimRules,
} from '../utils/validators';

const router = Router();

router.post('/', protect, uploadEvidence, validate(createClaimRules), createClaim);
router.get('/my', protect, getMyClaims);
router.get('/', protect, authorize('security', 'admin'), validate(listClaimsRules), listClaims);
router.get('/:id', protect, validate(claimIdParamRules), getClaimById);
router.put(
    '/:id/review',
    protect,
    authorize('security', 'admin'),
    validate(reviewClaimRules),
    reviewClaim
);
router.put('/:id/info', protect, validate(respondInfoRules), respondToInfoRequest);
router.get('/:id/evidence/:filename', protect, getEvidenceFile);
router.get('/:id/messages', protect, validate(claimIdParamRules), listClaimMessages);
router.post('/:id/messages', protect, validate(claimIdParamRules), postClaimMessage);

export default router;
