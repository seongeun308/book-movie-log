import { describe, expect, it } from 'vitest';

import {
  authorMine,
  isAuthorWork,
  isExactAuthor,
  jobLabels,
  lodIsbn13,
  matchAuthorities,
  parseAuthorRoute,
  pickAuthorBooks,
  withAuthorities,
} from './author';
import type { MineWork } from './person';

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
      ),
    ).toEqual([
      { role: 'author', name: 'a', kac: HAN },
      { role: 'translator', name: 't' },
      { role: 'author', name: 'b', kac: null },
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
