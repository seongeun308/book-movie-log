import { useMemo, useState } from 'react';

import type { TypeFilter } from '@/domain/calendar';
import {
  compareCounts,
  countFor,
  doneCounts,
  firstDoneDate,
  shiftStatsPeriod,
  statsPeriodOf,
  type DoneRound,
  type StatsPeriod,
  type StatsPeriodKind,
} from '@/domain/stats';
import { yearPeriod } from '@/domain/statsCharts';
import type { CommonGenre } from '@/domain/genre';
import { openRecords } from '@/features/records/openRecords';
import { router } from 'expo-router';
import { today as todayIso } from '@/lib/date';
import { useDoneRounds, useStatsAllTime, useStatsOverview } from '@/queries/stats';

const NO_ROUNDS: readonly DoneRound[] = [];
const minDate = (a: string, b: string) => (a < b ? a : b);

/**
 * 09 · 09-1 · W6 · W16 통계 상태 — 기간(주/월/년/전체) × 범위(전체/영화/책).
 * 완료 수·이전 기간 대비는 완료 회차(useDoneRounds, 목표와 같은 원천), 그래프·장르·평점은 집계 RPC.
 */
export function useStatsModel() {
  const today = todayIso();
  const [period, setPeriod] = useState<StatsPeriod>(() => statsPeriodOf('month', today));
  const [scope, setScope] = useState<TypeFilter>('all');
  const query = useDoneRounds();
  const rounds = query.data ?? NO_ROUNDS;
  const overview = useStatsOverview(period);
  const allTime = useStatsAllTime(period.view === 'all');

  const { current, previous, first } = useMemo(
    () => ({
      current: doneCounts(rounds, period),
      previous: period.view === 'all' ? null : doneCounts(rounds, shiftStatsPeriod(period, -1)),
      first: firstDoneDate(rounds),
    }),
    [rounds, period],
  );

  const changeKind = (kind: StatsPeriodKind) => {
    // 지금 보던 기간의 시작일을 기준으로 바꿈 (전체에서 돌아오면 오늘)
    const anchor = period.view === 'all' || kind === 'all' ? today : minDate(period.from, today);
    setPeriod(statsPeriodOf(kind, anchor));
  };

  const shift = (delta: number) => setPeriod((p) => shiftStatsPeriod(p, delta));

  const openList = (type: TypeFilter) =>
    openRecords({
      mode: 'list',
      scope: type,
      status: 'done',
      ...(period.view === 'all' ? {} : { from: period.from, to: period.to }),
    });

  const openWith = (
    extra: { genre?: CommonGenre; person?: string; role?: string },
    type: TypeFilter,
  ) =>
    openRecords({
      mode: 'list',
      scope: type,
      status: 'done',
      ...(period.view === 'all' ? {} : { from: period.from, to: period.to }),
      ...extra,
    });
  const openGenre = (genre: CommonGenre, type: TypeFilter = scope) => openWith({ genre }, type);
  const openPerson = (name: string, role: 'director' | 'author') =>
    openWith({ person: name, role }, role === 'director' ? 'movie' : 'book');
  const openWork = (id: string) => router.push({ pathname: '/work/[id]', params: { id } });
  /** 09-1 연도 막대 → 그해 연간 */
  const openYear = (year: number) => setPeriod(yearPeriod(year));

  const comparison = (n: number, prev: number, unit: string) =>
    period.view === 'all' || previous === null ? null : compareCounts(n, prev, period.view, unit);

  return {
    today,
    period,
    scope,
    setScope,
    query,
    overview,
    allTime,
    current,
    previous,
    first,
    total: countFor(current, scope),
    changeKind,
    shift,
    openList,
    openGenre,
    openPerson,
    openWork,
    openYear,
    comparison,
  };
}
