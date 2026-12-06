import type { DoneRound } from '@/domain/stats';
import { getSupabase } from '@/lib/supabase';

import { fetchAllPages } from './workList';

/**
 * 09 기본 통계 — 완료한 회차 전부(날짜 없는 것 포함, 삭제 제외). 개인 기록 규모라 한 번에 받고
 * 기간·범위별 숫자는 화면에서 계산 (domain/stats). 집계 RPC 는 Phase 2 통계 확장 때.
 */
export async function fetchDoneRounds(): Promise<DoneRound[]> {
  const supabase = getSupabase();
  const rows = await fetchAllPages<any>(
    (a, b) =>
      supabase
        .from('records')
        .select('id, finished_date, works!inner(type)')
        .eq('status', 'done')
        .is('deleted_at', null)
        .order('id')
        .range(a, b),
    '통계를 불러오지 못했어요.',
  );
  return rows.map((r) => ({ type: r.works.type, finishedDate: r.finished_date }));
}
