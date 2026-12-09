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
  /**
   * 인물(감독·출연·저자) 이름으로 찾은 결과면 그 인물 — "감독 봉준호" 처럼 왜 나왔는지 표시.
   * 예전 배포의 응답에는 없을 수 있어 선택 필드.
   */
  matchedPerson?: MatchedPerson | null;
};

export type PersonRole = 'director' | 'cast' | 'author' | 'translator';
export type MatchedPerson = {
  role: PersonRole;
  /** 표시 이름 (TMDB 는 한국어 이름) */
  name: string;
  /** 원어 이름 — "Christopher Nolan" 으로 찾은 경우도 이름 일치로 보기 위해 (영화만) */
  originalName?: string | null;
  /** TMDB 인물 id — 영화 인물 상세(28 · W21)로 가는 링크. 책 저자·예전 배포 응답에는 없음 */
  tmdbId?: number | null;
  /**
   * 책 저자 전거번호(KAC…) — 있으면 바로가기가 전거 페이지로. 검색 응답은 늘 이름 기반이라 없음
   * (전거는 이름으로 열린 저자 화면에서 author 함수가 확인 — domain/author resolveShortcutKac). 예전 배포 응답 호환용
   */
  kac?: string | null;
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

// ───────────────────────── 검색어 · 범위 (03 · W10 · 헤더 미리보기) ─────────────────────────

/** 입력이 이만큼 멈췄을 때 검색 (PLANNING §4.1 은 300ms — 한글 조합 중 요청을 줄이려고 늘림) */
export const SEARCH_DEBOUNCE_MS = 400;

/**
 * 검색 함수 미리 깨우기 간격 — 함수는 1분 안팎 쉬면 내려가고, 다시 뜰 때 2~3초 걸림(첫 검색이 느린 이유).
 * 검색 화면이 열릴 때 빈 검색어로 한 번 불러 깨워 두되, 이 시간 안에 이미 깨웠으면 다시 부르지 않음.
 */
export const SEARCH_WARM_UP_GAP_MS = 30_000;

export function shouldWarmUpSearch(lastWarmUpMs: number | null, nowMs: number): boolean {
  return lastWarmUpMs === null || nowMs - lastWarmUpMs >= SEARCH_WARM_UP_GAP_MS;
}

/** 한글 자모(초성·중성·종성 낱자) — 마지막 글자가 이거면 아직 조합 중 */
const HANGUL_JAMO = /[\u1100-\u11FF\u3130-\u318F\uA960-\uA97F\uD7B0-\uD7FF]$/u;
/** 한 글자로도 찾을 만한 글자 — 완성형 한글 음절 · 한자 (『흰』, 『시』, 『봄』 같은 제목이 있음) */
const ONE_CHAR_OK = /^[\uAC00-\uD7A3\p{Script=Han}]$/u;

/**
 * 입력칸 글자 → 서버에 보낼 검색어.
 * - null: 마지막 글자가 조합 중인 자모("봉준ㅎ", "ㅂ") — 새로 요청하지 말고 이전 검색어를 유지
 * - '': 비었거나 너무 짧음 — 한 글자는 완성형 한글 · 한자만 (영문·숫자 한 글자는 결과가 너무 넓음)
 * - 그 밖: 앞뒤 공백을 뗀 검색어
 */
export function readySearchQuery(text: string): string | null {
  const q = text.trim();
  if (!q) return '';
  if (HANGUL_JAMO.test(q)) return null;
  if ([...q].length === 1 && !ONE_CHAR_OK.test(q)) return '';
  return q;
}

/** 범위에 해당하는 출처 — 영화는 TMDB·KOBIS, 책은 카카오 */
function sourceInScope(source: SearchSource, scope: SearchScope): boolean {
  if (scope === 'all') return true;
  return scope === 'book' ? source === 'kakao' : source !== 'kakao';
}

/**
 * 서버에는 늘 '전체'로 한 번 묻고 범위(전체/영화/책)는 화면에서 거름 — 미리보기·결과 화면·범위 바꾸기가
 * 같은 응답을 같이 씀. 순서는 그대로(서버 정렬 유지), 실패 출처도 그 범위 것만.
 * ISBN 검색은 서버가 범위와 상관없이 책만 찾으므로 그대로 맞음.
 */
export function scopeSearchResponse(res: SearchResponse, scope: SearchScope): SearchResponse {
  if (scope === 'all') return res;
  return {
    items: res.items.filter((i) => i.type === scope),
    failedSources: res.failedSources.filter((s) => sourceInScope(s, scope)),
  };
}

/** 범위로 거른 결과가 비었는데 그 범위 출처가 실패했으면 "불러오지 못했어요"(27) — 결과 없음(25)이 아님 */
export function isScopeFailure(res: SearchResponse | undefined): boolean {
  return !!res && !res.items.length && res.failedSources.length > 0;
}

// ───────────────────────── 인물로 찾기 (감독 · 출연 · 저자) ─────────────────────────

/** 이름 비교용 — 소문자, 공백·문장부호 제거 ("Christopher Nolan" = "christophernolan") */
export function compactName(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

/** 이름이 검색어와 같으면 'exact', 검색어를 품고 있으면 'partial', 아니면 null */
export function nameMatch(name: string, query: string): 'exact' | 'partial' | null {
  const n = compactName(name);
  const q = compactName(query);
  if (!n || !q) return null;
  if (n === q) return 'exact';
  return n.includes(q) ? 'partial' : null;
}

/** 인물 검색을 할 만한 검색어인지 — 한 글자("톰", "봉")는 너무 넓어 건너뜀 */
export function wantsPersonSearch(query: string): boolean {
  return compactName(query).length >= 2;
}

export type PersonCandidate = {
  id: number;
  /** 한국어 이름 (없으면 원어) */
  name: string;
  originalName: string;
  popularity: number;
  /** TMDB known_for_department — Directing, Acting, Writing … */
  department: string;
};

/** 한 검색에서 영화 목록을 가져올 인물 수 상한 (인물마다 API 한 번) */
export const MAX_PEOPLE = 2;

/**
 * 인물 검색 결과에서 영화 목록을 가져올 사람을 고름.
 * - 이름(한국어·원어)이 검색어와 같거나 검색어를 품은 사람만 (TMDB 는 비슷한 이름도 돌려줌)
 * - 감독·배우만, 인기순 (작가는 TMDB 에서 영화 목록을 가져오지 않음 — 책은 카카오 저자 검색으로)
 * - 첫 사람 + 둘째는 첫 사람 인기의 절반 이상일 때만 ("놀란" → 크리스토퍼 놀란만)
 */
export function pickPeople(
  candidates: readonly PersonCandidate[],
  query: string,
  max = MAX_PEOPLE,
): PersonCandidate[] {
  const matched = candidates
    .filter((p) => ['Directing', 'Acting'].includes(p.department))
    .filter((p) => nameMatch(p.name, query) || nameMatch(p.originalName, query))
    .sort((a, b) => b.popularity - a.popularity);
  const [first, ...rest] = matched;
  if (!first) return [];
  return [first, ...rest.filter((p) => p.popularity >= first.popularity / 2)].slice(0, max);
}

/** 본인 출연(다큐 · 인터뷰)이나 이름 없는 단역은 "출연"으로 치지 않음 */
export function isSelfAppearance(character: string | null | undefined): boolean {
  const c = (character ?? '').trim();
  if (!c) return true;
  return /\b(self|himself|herself|themselves|narrator)\b|uncredited|본인/i.test(c);
}

export type PersonCredit = {
  /** 영화 id */
  id: number;
  role: 'director' | 'cast';
  popularity: number;
};

/** 인물 한 명당 영화 수 상한 */
export const MAX_PERSON_MOVIES = 20;

/**
 * 인물의 영화 목록 정리 — 같은 영화는 하나(감독이면 감독으로),
 * 주 분야 역할(감독이면 연출작, 배우면 출연작)을 먼저, 그 안에서 인기순, 상한까지.
 */
export function orderPersonCredits(
  credits: readonly PersonCredit[],
  department: string,
  max = MAX_PERSON_MOVIES,
): PersonCredit[] {
  const byId = new Map<number, PersonCredit>();
  for (const c of credits) {
    const prev = byId.get(c.id);
    if (!prev || (prev.role === 'cast' && c.role === 'director')) byId.set(c.id, c);
  }
  const main: PersonCredit['role'] = department === 'Acting' ? 'cast' : 'director';
  return [...byId.values()]
    .sort(
      (a, b) => Number(b.role === main) - Number(a.role === main) || b.popularity - a.popularity,
    )
    .slice(0, max);
}

/** 책: 저자(없으면 역자) 중 검색어와 맞는 사람 — 정확히 같은 이름 우선 */
export function bookPersonMatch(
  authors: readonly string[],
  translators: readonly string[],
  query: string,
): MatchedPerson | null {
  const people: MatchedPerson[] = [
    ...authors.map((name) => ({ role: 'author' as const, name })),
    ...translators.map((name) => ({ role: 'translator' as const, name })),
  ];
  return (
    people.find((p) => nameMatch(p.name, query) === 'exact') ??
    people.find((p) => nameMatch(p.name, query)) ??
    null
  );
}

const ROLE_LABEL: Record<PersonRole, string> = {
  director: '감독',
  cast: '출연',
  author: '저자',
  translator: '번역',
};

/** 카드에 붙일 짧은 표시 — "감독 봉준호", "출연 송강호", "저자 한강" */
export function matchedPersonLabel(p: MatchedPerson | null | undefined): string | null {
  return p ? `${ROLE_LABEL[p.role]} ${p.name}` : null;
}

export type SearchedPerson =
  | { tmdbId: number; name: string; role: 'director' | 'cast' }
  /** 책 저자 — 전거번호(kac)가 있으면 전거 페이지, 없으면 이름 기반 저자 페이지로 */
  | { tmdbId: null; name: string; role: 'author'; kac: string | null };

/**
 * 인물 이름으로 찾은 결과에서 그 인물들 — 검색 결과 위 "인물" 바로가기 (28 · W21).
 * 영화 인물은 TMDB id 가 있는 사람만. 책 저자는 검색어와 이름이 정확히 같을 때만 (query 를 줄 때).
 * 결과 순서대로, 같은 사람은 한 번 (역할은 처음 나온 것). 옮긴이는 넣지 않음.
 */
export function searchedPeople(
  items: readonly SearchItem[],
  max = MAX_PEOPLE,
  query?: string,
): SearchedPerson[] {
  const out: SearchedPerson[] = [];
  for (const i of items) {
    const p = i.matchedPerson;
    if (!p) continue;
    if (p.role === 'director' || p.role === 'cast') {
      if (!p.tmdbId || out.some((o) => o.tmdbId === p.tmdbId)) continue;
      out.push({ tmdbId: p.tmdbId, name: p.name, role: p.role });
    } else if (p.role === 'author' && query && nameMatch(p.name, query) === 'exact') {
      const key = compactName(p.name);
      if (out.some((o) => o.role === 'author' && compactName(o.name) === key)) continue;
      const kac = items.find(
        (x) => x.matchedPerson?.role === 'author' && compactName(x.matchedPerson.name) === key,
      )?.matchedPerson?.kac;
      out.push({ tmdbId: null, name: p.name, role: 'author', kac: kac ?? null });
    } else continue;
    if (out.length >= max) break;
  }
  return out;
}

/** 이 인기(TMDB popularity) 이상인 영화인이면 인물 결과에서 영화를 책보다 먼저 (봉준호 3.4, 송강호 2.6) */
export const FAMOUS_PERSON_POPULARITY = 1;

/** 인물 결과에서 영화·책 중 무엇을 먼저 — 이름난 영화인이면 영화, 아니면 책 (동명이인 저자 대비) */
export function personTypeFirst(topMoviePersonPopularity: number | null): SearchItem['type'] {
  return (topMoviePersonPopularity ?? 0) >= FAMOUS_PERSON_POPULARITY ? 'movie' : 'book';
}

/** 저자 이름 검색에서 서로 다른 책(묶기 키)이 이만큼 이상이면 이름난 저자로 봄 (한강 20권 중 16종, "사랑" 1권) */
export const FAMOUS_AUTHOR_WORKS = 5;

/** 제목 일치 작품 사이로 끌어올릴 이름난 인물의 대표작 수 */
export const FEATURED_PERSON_WORKS = 4;

/**
 * 이름이 검색어와 정확히 같은 인물이 이름났는지 — 끌어올릴 종류(영화/책)를 돌려줌, 없으면 null.
 * 영화: TMDB 인기(FAMOUS_PERSON_POPULARITY 이상)의 감독·배우가 이름 일치로 작품을 냈을 때.
 * 책: 저자 검색에서 이름이 정확히 같은 저자의 서로 다른 책이 FAMOUS_AUTHOR_WORKS 이상일 때.
 * 둘 다면 personTypeFirst 와 같이 영화 먼저.
 */
export function famousPersonType(
  query: string,
  personItems: readonly SearchItem[],
  topMoviePersonPopularity: number | null,
): SearchItem['type'] | null {
  const exact = personItems.filter((i) => isExactPerson(i.matchedPerson, query));
  if (
    (topMoviePersonPopularity ?? 0) >= FAMOUS_PERSON_POPULARITY &&
    exact.some((i) => i.type === 'movie')
  )
    return 'movie';
  const works = new Set(
    exact
      .filter((i) => i.type === 'book' && i.matchedPerson?.role === 'author')
      .map((i) => i.groupKey ?? i.key),
  );
  return works.size >= FAMOUS_AUTHOR_WORKS ? 'book' : null;
}

function isExactPerson(person: MatchedPerson | null | undefined, query: string): boolean {
  return (
    !!person &&
    (nameMatch(person.name, query) === 'exact' ||
      (!!person.originalName && nameMatch(person.originalName, query) === 'exact'))
  );
}

/**
 * 제목 검색 결과와 인물 검색 결과를 합침. 같은 작품(key)은 하나로, 인물 표시는 남김.
 * 순서:
 *   1. 제목이 검색어와 정확히 같은 작품
 *   2. 이름이 검색어와 정확히 같은 인물의 작품 ("봉준호" → 봉준호 감독작)
 *   3. 나머지 제목 검색 결과 (원래 순서)
 *   4. 이름 일부만 맞는 인물의 작품
 * 2·4 단계는 typeFirst 종류(영화/책)를 먼저, 그 밖에는 들어온 순서(제목 목록 → 인물 목록)를 지킴.
 *
 * 검색어가 이름난 인물의 이름과 정확히 같고 제목 일치 작품도 있으면("한강" → 그림책 『한강』 여러 권 + 작가 한강)
 * 제목 일치 작품은 종류별 첫 작품만 맨 위에 두고, 바로 뒤에 그 인물의 대표작(인물 검색 순서 앞쪽,
 * 같은 책은 한 번)을 FEATURED_PERSON_WORKS 만큼 끌어올림. 나머지 순서는 그대로 (famousPersonType).
 */
export function mergeSearchResults(
  query: string,
  titleItems: readonly SearchItem[],
  personItems: readonly SearchItem[],
  normalize: (title: string) => string,
  typeFirst: SearchItem['type'] = 'movie',
  topMoviePersonPopularity: number | null = null,
): SearchItem[] {
  const q = normalize(query);
  const tierOf = (item: SearchItem, fromPerson: boolean) => {
    if (normalize(item.title) === q) return 1;
    if (isExactPerson(item.matchedPerson, query)) return 2;
    return fromPerson ? 4 : 3;
  };

  const merged = new Map<string, { item: SearchItem; tier: number; order: number }>();
  let order = 0;
  const add = (item: SearchItem, fromPerson: boolean) => {
    const prev = merged.get(item.key);
    const person = prev?.item.matchedPerson ?? item.matchedPerson ?? null;
    const next = { ...(prev?.item ?? item), matchedPerson: person };
    const tier = tierOf(next, fromPerson);
    if (!prev) merged.set(item.key, { item: next, tier, order: order++ });
    else merged.set(item.key, { item: next, tier: Math.min(prev.tier, tier), order: prev.order });
  };
  for (const i of titleItems) add(i, false);
  for (const i of personItems) add(i, true);

  const typeRank = (m: { item: SearchItem; tier: number }) =>
    m.tier === 2 || m.tier === 4 ? Number(m.item.type !== typeFirst) : 0;
  const sorted = [...merged.values()]
    .sort((a, b) => a.tier - b.tier || typeRank(a) - typeRank(b) || a.order - b.order)
    .map((m) => m.item);

  const famous = famousPersonType(query, personItems, topMoviePersonPopularity);
  const titleExact = sorted.filter((i) => normalize(i.title) === q);
  if (!famous || !titleExact.length) return sorted;

  // 종류별 첫 제목 일치 작품 → 이름난 인물의 대표작 → 나머지 (원래 순서)
  const lead = (['movie', 'book'] as const).flatMap((t) => {
    const first = titleExact.find((i) => i.type === t);
    return first ? [first] : [];
  });
  const leadKeys = new Set(lead.map((i) => i.key));
  const seenWork = new Set<string>();
  const featured: SearchItem[] = [];
  for (const p of personItems) {
    if (featured.length >= FEATURED_PERSON_WORKS) break;
    if (p.type !== famous || !isExactPerson(p.matchedPerson, query)) continue;
    const work = p.type === 'book' && p.groupKey ? `group:${p.groupKey}` : p.key;
    if (leadKeys.has(p.key) || seenWork.has(work)) continue;
    seenWork.add(work);
    const item = merged.get(p.key)?.item;
    if (item) featured.push(item);
  }
  const front = new Set([...leadKeys, ...featured.map((i) => i.key)]);
  return [...lead, ...featured, ...sorted.filter((i) => !front.has(i.key))];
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

/** 카드가 화면에 뜨는 만큼씩 묻는 묶음 크기 (2열 4줄 — 첫 화면 분량) */
export const EXTENT_BATCH_GROUPS = 8;

/**
 * 보이는 카드(앞에서부터 visibleGroups 묶음)만 쪽수·러닝타임을 물음. EXTENT_BATCH_GROUPS 묶음 단위로 잘라
 * 스크롤로 더 보일 때 앞 묶음은 다시 묻지 않게 (묶음 경계는 결과가 같으면 늘 같음).
 */
export function extentBatches(
  groups: readonly SearchGroup[],
  visibleGroups: number,
  batchGroups = EXTENT_BATCH_GROUPS,
): ExtentRequest[][] {
  const out: ExtentRequest[][] = [];
  const end = Math.min(
    groups.length,
    Math.ceil(Math.max(visibleGroups, 0) / batchGroups) * batchGroups,
  );
  for (let i = 0; i < end; i += batchGroups) {
    const batch = extentRequests(groups.slice(i, i + batchGroups).flatMap((g) => g.items));
    if (batch.length) out.push(batch);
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
