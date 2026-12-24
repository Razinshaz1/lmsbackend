import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';

interface UserProfileRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  created_at: Date;
}

interface SubjectProgressSummaryRow extends RowDataPacket {
  subject_id: number;
  subject_title: string;
  slug: string;
  thumbnail_url: string | null;
  total_videos: number;
  completed_videos: number;
  last_video_id: number | null;
  last_video_title: string | null;
  last_updated_at: Date | null;
}

export async function getUserProfileWithProgress(userId: number) {
  const [userRows] = await pool.execute<UserProfileRow[]>(
    `SELECT id, name, email, created_at FROM users WHERE id = ? LIMIT 1`,
    [userId]
  );

  const user = userRows[0];
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const [subjectRows] = await pool.execute<SubjectProgressSummaryRow[]>(
    `SELECT
       s.id AS subject_id,
       s.title AS subject_title,
       s.slug,
       s.thumbnail_url,
       COUNT(DISTINCT v.id) AS total_videos,
       COUNT(DISTINCT CASE WHEN vp.is_completed = 1 THEN v.id END) AS completed_videos,
       (
         SELECT vp2.video_id
         FROM video_progress vp2
         INNER JOIN videos v2 ON v2.id = vp2.video_id
         INNER JOIN sections sec2 ON sec2.id = v2.section_id
         WHERE vp2.user_id = ? AND sec2.subject_id = s.id
         ORDER BY vp2.updated_at DESC
         LIMIT 1
       ) AS last_video_id,
       (
         SELECT v2.title
         FROM video_progress vp2
         INNER JOIN videos v2 ON v2.id = vp2.video_id
         INNER JOIN sections sec2 ON sec2.id = v2.section_id
         WHERE vp2.user_id = ? AND sec2.subject_id = s.id
         ORDER BY vp2.updated_at DESC
         LIMIT 1
       ) AS last_video_title,
       MAX(vp.updated_at) AS last_updated_at
     FROM subjects s
     LEFT JOIN sections sec ON sec.subject_id = s.id
     LEFT JOIN videos v ON v.section_id = sec.id
     LEFT JOIN video_progress vp ON vp.video_id = v.id AND vp.user_id = ?
     WHERE s.is_published = 1
     GROUP BY s.id, s.title, s.slug, s.thumbnail_url
     ORDER BY s.id ASC`,
    [userId, userId, userId]
  );

  const subjects = subjectRows.map((row) => {
    const total = Number(row.total_videos);
    const completed = Number(row.completed_videos);
    const percentComplete = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      subject_id: Number(row.subject_id),
      title: row.subject_title,
      slug: row.slug,
      thumbnail_url: row.thumbnail_url,
      total_videos: total,
      completed_videos: completed,
      percent_complete: percentComplete,
      last_video_id: row.last_video_id ? Number(row.last_video_id) : null,
      last_video_title: row.last_video_title,
      last_updated_at: row.last_updated_at,
    };
  });

  const totalVideosAcrossAll = subjects.reduce((sum, s) => sum + s.total_videos, 0);
  const completedVideosAcrossAll = subjects.reduce((sum, s) => sum + s.completed_videos, 0);
  const subjectsStarted = subjects.filter((s) => s.completed_videos > 0 || s.last_video_id !== null).length;
  const subjectsCompleted = subjects.filter((s) => s.total_videos > 0 && s.completed_videos === s.total_videos).length;

  return {
    user: {
      id: Number(user.id),
      name: user.name,
      email: user.email,
      created_at: user.created_at,
    },
    summary: {
      total_subjects: subjects.length,
      subjects_started: subjectsStarted,
      subjects_completed: subjectsCompleted,
      total_videos: totalVideosAcrossAll,
      completed_videos: completedVideosAcrossAll,
      overall_percent_complete:
        totalVideosAcrossAll > 0
          ? Math.round((completedVideosAcrossAll / totalVideosAcrossAll) * 100)
          : 0,
    },
    subjects,
  };
}
