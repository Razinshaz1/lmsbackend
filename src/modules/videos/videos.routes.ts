import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { getVideoHandler } from './videos.controller';

const router = Router();

router.get('/:videoId', authMiddleware, getVideoHandler);

export default router;
