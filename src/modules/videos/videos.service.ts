import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';
import { extractYouTubeVideoId } from '../../utils/ordering';
import { getOrderedSubjectVideos } from '../subjects/subjects.service';

interface VideoLookupRow extends RowDataPacket {
  video_id: number;
  subject_id: number;
}

export async function getVideoWithLockStatus(videoId: number, userId: number) {
  const [rows] = await pool.execute<VideoLookupRow[]>(
    `SELECT v.id AS video_id, sec.subject_id
     FROM videos v
     INNER JOIN sections sec ON sec.id = v.section_id
     INNER JOIN subjects s ON s.id = sec.subject_id
     WHERE v.id = ? AND s.is_published = 1
     LIMIT 1`,
    [videoId]
  );

  const lookup = rows[0];
  if (!lookup) {
    throw new AppError('Video not found', 404);
  }

  const { sequence } = await getOrderedSubjectVideos(Number(lookup.subject_id), userId);
  const videoMeta = sequence.find((item) => item.video_id === videoId);

  if (!videoMeta) {
    throw new AppError('Video not found', 404);
  }

  const youtubeVideoId = videoMeta.locked ? null : extractYouTubeVideoId(videoMeta.youtube_url);

  return {
    id: videoMeta.video_id,
    title: videoMeta.video_title,
    description: videoMeta.video_description,
    // Do not expose playable URL when prerequisite lock is active
    youtube_url: videoMeta.locked ? null : videoMeta.youtube_url,
    youtube_video_id: youtubeVideoId,
    duration_seconds: videoMeta.duration_seconds,
    order_index: videoMeta.video_order_index,
    section_id: videoMeta.section_id,
    section_title: videoMeta.section_title,
    subject_id: videoMeta.subject_id,
    subject_title: videoMeta.subject_title,
    previous_video_id: videoMeta.previous_video_id,
    next_video_id: videoMeta.next_video_id,
    locked: videoMeta.locked,
    unlock_reason: videoMeta.unlock_reason,
    is_completed: videoMeta.is_completed,
    last_position_seconds: videoMeta.last_position_seconds,
  };
}
