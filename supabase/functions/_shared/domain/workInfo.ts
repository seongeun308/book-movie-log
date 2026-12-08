// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 작품 상세에 보여 줄 추가 정보 — 작품 소개 · 주요 출연진 (04 · W3).
 * Edge Function(import-work)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만.
 *
 * 출연진은 works.creators 가 아니라 works.cast_members 에 따로 둠 — creators 는 통계(감독·저자 순위)·
 * 목록·캘린더·백업이 "감독/저자"로 읽으므로 배우가 섞이면 잘못 셈.
 */

export type CastMember = { name: string; character: string | null };

/** 상세에 보여 줄 출연진 수 */
export const CAST_LIMIT = 8;

/** 소개·출연진을 외부에서 다시 받아 올 수 있는 출처 (manual·aladin 은 없음) */
export const INFO_SOURCES = ['tmdb', 'kobis', 'kakao'] as const;

/**
 * 이미 저장된 작품 중 소개·출연진을 아직 한 번도 받지 않은 것 — 상세를 열 때 한 번 채움.
 * 받아 봤는데 소개가 없던 작품은 info_fetched_at 이 있으므로 다시 묻지 않음.
 */
export function needsInfoRefresh(work: { source: string; infoFetchedAt: string | null }): boolean {
  return work.infoFetchedAt === null && (INFO_SOURCES as readonly string[]).includes(work.source);
}

/**
 * 출연 순서(order)대로 앞에서 limit 명. 이름 없는 항목·같은 사람 중복은 뺌, 빈 배역은 null.
 * TMDB: { name, character, order } / KOBIS: { name: peopleNm, character: cast }
 */
export function pickCast(
  cast: readonly { name?: string | null; character?: string | null; order?: number | null }[],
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
    out.push({ name, character: (c.character ?? '').trim() || null });
    if (out.length >= limit) break;
  }
  return out;
}

/** 저장된 jsonb → 출연진 (모양이 다르면 버림) */
export function parseCast(value: unknown): CastMember[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (c): c is { name: string; character?: unknown } => typeof c?.name === 'string' && !!c.name,
    )
    .map((c) => ({
      name: c.name,
      character: typeof c.character === 'string' ? c.character : null,
    }));
}

/** 앞에서부터 처음으로 내용이 있는 소개 (한국어 → 영어 대체). 공백만이면 없음 */
export function pickOverview(...candidates: (string | null | undefined)[]): string | null {
  for (const c of candidates) {
    const t = c?.trim();
    if (t) return t;
  }
  return null;
}
