import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { getMeHandler } from './users.controller';

const router = Router();

router.get('/me', authMiddleware, getMeHandler);

export default router;
