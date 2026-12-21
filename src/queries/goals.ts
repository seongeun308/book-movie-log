import { useMutation, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { goalProgress, monthGoalProgress, type Goal } from '@/domain/goal';
import type { DoneRound } from '@/domain/stats';
import { fetchGoals, setGoal, type SetGoalInput } from '@/repositories/goals';

import { queryClient } from './client';
import { queryKeys } from './keys';
import { useDoneRounds } from './stats';

const NO_GOALS: readonly Goal[] = [];
const NO_ROUNDS: readonly DoneRound[] = [];

export function useGoals(year: number) {
  return useQuery({ queryKey: queryKeys.goals.year(year), queryFn: () => fetchGoals(year) });
}

/**
 * 그해 책 · 영화 목표 진행 — 완료 수는 09 통계와 같은 완료 회차(useDoneRounds)에서 셈.
 * 기록이 바뀌면 records.all 무효화로 같이 갱신됨
 */
export function useGoalProgress(year: number) {
  const goals = useGoals(year);
  const rounds = useDoneRounds();
  const progress = useMemo(
    () => goalProgress(goals.data ?? NO_GOALS, rounds.data ?? NO_ROUNDS, year),
    [goals.data, rounds.data, year],
  );
  return {
    progress,
    loaded: !!goals.data && !!rounds.data,
    hasGoal: progress.some((p) => p.target !== null),
    error: goals.error ?? rounds.error,
  };
}

/** 그달 책 · 영화 목표 진행 (웹 홈 책·영화 상자) — 완료 수는 그달 완료 회차 */
export function useMonthGoalProgress(year: number, month: number) {
  const goals = useGoals(year);
  const rounds = useDoneRounds();
  const progress = useMemo(
    () => monthGoalProgress(goals.data ?? NO_GOALS, rounds.data ?? NO_ROUNDS, year, month),
    [goals.data, rounds.data, year, month],
  );
  return { progress, loaded: !!goals.data && !!rounds.data };
}

/** 목표 정하기 · 바꾸기 · 지우기(target null) — 화면은 바로 바뀜(낙관적 갱신) */
export function useSetGoal() {
  return useMutation({
    mutationFn: setGoal,
    onMutate: async (input: SetGoalInput) => {
      const key = queryKeys.goals.year(input.year);
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<Goal[]>(key);
      const rest = (prev ?? []).filter((g) => g.type !== input.type || g.month !== input.month);
      queryClient.setQueryData<Goal[]>(
        key,
        input.target === null
          ? rest
          : [
              ...rest,
              {
                id: `pending-${input.type}-${input.month ?? 'year'}`,
                ...input,
                target: input.target,
              },
            ],
      );
      return prev;
    },
    onError: (_e, input, prev) => {
      if (prev) queryClient.setQueryData(queryKeys.goals.year(input.year), prev);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.goals.all }),
  });
}
