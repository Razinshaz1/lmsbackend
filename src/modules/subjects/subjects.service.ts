import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';
import {
  buildOrderedSequence,
  FlatVideoRow,
  OrderedVideoMeta,
  ProgressSnapshot,
} from '../../utils/ordering';

interface SubjectRow extends RowDataPacket {
  id: number;
  title: string;
  slug: string;
  description: string | null;
  thumbnail_url: string | null;
  is_published: number;
  created_at: Date;
  section_count: number;
  video_count: number;
  total_duration_seconds: number;
}

interface CountRow extends RowDataPacket {
  total: number;
}

interface OrderedDbVideoRow extends RowDataPacket, FlatVideoRow {}

interface ProgressDbRow extends RowDataPacket {
  video_id: number;
  last_position_seconds: number;
  is_completed: number;
}

export async function listPublishedSubjects(params: {
  page: number;
  pageSize: number;
  q?: string;
}) {
  const { page, pageSize, q } = params;
  const offset = (page - 1) * pageSize;

  const whereClauses = ['s.is_published = 1'];
  const queryValues: (string | number)[] = [];

  if (q && q.trim().length > 0) {
    whereClauses.push('(s.title LIKE ? OR s.description LIKE ?)');
    const pattern = `%${q.trim()}%`;
    queryValues.push(pattern, pattern);
  }

  const whereSql = whereClauses.join(' AND ');

  const [countRows] = await pool.execute<CountRow[]>(
    `SELECT COUNT(*) AS total FROM subjects s WHERE ${whereSql}`,
    queryValues
  );
  const total = Number(countRows[0]?.total ?? 0);

  // Use integer interpolation only after strict validation via Zod (MySQL prepared LIMIT/OFFSET quirk safety)
  const safeLimit = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const safeOffset = Math.max(0, Math.floor(offset));

  const [rows] = await pool.execute<SubjectRow[]>(
    `SELECT
       s.id,
       s.title,
       s.slug,
       s.description,
       s.thumbnail_url,
       s.is_published,
       s.created_at,
       COUNT(DISTINCT sec.id) AS section_count,
       COUNT(DISTINCT v.id) AS video_count,
       COALESCE(SUM(v.duration_seconds), 0) AS total_duration_seconds
     FROM subjects s
     LEFT JOIN sections sec ON sec.subject_id = s.id
     LEFT JOIN videos v ON v.section_id = sec.id
     WHERE ${whereSql}
     GROUP BY s.id, s.title, s.slug, s.description, s.thumbnail_url, s.is_published, s.created_at
     ORDER BY s.id ASC
     LIMIT ${safeLimit} OFFSET ${safeOffset}`,
    queryValues
  );

  return {
    items: rows.map((row) => ({
      id: Number(row.id),
      title: row.title,
      slug: row.slug,
      description: row.description,
      thumbnail_url: row.thumbnail_url,
      section_count: Number(row.section_count),
      video_count: Number(row.video_count),
      total_duration_seconds: Number(row.total_duration_seconds),
      created_at: row.created_at,
    })),
    pagination: {
      page,
      pageSize: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getSubjectById(subjectId: number) {
  const [rows] = await pool.execute<SubjectRow[]>(
    `SELECT
       s.id,
       s.title,
       s.slug,
       s.description,
       s.thumbnail_url,
       s.is_published,
       s.created_at,
       COUNT(DISTINCT sec.id) AS section_count,
       COUNT(DISTINCT v.id) AS video_count,
       COALESCE(SUM(v.duration_seconds), 0) AS total_duration_seconds
     FROM subjects s
     LEFT JOIN sections sec ON sec.subject_id = s.id
     LEFT JOIN videos v ON v.section_id = sec.id
     WHERE s.id = ? AND s.is_published = 1
     GROUP BY s.id, s.title, s.slug, s.description, s.thumbnail_url, s.is_published, s.created_at
     LIMIT 1`,
    [subjectId]
  );

  const row = rows[0];
  if (!row) {
    throw new AppError('Subject not found', 404);
  }

  return {
    id: Number(row.id),
    title: row.title,
    slug: row.slug,
    description: row.description,
    thumbnail_url: row.thumbnail_url,
    section_count: Number(row.section_count),
    video_count: Number(row.video_count),
    total_duration_seconds: Number(row.total_duration_seconds),
    created_at: row.created_at,
  };
}

export async function getOrderedSubjectVideos(
  subjectId: number,
  userId: number
): Promise<{
  subject: { id: number; title: string };
  sequence: OrderedVideoMeta[];
}> {
  const [subjectRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, title FROM subjects WHERE id = ? AND is_published = 1 LIMIT 1`,
    [subjectId]
  );

  const subjectRow = subjectRows[0];
  if (!subjectRow) {
    throw new AppError('Subject not found', 404);
  }

  const [videoRows] = await pool.execute<OrderedDbVideoRow[]>(
    `SELECT
       v.id AS video_id,
       v.title AS video_title,
       v.description AS video_description,
       v.youtube_url,
       v.duration_seconds,
       v.order_index AS video_order_index,
       sec.id AS section_id,
       sec.title AS section_title,
       sec.order_index AS section_order_index,
       s.id AS subject_id,
       s.title AS subject_title
     FROM subjects s
     INNER JOIN sections sec ON sec.subject_id = s.id
     INNER JOIN videos v ON v.section_id = sec.id
     WHERE s.id = ?
     ORDER BY sec.order_index ASC, v.order_index ASC`,
    [subjectId]
  );

  const normalizedRows: FlatVideoRow[] = videoRows.map((r) => ({
    video_id: Number(r.video_id),
    video_title: r.video_title,
    video_description: r.video_description,
    youtube_url: r.youtube_url,
    duration_seconds: Number(r.duration_seconds),
    video_order_index: Number(r.video_order_index),
    section_id: Number(r.section_id),
    section_title: r.section_title,
    section_order_index: Number(r.section_order_index),
    subject_id: Number(r.subject_id),
    subject_title: r.subject_title,
  }));

  const [progressRows] = await pool.execute<ProgressDbRow[]>(
    `SELECT vp.video_id, vp.last_position_seconds, vp.is_completed
     FROM video_progress vp
     INNER JOIN videos v ON v.id = vp.video_id
     INNER JOIN sections sec ON sec.id = v.section_id
     WHERE vp.user_id = ? AND sec.subject_id = ?`,
    [userId, subjectId]
  );

  const progressMap = new Map<number, ProgressSnapshot>();
  for (const p of progressRows) {
    progressMap.set(Number(p.video_id), {
      last_position_seconds: Number(p.last_position_seconds),
      is_completed: Boolean(p.is_completed),
    });
  }

  return {
    subject: {
      id: Number(subjectRow.id),
      title: subjectRow.title as string,
    },
    sequence: buildOrderedSequence(normalizedRows, progressMap),
  };
}

export async function getSubjectTreeForUser(subjectId: number, userId: number) {
  const { subject, sequence } = await getOrderedSubjectVideos(subjectId, userId);

  // Also include empty sections if any exist
  const [sectionRows] = await pool.execute<RowDataPacket[]>(
    `SELECT id, title, order_index
     FROM sections
     WHERE subject_id = ?
     ORDER BY order_index ASC`,
    [subjectId]
  );

  const sectionsMap = new Map<
    number,
    {
      id: number;
      title: string;
      order_index: number;
      videos: Array<{
        id: number;
        title: string;
        order_index: number;
        duration_seconds: number;
        is_completed: boolean;
        locked: boolean;
      }>;
    }
  >();

  for (const sec of sectionRows) {
    const id = Number(sec.id);
    sectionsMap.set(id, {
      id,
      title: sec.title as string,
      order_index: Number(sec.order_index),
      videos: [],
    });
  }

  for (const item of sequence) {
    const section = sectionsMap.get(item.section_id);
    if (section) {
      section.videos.push({
        id: item.video_id,
        title: item.video_title,
        order_index: item.video_order_index,
        duration_seconds: item.duration_seconds,
        is_completed: item.is_completed,
        locked: item.locked,
      });
    }
  }

  return {
    id: subject.id,
    title: subject.title,
    sections: Array.from(sectionsMap.values()),
  };
}

export async function getFirstVideoForSubject(subjectId: number, userId: number) {
  const { subject, sequence } = await getOrderedSubjectVideos(subjectId, userId);

  if (sequence.length === 0) {
    throw new AppError('This subject has no videos yet', 404);
  }

  const firstVideo = sequence[0];
  const firstIncompleteUnlocked =
    sequence.find((v) => !v.locked && !v.is_completed) ?? sequence[sequence.length - 1];

  return {
    subject_id: subject.id,
    subject_title: subject.title,
    video_id: firstVideo.video_id,
    title: firstVideo.video_title,
    section_id: firstVideo.section_id,
    section_title: firstVideo.section_title,
    locked: firstVideo.locked,
    recommended_video_id: firstIncompleteUnlocked.video_id,
  };
}
