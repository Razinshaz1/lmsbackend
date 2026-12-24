import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import { getUserProfileWithProgress } from './users.service';

export async function getMeHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const profile = await getUserProfileWithProgress(req.user.id);
    res.json(profile);
  } catch (err) {
    next(err);
  }
}
