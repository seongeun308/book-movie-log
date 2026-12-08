import { describe, expect, it } from 'vitest';

import {
  isKacRecheckDue,
  kacRecheckDays,
  missingAuthority,
  needsCrossCheck,
  hasHangul,
  missingPersonIds,
  needsInfoRefresh,
  parseCast,
  parseCreators,
  pickCast,
  pickDirectors,
  pickOverview,
} from './workInfo';

describe('needsInfoRefresh', () => {
  it('외부 출처이고 아직 받은 적 없을 때만', () => {
    expect(needsInfoRefresh({ source: 'tmdb', infoFetchedAt: null })).toBe(true);
    expect(needsInfoRefresh({ source: 'kakao', infoFetchedAt: null })).toBe(true);
    expect(needsInfoRefresh({ source: 'kobis', infoFetchedAt: null })).toBe(true);
    expect(needsInfoRefresh({ source: 'tmdb', infoFetchedAt: '2026-12-08T00:00:00Z' })).toBe(false);
    expect(needsInfoRefresh({ source: 'manual', infoFetchedAt: null })).toBe(false);
    expect(needsInfoRefresh({ source: 'aladin', infoFetchedAt: null })).toBe(false);
  });
});

describe('pickCast', () => {
  it('출연 순서대로 limit 명, 중복·빈 이름 제외, 빈 배역은 null', () => {
    const cast = [
      { name: '최우식', character: '기우', order: 2 },
      { name: '송강호', character: '기택', order: 0 },
      { name: '', character: 'x', order: 1 },
      { name: '이선균', character: ' ', order: 3 },
      { name: '송강호', character: '다른 배역', order: 4 },
      { name: '조여정', character: '연교', order: 5 },
    ];
    expect(pickCast(cast, 3)).toEqual([
      { name: '송강호', character: '기택' },
      { name: '최우식', character: '기우' },
      { name: '이선균', character: null },
    ]);
  });

  it('order 가 없으면 들어온 순서 (KOBIS)', () => {
    expect(pickCast([{ name: 'A', character: '갑' }, { name: 'B' }])).toEqual([
      { name: 'A', character: '갑' },
      { name: 'B', character: null },
    ]);
  });
});

describe('parseCast', () => {
  it('배열이 아니거나 이름 없는 항목은 버림', () => {
    expect(parseCast(null)).toEqual([]);
    expect(parseCast({ name: 'x' })).toEqual([]);
    expect(
      parseCast([{ name: 'A', character: '갑' }, { character: 'b' }, { name: 'C', character: 3 }]),
    ).toEqual([
      { name: 'A', character: '갑' },
      { name: 'C', character: null },
    ]);
  });
});

describe('pickOverview', () => {
  it('처음으로 내용 있는 것 (한국어 → 영어)', () => {
    expect(pickOverview('', '  ', 'English')).toBe('English');
    expect(pickOverview(' 한국어 ', 'English')).toBe('한국어');
    expect(pickOverview(null, undefined)).toBeNull();
  });
});

describe('인물 id (28 · W21)', () => {
  const base = { source: 'tmdb', sourceId: '496243', infoFetchedAt: '2026-12-08T00:00:00Z' };

  it('pickCast · pickDirectors 가 TMDB 인물 id 를 남김 (없으면 칸 없음)', () => {
    expect(
      pickCast([
        { id: 20738, name: '송강호', character: '기택', order: 0 },
        { name: '김', character: null },
      ]),
    ).toEqual([
      { name: '송강호', character: '기택', tmdbId: 20738 },
      { name: '김', character: null },
    ]);
    expect(
      pickDirectors([
        { job: 'Director', name: '봉준호', id: 21684 },
        { job: 'Director', name: '봉준호', id: 21684 },
        { job: 'Writer', name: '한진원', id: 1 },
        { job: 'Director', name: ' ', id: 2 },
      ]),
    ).toEqual([{ role: 'director', name: '봉준호', tmdbId: 21684 }]);
  });

  it('parseCast · parseCreators — 맞는 id 만', () => {
    expect(
      parseCast([
        { name: 'a', character: 'b', tmdbId: 3 },
        { name: 'c', tmdbId: '3' },
      ]),
    ).toEqual([
      { name: 'a', character: 'b', tmdbId: 3 },
      { name: 'c', character: null },
    ]);
    expect(
      parseCreators([
        { role: 'director', name: 'a', tmdbId: 1 },
        { role: 'author', name: 'b' },
        { role: 'director', name: 'c', tmdbId: -1 },
        { name: 'no role' },
        null,
      ]),
    ).toEqual([
      { role: 'director', name: 'a', tmdbId: 1 },
      { role: 'author', name: 'b' },
      { role: 'director', name: 'c' },
    ]);
  });

  it('받아 본 TMDB 영화라도 감독·출연에 id 가 빠졌으면 한 번 더', () => {
    expect(missingPersonIds({ ...base, creators: [{ role: 'director', name: 'a' }] })).toBe(true);
    expect(missingPersonIds({ ...base, cast: [{ name: 'a' }] })).toBe(true);
    expect(
      missingPersonIds({
        ...base,
        creators: [{ role: 'director', name: 'a', tmdbId: 1 }],
        cast: [{ name: 'b', tmdbId: 2 }],
      }),
    ).toBe(false);
    // 감독·출연이 아예 없는 영화는 다시 받아도 같으므로 묻지 않음
    expect(missingPersonIds({ ...base, creators: [], cast: [] })).toBe(false);
    // KOBIS 작품 · 형식이 틀린 id 는 TMDB 인물 id 를 받을 수 없음
    expect(missingPersonIds({ ...base, source: 'kobis', cast: [{ name: 'a' }] })).toBe(false);
    expect(missingPersonIds({ ...base, sourceId: 'w1', cast: [{ name: 'a' }] })).toBe(false);

    expect(needsInfoRefresh({ ...base, cast: [{ name: 'a' }] })).toBe(true);
    expect(needsInfoRefresh({ ...base, cast: [{ name: 'a', tmdbId: 1 }] })).toBe(false);
    expect(
      needsInfoRefresh(
        {
          ...base,
          source: 'kakao',
          creators: [{ role: 'author', name: 'a', kac: null, kacCheckedAt: '2026-12-01T00:00:00Z' }],
        },
        new Date('2026-12-08T00:00:00Z'),
      ),
    ).toBe(false);
  });
});

describe('저자 전거 (28 · W21 2차)', () => {
  const book = {
    source: 'kakao',
    sourceId: '9788936434120',
    infoFetchedAt: '2026-12-08T00:00:00Z',
  };
  it('카카오 책 저자에 kac 키가 없으면 한 번 조회, null 이면 조회한 것', () => {
    expect(missingAuthority({ ...book, creators: [{ role: 'author', name: '한강' }] })).toBe(true);
    expect(
      missingAuthority(
        {
          ...book,
          creators: [
            { role: 'author', name: '한강', kac: null, kacCheckedAt: '2026-12-01T00:00:00Z' },
          ],
        },
        new Date('2026-12-08T00:00:00Z'),
      ),
    ).toBe(false);
    expect(
      missingAuthority({
        ...book,
        creators: [{ role: 'author', name: '한강', kac: 'KAC201010897' }],
      }),
    ).toBe(false);
    // 옮긴이만 남은 항목 · 저자 없는 책 · 직접 등록 책은 조회하지 않음
    expect(missingAuthority({ ...book, creators: [{ role: 'translator', name: 't' }] })).toBe(
      false,
    );
    expect(missingAuthority({ ...book, creators: [] })).toBe(false);
    expect(
      missingAuthority({ ...book, source: 'manual', creators: [{ role: 'author', name: 'a' }] }),
    ).toBe(false);
    expect(needsInfoRefresh({ ...book, creators: [{ role: 'author', name: '한강' }] })).toBe(true);
  });

  it('parseCreators 가 kac(번호 · null)를 남기고 형식이 틀린 값은 조회 전으로', () => {
    expect(
      parseCreators([
        { role: 'author', name: 'a', kac: 'KAC201010897' },
        { role: 'author', name: 'b', kac: null },
        { role: 'author', name: 'c', kac: 'x' },
      ]),
    ).toEqual([
      { role: 'author', name: 'a', kac: 'KAC201010897' },
      { role: 'author', name: 'b', kac: null },
      { role: 'author', name: 'c' },
    ]);
  });
});

describe('전거 없음 다시 조회 (kacCheckedAt)', () => {
  const now = new Date('2026-12-08T00:00:00Z');
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000).toISOString();
  const book = { source: 'kakao', sourceId: '9788936434120', infoFetchedAt: daysAgo(400) };

  it('간격은 30일부터 두 배씩, 최대 180일', () => {
    expect([1, 2, 3, 4, 5, 0, -1, 1.5].map(kacRecheckDays)).toEqual([
      30, 60, 120, 180, 180, 30, 30, 30,
    ]);
  });

  it('간격이 지나면 다시 조회 — 계속 없으면 간격이 늘어남', () => {
    const entry = (at: string, misses?: number) => ({ kac: null, kacCheckedAt: at, kacMisses: misses });
    expect(isKacRecheckDue(entry(daysAgo(29)), now)).toBe(false);
    expect(isKacRecheckDue(entry(daysAgo(30)), now)).toBe(true);
    expect(isKacRecheckDue(entry(daysAgo(45), 2), now)).toBe(false);
    expect(isKacRecheckDue(entry(daysAgo(60), 2), now)).toBe(true);
    expect(isKacRecheckDue(entry(daysAgo(179), 9), now)).toBe(false);
    expect(isKacRecheckDue(entry(daysAgo(180), 9), now)).toBe(true);
  });

  it('조회 시각이 없는 옛 null 은 바로 · 전거 있음/조회 전은 여기서 보지 않음', () => {
    expect(isKacRecheckDue({ kac: null }, now)).toBe(true);
    expect(isKacRecheckDue({ kac: null, kacCheckedAt: 'x' }, now)).toBe(true);
    expect(isKacRecheckDue({ kac: 'KAC201010897', kacCheckedAt: daysAgo(999) }, now)).toBe(false);
    expect(isKacRecheckDue({}, now)).toBe(false);
  });

  it('missingAuthority · needsInfoRefresh 가 기간이 지난 kac: null 책을 다시 고름', () => {
    const creators = (at: string) => [
      { role: 'author', name: '한강', kac: 'KAC201010897' },
      { role: 'author', name: '신인', kac: null, kacCheckedAt: at, kacMisses: 1 },
    ];
    expect(missingAuthority({ ...book, creators: creators(daysAgo(10)) }, now)).toBe(false);
    expect(missingAuthority({ ...book, creators: creators(daysAgo(31)) }, now)).toBe(true);
    expect(needsInfoRefresh({ ...book, creators: creators(daysAgo(31)) }, now)).toBe(true);
    expect(needsInfoRefresh({ ...book, creators: creators(daysAgo(10)) }, now)).toBe(false);
  });

  it('parseCreators 가 조회 시각·횟수를 kac: null 에만 남김', () => {
    expect(
      parseCreators([
        { role: 'author', name: 'a', kac: null, kacCheckedAt: '2026-12-01T00:00:00Z', kacMisses: 2 },
        { role: 'author', name: 'b', kac: null, kacCheckedAt: 'bad', kacMisses: 0 },
        { role: 'author', name: 'c', kac: 'KAC201010897', kacCheckedAt: '2026-12-01T00:00:00Z' },
      ]),
    ).toEqual([
      { role: 'author', name: 'a', kac: null, kacCheckedAt: '2026-12-01T00:00:00Z', kacMisses: 2 },
      { role: 'author', name: 'b', kac: null },
      { role: 'author', name: 'c', kac: 'KAC201010897' },
    ]);
  });
});

describe('needsCrossCheck (영화 출처 맞춰 보기)', () => {
  const base = { infoFetchedAt: '2026-12-08T00:00:00Z', crossCheckedAt: null };
  it('KOBIS 영화 · 한국 TMDB 영화를 한 번만', () => {
    expect(needsCrossCheck({ ...base, source: 'kobis', sourceId: '20183782' })).toBe(true);
    expect(needsCrossCheck({ ...base, source: 'tmdb', sourceId: '496243', country: 'KR' })).toBe(
      true,
    );
    expect(needsCrossCheck({ ...base, source: 'tmdb', sourceId: '27205', country: 'US' })).toBe(
      false,
    );
    expect(needsCrossCheck({ ...base, source: 'tmdb', sourceId: 'w1', country: 'KR' })).toBe(false);
    expect(
      needsCrossCheck({
        ...base,
        source: 'kobis',
        sourceId: '20183782',
        crossCheckedAt: '2026-12-08T00:00:00Z',
      }),
    ).toBe(false);
    expect(needsCrossCheck({ ...base, source: 'kakao', sourceId: '9788936434120' })).toBe(false);
    expect(
      needsInfoRefresh({ ...base, source: 'kobis', sourceId: '20183782', creators: [], cast: [] }),
    ).toBe(true);
  });

  it('hasHangul', () => {
    expect(hasHangul('기택')).toBe(true);
    expect(hasHangul('Kim Ki-taek')).toBe(false);
    expect(hasHangul(null)).toBe(false);
  });
});
