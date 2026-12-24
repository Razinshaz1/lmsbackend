import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import { getSectionById } from './sections.service';

export async function getSectionHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const sectionId = Number(req.params.sectionId);
    if (!Number.isInteger(sectionId) || sectionId <= 0) {
      throw new AppError('Invalid sectionId', 400);
    }

    const section = await getSectionById(sectionId);
    res.json(section);
  } catch (err) {
    next(err);
  }
}
