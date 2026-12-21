import { resolveCover, type CoverOverride } from '@/domain/cover';
import { quoteTheme, type QuoteFields, type QuoteItem } from '@/domain/quote';
import type { WorkType } from '@/domain/types';
import { newId } from '@/lib/id';
import { getSupabase } from '@/lib/supabase';

import { ApiError } from './errors';
import { LOCAL_DB_ENABLED, readRow, readRows } from './local/db';
import { ensureLocalReady } from './local/sync';
import { localInsert, localUpdate, nowIso } from './local/write';
import { fetchMyCoverOverrides } from './workList';

/** 기기 로컬 DB 에서 문장 카드 + 회차(+ 작품) — PostgREST 조인과 같은 모양 (toQuote 그대로) */
async function localQuoteRows(workId: string | null): Promise<any[]> {
  await ensureLocalReady();
  const [quotes, records, works, editions] = await Promise.all([
    workId ? readRows<any>('quote_cards', workId) : readRows<any>('quote_cards'),
    readRows<any>('records', ...(workId ? [workId] : [])),
    workId ? Promise.resolve([]) : readRows<any>('works'),
    workId ? Promise.resolve([]) : readRows<any>('editions'),
  ]);
  const editionById = new Map(editions.map((e) => [e.id as string, e]));
  const recordById = new Map(
    records.map((r) => [
      r.id as string,
      { ...r, editions: r.edition_id ? (editionById.get(r.edition_id) ?? null) : null },
    ]),
  );
  const workById = new Map(works.map((w) => [w.id as string, w]));
  return quotes
    .filter((q) => !q.deleted_at && (workId || workById.has(q.work_id)))
    .map((q) => ({
      ...q,
      records: q.record_id ? (recordById.get(q.record_id) ?? null) : null,
      works: workById.get(q.work_id) ?? null,
    }))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export type QuoteWork = {
  id: string;
  type: WorkType;
  title: string;
  /** 책은 그 회차 판본 표지 · 내가 바꾼 표지까지 반영 (캘린더와 같은 규칙) */
  coverUrl: string | null;
  coverCacheKey?: string;
  palette: string[] | null;
};

/** 20 문장 카드 모아보기 — 작품 정보를 함께 */
export type QuoteFeedItem = QuoteItem & { work: QuoteWork };

const QUOTE_COLUMNS =
  'id, work_id, record_id, text, page, timecode, character, memo, style, created_at, records(round, deleted_at)';

// DB 행 → 도메인 타입 변환 지점. 지운 회차의 카드는 회차 없이 작품에 남음
function toQuote(r: any): QuoteItem {
  const rec = r.records && !r.records.deleted_at ? r.records : null;
  return {
    id: r.id,
    workId: r.work_id,
    recordId: rec ? r.record_id : null,
    round: rec?.round ?? null,
    text: r.text,
    page: r.page,
    timecode: r.timecode,
    character: r.character,
    memo: r.memo,
    theme: quoteTheme(r.style),
    createdAt: r.created_at,
  };
}

/** 04 · 04-2 — 이 작품의 문장 카드 전체 */
export async function fetchWorkQuotes(workId: string): Promise<QuoteItem[]> {
  if (LOCAL_DB_ENABLED) return (await localQuoteRows(workId)).map(toQuote);
  const { data, error } = await getSupabase()
    .from('quote_cards')
    .select(QUOTE_COLUMNS)
    .eq('work_id', workId)
    .is('deleted_at', null)
    .order('created_at', { ascending: false });
  if (error) throw new ApiError('internal', '문장 카드를 불러오지 못했어요.');
  return (data ?? []).map(toQuote);
}

/** 20 — 모든 작품의 문장 카드. 한 번에 받고 화면에서 거름·섞기 (많아지면 M5 에서 서버 검색) */
export async function fetchAllQuotes(): Promise<QuoteFeedItem[]> {
  const [{ data, error }, overrides] = await Promise.all([
    LOCAL_DB_ENABLED
      ? { data: (await localQuoteRows(null)).slice(0, 2000), error: null }
      : getSupabase()
          .from('quote_cards')
          .select(
            `id, work_id, record_id, text, page, timecode, character, memo, style, created_at,
            records(round, deleted_at, edition_id, editions(cover_url, palette)),
            works!inner(id, type, title, cover_url, palette)`,
          )
          .is('deleted_at', null)
          .order('created_at', { ascending: false })
          .limit(2000),
    fetchMyCoverOverrides().catch(() => [] as CoverOverride[]),
  ]);
  if (error) throw new ApiError('internal', '문장 카드를 불러오지 못했어요.');
  const byEdition = new Map<string, CoverOverride>();
  const byWork = new Map<string, CoverOverride>();
  for (const o of overrides) {
    if (o.editionId) byEdition.set(o.editionId, o);
    else if (o.workId) byWork.set(o.workId, o);
  }
  return (data ?? []).map((r: any) => {
    const w = r.works;
    const editionId: string | null = r.records?.edition_id ?? null;
    const e = r.records?.editions ?? null;
    // 책은 그 회차 판본의 표지 (§2.3), 영화는 작품 표지
    const override =
      w.type === 'book' && editionId ? byEdition.get(editionId) : byWork.get(r.work_id);
    const cover = resolveCover(override, e?.cover_url, w.cover_url);
    return {
      ...toQuote(r),
      work: {
        id: w.id,
        type: w.type,
        title: w.title,
        coverUrl: cover.uri,
        coverCacheKey: cover.cacheKey,
        palette: e?.palette ?? w.palette,
      },
    };
  });
}

export type SaveQuoteInput = {
  workId: string;
  recordId: string | null;
  /** 없으면 새 카드 */
  quoteId?: string;
  fields: QuoteFields;
};

/** 13 직접 입력 저장 */
export async function saveQuote(input: SaveQuoteInput): Promise<{ id: string }> {
  if (LOCAL_DB_ENABLED) return saveQuoteLocal(input);
  const supabase = getSupabase();
  const { theme, ...rest } = input.fields;
  const row = { ...rest, style: { theme } };
  const id = input.quoteId ?? newId();
  const { error } = input.quoteId
    ? // 회차를 바꿀 수 있으니 record_id도 함께 (작품 일치는 check_quote_record 트리거가 확인)
      await supabase
        .from('quote_cards')
        .update({ record_id: input.recordId, ...row })
        .eq('id', id)
    : await supabase
        .from('quote_cards')
        .insert({ id, work_id: input.workId, record_id: input.recordId, ...row });
  if (error) throw new ApiError('internal', '문장 카드를 저장하지 못했어요.');
  return { id };
}

export async function deleteQuote(quoteId: string): Promise<void> {
  if (LOCAL_DB_ENABLED) {
    await localUpdate('quote_cards', quoteId, { deleted_at: nowIso() });
    return;
  }
  const { error } = await getSupabase()
    .from('quote_cards')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', quoteId);
  if (error) throw new ApiError('internal', '문장 카드를 삭제하지 못했어요.');
}

/** 13 저장 (기기) — 작성 회차가 같은 작품인지는 서버 트리거(check_quote_record)와 같은 규칙으로 먼저 */
async function saveQuoteLocal(input: SaveQuoteInput): Promise<{ id: string }> {
  await ensureLocalReady();
  if (input.recordId) {
    const rec = await readRow<any>('records', input.recordId);
    if (!rec || rec.work_id !== input.workId) {
      throw new ApiError('bad_request', '작성 회차를 다시 골라 주세요.');
    }
  }
  const { theme, ...rest } = input.fields;
  const row = { ...rest, style: { theme } };
  const id = input.quoteId ?? newId();
  if (input.quoteId) {
    await localUpdate('quote_cards', id, { record_id: input.recordId, ...row });
  } else {
    await localInsert(
      'quote_cards',
      { id, work_id: input.workId, record_id: input.recordId, ...row },
      input.workId,
    );
  }
  return { id };
}
