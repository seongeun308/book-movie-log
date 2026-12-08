import { resolveCover, type CoverOverride } from '@/domain/cover';
import type { RecapRound } from '@/domain/recap';
import type { Bucket, StatsAllTime, StatsOverview, StatWork } from '@/domain/statsCharts';
import type { IsoDate, WorkType } from '@/domain/types';
import { getSupabase } from '@/lib/supabase';

import { ApiError, isNetworkError, offlineOnlyError } from './errors';
import { LOCAL_DB_ENABLED, readRows } from './local/db';
import { ensureLocalReady } from './local/sync';
import { fetchAllPages, fetchMyCoverOverrides } from './workList';

/**
 * 09 기본 통계 — 완료한 회차 전부(날짜 없는 것 포함, 삭제 제외). 개인 기록 규모라 한 번에 받고
 * 기간·범위별 완료 수는 화면에서 계산 (domain/stats) — 이전 기간 대비·목표 진행이 같이 씀.
 * 그래프·장르·평점 집계는 아래 RPC.
 */
export async function fetchDoneRounds(): Promise<RecapRound[]> {
  // 기기: 로컬 DB 에서 (목표 진행 · 기본 통계 숫자는 오프라인에서도). 그래프 RPC 는 온라인 전용
  if (LOCAL_DB_ENABLED) {
    await ensureLocalReady();
    const [records, works] = await Promise.all([readRows<any>('records'), readRows<any>('works')]);
    const typeOf = new Map(works.map((w) => [w.id as string, w.type as WorkType]));
    return records
      .filter((r) => r.status === 'done' && !r.deleted_at && typeOf.has(r.work_id))
      .map((r) => toRound(r, typeOf.get(r.work_id)!));
  }
  const supabase = getSupabase();
  const rows = await fetchAllPages<any>(
    (a, b) =>
      supabase
        .from('records')
        .select('id, work_id, round, started_date, finished_date, rating, works!inner(type)')
        .eq('status', 'done')
        .is('deleted_at', null)
        .order('id')
        .range(a, b),
    '통계를 불러오지 못했어요.',
  );
  return rows.map((r) => toRound(r, r.works.type));
}

/** 완료 회차 한 행 → 통계 · 목표 · 연말 리캡이 같이 쓰는 모양 */
function toRound(r: any, type: WorkType): RecapRound {
  return {
    type,
    finishedDate: r.finished_date ?? null,
    workId: r.work_id,
    round: Number(r.round),
    startedDate: r.started_date ?? null,
    rating: r.rating == null ? null : Number(r.rating),
  };
}

// ───────────────────────── Phase 2 ④ 통계 확장 (집계 RPC) ─────────────────────────

type CoverRow = {
  work_id: string;
  type: WorkType;
  title: string;
  edition_id: string | null;
  work_cover_url: string | null;
  edition_cover_url: string | null;
  creators?: { role?: string; name?: string }[] | null;
  rounds?: number;
};

/** 표지 고르기 — 사용자 사진 → 고른 포스터 → 판본 표지 → 작품 표지 (domain/cover) */
function toStatWorks(rows: readonly CoverRow[], overrides: readonly CoverOverride[]): StatWork[] {
  const byEdition = new Map<string, CoverOverride>();
  const byWork = new Map<string, CoverOverride>();
  for (const o of overrides) {
    if (o.editionId) byEdition.set(o.editionId, o);
    else if (o.workId) byWork.set(o.workId, o);
  }
  return rows.map((r) => {
    const override =
      r.type === 'book' && r.edition_id ? byEdition.get(r.edition_id) : byWork.get(r.work_id);
    const cover = resolveCover(override, r.edition_cover_url, r.work_cover_url);
    const role = r.type === 'movie' ? 'director' : 'author';
    const creator = (r.creators ?? []).find((c) => c.role === role)?.name ?? null;
    return {
      workId: r.work_id,
      type: r.type,
      title: r.title,
      creator,
      coverUri: cover.uri,
      ...(cover.cacheKey ? { coverCacheKey: cover.cacheKey } : {}),
      ...(r.rounds != null ? { rounds: r.rounds } : {}),
    };
  });
}

const num = (v: unknown): number => (v == null ? 0 : Number(v));

/**
 * 09 · W6 한 기간의 집계 (stats_overview) — from/to 가 null 이면 전체 기간.
 * 범위(전체/영화/책)는 화면이 나눔 (domain/statsCharts).
 */
export async function fetchStatsOverview(
  from: IsoDate | null,
  to: IsoDate | null,
  bucket: Bucket,
): Promise<StatsOverview> {
  const supabase = getSupabase();
  const [{ data, error }, overrides] = await Promise.all([
    supabase.rpc('stats_overview', { p_from: from, p_to: to, p_bucket: bucket }),
    fetchMyCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);
  if (error && isNetworkError(error)) throw offlineOnlyError();
  if (error || !data) throw new ApiError('internal', '통계를 불러오지 못했어요.');
  const d = data as any;
  return {
    totals: (d.counts ?? []).map((c: any) => ({
      type: c.type,
      rounds: num(c.rounds),
      works: num(c.works),
      minutes: num(c.minutes),
      pages: num(c.pages),
      readDays: c.read_days == null ? null : Number(c.read_days),
    })),
    timeline: (d.timeline ?? []).map((t: any) => ({ bucket: t.bucket, type: t.type, n: num(t.n) })),
    genres: (d.genres ?? []).map((g: any) => ({ genre: g.genre, type: g.type, n: num(g.n) })),
    people: (d.people ?? []).map((p: any) => ({ role: p.role, name: p.name, n: num(p.n) })),
    ratings: (d.ratings ?? []).map((r: any) => ({
      type: r.type,
      rating: Number(r.rating),
      n: num(r.n),
    })),
    fiveStar: toStatWorks(d.five_star ?? [], overrides),
  };
}

/** 09-1 · W16 전체 기간에만 있는 것 (stats_all_time) */
export async function fetchStatsAllTime(): Promise<StatsAllTime> {
  const supabase = getSupabase();
  const [{ data, error }, overrides] = await Promise.all([
    supabase.rpc('stats_all_time'),
    fetchMyCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);
  if (error && isNetworkError(error)) throw offlineOnlyError();
  if (error || !data) throw new ApiError('internal', '통계를 불러오지 못했어요.');
  const d = data as any;
  return {
    firstDate: d.first_date ?? null,
    reviews: num(d.reviews),
    quotes: num(d.quotes),
    milestones: (d.milestones ?? []).map((m: any) => ({
      nth: num(m.nth),
      workId: m.work_id,
      type: m.type,
      title: m.title,
      date: m.date,
    })),
    revisited: toStatWorks(d.revisited ?? [], overrides),
    longest: d.longest
      ? {
          workId: d.longest.work_id,
          title: d.longest.title,
          startedDate: d.longest.started_date,
          finishedDate: d.longest.finished_date,
          days: num(d.longest.days),
        }
      : null,
    busiest: d.busiest
      ? {
          date: d.busiest.date,
          n: num(d.busiest.n),
          movie: num(d.busiest.movie),
          book: num(d.busiest.book),
        }
      : null,
  };
}
