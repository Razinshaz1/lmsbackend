import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import { getVideoWithLockStatus } from './videos.service';

export async function getVideoHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const videoId = Number(req.params.videoId);
    if (!Number.isInteger(videoId) || videoId <= 0) {
      throw new AppError('Invalid videoId', 400);
    }

    const video = await getVideoWithLockStatus(videoId, req.user.id);
    res.json(video);
  } catch (err) {
    next(err);
  }
}
