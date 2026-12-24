import { RowDataPacket } from 'mysql2/promise';
import { pool } from '../../config/db';
import { AppError } from '../../middleware/errorHandler';

interface SectionRow extends RowDataPacket {
  id: number;
  subject_id: number;
  title: string;
  order_index: number;
  video_count: number;
}

export async function listSectionsBySubject(subjectId: number) {
  const [rows] = await pool.execute<SectionRow[]>(
    `SELECT
       sec.id,
       sec.subject_id,
       sec.title,
       sec.order_index,
       COUNT(v.id) AS video_count
     FROM sections sec
     LEFT JOIN videos v ON v.section_id = sec.id
     WHERE sec.subject_id = ?
     GROUP BY sec.id, sec.subject_id, sec.title, sec.order_index
     ORDER BY sec.order_index ASC`,
    [subjectId]
  );

  return rows.map((row) => ({
    id: Number(row.id),
    subject_id: Number(row.subject_id),
    title: row.title,
    order_index: Number(row.order_index),
    video_count: Number(row.video_count),
  }));
}

export async function getSectionById(sectionId: number) {
  const [rows] = await pool.execute<SectionRow[]>(
    `SELECT
       sec.id,
       sec.subject_id,
       sec.title,
       sec.order_index,
       COUNT(v.id) AS video_count
     FROM sections sec
     LEFT JOIN videos v ON v.section_id = sec.id
     WHERE sec.id = ?
     GROUP BY sec.id, sec.subject_id, sec.title, sec.order_index
     LIMIT 1`,
    [sectionId]
  );

  const row = rows[0];
  if (!row) {
    throw new AppError('Section not found', 404);
  }

  return {
    id: Number(row.id),
    subject_id: Number(row.subject_id),
    title: row.title,
    order_index: Number(row.order_index),
    video_count: Number(row.video_count),
  };
}
