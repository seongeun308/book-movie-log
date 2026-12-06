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
import { openRecords } from '@/features/records/openRecords';
import { today as todayIso } from '@/lib/date';
import { useDoneRounds } from '@/queries/stats';

const NO_ROUNDS: readonly DoneRound[] = [];
const minDate = (a: string, b: string) => (a < b ? a : b);

/** 09 · W6 통계 상태 — 기간(주/월/년/전체) × 범위(전체/영화/책)의 완료 수와 이전 기간 대비 */
export function useStatsModel() {
  const today = todayIso();
  const [period, setPeriod] = useState<StatsPeriod>(() => statsPeriodOf('month', today));
  const [scope, setScope] = useState<TypeFilter>('all');
  const query = useDoneRounds();
  const rounds = query.data ?? NO_ROUNDS;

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

  const comparison = (n: number, prev: number, unit: string) =>
    period.view === 'all' || previous === null ? null : compareCounts(n, prev, period.view, unit);

  return {
    today,
    period,
    scope,
    setScope,
    query,
    current,
    previous,
    first,
    total: countFor(current, scope),
    changeKind,
    shift,
    openList,
    comparison,
  };
}
