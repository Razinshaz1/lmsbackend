import { Router } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import {
  getFirstVideoHandler,
  getSubjectHandler,
  getSubjectSectionsHandler,
  getSubjectTreeHandler,
  listSubjectsHandler,
} from './subjects.controller';

const router = Router();

// Public routes
router.get('/', listSubjectsHandler);
router.get('/:subjectId', getSubjectHandler);
router.get('/:subjectId/sections', getSubjectSectionsHandler);

// Authenticated routes
router.get('/:subjectId/tree', authMiddleware, getSubjectTreeHandler);
router.get('/:subjectId/first-video', authMiddleware, getFirstVideoHandler);

export default router;
