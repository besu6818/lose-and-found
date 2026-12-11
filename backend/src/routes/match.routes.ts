import { Router } from 'express';
import { protect } from '../middleware';
import { dismissMatch, listMatches, runMatching } from '../controllers/match.controller';

const router = Router();

router.use(protect);

router.get('/', listMatches);
router.post('/run', runMatching);
router.put('/:id/dismiss', dismissMatch);

export default router;
