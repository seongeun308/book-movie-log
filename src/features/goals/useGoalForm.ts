import { useState } from 'react';

import { GOAL_TYPES, parseGoalTarget } from '@/domain/goal';
import type { WorkType } from '@/domain/types';
import { closeModal } from '@/components/ModalFrame';
import { showSaveError } from '@/lib/saveError';
import { useGoals, useSetGoal } from '@/queries/goals';

/** 목표 편집 상태 — 책 · 영화 입력 칸 (비우면 목표 지우기) */
export function useGoalForm(year: number) {
  const goals = useGoals(year);
  const current = (type: WorkType) => goals.data?.find((g) => g.type === type)?.target ?? null;
  const [text, setText] = useState<Partial<Record<WorkType, string>>>({});
  const setGoal = useSetGoal();

  const valueOf = (type: WorkType) => text[type] ?? current(type)?.toString() ?? '';
  const parsed = Object.fromEntries(
    GOAL_TYPES.map((t) => [t, parseGoalTarget(valueOf(t))]),
  ) as Record<WorkType, ReturnType<typeof parseGoalTarget>>;
  const valid = GOAL_TYPES.every((t) => parsed[t].ok);

  const save = () => {
    if (!valid) return;
    const changes = GOAL_TYPES.flatMap((type) => {
      const p = parsed[type];
      if (!p.ok || p.value === current(type)) return [];
      return [{ year, type, target: p.value }];
    });
    // 낙관적 갱신이라 바로 닫고, 실패하면 전역 알림(27)에서 다시 시도
    for (const input of changes) {
      const submit = () => {
        setGoal.mutateAsync(input).catch((e: unknown) => showSaveError(e, { retry: submit }));
      };
      submit();
    }
    closeModal();
  };

  return {
    loaded: !!goals.data,
    valueOf,
    errorOf: (type: WorkType) => {
      const p = parsed[type];
      return p.ok ? null : p.error;
    },
    change: (type: WorkType, v: string) => setText((t) => ({ ...t, [type]: v })),
    valid,
    save,
  };
}

export type GoalForm = ReturnType<typeof useGoalForm>;
