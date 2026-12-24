import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import {
  getSubjectProgressHandler,
  getVideoProgressHandler,
  upsertVideoProgressHandler,
} from './progress.controller';

const router = Router();

router.use(authMiddleware);

router.get('/subjects/:subjectId', getSubjectProgressHandler);
router.get('/videos/:videoId', getVideoProgressHandler);
router.post('/videos/:videoId', upsertVideoProgressHandler);

export default router;
