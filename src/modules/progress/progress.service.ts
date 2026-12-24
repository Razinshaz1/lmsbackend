import { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';
import { getOrderedSubjectVideos } from '../subjects/subjects.service';
import { UpsertProgressInput } from './progress.schema';

interface LastVideoRow extends RowDataPacket {
  video_id: number;
  last_position_seconds: number;
}

interface VideoProgressRow extends RowDataPacket {
  last_position_seconds: number;
  is_completed: number;
}

interface VideoLookupRow extends RowDataPacket {
  video_id: number;
  duration_seconds: number;
  subject_id: number;
}

export async function getSubjectProgress(subjectId: number, userId: number) {
  const { sequence } = await getOrderedSubjectVideos(subjectId, userId);

  const totalVideos = sequence.length;
  const completedVideos = sequence.filter((v) => v.is_completed).length;
  const percentComplete = totalVideos > 0 ? Math.round((completedVideos / totalVideos) * 100) : 0;

  const [lastRows] = await pool.execute<LastVideoRow[]>(
    `SELECT vp.video_id, vp.last_position_seconds
     FROM video_progress vp
     INNER JOIN videos v ON v.id = vp.video_id
     INNER JOIN sections sec ON sec.id = v.section_id
     WHERE vp.user_id = ? AND sec.subject_id = ?
     ORDER BY vp.updated_at DESC
     LIMIT 1`,
    [userId, subjectId]
  );

  const lastRow = lastRows[0];

  return {
    total_videos: totalVideos,
    completed_videos: completedVideos,
    percent_complete: percentComplete,
    last_video_id: lastRow ? Number(lastRow.video_id) : null,
    last_position_seconds: lastRow ? Number(lastRow.last_position_seconds) : 0,
  };
}

export async function getVideoProgress(videoId: number, userId: number) {
  const [exists] = await pool.execute<RowDataPacket[]>(
    `SELECT id FROM videos WHERE id = ? LIMIT 1`,
    [videoId]
  );

  if (exists.length === 0) {
    throw new AppError('Video not found', 404);
  }

  const [rows] = await pool.execute<VideoProgressRow[]>(
    `SELECT last_position_seconds, is_completed
     FROM video_progress
     WHERE user_id = ? AND video_id = ?
     LIMIT 1`,
    [userId, videoId]
  );

  const row = rows[0];
  return {
    last_position_seconds: row ? Number(row.last_position_seconds) : 0,
    is_completed: row ? Boolean(row.is_completed) : false,
  };
}

export async function upsertVideoProgress(
  videoId: number,
  userId: number,
  input: UpsertProgressInput
) {
  const [lookupRows] = await pool.execute<VideoLookupRow[]>(
    `SELECT v.id AS video_id, v.duration_seconds, sec.subject_id
     FROM videos v
     INNER JOIN sections sec ON sec.id = v.section_id
     INNER JOIN subjects s ON s.id = sec.subject_id
     WHERE v.id = ? AND s.is_published = 1
     LIMIT 1`,
    [videoId]
  );

  const lookup = lookupRows[0];
  if (!lookup) {
    throw new AppError('Video not found', 404);
  }

  const subjectId = Number(lookup.subject_id);
  const { sequence } = await getOrderedSubjectVideos(subjectId, userId);
  const videoMeta = sequence.find((item) => item.video_id === videoId);

  if (!videoMeta) {
    throw new AppError('Video not found', 404);
  }

  if (videoMeta.locked) {
    throw new AppError(
      videoMeta.unlock_reason || 'Complete the previous video before saving progress.',
      403
    );
  }

  const maxDuration = Math.max(0, Number(lookup.duration_seconds));
  const rawPosition = Math.floor(input.last_position_seconds);
  const cappedPosition =
    maxDuration > 0 ? Math.min(Math.max(0, rawPosition), maxDuration) : Math.max(0, rawPosition);

  const markCompleted = input.is_completed ? 1 : 0;

  // Ensure user has an enrollment record when starting/updating progress in a subject
  await pool.execute<ResultSetHeader>(
    `INSERT IGNORE INTO enrollments (user_id, subject_id) VALUES (?, ?)`,
    [userId, subjectId]
  );

  // Upsert progress; completion is sticky so re-watching never re-locks later lessons
  await pool.execute<ResultSetHeader>(
    `INSERT INTO video_progress (user_id, video_id, last_position_seconds, is_completed, completed_at)
     VALUES (?, ?, ?, ?, CASE WHEN ? = 1 THEN NOW() ELSE NULL END)
     ON DUPLICATE KEY UPDATE
       last_position_seconds = VALUES(last_position_seconds),
       is_completed = IF(is_completed = 1, 1, VALUES(is_completed)),
       completed_at = COALESCE(completed_at, VALUES(completed_at))`,
    [userId, videoId, cappedPosition, markCompleted, markCompleted]
  );

  const [updatedRows] = await pool.execute<VideoProgressRow[]>(
    `SELECT last_position_seconds, is_completed
     FROM video_progress
     WHERE user_id = ? AND video_id = ?
     LIMIT 1`,
    [userId, videoId]
  );

  const updated = updatedRows[0];

  return {
    video_id: videoId,
    subject_id: subjectId,
    last_position_seconds: updated ? Number(updated.last_position_seconds) : cappedPosition,
    is_completed: updated ? Boolean(updated.is_completed) : Boolean(markCompleted),
  };
}
