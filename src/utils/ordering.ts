export interface FlatVideoRow {
  video_id: number;
  video_title: string;
  video_description: string | null;
  youtube_url: string;
  duration_seconds: number;
  video_order_index: number;
  section_id: number;
  section_title: string;
  section_order_index: number;
  subject_id: number;
  subject_title: string;
}

export interface ProgressSnapshot {
  last_position_seconds: number;
  is_completed: boolean;
}

export interface OrderedVideoMeta extends FlatVideoRow {
  global_index: number;
  previous_video_id: number | null;
  next_video_id: number | null;
  is_completed: boolean;
  last_position_seconds: number;
  locked: boolean;
  unlock_reason: string | null;
}

/**
 * Computes global flattened ordering and prerequisite locking for a subject.
 *
 * Rows MUST be sorted by section.order_index ASC, video.order_index ASC.
 * A video is unlocked only if:
 *  - it is the first video in the subject's global sequence, OR
 *  - the user has is_completed = true for the immediately preceding video.
 */
export function buildOrderedSequence(
  rows: FlatVideoRow[],
  progressByVideoId: Map<number, ProgressSnapshot>
): OrderedVideoMeta[] {
  const sorted = [...rows].sort((a, b) => {
    if (a.section_order_index !== b.section_order_index) {
      return a.section_order_index - b.section_order_index;
    }
    return a.video_order_index - b.video_order_index;
  });

  return sorted.map((row, index) => {
    const prev = index > 0 ? sorted[index - 1] : null;
    const next = index < sorted.length - 1 ? sorted[index + 1] : null;

    const currentProgress = progressByVideoId.get(row.video_id);
    const prevProgress = prev ? progressByVideoId.get(prev.video_id) : null;

    const locked = prev !== null && !(prevProgress?.is_completed ?? false);
    const unlock_reason = locked && prev
      ? `Complete previous video "${prev.video_title}" to unlock this lesson.`
      : null;

    return {
      ...row,
      global_index: index,
      previous_video_id: prev ? prev.video_id : null,
      next_video_id: next ? next.video_id : null,
      is_completed: currentProgress?.is_completed ?? false,
      last_position_seconds: currentProgress?.last_position_seconds ?? 0,
      locked,
      unlock_reason,
    };
  });
}

export function extractYouTubeVideoId(url: string): string | null {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');

    if (host === 'youtu.be') {
      const id = parsed.pathname.slice(1).split('/')[0];
      return id || null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam) return vParam;

      const embedMatch = parsed.pathname.match(/^\/(embed|shorts|v)\/([^/?#]+)/);
      if (embedMatch?.[2]) return embedMatch[2];
    }

    return null;
  } catch {
    return /^[a-zA-Z0-9_-]{11}$/.test(url) ? url : null;
  }
}
