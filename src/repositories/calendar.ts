import type { CalendarItem } from '@/domain/calendar';
import { resolveCover, type CoverOverride } from '@/domain/cover';
import type { IsoDate } from '@/domain/types';
import { getSupabase } from '@/lib/supabase';

import { fetchAllPages, fetchMyCoverOverrides } from './workList';

const COLUMNS = `record_id, work_id, edition_id, round, status, rating, type, display_date,
  works(title, creators, cover_url, palette),
  editions(cover_url, palette)`;

/**
 * 07 캘린더 — 기간(from~to) 안에 표시될 회차 (v_calendar_entries, §2.2 규칙은 뷰가 판단).
 * '읽는 중 기간 막대'용으로 기간 전에 시작해 아직 읽는 중인 회차도 함께 받음 — 화면이 막대 설정에 따라 씀.
 */
export async function fetchCalendarItems(from: IsoDate, to: IsoDate): Promise<CalendarItem[]> {
  const supabase = getSupabase();
  const [rows, overrides] = await Promise.all([
    fetchAllPages<any>(
      (a, b) =>
        supabase
          .from('v_calendar_entries')
          .select(COLUMNS)
          .or(
            `and(display_date.gte.${from},display_date.lte.${to}),and(status.eq.in_progress,display_date.lt.${from})`,
          )
          .order('display_date')
          .order('record_id')
          .range(a, b),
      '캘린더를 불러오지 못했어요.',
    ),
    fetchMyCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);

  const byEdition = new Map<string, CoverOverride>();
  const byWork = new Map<string, CoverOverride>();
  for (const o of overrides) {
    if (o.editionId) byEdition.set(o.editionId, o);
    else if (o.workId) byWork.set(o.workId, o);
  }

  return rows.map((r): CalendarItem => {
    const w = r.works ?? {};
    const e = r.editions;
    const isBook = r.type === 'book';
    // 책은 그 회차 판본의 표지 (§2.3), 영화는 작품 표지
    const override = isBook && r.edition_id ? byEdition.get(r.edition_id) : byWork.get(r.work_id);
    const cover = resolveCover(override, e?.cover_url, w.cover_url);
    return {
      recordId: r.record_id,
      workId: r.work_id,
      type: r.type,
      round: r.round,
      status: r.status,
      // 뷰는 현재 상태 날짜만 주므로 그 상태의 날짜 칸에 되돌려 넣음
      startedDate: r.status === 'in_progress' ? r.display_date : null,
      finishedDate: r.status === 'done' ? r.display_date : null,
      deletedAt: null,
      rating: r.rating === null ? null : Number(r.rating),
      title: w.title ?? '',
      creators: (Array.isArray(w.creators) ? w.creators : [])
        .filter((c: any) => c?.role !== 'translator' && typeof c?.name === 'string')
        .map((c: any) => c.name),
      coverUrl: cover.uri,
      coverCacheKey: cover.cacheKey,
      palette: e?.palette ?? w.palette ?? null,
    };
  });
}
