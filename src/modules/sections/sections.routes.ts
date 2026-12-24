import { Router } from 'express';
import { getSectionHandler } from './sections.controller';

const router = Router();

router.get('/:sectionId', getSectionHandler);

export default router;
