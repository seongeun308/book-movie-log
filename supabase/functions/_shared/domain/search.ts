// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 검색 결과 모양과 판본 묶기 (PLANNING §4.1, SCREENS 03).
 * search Edge Function 이 이 모양으로 돌려줌. import 없는 순수 파일 (Edge Function 에 복사됨).
 */

export type SearchScope = 'all' | 'movie' | 'book';
export type SearchSource = 'kakao' | 'tmdb' | 'kobis';

/** 사용자의 기존 기록 요약 (v_work_summary 한 행에서 필요한 것만) */
export type RecordedInfo = {
  workId: string;
  status: 'planned' | 'in_progress' | 'done';
  round: number;
  editionId: string | null;
};

export type SearchItem = {
  /** 목록 키 — 책 `book:<isbn13>`, 영화 `movie:<source>:<id>` */
  key: string;
  type: 'movie' | 'book';
  source: SearchSource;
  /** 책: ISBN13, TMDB: 영화 ID, KOBIS: movieCd */
  sourceId: string;
  /** 판본 표시를 뗀 제목 */
  title: string;
  /** "10주년 리커버" 같은 판본 표시 (책) */
  editionLabel: string | null;
  originalTitle: string | null;
  /** 감독 / 저자 */
  creators: string[];
  translators: string[];
  publisher: string | null;
  /** YYYY-MM-DD (모르면 null) */
  date: string | null;
  coverUrl: string | null;
  isbn13: string | null;
  /** 책: 같은 작품 묶기 키 (정규화 제목|저자) */
  groupKey: string | null;
  /** 이 작품(책은 이 판본이 속한 작품)을 이미 기록함 */
  recorded: RecordedInfo | null;
  /** 책: 같은 작품으로 보이는 다른 판본을 기록함 (recorded 가 없을 때만) */
  otherEdition: RecordedInfo | null;
};

export type SearchResponse = {
  items: SearchItem[];
  /** 일부 출처만 실패한 경우 — 화면에 작게 알림 (27) */
  failedSources: SearchSource[];
};

export type SearchGroup = { key: string; items: SearchItem[] };

/**
 * 같은 작품의 판본을 하나로 묶음 — 책은 groupKey 가 같으면 한 묶음, 영화는 각각.
 * 순서는 각 묶음의 첫 결과가 나온 순서 (검색 정확도 순서 유지).
 */
export function groupSearchItems(items: readonly SearchItem[]): SearchGroup[] {
  const groups: SearchGroup[] = [];
  const byKey = new Map<string, SearchGroup>();
  for (const item of items) {
    const k = item.type === 'book' && item.groupKey ? `group:${item.groupKey}` : item.key;
    const found = byKey.get(k);
    if (found) found.items.push(item);
    else {
      const g = { key: k, items: [item] };
      byKey.set(k, g);
      groups.push(g);
    }
  }
  return groups;
}

/** 묶음 안에서 대표로 보여 줄 판본 — 이미 기록한 판본 → 판본 표시 없는 기본판 → 첫 결과 */
export function representative(group: SearchGroup): SearchItem {
  const { items } = group;
  return items.find((i) => i.recorded) ?? items.find((i) => !i.editionLabel) ?? items[0];
}

// ───────────────────────── 쪽수 · 러닝타임 (W10) ─────────────────────────

export type MovieSource = 'tmdb' | 'kobis';

/**
 * 요청으로 들어온 영화 출처·id 가 올바른지 — Edge Function 이 service role 로
 * 공유 캐시에 쓰기 전에 확인 (출처를 그대로 저장하므로 tmdb·kobis 외는 거절)
 */
export function isMovieSourceId(source: unknown, sourceId: unknown): source is MovieSource {
  if (typeof sourceId !== 'string') return false;
  if (source === 'tmdb') return /^\d{1,12}$/.test(sourceId);
  if (source === 'kobis') return /^[0-9A-Za-z]{1,20}$/.test(sourceId);
  return false;
}

/** 검색 API 에는 쪽수·러닝타임이 없어 카드가 뜬 뒤 search-extents 함수로 따로 받음 */
export type SearchExtent = { pageCount: number | null; runtime: number | null };

/** search-extents 한 번에 묻는 최대 개수 (한 검색 결과 페이지 분량) */
export const MAX_EXTENT_ITEMS = 40;

export type ExtentRequest = Pick<SearchItem, 'key' | 'type' | 'source' | 'sourceId'>;

/** 물을 항목만 추림 — 키 중복 제거, 최대 개수까지 */
export function extentRequests(items: readonly SearchItem[]): ExtentRequest[] {
  const seen = new Set<string>();
  const out: ExtentRequest[] = [];
  for (const { key, type, source, sourceId } of items) {
    if (seen.has(key) || !sourceId) continue;
    seen.add(key);
    out.push({ key, type, source, sourceId });
    if (out.length >= MAX_EXTENT_ITEMS) break;
  }
  return out;
}

/** 카드 한 줄에 붙일 값 — 책 "328쪽", 영화 "137분" (04 상세와 같은 표기) */
export function extentLabel(
  type: SearchItem['type'],
  extent: SearchExtent | undefined,
): string | null {
  if (!extent) return null;
  if (type === 'book') return extent.pageCount ? `${extent.pageCount}쪽` : null;
  return extent.runtime ? `${extent.runtime}분` : null;
}
