import type { Goal, GoalType } from '@/domain/goal';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';

/** 그해 목표 (삭제 제외, RLS: 본인 것만) */
export async function fetchGoals(year: number): Promise<Goal[]> {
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
