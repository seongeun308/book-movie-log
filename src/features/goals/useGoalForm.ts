import { useState } from 'react';

import {
  GOAL_MAX,
  GOAL_TYPES,
  parseGoalTarget,
  yearGoalMismatch,
  type YearGoalMismatch,
} from '@/domain/goal';
import type { WorkType } from '@/domain/types';
import { closeModal } from '@/components/ModalFrame';
import { showSaveError } from '@/lib/saveError';
import { useGoals, useSetGoal } from '@/queries/goals';
import { useDoneRounds } from '@/queries/stats';

/** 올해 목표 · 이번 달 목표 */
export type GoalScope = 'year' | 'month';
export const GOAL_SCOPES: readonly GoalScope[] = ['year', 'month'];

type Key = `${GoalScope}-${WorkType}`;
const keyOf = (scope: GoalScope, type: WorkType): Key => `${scope}-${type}`;

/**
 * 목표 편집 상태 — 올해 · 이번 달 × 책 · 영화 입력 칸 (비우면 목표 지우기).
 * 이번 달 목표를 바꿨을 때 그대로 가면 올해 목표와 어긋나면(domain yearGoalMismatch) 바로 저장하지 않고
 * mismatches 를 채움 → 화면이 (a) 올해 목표를 예상 연간으로 고치기 · (b) 이번 달 목표 다시 정하기를 고르게 함
 */
export function useGoalForm(year: number, month: number) {
  const goals = useGoals(year);
  const rounds = useDoneRounds();
  const current = (scope: GoalScope, type: WorkType) =>
    goals.data?.find((g) => g.type === type && g.month === (scope === 'year' ? null : month))
      ?.target ?? null;
  const [text, setText] = useState<Partial<Record<Key, string>>>({});
  const [mismatches, setMismatches] = useState<YearGoalMismatch[] | null>(null);
  const setGoal = useSetGoal();

  const valueOf = (scope: GoalScope, type: WorkType) =>
    text[keyOf(scope, type)] ?? current(scope, type)?.toString() ?? '';
  const parse = (scope: GoalScope, type: WorkType) => parseGoalTarget(valueOf(scope, type));
  const valid = GOAL_SCOPES.every((s) => GOAL_TYPES.every((t) => parse(s, t).ok));
  const target = (scope: GoalScope, type: WorkType) => {
    const p = parse(scope, type);
    return p.ok ? p.value : null;
  };

  /** yearOverride: 고른 (a) — 종류별로 올해 목표를 이 값으로 */
  const commit = (yearOverride: Partial<Record<WorkType, number>> = {}) => {
    const changes = GOAL_SCOPES.flatMap((scope) =>
      GOAL_TYPES.flatMap((type) => {
        const value =
          scope === 'year' && yearOverride[type] !== undefined
            ? yearOverride[type]
            : target(scope, type);
        if (value === current(scope, type)) return [];
        return [{ year, month: scope === 'year' ? null : month, type, target: value }];
      }),
    );
    // 낙관적 갱신이라 바로 닫고, 실패하면 전역 알림(27)에서 다시 시도
    for (const input of changes) {
      const submit = () => {
        setGoal.mutateAsync(input).catch((e: unknown) => showSaveError(e, { retry: submit }));
      };
      submit();
    }
    closeModal();
  };

  const save = () => {
    if (!valid) return;
    const found = GOAL_TYPES.flatMap((type) => {
      // 이번 달 목표를 바꾼 종류만 — 올해 목표만 고쳤을 때 되묻지 않음
      if (target('month', type) === current('month', type)) return [];
      const m = yearGoalMismatch({
        goals: goals.data ?? [],
        rounds: rounds.data ?? [],
        type,
        year,
        month,
        yearTarget: target('year', type),
        thisMonthTarget: target('month', type),
      });
      return m ? [m] : [];
    });
    if (found.length) setMismatches(found);
    else commit();
  };

  return {
    loaded: !!goals.data && !!rounds.data,
    month,
    valueOf,
    errorOf: (scope: GoalScope, type: WorkType) => {
      const p = parse(scope, type);
      return p.ok ? null : p.error;
    },
    change: (scope: GoalScope, type: WorkType, v: string) =>
      setText((t) => ({ ...t, [keyOf(scope, type)]: v })),
    valid,
    save,
    /** 올해 목표와 어긋남 — 고를 때까지 저장하지 않음 */
    mismatches,
    /** (a) 올해 목표를 예상 연간으로 — 999 를 넘으면 고를 수 없음 */
    canFixYear: !!mismatches?.every((m) => m.projected <= GOAL_MAX),
    fixYear: () => {
      if (!mismatches) return;
      commit(Object.fromEntries(mismatches.map((m) => [m.type, m.projected])));
    },
    /** (b) 이번 달 목표 다시 정하기 — 입력으로 돌아감 */
    redoMonth: () => setMismatches(null),
  };
}

export type GoalForm = ReturnType<typeof useGoalForm>;
