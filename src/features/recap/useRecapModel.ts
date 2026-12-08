import { useMemo, useState } from 'react';

import { buildYearRecap, defaultRecapYear, recapYears } from '@/domain/recap';
import { today as todayIso } from '@/lib/date';
import { useSettings } from '@/queries/settings';
import { useDoneRounds } from '@/queries/stats';
import { useWorkList } from '@/queries/workList';

/**
 * 연말 리캡 — 완료 회차(통계와 같은 캐시) + 리스트(제목 · 장르 · 대표색)로 화면에서 계산.
 * 기기는 로컬 DB 라 오프라인에서도 열림. 해는 주소(?year=) → 1월이면 지난해 → 올해.
 */
export function useRecapModel(yearParam: string | undefined) {
  const rounds = useDoneRounds();
  const list = useWorkList();
  const watermark = useSettings().exportWatermark;
  const today = todayIso();
  const [picked, setPicked] = useState<number | null>(null);

  const years = useMemo(() => recapYears(rounds.data ?? [], today), [rounds.data, today]);
  const year = picked ?? defaultRecapYear(yearParam, rounds.data ?? [], today);
  const recap = useMemo(
    () => (rounds.data && list.data ? buildYearRecap(year, rounds.data, list.data) : null),
    [year, rounds.data, list.data],
  );

  return {
    today,
    year,
    years,
    setYear: setPicked,
    recap,
    loading: !recap && (rounds.isPending || list.isPending),
    error: rounds.error ?? list.error,
    retry: () => {
      void rounds.refetch();
      void list.refetch();
    },
    watermark,
  };
}

export type RecapModel = ReturnType<typeof useRecapModel>;
