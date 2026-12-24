import { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../../middleware/errorHandler';
import {
  getFirstVideoForSubject,
  getSubjectById,
  getSubjectTreeForUser,
  listPublishedSubjects,
} from './subjects.service';
import { listSectionsBySubject } from '../sections/sections.service';

const listQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(12),
  q: z.string().trim().max(200).optional(),
});

function parseSubjectId(raw: string): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Invalid subjectId', 400);
  }
  return id;
}

export async function listSubjectsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listQuerySchema.parse(req.query);
    const data = await listPublishedSubjects(query);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function getSubjectHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const subjectId = parseSubjectId(req.params.subjectId);
    const subject = await getSubjectById(subjectId);
    res.json(subject);
  } catch (err) {
    next(err);
  }
}

export async function getSubjectSectionsHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const subjectId = parseSubjectId(req.params.subjectId);
    await getSubjectById(subjectId);
    const sections = await listSectionsBySubject(subjectId);
    res.json({ subject_id: subjectId, sections });
  } catch (err) {
    next(err);
  }
}

export async function getSubjectTreeHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const subjectId = parseSubjectId(req.params.subjectId);
    const tree = await getSubjectTreeForUser(subjectId, req.user.id);
    res.json(tree);
  } catch (err) {
    next(err);
  }
}

export async function getFirstVideoHandler(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const subjectId = parseSubjectId(req.params.subjectId);
    const firstVideo = await getFirstVideoForSubject(subjectId, req.user.id);
    res.json(firstVideo);
  } catch (err) {
    next(err);
  }
}
