import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../middleware/errorHandler';
import { upsertProgressSchema } from './progress.schema';
import {
  getSubjectProgress,
  getVideoProgress,
  upsertVideoProgress,
} from './progress.service';

function parseId(raw: string, label: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(`Invalid ${label}`, 400);
  }
  return id;
}

export async function getSubjectProgressHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const subjectId = parseId(req.params.subjectId, 'subjectId');
    const progress = await getSubjectProgress(subjectId, req.user.id);
    res.json(progress);
  } catch (err) {
    next(err);
  }
}

export async function getVideoProgressHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const videoId = parseId(req.params.videoId, 'videoId');
    const progress = await getVideoProgress(videoId, req.user.id);
    res.json(progress);
  } catch (err) {
    next(err);
  }
}

export async function upsertVideoProgressHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const videoId = parseId(req.params.videoId, 'videoId');
    const payload = upsertProgressSchema.parse(req.body);
    const result = await upsertVideoProgress(videoId, req.user.id, payload);
    res.json(result);
  } catch (err) {
    next(err);
  }
}
