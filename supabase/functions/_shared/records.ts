// 검색 결과(SearchItem)에 호출한 사용자의 기존 기록("이미 기록됨" / "다른 판본 기록 있음")을 붙임.
// search · person 함수가 같이 씀. 사용자 권한(RLS)으로 조회.
import { userClient } from './clients.ts';
import type { RecordedInfo, SearchItem, SearchSource } from './domain/search.ts';

type SummaryRow = {
  work_id: string;
  status: RecordedInfo['status'];
  latest_round: number;
  edition_id: string | null;
};

/** 사용자 권한(RLS)으로 우리 DB 를 먼저 조회해 기존 기록을 붙임 */
export async function attachRecords<T extends SearchItem>(req: Request, items: T[]): Promise<T[]> {
  if (!items.length) return items;
  const db = userClient(req);
  const isbns = items.flatMap((i) => (i.isbn13 ? [i.isbn13] : []));
  const groupKeys = [...new Set(items.flatMap((i) => (i.groupKey ? [i.groupKey] : [])))];
  const movieIds = (source: SearchSource) =>
    items.filter((i) => i.type === 'movie' && i.source === source).map((i) => i.sourceId);

  const [editions, grouped, tmdbWorks, kobisWorks] = await Promise.all([
    isbns.length
      ? db.from('editions').select('id, work_id, isbn13').in('isbn13', isbns)
      : Promise.resolve({ data: [] }),
    groupKeys.length
      ? db
          .from('works')
          .select('id, normalized_key')
          .eq('type', 'book')
          .is('created_by', null) // 직접 등록 작품에는 판본을 붙일 수 없음 (canAttachEdition)
          .in('normalized_key', groupKeys)
      : Promise.resolve({ data: [] }),
    movieIds('tmdb').length
      ? db
          .from('works')
          .select('id, source_id')
          .eq('source', 'tmdb')
          .in('source_id', movieIds('tmdb'))
      : Promise.resolve({ data: [] }),
    movieIds('kobis').length
      ? db
          .from('works')
          .select('id, source_id')
          .eq('source', 'kobis')
          .in('source_id', movieIds('kobis'))
      : Promise.resolve({ data: [] }),
  ]);

  const editionWork = new Map(
    (editions.data ?? []).map((e) => [e.isbn13 as string, e.work_id as string]),
  );
  const groupWorks = new Map<string, string[]>();
  for (const w of grouped.data ?? []) {
    const list = groupWorks.get(w.normalized_key as string) ?? [];
    list.push(w.id as string);
    groupWorks.set(w.normalized_key as string, list);
  }
  const movieWork = new Map<string, string>();
  for (const w of tmdbWorks.data ?? []) movieWork.set(`tmdb:${w.source_id}`, w.id as string);
  for (const w of kobisWorks.data ?? []) movieWork.set(`kobis:${w.source_id}`, w.id as string);

  const workIds = [
    ...new Set([
      ...editionWork.values(),
      ...[...groupWorks.values()].flat(),
      ...movieWork.values(),
    ]),
  ];
  if (!workIds.length) return items;

  const { data: summaries } = await db
    .from('v_work_summary')
    .select('work_id, status, latest_round, edition_id')
    .in('work_id', workIds);
  const byWork = new Map(
    ((summaries ?? []) as SummaryRow[]).map((s) => [
      s.work_id,
      { workId: s.work_id, status: s.status, round: s.latest_round, editionId: s.edition_id },
    ]),
  );

  return items.map((item) => {
    if (item.type === 'movie') {
      const workId = movieWork.get(`${item.source}:${item.sourceId}`);
      return { ...item, recorded: (workId && byWork.get(workId)) || null };
    }
    const workId = item.isbn13 ? editionWork.get(item.isbn13) : undefined;
    const recorded = (workId && byWork.get(workId)) || null;
    if (recorded) return { ...item, recorded };
    const sibling = (item.groupKey ? groupWorks.get(item.groupKey) : undefined)
      ?.map((id) => byWork.get(id))
      .find(Boolean);
    return { ...item, otherEdition: sibling ?? null };
  });
}
