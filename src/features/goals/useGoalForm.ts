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
 * 올해 목표와 이번 달 목표는 따로 저장하는 독립된 값. 이번 달 목표대로 가면 올해 목표와 어긋날 때
 * (domain yearGoalMismatch) warnings 로 알려 주기만 함 — 올해 목표를 맞출지(fixYear)는 사용자가 고르고,
 * 그냥 저장해도 됨
 */
export function useGoalForm(year: number, month: number) {
  const goals = useGoals(year);
  const rounds = useDoneRounds();
  const current = (scope: GoalScope, type: WorkType) =>
    goals.data?.find((g) => g.type === type && g.month === (scope === 'year' ? null : month))
      ?.target ?? null;
  const [text, setText] = useState<Partial<Record<Key, string>>>({});
  const setGoal = useSetGoal();

  const valueOf = (scope: GoalScope, type: WorkType) =>
    text[keyOf(scope, type)] ?? current(scope, type)?.toString() ?? '';
  const parse = (scope: GoalScope, type: WorkType) => parseGoalTarget(valueOf(scope, type));
  const valid = GOAL_SCOPES.every((s) => GOAL_TYPES.every((t) => parse(s, t).ok));
  const target = (scope: GoalScope, type: WorkType) => {
    const p = parse(scope, type);
    return p.ok ? p.value : null;
  };

  const save = () => {
    if (!valid) return;
    const changes = GOAL_SCOPES.flatMap((scope) =>
      GOAL_TYPES.flatMap((type) => {
        const value = target(scope, type);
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

  // 이번 달 목표를 바꾼 종류만 — 올해 목표만 고쳤거나 손대지 않았으면 알리지 않음
  const warnings: YearGoalMismatch[] = !valid
    ? []
    : GOAL_TYPES.flatMap((type) => {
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
    /** 이번 달 목표대로면 올해 목표와 어긋남 — 알림만, 저장은 막지 않음 */
    warnings,
    /** 올해 목표 칸을 예상 연간으로 채움(저장은 저장 버튼). 999 를 넘으면 못 함 */
    canFixYear: (m: YearGoalMismatch) => m.projected <= GOAL_MAX,
    fixYear: (m: YearGoalMismatch) =>
      setText((t) => ({ ...t, [keyOf('year', m.type)]: String(m.projected) })),
  };
}

export type GoalForm = ReturnType<typeof useGoalForm>;
