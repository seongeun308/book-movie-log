// 검색 결과(SearchItem)에 호출한 사용자의 기존 기록("이미 기록됨" / "다른 판본 기록 있음")을 붙임.
// search · person · author 함수가 같이 씀. 사용자 권한(RLS)으로 조회 — RPC 한 번(search_recorded_works).
import { userClient } from './clients.ts';
import type { RecordedInfo, SearchItem, SearchSource } from './domain/search.ts';

type Row = {
  match_kind: 'isbn' | 'group' | 'tmdb' | 'kobis';
  match_key: string;
  work_id: string;
  status: RecordedInfo['status'];
  latest_round: number;
  edition_id: string | null;
};

/** 사용자 권한(RLS)으로 우리 DB 를 먼저 조회해 기존 기록을 붙임 */
export async function attachRecords<T extends SearchItem>(req: Request, items: T[]): Promise<T[]> {
  if (!items.length) return items;
  const isbns = [...new Set(items.flatMap((i) => (i.isbn13 ? [i.isbn13] : [])))];
  const groupKeys = [...new Set(items.flatMap((i) => (i.groupKey ? [i.groupKey] : [])))];
  const movieIds = (source: SearchSource) => [
    ...new Set(
      items.filter((i) => i.type === 'movie' && i.source === source).map((i) => i.sourceId),
    ),
  ];

  const { data, error } = await userClient(req).rpc('search_recorded_works', {
    p_isbns: isbns,
    p_group_keys: groupKeys,
    p_tmdb_ids: movieIds('tmdb'),
    p_kobis_ids: movieIds('kobis'),
  });
  // 기록 표시는 덧붙이는 정보 — 실패해도 검색 결과는 그대로
  if (error) {
    console.warn('search_recorded_works', error);
    return items;
  }
  const rows = (data ?? []) as Row[];
  if (!rows.length) return items;

  const info = (r: Row): RecordedInfo => ({
    workId: r.work_id,
    status: r.status,
    round: r.latest_round,
    editionId: r.edition_id,
  });
  const byMatch = new Map<string, RecordedInfo>();
  // 같은 묶기 키의 작품이 여럿이면 첫 행 (예전 동작: 기록한 첫 작품)
  for (const r of rows) {
    const k = `${r.match_kind}:${r.match_key}`;
    if (!byMatch.has(k)) byMatch.set(k, info(r));
  }

  return items.map((item) => {
    if (item.type === 'movie') {
      return { ...item, recorded: byMatch.get(`${item.source}:${item.sourceId}`) ?? null };
    }
    const recorded = (item.isbn13 && byMatch.get(`isbn:${item.isbn13}`)) || null;
    if (recorded) return { ...item, recorded };
    const sibling = item.groupKey ? byMatch.get(`group:${item.groupKey}`) : undefined;
    return { ...item, otherEdition: sibling ?? null };
  });
}
