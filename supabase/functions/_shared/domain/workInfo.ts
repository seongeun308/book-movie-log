// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 작품 상세에 보여 줄 추가 정보 — 작품 소개 · 주요 출연진 (04 · W3).
 * Edge Function(import-work)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만.
 *
 * 출연진은 works.creators 가 아니라 works.cast_members 에 따로 둠 — creators 는 통계(감독·저자 순위)·
 * 목록·캘린더·백업이 "감독/저자"로 읽으므로 배우가 섞이면 잘못 셈.
 */

/** tmdbId: TMDB 인물 id — 인물 상세(28 · W21)로 가는 링크. KOBIS 로 가져온 작품·이전 데이터에는 없음 */
export type CastMember = { name: string; character: string | null; tmdbId?: number };

/**
 * works.creators 항목. tmdbId 는 TMDB 로 가져온 영화 감독만.
 * kac 는 책 저자의 국립중앙도서관 전거번호 — 없으면(키 자체가 없음) 아직 조회 전,
 * null 이면 조회했지만 전거 없음(LOD 미반영·짝짓기 실패) → 다시 묻지 않음 (domain/author)
 */
export type CreatorEntry = { role: string; name: string; tmdbId?: number; kac?: string | null };

/** 국립중앙도서관 저자 전거번호 형식 */
export const isKacId = (v: unknown): v is string => typeof v === 'string' && /^KAC\d{6,}$/.test(v);

/** 상세에 보여 줄 출연진 수 */
export const CAST_LIMIT = 8;

/** 소개·출연진을 외부에서 다시 받아 올 수 있는 출처 (manual·aladin 은 없음) */
export const INFO_SOURCES = ['tmdb', 'kobis', 'kakao'] as const;

/** TMDB 인물 id 로 쓸 수 있는 값 (양의 정수) */
export function isPersonId(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

/** TMDB 영화 id 형식 (숫자만) — 형식이 틀린 옛 데이터·샘플은 다시 받을 수 없음 */
export const isTmdbMovieId = (id: string | null | undefined) => !!id && /^\d+$/.test(id);

type RefreshTarget = {
  source: string;
  infoFetchedAt: string | null;
  sourceId?: string | null;
  creators?: readonly { role: string; name?: string; tmdbId?: unknown; kac?: unknown }[];
  cast?: readonly { name?: string; tmdbId?: unknown }[];
};

/**
 * TMDB 영화인데 감독·출연진에 인물 id 가 빠진 것 — 인물 id 를 저장하기 전에 받아 둔 작품.
 * 서버가 다시 받을 때 감독·출연진을 TMDB 값(모두 id 있음)으로 통째로 바꾸므로 한 번 채우면 다시 걸리지 않음.
 */
export function missingPersonIds(work: RefreshTarget): boolean {
  if (work.source !== 'tmdb' || !isTmdbMovieId(work.sourceId)) return false;
  const directors = (work.creators ?? []).filter((c) => c.role === 'director');
  return [...directors, ...(work.cast ?? [])].some((p) => !isPersonId(p.tmdbId));
}

/**
 * 카카오 책인데 저자 전거번호를 아직 조회하지 않음 — 저자 항목에 kac 키가 없음.
 * 조회하면 저자마다 kac(문자열 또는 null)를 남기므로 한 번만 걸림.
 */
export function missingAuthority(work: RefreshTarget): boolean {
  if (work.source !== 'kakao') return false;
  return (work.creators ?? []).some((c) => c.role === 'author' && c.kac === undefined);
}

/**
 * 상세를 열 때 외부에서 한 번 더 받아야 하는 작품:
 *   - 소개·출연진을 아직 한 번도 받지 않음 (info_fetched_at null)
 *   - 받았지만 TMDB 인물 id 가 없음 (missingPersonIds)
 *   - 책 저자 전거번호를 아직 조회하지 않음 (missingAuthority)
 * 받아 봤는데 소개가 없던 작품은 info_fetched_at 이 있고, 인물 id 도 채워지므로 다시 묻지 않음.
 * Edge Function(import-work refresh)도 같은 판단으로 외부 호출 여부를 정함.
 */
export function needsInfoRefresh(work: RefreshTarget): boolean {
  if (!(INFO_SOURCES as readonly string[]).includes(work.source)) return false;
  return work.infoFetchedAt === null || missingPersonIds(work) || missingAuthority(work);
}

/** TMDB credits.crew → 감독 (같은 사람 중복 제외) */
export function pickDirectors(
  crew: readonly { job?: string | null; name?: string | null; id?: number | null }[],
): CreatorEntry[] {
  const out: CreatorEntry[] = [];
  const seen = new Set<string>();
  for (const c of crew) {
    const name = (c.name ?? '').trim();
    if (c.job !== 'Director' || !name) continue;
    const key = isPersonId(c.id) ? `id:${c.id}` : `name:${name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(
      isPersonId(c.id) ? { role: 'director', name, tmdbId: c.id } : { role: 'director', name },
    );
  }
  return out;
}

/** 저장된 creators jsonb → 항목 (모양이 다르면 버림, tmdbId 는 맞는 값만) */
export function parseCreators(value: unknown): CreatorEntry[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (c): c is { role: string; name: string; tmdbId?: unknown; kac?: unknown } =>
        typeof c?.name === 'string' && !!c.name && typeof c?.role === 'string',
    )
    .map((c) => {
      const out: CreatorEntry = { role: c.role, name: c.name };
      if (isPersonId(c.tmdbId)) out.tmdbId = c.tmdbId;
      // 조회 전(키 없음)과 전거 없음(null)을 구분해 그대로 둠
      if (isKacId(c.kac)) out.kac = c.kac;
      else if (c.kac === null) out.kac = null;
      return out;
    });
}

/**
 * 출연 순서(order)대로 앞에서 limit 명. 이름 없는 항목·같은 사람 중복은 뺌, 빈 배역은 null.
 * TMDB: { id, name, character, order } — id 는 인물 id / KOBIS (인물 id 없음): { name: peopleNm, character: cast }
 */
export function pickCast(
  cast: readonly {
    name?: string | null;
    character?: string | null;
    order?: number | null;
    id?: number | null;
  }[],
  limit = CAST_LIMIT,
): CastMember[] {
  const sorted = cast
    .map((c, i) => ({ c, i }))
    .sort((a, b) => (a.c.order ?? a.i) - (b.c.order ?? b.i) || a.i - b.i);
  const out: CastMember[] = [];
  const seen = new Set<string>();
  for (const { c } of sorted) {
    const name = (c.name ?? '').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    const character = (c.character ?? '').trim() || null;
    out.push(isPersonId(c.id) ? { name, character, tmdbId: c.id } : { name, character });
    if (out.length >= limit) break;
  }
  return out;
}

/** 저장된 jsonb → 출연진 (모양이 다르면 버림) */
export function parseCast(value: unknown): CastMember[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (c): c is { name: string; character?: unknown; tmdbId?: unknown } =>
        typeof c?.name === 'string' && !!c.name,
    )
    .map((c) => {
      const character = typeof c.character === 'string' ? c.character : null;
      return isPersonId(c.tmdbId)
        ? { name: c.name, character, tmdbId: c.tmdbId }
        : { name: c.name, character };
    });
}

/** 앞에서부터 처음으로 내용이 있는 소개 (한국어 → 영어 대체). 공백만이면 없음 */
export function pickOverview(...candidates: (string | null | undefined)[]): string | null {
  for (const c of candidates) {
    const t = c?.trim();
    if (t) return t;
  }
  return null;
}
