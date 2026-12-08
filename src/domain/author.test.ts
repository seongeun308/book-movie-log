import { describe, expect, it } from 'vitest';

import {
  authorMine,
  isAuthorWork,
  isExactAuthor,
  jobLabels,
  lodAuthorKac,
  lodIsbn13,
  matchAuthorities,
  parseAuthorRoute,
  pickAuthorBooks,
  resolveShortcutKac,
  shortcutAuthorIsbns,
  shortcutAuthorName,
  storedAuthorKac,
  withAuthorities,
  withShortcutKac,
} from './author';
import type { MineWork } from './person';
import { searchedPeople, type SearchItem } from './search';

const HAN = 'KAC201010897';
const HARARI = 'KAC201515057';
const CHO = 'KAC201524114';

describe('matchAuthorities', () => {
  it('한국 저자 한 명', () => {
    expect(matchAuthorities(['한강'], [], [{ kac: HAN, label: '한강' }])).toEqual([HAN]);
  });

  it('번역서 — 옮긴이(조현욱)는 빼고 남은 로마자 저자를 순서대로', () => {
    expect(
      matchAuthorities(
        ['유발 하라리'],
        ['조현욱'],
        [
          { kac: CHO, label: '조현욱' },
          { kac: HARARI, label: 'Harari, Yuval Noah' },
        ],
      ),
    ).toEqual([HARARI]);
  });

  it('수가 안 맞으면(선집 · LOD 없음) 전부 null', () => {
    expect(matchAuthorities(['a', 'b'], [], [{ kac: HAN, label: '한강' }])).toEqual([null, null]);
    expect(matchAuthorities(['한강'], [], [])).toEqual([null]);
    expect(matchAuthorities([], [], [{ kac: HAN, label: '한강' }])).toEqual([]);
  });

  it('공저 — 이름이 같은 짝을 먼저, 나머지는 순서대로. 중복·형식 틀린 번호는 무시', () => {
    expect(
      matchAuthorities(
        ['김영하', 'Jane Doe'],
        [],
        [
          { kac: 'KAC100000001', label: 'Doe, Jane' },
          { kac: 'KAC100000002', label: '김영하' },
          { kac: 'KAC100000002', label: '김영하' },
          { kac: 'bad', label: 'x' },
        ],
      ),
    ).toEqual(['KAC100000002', 'KAC100000001']);
  });
});

const NOW = new Date('2026-12-08T00:00:00Z');

describe('withAuthorities', () => {
  it('저자 항목에만 순서대로 (null = 조회했지만 없음)', () => {
    expect(
      withAuthorities(
        [
          { role: 'author', name: 'a' },
          { role: 'translator', name: 't' },
          { role: 'author', name: 'b' },
        ],
        [HAN, null],
        NOW,
      ),
    ).toEqual([
      { role: 'author', name: 'a', kac: HAN },
      { role: 'translator', name: 't' },
      { role: 'author', name: 'b', kac: null, kacCheckedAt: NOW.toISOString(), kacMisses: 1 },
    ]);
  });

  it('다시 조회해도 없으면 횟수를 늘리고, 생기면 조회 기록을 지움', () => {
    const before = [
      { role: 'author', name: 'a', kac: null, kacCheckedAt: '2026-10-01T00:00:00Z', kacMisses: 2 },
      { role: 'author', name: 'b', kac: null, kacCheckedAt: '2026-10-01T00:00:00Z', kacMisses: 1 },
    ];
    expect(withAuthorities(before, [null, HAN], NOW)).toEqual([
      { role: 'author', name: 'a', kac: null, kacCheckedAt: NOW.toISOString(), kacMisses: 3 },
      { role: 'author', name: 'b', kac: HAN },
    ]);
    // 조회 시각 없는 옛 null 은 1번 없던 것으로 셈
    expect(withAuthorities([{ role: 'author', name: 'a', kac: null }], [null], NOW)).toEqual([
      { role: 'author', name: 'a', kac: null, kacCheckedAt: NOW.toISOString(), kacMisses: 2 },
    ]);
  });
});

describe('parseAuthorRoute', () => {
  it('전거번호 · 이름', () => {
    expect(parseAuthorRoute(HAN, ' 한강 ')).toEqual({ kac: HAN, name: '한강' });
    expect(parseAuthorRoute(HAN)).toEqual({ kac: HAN, name: null });
    expect(parseAuthorRoute('한강')).toEqual({ kac: null, name: '한강' });
    expect(parseAuthorRoute(' ')).toBeNull();
    expect(parseAuthorRoute(undefined)).toBeNull();
  });
});

describe('pickAuthorBooks', () => {
  it('세트·선집 제외, 판본 묶기(최근 판본이 대표), 최신순 · 연도 없는 것은 뒤', () => {
    const books = pickAuthorBooks([
      {
        title: '소년이 온다',
        isbn: '9788936434120',
        year: '2014',
        publisher: '창비',
        creatorCount: 1,
      },
      {
        title: '소년이 온다',
        isbn: '9788936434410',
        year: '2020',
        publisher: '창비',
        creatorCount: 1,
      },
      {
        title: '소년이 온다',
        isbn: '9788936473235 (1)',
        year: '2017',
        publisher: '창비',
        creatorCount: 1,
      },
      {
        title: '흰',
        isbn: '9791141601591 (세트)',
        year: '2024',
        publisher: '문학동네',
        creatorCount: 1,
      },
      { title: '흰', isbn: '9791141601713', year: '2025', publisher: '문학동네', creatorCount: 1 },
      {
        title: '한국 명단편 101',
        isbn: '9788954634489',
        year: '2015',
        publisher: '문학동네',
        creatorCount: 40,
      },
      {
        title: '성석제 김영하 외',
        isbn: '8936462598',
        year: null,
        publisher: null,
        creatorCount: 2,
      },
      { title: '이상한', isbn: 'abc', year: '2020', publisher: null, creatorCount: 1 },
    ]);
    expect(books.map((b) => [b.title, b.isbn13, b.year, b.editions])).toEqual([
      ['흰', '9791141601713', 2025, 1],
      ['소년이 온다', '9788936434410', 2020, 3],
      ['성석제 김영하 외', '9788936462598', null, 1],
    ]);
  });
});

describe('lodIsbn13', () => {
  it('꼬리표 떼기 · ISBN10 → 13 · 세트 제외', () => {
    expect(lodIsbn13('9788936473242 (2)')).toBe('9788936473242');
    expect(lodIsbn13('9788982181542(세트)')).toBeNull();
    expect(lodIsbn13('9788994006734 (set)')).toBeNull();
    expect(lodIsbn13('8936462598')).toBe('9788936462598');
  });
});

describe('isExactAuthor · jobLabels', () => {
  it('이름이 정확히 같은 저자만', () => {
    expect(isExactAuthor(['한강'], '한강')).toBe(true);
    expect(isExactAuthor(['한강 (지은이)'], '한강')).toBe(true);
    expect(isExactAuthor(['한강희'], '한강')).toBe(false);
    expect(isExactAuthor([], '한강')).toBe(false);
  });
  it('직업 — 꾸밈 떼고 글 쓰는 일 먼저', () => {
    expect(
      jobLabels(['교수(대학)[敎授]', '소설가[小說家]', '시인(시)[詩人]', '작가(사람)[作家]']),
    ).toEqual(['소설가', '시인', '작가']);
    expect(jobLabels([])).toEqual([]);
  });
});

describe('MY (책 저자)', () => {
  const book = (over: Partial<MineWork>): MineWork => ({
    workId: 'w',
    title: 't',
    source: 'kakao',
    sourceId: '1',
    creators: [],
    cast: [],
    status: 'done',
    rating: null,
    date: null,
    ...over,
  });
  const kacRef = { kac: HAN, name: '한강' };

  it('전거 페이지 — 전거가 다르면 동명이인, 전거 없는 항목은 이름으로', () => {
    expect(
      isAuthorWork(book({ creators: [{ role: 'author', name: '한강', kac: HAN }] }), kacRef),
    ).toBe(true);
    expect(
      isAuthorWork(
        book({ creators: [{ role: 'author', name: '한강', kac: 'KAC199999999' }] }),
        kacRef,
      ),
    ).toBe(false);
    expect(
      isAuthorWork(book({ creators: [{ role: 'author', name: '한강', kac: null }] }), kacRef),
    ).toBe(true);
    expect(isAuthorWork(book({ creators: [{ role: 'author', name: '한강' }] }), kacRef)).toBe(true);
    // 옮긴이는 아님
    expect(isAuthorWork(book({ creators: [{ role: 'translator', name: '한강' }] }), kacRef)).toBe(
      false,
    );
    // 저서 목록에 있는 ISBN
    expect(isAuthorWork(book({ sourceId: '978' }), kacRef, new Set(['978']))).toBe(true);
  });

  it('이름 페이지 — 이름만', () => {
    const ref = { kac: null, name: '한강' };
    expect(
      isAuthorWork(
        book({ creators: [{ role: 'author', name: '한강', kac: 'KAC199999999' }] }),
        ref,
      ),
    ).toBe(true);
    expect(isAuthorWork(book({ creators: [{ role: 'author', name: '한강희' }] }), ref)).toBe(false);
  });

  it('읽은 권수 · 평균 별점 · 최근 기록', () => {
    const c = [{ role: 'author', name: '한강', kac: HAN }];
    expect(
      authorMine(
        [
          book({ workId: 'a', title: '소년이 온다', creators: c, rating: 5, date: '2026-01-01' }),
          book({
            workId: 'b',
            title: '흰',
            creators: c,
            status: 'in_progress',
            rating: 4,
            date: '2026-06-01',
          }),
          book({ workId: 'c', title: '남의 책', rating: 1 }),
        ],
        kacRef,
      ),
    ).toEqual({
      watched: 1,
      averageRating: 4.5,
      ratedCount: 2,
      latest: { workId: 'b', title: '흰', status: 'in_progress', date: '2026-06-01' },
      recorded: 2,
    });
  });
});

describe('검색 저자 바로가기 → 전거', () => {
  const book = (isbn13: string, matchedPerson: SearchItem['matchedPerson'], type = 'book') =>
    ({ key: `book:${isbn13}`, type, isbn13, matchedPerson }) as SearchItem;
  const items = [
    book('1', null),
    book('2', { role: 'translator', name: '한강' }),
    book('3', { role: 'author', name: '한강' }),
    book('4', { role: 'author', name: '한강희' }),
    book('5', { role: 'author', name: '한 강' }),
    book('3', { role: 'author', name: '한강' }),
    book('6', { role: 'author', name: '한강' }),
    book('7', { role: 'author', name: '한강' }),
  ];

  it('대상 이름 — 검색어와 정확히 같은 저자만 (옮긴이 · 부분 일치 제외)', () => {
    expect(shortcutAuthorName(items, '한강')).toBe('한강');
    expect(shortcutAuthorName(items, '한')).toBeNull();
    expect(
      shortcutAuthorName([book('2', { role: 'translator', name: '한강' })], '한강'),
    ).toBeNull();
  });

  it('대상 책 — 이 이름이 저자로 붙은 책 앞에서부터 3권, 같은 ISBN 한 번', () => {
    expect(shortcutAuthorIsbns(items, '한강')).toEqual(['3', '5', '6']);
    expect(shortcutAuthorIsbns(items, '한강', 1)).toEqual(['3']);
  });

  it('저장된 작품의 전거 — 전거 / 없음(null) / 조회 전(undefined)', () => {
    expect(storedAuthorKac([{ role: 'author', name: '한강', kac: HAN }], '한강')).toBe(HAN);
    expect(storedAuthorKac([{ role: 'author', name: '한강', kac: null }], '한강')).toBeNull();
    expect(storedAuthorKac([{ role: 'author', name: '한강' }], '한강')).toBeUndefined();
    expect(storedAuthorKac([{ role: 'translator', name: '한강', kac: HAN }], '한강')).toBeNull();
    expect(storedAuthorKac([{ role: 'author', name: '한강희', kac: HAN }], '한강')).toBeNull();
  });

  it('LOD 전거 — 이 이름 자리의 전거만 (옮긴이 제외, 수가 안 맞으면 없음)', () => {
    const lod = [
      { kac: HARARI, label: 'Harari, Yuval Noah' },
      { kac: CHO, label: '조현욱' },
    ];
    expect(lodAuthorKac(['유발 하라리'], ['조현욱'], lod, '유발 하라리')).toBe(HARARI);
    expect(lodAuthorKac(['유발 하라리'], ['조현욱'], lod, '조현욱')).toBeNull();
    expect(lodAuthorKac(['유발 하라리'], [], lod, '유발 하라리')).toBeNull();
  });

  it('하나로 모일 때만 — 다른 전거가 섞이면(동명이인) 이름 기반', () => {
    expect(resolveShortcutKac([HAN, undefined, null, HAN])).toBe(HAN);
    expect(resolveShortcutKac([HAN, 'KAC199999999'])).toBeNull();
    expect(resolveShortcutKac([null, undefined])).toBeNull();
    expect(resolveShortcutKac([])).toBeNull();
  });

  it('전거를 붙이면 바로가기가 전거로', () => {
    const tagged = withShortcutKac(items, '한강', HAN);
    expect(tagged[2].matchedPerson?.kac).toBe(HAN);
    expect(tagged[1].matchedPerson?.kac).toBeUndefined();
    expect(tagged[3].matchedPerson?.kac).toBeUndefined();
    expect(searchedPeople(tagged, 2, '한강')).toEqual([
      { tmdbId: null, name: '한강', role: 'author', kac: HAN },
    ]);
    expect(searchedPeople(items, 2, '한강')).toEqual([
      { tmdbId: null, name: '한강', role: 'author', kac: null },
    ]);
  });
});
