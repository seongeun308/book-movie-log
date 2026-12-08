import { describe, expect, it } from 'vitest';

import {
  basedOnClearBefore,
  emptySummary,
  isPastTmdbLimit,
  isRefreshDue,
  MISSING_RECHECK_DAYS,
  nextRefreshState,
  REFRESH_KINDS,
  REFRESH_LIMITS,
  REFRESH_TTL_DAYS,
  refreshKindOf,
  retryDelayDays,
  shouldPurgeMissing,
  TMDB_WORK_PURGE,
  tmdbLimitBefore,
  staleBefore,
  TMDB_CACHE_LIMIT_DAYS,
} from './cacheRefresh';

const now = new Date('2026-12-09T00:00:00Z');
const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

describe('주기', () => {
  it('TMDB 는 6개월 상한보다 앞서(5개월) 다시 받음', () => {
    expect(REFRESH_TTL_DAYS.tmdb_work).toBeLessThan(TMDB_CACHE_LIMIT_DAYS);
    expect(REFRESH_TTL_DAYS.tmdb_person).toBeLessThan(TMDB_CACHE_LIMIT_DAYS);
    expect(isRefreshDue('tmdb_work', daysAgo(149), now)).toBe(false);
    expect(isRefreshDue('tmdb_work', daysAgo(151), now)).toBe(true);
    expect(isRefreshDue('tmdb_person', daysAgo(151), now)).toBe(true);
  });

  it('카카오 값은 30일마다', () => {
    expect(isRefreshDue('kakao_edition', daysAgo(29), now)).toBe(false);
    expect(isRefreshDue('kakao_edition', daysAgo(31), now)).toBe(true);
    expect(isRefreshDue('kakao_book', daysAgo(31), now)).toBe(true);
  });

  it('받은 시각이 없거나 깨졌으면 대상', () => {
    expect(isRefreshDue('tmdb_work', null, now)).toBe(true);
    expect(isRefreshDue('kakao_book', 'garbage', now)).toBe(true);
  });

  it('staleBefore 는 주기만큼 앞', () => {
    expect(staleBefore('kakao_book', now).toISOString()).toBe(daysAgo(30));
  });

  it('TMDB 6개월을 넘겼는지', () => {
    expect(isPastTmdbLimit(daysAgo(181), now)).toBe(true);
    expect(isPastTmdbLimit(daysAgo(170), now)).toBe(false);
    expect(isPastTmdbLimit(null, now)).toBe(false);
  });

  it('한 번 실행 상한은 종류마다 양수', () => {
    for (const k of REFRESH_KINDS) expect(REFRESH_LIMITS[k]).toBeGreaterThan(0);
  });
});

describe('refreshKindOf', () => {
  it('TMDB 영화 · 카카오 책 작품', () => {
    expect(refreshKindOf({ table: 'works', type: 'movie', source: 'tmdb', sourceId: '496243' })).toBe(
      'tmdb_work',
    );
    expect(
      refreshKindOf({ table: 'works', type: 'book', source: 'kakao', sourceId: '9788936434120' }),
    ).toBe('kakao_book');
  });

  it('KOBIS · 직접 등록 · 형식이 틀린 id 는 대상 아님', () => {
    expect(refreshKindOf({ table: 'works', type: 'movie', source: 'kobis', sourceId: '20183782' })).toBe(
      null,
    );
    expect(refreshKindOf({ table: 'works', type: 'book', source: 'manual', sourceId: null })).toBe(null);
    expect(refreshKindOf({ table: 'works', type: 'movie', source: 'tmdb', sourceId: 'x-1' })).toBe(null);
  });

  it('판본은 카카오 값뿐인 것만 (국중도 판본 · 직접 등록 제외)', () => {
    expect(refreshKindOf({ table: 'editions', source: 'kakao', isbn13: '9788936434120' })).toBe(
      'kakao_edition',
    );
    expect(refreshKindOf({ table: 'editions', source: 'nl', isbn13: '9788936434120' })).toBe(null);
    expect(refreshKindOf({ table: 'editions', source: 'kakao', isbn13: null })).toBe(null);
  });

  it('인물', () => {
    expect(refreshKindOf({ table: 'people' })).toBe('tmdb_person');
  });
});

describe('실패 · 사라짐', () => {
  it('다시 시도 간격은 1 · 2 · 4 · 8 · 16일에서 멈춤', () => {
    expect([1, 2, 3, 4, 5, 6, 10].map(retryDelayDays)).toEqual([1, 2, 4, 8, 16, 16, 16]);
    expect(retryDelayDays(0)).toBe(1);
  });

  it('성공하면 기록을 지움', () => {
    expect(nextRefreshState('updated', 3, now)).toBeNull();
  });

  it('실패하면 횟수 + 1 · 간격 뒤', () => {
    expect(nextRefreshState('failed', 0, now)).toEqual({
      failures: 1,
      nextAttemptAt: daysAgo(-1),
      sourceMissing: false,
    });
    expect(nextRefreshState('failed', 2, now)?.nextAttemptAt).toBe(daysAgo(-4));
  });

  it('원본에서 사라지면 지우지 않고 표시 · 90일 뒤 다시 확인', () => {
    expect(nextRefreshState('missing', 2, now)).toEqual({
      failures: 2,
      nextAttemptAt: daysAgo(-MISSING_RECHECK_DAYS),
      sourceMissing: true,
    });
  });
});

describe('원작 책 비우기 · 응답', () => {
  it('30일보다 먼저 받은 원작 책(카카오 결과)을 비움', () => {
    expect(basedOnClearBefore(now).toISOString()).toBe(daysAgo(30));
  });

  it('빈 요약', () => {
    const s = emptySummary();
    expect(s.tmdb_work).toEqual({ picked: 0, updated: 0, failed: 0, missing: 0, pastLimit: 0, purged: 0 });
    expect(s.basedOnCleared).toBe(0);
    expect(s.stoppedEarly).toBe(false);
    expect(s.skipped).toEqual([]);
  });
});

describe('사라진 TMDB 값 비우기', () => {
  const missing = { sourceMissing: true, purgedAt: null };

  it('사라졌고 6개월이 지난 TMDB 영화 · 인물만', () => {
    expect(shouldPurgeMissing('tmdb_work', missing, daysAgo(181), now)).toBe(true);
    expect(shouldPurgeMissing('tmdb_person', missing, daysAgo(181), now)).toBe(true);
    expect(shouldPurgeMissing('tmdb_work', missing, daysAgo(170), now)).toBe(false);
  });

  it('실패만 했거나 · 이미 비웠거나 · 카카오면 아님', () => {
    expect(shouldPurgeMissing('tmdb_work', { ...missing, sourceMissing: false }, daysAgo(200), now)).toBe(
      false,
    );
    expect(
      shouldPurgeMissing('tmdb_work', { ...missing, purgedAt: daysAgo(1) }, daysAgo(200), now),
    ).toBe(false);
    expect(shouldPurgeMissing('kakao_book', missing, daysAgo(200), now)).toBe(false);
  });

  it('기한 기준 시각은 180일 앞', () => {
    expect(tmdbLimitBefore(now).toISOString()).toBe(daysAgo(180));
  });

  it('포스터 · 대표색 · 소개 · 출연진 · TMDB 장르를 비우고 제목 등은 건드리지 않음', () => {
    expect(TMDB_WORK_PURGE).toEqual({
      overview: null,
      cast_members: [],
      cover_url: null,
      palette: null,
      genres: [],
    });
    expect(Object.keys(TMDB_WORK_PURGE)).not.toContain('title');
  });
});
