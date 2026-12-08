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
  type: GoalType;
  target: number;
  deleted_at: string | null;
};

/** 그해 목표 (삭제 제외, RLS: 본인 것만) */
export async function fetchGoals(year: number): Promise<Goal[]> {
  if (LOCAL_DB_ENABLED) {
    await ensureLocalReady();
    return (await readRows<GoalRow>('goals'))
      .filter((g) => g.year === year && !g.deleted_at)
      .map((g) => ({ id: g.id, year: g.year, type: g.type, target: g.target }));
  }
  const { data, error } = await getSupabase()
    .from('goals')
    .select('id, year, type, target')
    .eq('year', year)
    .is('deleted_at', null);
  if (error) throw new ApiError('internal', '목표를 불러오지 못했어요.');
  return (data ?? []).map((g) => ({
    id: g.id,
    year: g.year,
    type: g.type as GoalType,
    target: g.target,
  }));
}

/**
 * 목표 정하기 · 바꾸기 · 지우기(target null → 소프트 삭제).
 * unique(user_id, year, type) 라 지운 행도 남아 있음 → 있으면 그 행을 고쳐 되살리고, 없으면 새로 만듦.
 * (upsert 는 id 를 덮어쓰므로 쓰지 않음)
 */
export async function setGoal(input: {
  year: number;
  type: GoalType;
  target: number | null;
}): Promise<void> {
  if (LOCAL_DB_ENABLED) return setGoalLocal(input);
  const supabase = getSupabase();
  const { data: existing, error: readError } = await supabase
    .from('goals')
    .select('id')
    .eq('year', input.year)
    .eq('type', input.type)
    .maybeSingle();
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
    : await supabase
        .from('goals')
        .insert({ id: newId(), year: input.year, type: input.type, target: input.target });
  if (error) throw new ApiError('internal', '목표를 저장하지 못했어요.');
}

/** 기기 — 같은 해·종류 행이 있으면 그 행을 고침. 다른 기기와 겹치면 올릴 때 서버 행에 합침 (local/sync mergeGoal) */
async function setGoalLocal(input: {
  year: number;
  type: GoalType;
  target: number | null;
}): Promise<void> {
  await ensureLocalReady();
  const existing = (await readRows<GoalRow>('goals')).find(
    (g) => g.year === input.year && g.type === input.type,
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
      { id: newId(), year: input.year, type: input.type, target: input.target },
      null,
    );
  }
}
