import { DATE_FIELD, nextRoundNumber } from '@/domain/status';
import type { IsoDate, RecordDates, RecordStatus } from '@/domain/types';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';

const COLUMN: Record<keyof RecordDates, string> = {
  plannedDate: 'planned_date',
  startedDate: 'started_date',
  finishedDate: 'finished_date',
};

export type CreateRecordInput = {
  workId: string;
  editionId: string | null;
  status: RecordStatus;
  /** 고른 상태의 날짜. null = 날짜 없음 */
  date: IsoDate | null;
};

/**
 * 새 기록(회차) — 회차 번호는 기존 회차(삭제된 것 포함) 다음 번호.
 * 동시에 두 번 눌러 번호가 겹치면(unique 위반) 한 번 다시 계산.
 */
export async function createRecord(
  input: CreateRecordInput,
  retry = true,
): Promise<{ id: string; round: number }> {
  const supabase = getSupabase();
  const { data: rounds, error: readError } = await supabase
    .from('records')
    .select('round')
    .eq('work_id', input.workId);
  if (readError) throw new ApiError('internal', '기록을 불러오지 못했어요.');

  const id = newId();
  const round = nextRoundNumber(rounds ?? []);
  const { error } = await supabase.from('records').insert({
    id,
    work_id: input.workId,
    edition_id: input.editionId,
    round,
    status: input.status,
    [COLUMN[DATE_FIELD[input.status]]]: input.date,
  });
  if (error?.code === '23505' && retry) return createRecord(input, false);
  if (error) throw new ApiError('internal', '기록을 저장하지 못했어요.');
  return { id, round };
}
