import type { Goal, GoalType } from '@/domain/goal';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';
import { LOCAL_DB_ENABLED, readRows } from './local/db';
import { ensureLocalReady } from './local/sync';
import { localInsert, localUpdate, nowIso } from './local/write';

type GoalRow = {
  id: string;
  year: number;
  /** null = 올해 목표 (20261225 이전 기기 행에는 없을 수 있음 → undefined 도 올해 목표) */
  month?: number | null;
  type: GoalType;
  target: number;
  deleted_at: string | null;
};

export type SetGoalInput = {
  year: number;
  /** null = 올해 목표, 1~12 = 그달 목표 */
  month: number | null;
  type: GoalType;
  target: number | null;
};

const toGoal = (g: GoalRow): Goal => ({
  id: g.id,
  year: g.year,
  month: g.month ?? null,
  type: g.type,
  target: g.target,
});

/** 그해 목표 — 올해 목표와 달별 목표 모두 (삭제 제외, RLS: 본인 것만) */
export async function fetchGoals(year: number): Promise<Goal[]> {
  if (LOCAL_DB_ENABLED) {
    await ensureLocalReady();
    return (await readRows<GoalRow>('goals'))
      .filter((g) => g.year === year && !g.deleted_at)
      .map(toGoal);
  }
  const { data, error } = await getSupabase()
    .from('goals')
    .select('id, year, month, type, target')
    .eq('year', year)
    .is('deleted_at', null);
  if (error) throw new ApiError('internal', '목표를 불러오지 못했어요.');
  return ((data ?? []) as GoalRow[]).map(toGoal);
}

/**
 * 목표 정하기 · 바꾸기 · 지우기(target null → 소프트 삭제).
 * unique(user_id, year, type, month) 라 지운 행도 남아 있음 → 있으면 그 행을 고쳐 되살리고, 없으면 새로 만듦.
 * (upsert 는 id 를 덮어쓰므로 쓰지 않음)
 */
export async function setGoal(input: SetGoalInput): Promise<void> {
  if (LOCAL_DB_ENABLED) return setGoalLocal(input);
  const supabase = getSupabase();
  const query = supabase.from('goals').select('id').eq('year', input.year).eq('type', input.type);
  const { data: existing, error: readError } = await (
    input.month === null ? query.is('month', null) : query.eq('month', input.month)
  ).maybeSingle();
  if (readError) throw new ApiError('internal', '목표를 저장하지 못했어요.');

  if (input.target === null) {
    if (!existing) return;
    const { error } = await supabase
      .from('goals')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', existing.id);
    if (error) throw new ApiError('internal', '목표를 지우지 못했어요.');
    return;
  }

  const { error } = existing
    ? await supabase
        .from('goals')
        .update({ target: input.target, deleted_at: null })
        .eq('id', existing.id)
    : await supabase.from('goals').insert({
        id: newId(),
        year: input.year,
        month: input.month,
        type: input.type,
        target: input.target,
      });
  if (error) throw new ApiError('internal', '목표를 저장하지 못했어요.');
}

/** 기기 — 같은 해·종류·달 행이 있으면 그 행을 고침. 다른 기기와 겹치면 올릴 때 서버 행에 합침 (local/sync mergeGoal) */
async function setGoalLocal(input: SetGoalInput): Promise<void> {
  await ensureLocalReady();
  const existing = (await readRows<GoalRow>('goals')).find(
    (g) => g.year === input.year && (g.month ?? null) === input.month && g.type === input.type,
  );
  if (input.target === null) {
    if (existing && !existing.deleted_at) {
      await localUpdate('goals', existing.id, { deleted_at: nowIso() });
    }
    return;
  }
  if (existing) {
    await localUpdate('goals', existing.id, { target: input.target, deleted_at: null });
  } else {
    await localInsert(
      'goals',
      {
        id: newId(),
        year: input.year,
        month: input.month,
        type: input.type,
        target: input.target,
      },
      null,
    );
  }
}
