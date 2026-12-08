// 자동 생성 — 원본은 src/domain. `npm run sync:edge` 로 갱신 (직접 고치지 말 것)
/**
 * 외부 API 공유 캐시 주기 갱신 (refresh-works, 하루 1번 cron) — 무엇을 · 언제 · 몇 개 · 실패하면 언제 다시.
 * Edge Function(refresh-works)도 같이 씀 → `npm run sync:edge` 로 복사. 순수 TS 만.
 * DB 함수 public.cache_refresh_due 가 같은 대상(종류별 테이블·출처)을 오래된 순으로 고름 — 한쪽을 바꾸면 다른 쪽도.
 *
 * 약관 근거 (2026-12-09 확인)
 *  - TMDB API Terms of Use (2023-10-20) 1.C: TMDB 에서 받은 정보를 6개월보다 오래 캐시하지 말 것.
 *    → 150일(5개월)이 지나면 다시 받음. 실패·밀림을 30일 안에 따라잡을 여유.
 *  - 카카오 디벨로퍼스 운영정책 제5조 20호: 받은 데이터를 캐시한 뒤 최신 데이터로 유지하지 않는 행위 금지.
 *    DevTalk 답변(2026-07, 책 검색 API): DB 저장은 표시를 위한 버퍼로만, 갱신 없이 영구 저장 금지,
 *    주기는 정해 두지 않음 — 책 정보는 자주 바뀌지 않으니 서비스에 맞게.
 *    → 30일. 작품 상세 덧붙임(workExtras EXTRAS_TTL_DAYS)과 같은 주기, 일 3만 건 한도에 비해 호출이 아주 적음.
 *  - 국립중앙도서관(서지·LOD 전거)·위키백과/위키데이터·KOBIS 값은 보관 기간 제한이 없어 여기 넣지 않음
 *    (authors 캐시 · 목차는 대상 아님).
 */
import { EXTRAS_TTL_DAYS } from './workExtras.ts';

export const REFRESH_KINDS = ['tmdb_work', 'tmdb_person', 'kakao_edition', 'kakao_book'] as const;
/**
 * tmdb_work      works   영화 · 출처 TMDB → 상세를 다시 받아 덮어씀
 * tmdb_person    people  TMDB 인물 → 다시 받아 덮어씀
 * kakao_edition  editions 출처 카카오(국립중앙도서관 서지가 없던 판본) → 국중도로 다시 채워 보고, 없으면 카카오로 다시
 * kakao_book     works   책(출처 카카오) — 작품 소개(카카오 contents)를 카카오로 다시
 */
export type RefreshKind = (typeof REFRESH_KINDS)[number];

const DAY = 86_400_000;

/** TMDB 캐시 상한 (약관 1.C) */
export const TMDB_CACHE_LIMIT_DAYS = 180;

/** 종류별 다시 받는 주기 (마지막으로 받은 fetched_at 기준) */
export const REFRESH_TTL_DAYS: Record<RefreshKind, number> = {
  tmdb_work: 150,
  tmdb_person: 150,
  kakao_edition: 30,
  kakao_book: 30,
};

/**
 * 한 번 실행에 처리할 최대 개수 (오래된 순). 외부 호출 수:
 *   tmdb_work     TMDB 1~2(+영어 소개) · 한국 영화면 KOBIS 2 → KOBIS 일 3,000 건 한도에 80 이하
 *   tmdb_person   TMDB 2 · 위키 최대 4
 *   kakao_edition 국중도 1 · (없으면) 카카오 1
 *   kakao_book    카카오 1 → 카카오 일 30,000 건 한도에 120 이하
 * 다 못 한 것은 다음 날로 — 하루 40개면 TMDB 여유 30일 동안 1,200개를 따라잡음.
 */
export const REFRESH_LIMITS: Record<RefreshKind, number> = {
  tmdb_work: 40,
  tmdb_person: 40,
  kakao_edition: 60,
  kakao_book: 60,
};

/** 동시에 처리할 개수 (외부 API 에 몰아서 보내지 않게) */
export const REFRESH_CONCURRENCY = 4;

/** 새 항목을 시작하지 않는 시점 — Edge Function 벽시계 한도(무료 150초) 안에서 끝나게 */
export const REFRESH_BUDGET_MS = 100_000;

/** 원본에서 사라진 항목(TMDB 404 · 카카오 검색 없음)을 다시 확인해 볼 간격 */
export const MISSING_RECHECK_DAYS = 90;

/** 실패 후 다시 시도할 간격(일) — 1 · 2 · 4 · 8 · 16 · 16 … (cron 이 하루 1번이라 1일 = 다음 실행) */
export function retryDelayDays(failures: number): number {
  const n = Math.max(1, Math.floor(failures));
  return Math.min(2 ** (n - 1), 16);
}

/** 이 시각보다 먼저 받은 것(또는 받은 시각이 없는 것)이 갱신 대상 */
export function staleBefore(kind: RefreshKind, now: Date): Date {
  return new Date(now.getTime() - REFRESH_TTL_DAYS[kind] * DAY);
}

export function isRefreshDue(
  kind: RefreshKind,
  fetchedAt: string | null | undefined,
  now: Date,
): boolean {
  if (!fetchedAt) return true;
  const t = Date.parse(fetchedAt);
  return Number.isNaN(t) || t < staleBefore(kind, now).getTime();
}

/** 이 시각보다 먼저 받은 TMDB 값은 약관 기한(6개월)을 넘김 */
export function tmdbLimitBefore(now: Date): Date {
  return new Date(now.getTime() - TMDB_CACHE_LIMIT_DAYS * DAY);
}

/** TMDB 캐시 상한(6개월)을 넘긴 행 — 실패가 이어져 갱신하지 못한 것. 응답·로그로 알림 */
export function isPastTmdbLimit(fetchedAt: string | null | undefined, now: Date): boolean {
  if (!fetchedAt) return false;
  const t = Date.parse(fetchedAt);
  return !Number.isNaN(t) && now.getTime() - t > TMDB_CACHE_LIMIT_DAYS * DAY;
}

/**
 * TMDB 에서 사라진(404) 영화 · 인물 — 다시 받을 수 없으니 약관 기한(6개월)이 지나면 TMDB 값을 비움.
 * 비운 뒤에도 사라짐 표시는 남아 90일마다 다시 확인하고, TMDB 에 다시 생기면 갱신에서 모두 채워짐.
 */
export function shouldPurgeMissing(
  kind: RefreshKind,
  state: { sourceMissing: boolean; purgedAt: string | null },
  fetchedAt: string | null | undefined,
  now: Date,
): boolean {
  return (
    (kind === 'tmdb_work' || kind === 'tmdb_person') &&
    state.sourceMissing &&
    !state.purgedAt &&
    isPastTmdbLimit(fetchedAt, now)
  );
}

/**
 * 사라진 TMDB 영화에서 비우는 값 — TMDB 의 서술 · 이미지 · 목록:
 *   overview(줄거리 번역문) · cast_members(출연진 · 배역) · cover_url(포스터) · palette(포스터에서 뽑은 색) ·
 *   genres(TMDB 장르 id 목록).
 * 남기는 값과 근거: TMDB 약관 1.C 는 "TMDB 에서 받은 정보"의 6개월 넘는 캐시를 금지하므로 엄밀히는 모두 대상.
 * 다만 이 행은 사용자 본인 기록(records)이 가리키는 작품이라, 기록을 알아볼 최소한의 서지 사실 —
 * title · original_title · release_date · runtime · country · creators(감독 이름 · 인물 id) · source_id —
 * 은 남김. 창작성이 없는 사실 값이고 KOBIS 등 공공 출처에도 있는 값, 사용자가 기록하며 확인한 값이며,
 * TMDB 데이터 사본(포스터 · 줄거리 · 출연진)을 서비스하지 않음. 제목이 없으면 기록 화면 · 통계가 깨짐
 * (works.title not null). common_genres 는 TMDB 장르를 우리 분류로 옮긴 값(통계)이라 남김.
 * 화면: 포스터가 없으면 Cover 가 제목 + 기본색 대체 표지(27), 대표색이 없으면 영화 기본색, 소개 · 출연은 숨김.
 * 엄격하게 하려면 제목도 사용자가 고칠 수 있는 직접 등록으로 옮겨야 함 — 지금은 하지 않음.
 */
export const TMDB_WORK_PURGE = {
  overview: null,
  cast_members: [],
  cover_url: null,
  palette: null,
  genres: [],
} as const;

/**
 * 사라진 TMDB 인물은 행을 지움 — people 은 순수 캐시(사용자 기록이 가리키지 않음)라 남길 이유가 없고,
 * 사진 · 약력 · 작품 목록이 모두 TMDB 값. 인물 상세는 다시 열면 TMDB 404 로 "불러오지 못함".
 */
export const TMDB_PERSON_PURGE = 'delete' as const;

/** 공유 캐시 한 행이 어느 갱신 종류인지 (대상이 아니면 null). DB cache_refresh_due 와 같은 조건 */
export function refreshKindOf(
  row:
    | { table: 'works'; type: string; source: string; sourceId: string | null }
    | { table: 'editions'; source: string; isbn13: string | null }
    | { table: 'people' },
): RefreshKind | null {
  if (row.table === 'people') return 'tmdb_person';
  if (row.table === 'editions')
    return row.source === 'kakao' && /^\d{13}$/.test(row.isbn13 ?? '') ? 'kakao_edition' : null;
  if (row.type === 'movie' && row.source === 'tmdb' && /^\d+$/.test(row.sourceId ?? ''))
    return 'tmdb_work';
  if (row.type === 'book' && row.source === 'kakao' && /^\d{13}$/.test(row.sourceId ?? ''))
    return 'kakao_book';
  return null;
}

export type RefreshOutcome = 'updated' | 'failed' | 'missing';

/** cache_refresh 에 남길 상태 — 성공이면 null(행을 지움) */
export type RefreshState = {
  failures: number;
  nextAttemptAt: string;
  sourceMissing: boolean;
};

/**
 * 한 항목을 처리한 뒤 다음 시도 계획.
 *   updated → null (기록 지움 — fetched_at 이 새로워져 주기가 돌아올 때까지 대상 아님)
 *   failed  → 실패 횟수 + 1, retryDelayDays 뒤
 *   missing → 원본에서 사라짐 표시, 지우지 않고 MISSING_RECHECK_DAYS 뒤 다시 확인 (실패 횟수는 그대로)
 */
export function nextRefreshState(
  outcome: RefreshOutcome,
  prevFailures: number,
  now: Date,
): RefreshState | null {
  if (outcome === 'updated') return null;
  if (outcome === 'missing')
    return {
      failures: prevFailures,
      nextAttemptAt: new Date(now.getTime() + MISSING_RECHECK_DAYS * DAY).toISOString(),
      sourceMissing: true,
    };
  const failures = prevFailures + 1;
  return {
    failures,
    nextAttemptAt: new Date(now.getTime() + retryDelayDays(failures) * DAY).toISOString(),
    sourceMissing: false,
  };
}

/**
 * 영화 원작 책(works.based_on — 카카오 검색 결과)을 비울 기준. 상세를 열면 work-extras 가 30일마다 다시 받지만,
 * 아무도 열지 않는 영화는 그대로 남으므로 이 시각보다 먼저 받은 것은 비우고 extras_fetched_at 을 null 로 →
 * 다음에 상세를 열 때 다시 받음 (외부 호출 없음)
 */
export function basedOnClearBefore(now: Date): Date {
  return new Date(now.getTime() - EXTRAS_TTL_DAYS * DAY);
}

/** 갱신 함수 응답 — 종류별 결과 수 */
export type RefreshSummary = Record<
  RefreshKind,
  {
    picked: number;
    updated: number;
    failed: number;
    missing: number;
    /** 이번에 갱신하지 못했고(실패) TMDB 기한을 넘긴 것 — 값이 기한을 넘겨 남아 있음 */
    pastLimit: number;
    /** 사라진 지 기한이 지나 TMDB 값을 비운(인물은 지운) 것 */
    purged: number;
  }
> & {
  basedOnCleared: number;
  /** 시간 예산(REFRESH_BUDGET_MS)을 넘겨 남은 항목을 다음 실행으로 미룸 */
  stoppedEarly: boolean;
  /** 출처 키가 없어 건너뛴 종류 */
  skipped: RefreshKind[];
};

export function emptySummary(): RefreshSummary {
  const s = {} as RefreshSummary;
  for (const k of REFRESH_KINDS) s[k] = { picked: 0, updated: 0, failed: 0, missing: 0, pastLimit: 0, purged: 0 };
  s.basedOnCleared = 0;
  s.stoppedEarly = false;
  s.skipped = [];
  return s;
}
