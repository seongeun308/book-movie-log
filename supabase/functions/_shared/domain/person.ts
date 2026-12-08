// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 영화 인물 상세 (28 · W21) — TMDB 인물의 연출작·출연작 정리와 내 기록 요약(MY).
 * Edge Function(person)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만 (같은 폴더 import 만).
 */
import { compactName, isSelfAppearance, type SearchItem } from './search.ts';
import { hasHangul, isPersonId } from './workInfo.ts';

// ───────────────────────── 작품 목록 (연출 · 출연) ─────────────────────────

/** TMDB /person/{id}/movie_credits 의 한 줄 (cast·crew 공통 필드) */
export type RawPersonCredit = {
  id: number;
  title?: string | null;
  original_title?: string | null;
  release_date?: string | null;
  poster_path?: string | null;
  popularity?: number | null;
  adult?: boolean | null;
  /** cast */
  character?: string | null;
  /** crew */
  job?: string | null;
};

/** 공유 캐시(people.directing / acting)에 저장하는 모양 */
export type PersonCredit = {
  /** TMDB 영화 id */
  movieId: number;
  title: string;
  originalTitle: string | null;
  /** YYYY-MM-DD, 모르면 null */
  releaseDate: string | null;
  posterPath: string | null;
  /** 출연작의 배역 — 연출작은 null */
  character: string | null;
};

/** 한 사람당 탭 하나에 보여 줄 작품 수 상한 */
export const MAX_PERSON_CREDITS = 80;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

function toCredit(c: RawPersonCredit, character: string | null): PersonCredit | null {
  const title = (c.title ?? '').trim();
  if (!isPersonId(c.id) || !title || c.adult) return null;
  const original = (c.original_title ?? '').trim();
  return {
    movieId: c.id,
    title,
    originalTitle: original && original !== title ? original : null,
    releaseDate: c.release_date && DATE.test(c.release_date) ? c.release_date : null,
    posterPath: c.poster_path || null,
    character,
  };
}

/** 최신순, 개봉일 모르는 작품은 뒤로 (그 안에서는 제목순) */
export function sortByRelease<T extends Pick<PersonCredit, 'releaseDate' | 'title'>>(
  credits: readonly T[],
): T[] {
  return [...credits].sort((a, b) => {
    if (a.releaseDate && b.releaseDate && a.releaseDate !== b.releaseDate)
      return a.releaseDate < b.releaseDate ? 1 : -1;
    if (!a.releaseDate !== !b.releaseDate) return a.releaseDate ? -1 : 1;
    return a.title.localeCompare(b.title, 'ko');
  });
}

/** 연출작 — crew 중 감독(Director)만, 같은 영화는 하나 */
export function pickDirecting(
  crew: readonly RawPersonCredit[],
  max = MAX_PERSON_CREDITS,
): PersonCredit[] {
  const byId = new Map<number, PersonCredit>();
  for (const c of crew) {
    if (c.job !== 'Director' || byId.has(c.id)) continue;
    const credit = toCredit(c, null);
    if (credit) byId.set(credit.movieId, credit);
  }
  return sortByRelease([...byId.values()]).slice(0, max);
}

/**
 * 출연작 — 본인 출연(다큐·인터뷰)·이름 없는 단역은 뺌 (search isSelfAppearance).
 * 한 영화에서 배역이 여럿이면 " / " 로 이어 하나로.
 */
export function pickActing(
  cast: readonly RawPersonCredit[],
  max = MAX_PERSON_CREDITS,
): PersonCredit[] {
  const byId = new Map<number, PersonCredit>();
  for (const c of cast) {
    if (isSelfAppearance(c.character)) continue;
    const character = (c.character ?? '').trim();
    const prev = byId.get(c.id);
    if (prev) {
      if (prev.character && !prev.character.split(' / ').includes(character))
        prev.character = `${prev.character} / ${character}`;
      continue;
    }
    const credit = toCredit(c, character);
    if (credit) byId.set(credit.movieId, credit);
  }
  return sortByRelease([...byId.values()]).slice(0, max);
}

/** 저장된 jsonb → 작품 목록 (모양이 다르면 버림) */
export function parsePersonCredits(value: unknown): PersonCredit[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (c): c is PersonCredit => isPersonId(c?.movieId) && typeof c?.title === 'string' && !!c.title,
  );
}

// ───────────────────────── person 함수 응답 ─────────────────────────

export type PersonProfile = {
  tmdbId: number;
  /** 한국어 이름 (없으면 TMDB 기본 이름) */
  name: string;
  /** 영어(로마자) 이름 — 한국어 이름과 같으면 null */
  originalName: string | null;
  profileUrl: string | null;
  birthday: string | null;
  deathday: string | null;
  placeOfBirth: string | null;
  /** TMDB known_for_department (departmentLabel 로 표시) */
  knownFor: string | null;
  /** 약력 — 한국어(TMDB → 위키백과 요약), 없으면 영어 */
  biography: string | null;
  /** 실제로 쓴 정보 출처 — "정보 제공 · TMDB · 위키백과" (위키백과는 CC BY-SA 라 문서 링크) */
  sources: InfoSource[];
};

// ───────────────────────── 한국어 보강 (위키데이터 · 위키백과) ─────────────────────────

/** 출처 표시 한 칸 — url 이 있으면 눌러서 원문으로 */
export type InfoSource = { label: string; url: string | null };

export type BiographySource = 'tmdb' | 'wikipedia';
export type BirthplaceSource = 'tmdb' | 'wikidata';

/**
 * 약력 — 한국어를 먼저: TMDB 한국어 → 한국어 위키백과 요약 → (한국어가 없을 때만) TMDB 영어.
 * TMDB ko-KR 약력은 번역이 없으면 비거나 영어라 한글이 있을 때만 한국어로 봄.
 */
export function pickBiography(c: {
  tmdbKo?: string | null;
  wiki?: string | null;
  tmdbEn?: string | null;
}): { text: string; source: BiographySource } | null {
  const ko = c.tmdbKo?.trim();
  const wiki = c.wiki?.trim();
  if (hasHangul(ko)) return { text: ko, source: 'tmdb' };
  if (hasHangul(wiki)) return { text: wiki, source: 'wikipedia' };
  const fallback = ko || c.tmdbEn?.trim();
  return fallback ? { text: fallback, source: 'tmdb' } : null;
}

/**
 * 출생지 — TMDB 출생지는 번역이 없어 대개 영어("Daegu, South Korea").
 * 한글이 없으면 위키데이터 출생지(P19)의 한국어 이름, 그것도 없으면 TMDB 그대로.
 */
export function pickBirthplace(
  tmdb: string | null | undefined,
  wikidataKo: string | null | undefined,
): { text: string; source: BirthplaceSource } | null {
  const t = tmdb?.trim();
  const w = wikidataKo?.trim();
  if (hasHangul(t)) return { text: t, source: 'tmdb' };
  if (hasHangul(w)) return { text: w, source: 'wikidata' };
  return t ? { text: t, source: 'tmdb' } : null;
}

/** 위키데이터 항목 id (Q…) */
export const isWikidataId = (v: unknown): v is string =>
  typeof v === 'string' && /^Q[1-9]\d*$/.test(v);

/** "http://www.wikidata.org/entity/Q5646626" (LOD owl:sameAs) → "Q5646626" */
export function wikidataIdFromUri(uri: string | null | undefined): string | null {
  const m = /^https?:\/\/www\.wikidata\.org\/(?:entity|wiki)\/(Q[1-9]\d*)$/.exec((uri ?? '').trim());
  return m ? m[1] : null;
}

/** 한국어 위키백과 문서 주소만 (출처 링크로 그대로 보여 줌) */
export const isKoWikiUrl = (v: unknown): v is string =>
  typeof v === 'string' && /^https:\/\/ko\.wikipedia\.org\/wiki\/\S+$/.test(v);

/** 출처 표시 — 기본 출처(TMDB · 국립중앙도서관 등) 뒤에 실제로 쓴 위키백과 · 위키데이터 */
export function infoSources(
  base: readonly string[],
  p: {
    biographySource?: string | null;
    wikiUrl?: string | null;
    birthplaceSource?: string | null;
    wikidataId?: string | null;
  },
): InfoSource[] {
  const out: InfoSource[] = base.map((label) => ({ label, url: null }));
  if (p.biographySource === 'wikipedia' && isKoWikiUrl(p.wikiUrl))
    out.push({ label: '위키백과', url: p.wikiUrl });
  if (p.birthplaceSource === 'wikidata')
    out.push({
      label: '위키데이터',
      url: isWikidataId(p.wikidataId) ? `https://www.wikidata.org/wiki/${p.wikidataId}` : null,
    });
  return out;
}

/** 작품 목록 한 줄 — 검색 결과와 같은 모양(바로 기록 · 상세 열기 재사용) + 배역 */
export type PersonWork = SearchItem & { character: string | null };

export type PersonResponse = {
  person: PersonProfile;
  directing: PersonWork[];
  acting: PersonWork[];
};

// ───────────────────────── 공유 캐시 ─────────────────────────

/** 인물 정보를 다시 받을 주기 — 새 작품·약력이 생기므로 */
export const PERSON_TTL_DAYS = 7;

/**
 * 공유 캐시(people · authors) 모양 버전 — 저장하는 내용이 바뀌면 올려서 한 번 다시 받게 함.
 * 2: 한국어 약력·출생지(위키백과 · 위키데이터)와 출처
 */
export const PERSON_CACHE_VERSION = 2;

/** 7일이 지났거나 예전 버전으로 저장된 캐시 (version 을 안 주면 날짜만 봄) */
export function isPersonStale(
  fetchedAt: string | null | undefined,
  now: Date,
  version?: number | null,
): boolean {
  if (version !== undefined && (version ?? 0) < PERSON_CACHE_VERSION) return true;
  if (!fetchedAt) return true;
  const t = Date.parse(fetchedAt);
  return Number.isNaN(t) || now.getTime() - t >= PERSON_TTL_DAYS * 86_400_000;
}

// ───────────────────────── 머리 ─────────────────────────

const DEPARTMENT_LABEL: Record<string, string> = {
  Directing: '감독',
  Acting: '배우',
  Writing: '각본',
  Production: '제작',
  Camera: '촬영',
  Editing: '편집',
  Sound: '음악',
};

/** TMDB known_for_department → "감독" · "배우" (모르는 값은 표시하지 않음) */
export function departmentLabel(department: string | null | undefined): string | null {
  return (department && DEPARTMENT_LABEL[department]) || null;
}

export type PersonTab = 'directing' | 'acting';

/** 작품이 있는 탭만, 대표 분야가 배우면 출연을 먼저 */
export function personTabs(
  counts: { directing: number; acting: number },
  department: string | null | undefined,
): PersonTab[] {
  const order: PersonTab[] =
    department === 'Acting' ? ['acting', 'directing'] : ['directing', 'acting'];
  return order.filter((t) => counts[t] > 0);
}

/** 생년월일 · 출생지 한 줄 — "1969.09.14 · 대한민국 대구" (사망일이 있으면 "~ 2020.01.01") */
export function lifeLine(p: {
  birthday: string | null;
  deathday?: string | null;
  placeOfBirth: string | null;
}): string | null {
  const dot = (d: string | null | undefined) => (d && DATE.test(d) ? d.replaceAll('-', '.') : null);
  const born = dot(p.birthday);
  const died = dot(p.deathday);
  const life = born && died ? `${born} ~ ${died}` : born;
  const parts = [life, p.placeOfBirth?.trim() || null].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

// ───────────────────────── MY (내 기록 요약) ─────────────────────────

export type PersonRef = {
  tmdbId: number;
  name: string;
  originalName: string | null;
};

/** 내 기록 한 작품 (v_work_summary + works) */
export type MineWork = {
  workId: string;
  title: string;
  source: string;
  sourceId: string | null;
  creators: readonly { role: string; name: string; tmdbId?: number; kac?: string | null }[];
  cast: readonly { name: string; tmdbId?: number }[];
  /** 최신 회차 상태 */
  status: 'planned' | 'in_progress' | 'done';
  /** 대표 평점 */
  rating: number | null;
  /** 최신 회차의 상태 날짜 (domain/workList roundStatusDate) */
  date: string | null;
};

const sameName = (a: string, p: PersonRef) => {
  const n = compactName(a);
  return (
    !!n && (n === compactName(p.name) || (!!p.originalName && n === compactName(p.originalName)))
  );
};

/** 항목이 이 사람인지 — id 가 있으면 id 로만(동명이인 구분), 없으면(KOBIS·이전 데이터) 이름으로 */
const isPerson = (entry: { name: string; tmdbId?: number }, p: PersonRef) =>
  isPersonId(entry.tmdbId) ? entry.tmdbId === p.tmdbId : sameName(entry.name, p);

/**
 * 내 작품 중 이 사람 작품 — 감독(creators)·출연(cast_members) 중 하나라도 맞거나,
 * TMDB 작품 목록(연출·출연)에 있는 영화 (상위 8명 밖의 단역 출연까지).
 */
export function isPersonWork(
  work: Pick<MineWork, 'source' | 'sourceId' | 'creators' | 'cast'>,
  person: PersonRef,
  creditMovieIds: ReadonlySet<string> = new Set(),
): boolean {
  if (work.source === 'tmdb' && work.sourceId && creditMovieIds.has(work.sourceId)) return true;
  return (
    work.creators.some((c) => c.role === 'director' && isPerson(c, person)) ||
    work.cast.some((c) => isPerson(c, person))
  );
}

export type PersonMine = {
  /** 본(완료) 편수 */
  watched: number;
  /** 평점을 매긴 작품의 대표 평점 평균 (소수 첫째 자리), 없으면 null */
  averageRating: number | null;
  ratedCount: number;
  /** 가장 최근 기록 — 상태 날짜 기준, 날짜 없는 기록은 뒤 */
  latest: Pick<MineWork, 'workId' | 'title' | 'status' | 'date'> | null;
  /** 내가 기록한 이 사람 작품 수 (상태 무관) */
  recorded: number;
};

export function personMine(
  works: readonly MineWork[],
  person: PersonRef,
  creditMovieIds: ReadonlySet<string> = new Set(),
): PersonMine {
  return summarizeMine(works.filter((w) => isPersonWork(w, person, creditMovieIds)));
}

/** 이 사람 작품으로 고른 내 기록 → MY 요약 (영화 인물 · 책 저자 공통) */
export function summarizeMine(mine: readonly MineWork[]): PersonMine {
  const rated = mine.filter((w) => w.rating !== null);
  const avg = rated.length ? rated.reduce((s, w) => s + (w.rating ?? 0), 0) / rated.length : null;
  const latest = [...mine].sort((a, b) => {
    if (a.date !== b.date) {
      if (!a.date) return 1;
      if (!b.date) return -1;
      return a.date < b.date ? 1 : -1;
    }
    return a.title.localeCompare(b.title, 'ko');
  })[0];
  return {
    watched: mine.filter((w) => w.status === 'done').length,
    averageRating: avg === null ? null : Math.round(avg * 10) / 10,
    ratedCount: rated.length,
    latest: latest
      ? { workId: latest.workId, title: latest.title, status: latest.status, date: latest.date }
      : null,
    recorded: mine.length,
  };
}
