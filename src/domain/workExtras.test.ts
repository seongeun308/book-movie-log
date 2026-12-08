import { describe, expect, it } from 'vitest';

import { workGroupKey } from './edition';
import type { SearchItem } from './search';
import {
  basedOnItems,
  hasSourceAuthor,
  isBookSourceKeyword,
  isSameTitle,
  MAX_TOC_LINES,
  needsExtras,
  normalizeToc,
  otherBooksByAuthor,
  parseBasedOn,
  pickSourceBooks,
  sourceAuthors,
  titleMatch,
  tocLines,
} from './workExtras';

describe('needsExtras', () => {
  const now = new Date('2026-12-08T00:00:00Z');
  const book = { type: 'book', source: 'kakao', sourceId: '9788936434120', extrasFetchedAt: null };
  const movie = { type: 'movie', source: 'tmdb', sourceId: '586048', extrasFetchedAt: null };

  it('카카오 책 · TMDB 영화를 아직 받지 않았으면', () => {
    expect(needsExtras(book, now)).toBe(true);
    expect(needsExtras(movie, now)).toBe(true);
  });

  it('30일 안에 받았으면 다시 묻지 않고, 지나면 다시', () => {
    expect(needsExtras({ ...book, extrasFetchedAt: '2026-11-20T00:00:00Z' }, now)).toBe(false);
    expect(needsExtras({ ...book, extrasFetchedAt: '2026-11-01T00:00:00Z' }, now)).toBe(true);
    expect(needsExtras({ ...book, extrasFetchedAt: 'garbage' }, now)).toBe(true);
  });

  it('직접 등록 · KOBIS · 형식이 틀린 id 는 받을 수 없음', () => {
    expect(needsExtras({ ...book, source: 'manual' }, now)).toBe(false);
    expect(needsExtras({ ...movie, source: 'kobis', sourceId: '20183782' }, now)).toBe(false);
    expect(needsExtras({ ...book, sourceId: 'w2' }, now)).toBe(false);
    expect(needsExtras({ ...movie, sourceId: null }, now)).toBe(false);
  });
});

describe('목차 정리', () => {
  it('줄바꿈 목차 — 빈 줄 빼고, 들여 쓴 줄은 하위 항목', () => {
    const raw =
      '1부  꼰대와 아이들\r\n\r\n  봉변인가, 시작인가\r\n  핑계일 뿐이야\r\n\r\n2부  마주한 거울';
    expect(normalizeToc(raw)).toBe(
      '1부 꼰대와 아이들\n  봉변인가, 시작인가\n  핑계일 뿐이야\n2부 마주한 거울',
    );
    expect(tocLines(normalizeToc(raw))).toEqual([
      { text: '1부 꼰대와 아이들', depth: 0 },
      { text: '봉변인가, 시작인가', depth: 1 },
      { text: '핑계일 뿐이야', depth: 1 },
      { text: '2부 마주한 거울', depth: 0 },
    ]);
  });

  it('줄바꿈 없이 붙어 온 목차는 장 번호 앞에서 나눔 (숫자 중간·본문 숫자는 아님)', () => {
    const raw =
      '1장 살아남은 아이2장 사라진 유리창9장 한밤의 결투10장 핼러윈6장 9와 4분의 3번 승강장에서 떠나는 여행';
    expect(normalizeToc(raw)?.split('\n')).toEqual([
      '1장 살아남은 아이',
      '2장 사라진 유리창',
      '9장 한밤의 결투',
      '10장 핼러윈',
      '6장 9와 4분의 3번 승강장에서 떠나는 여행',
    ]);
    const chapters =
      '서론: 대학 입시와 능력주의CHAPTER 1. 승자와 패자포퓰리즘CHAPTER 2. 능력주의 도덕';
    expect(normalizeToc(chapters)?.split('\n')).toEqual([
      '서론: 대학 입시와 능력주의',
      'CHAPTER 1. 승자와 패자포퓰리즘',
      'CHAPTER 2. 능력주의 도덕',
    ]);
    expect(normalizeToc('머리말제1부 시작제2부 끝')?.split('\n')).toEqual([
      '머리말',
      '제1부 시작',
      '제2부 끝',
    ]);
  });

  it('HTML 줄바꿈 · 엔티티 정리, 한 줄뿐이거나 비면 없음', () => {
    expect(normalizeToc('프롤로그<br/>1부 &amp; 2부<BR>에필로그')).toBe(
      '프롤로그\n1부 & 2부\n에필로그',
    );
    expect(normalizeToc('본문')).toBeNull();
    expect(normalizeToc('  \r\n ')).toBeNull();
    expect(normalizeToc(null)).toBeNull();
  });

  it('너무 길면 줄 수를 자름', () => {
    const raw = Array.from({ length: 500 }, (_, i) => `${i + 1}. 항목`).join('\n');
    expect(normalizeToc(raw)?.split('\n')).toHaveLength(MAX_TOC_LINES);
  });
});

describe('이 저자의 다른 책', () => {
  const b = (isbn: string, title: string, extra: Partial<SearchItem> = {}): SearchItem => ({
    key: `book:${isbn}`,
    type: 'book',
    source: 'kakao',
    sourceId: isbn,
    title,
    editionLabel: null,
    originalTitle: null,
    creators: ['한강'],
    translators: [],
    publisher: null,
    date: null,
    coverUrl: null,
    isbn13: isbn,
    groupKey: workGroupKey(title, ['한강']),
    recorded: null,
    otherEdition: null,
    ...extra,
  });
  const current = {
    workId: 'w1',
    title: '소년이 온다',
    authors: ['한강'],
    isbns: ['9788936434120'],
  };

  it('지금 책(같은 ISBN · 다른 판본 · 제목이 같은 책 · 기록한 작품)은 빼고, 같은 책은 한 권', () => {
    const books = [
      b('9788936434120', '소년이 온다'),
      b('9788936434601', '소년이 온다', { editionLabel: '특별판' }),
      b('1111111111111', '소년이 온다', { creators: [], groupKey: '소년이온다|' }),
      b('2222222222222', '다른 제목 같은 작품', {
        recorded: { workId: 'w1', status: 'done', round: 1, editionId: null },
      }),
      b('9788936434595', '채식주의자', { editionLabel: '리커버' }),
      b('9788936433673', '채식주의자'),
      b('9788954651134', '작별하지 않는다'),
    ];
    const out = otherBooksByAuthor(books, current);
    expect(out.map((i) => i.isbn13)).toEqual(['9788936433673', '9788954651134']);
  });

  it('기록한 판본을 대표로, 최대 권수까지', () => {
    const rec = { workId: 'w9', status: 'in_progress' as const, round: 1, editionId: 'e' };
    const books = [
      b('1', '흰'),
      b('2', '흰', { recorded: rec }),
      b('3', 'A'),
      b('4', 'B'),
      b('5', 'C'),
    ];
    const out = otherBooksByAuthor(books, current, 3);
    expect(out.map((i) => i.isbn13)).toEqual(['2', '3', '4']);
  });
});

describe('원작 책', () => {
  const crew = [
    { id: 2415247, job: 'Novel', name: 'Cho Nam-ju' },
    { id: 1296950, job: 'Screenplay', name: '김도영' },
    { id: 21684, job: 'Story', name: '봉준호' },
  ];

  it('원작자 — 책 원작 키워드가 있으면 원작 직무 전부, 없으면 Novel · Book 만', () => {
    expect(isBookSourceKeyword('based on novel or book')).toBe(true);
    expect(isBookSourceKeyword('based on manga')).toBe(true);
    expect(isBookSourceKeyword('based on true story')).toBe(false);
    expect(sourceAuthors(['based on novel or book'], crew)).toEqual([
      { id: 2415247, name: 'Cho Nam-ju' },
    ]);
    // 기생충 — 원작 키워드 없음, Story 는 감독
    expect(sourceAuthors([], [crew[1], crew[2]])).toEqual([]);
    const manga = [{ id: 2078978, job: 'Original Story', name: '五十嵐大介' }];
    expect(sourceAuthors(['based on manga'], manga)).toHaveLength(1);
    expect(sourceAuthors([], manga)).toEqual([]);
  });

  it('제목 — 같거나 권 표시만 더 붙은 것', () => {
    expect(isSameTitle('82년생 김지영', ['82년생 김지영', null])).toBe(true);
    expect(isSameTitle('듄 1', ['듄', 'Dune'])).toBe(true);
    expect(isSameTitle('남한산성(리커버)', ['남한산성'])).toBe(true);
    expect(isSameTitle('기생충 각본집', ['기생충'])).toBe(false);
    expect(isSameTitle('듄의 아이들', ['듄'])).toBe(false);
    expect(isSameTitle('듄 2021', ['듄'])).toBe(false);
    expect(titleMatch('남한산성 하', ['남한산성'])).toEqual({ titleIndex: 0, volume: 3 });
    expect(titleMatch('Dune (Book 1)', ['듄', 'Dune'])).toEqual({ titleIndex: 1, volume: null });
  });

  it('여러 권짜리는 1권만, 한국어 제목이 맞으면 원서는 뺌, 같은 책은 한 권', () => {
    const base = { translators: [], publisher: null, date: null, coverUrl: null };
    const hp = (isbn13: string, title: string) => ({
      ...base,
      isbn13,
      title,
      authors: ['조앤 K. 롤링'],
    });
    const names = ['J. K. 롤링', '조앤 K. 롤링'];
    const titles = ['해리 포터와 마법사의 돌', "Harry Potter and the Philosopher's Stone"];
    const picked = pickSourceBooks(
      [
        hp('9788983928207', '해리 포터와 마법사의 돌(미나리마 에디션)'),
        hp('9788983927620', '해리 포터와 마법사의 돌 1(해리포터 20주년 개정판)'),
        hp('9788983927637', '해리 포터와 마법사의 돌 2(해리포터 20주년 개정판)'),
        hp('9781408855652', "Harry Potter and the Philosopher's Stone"),
      ],
      titles,
      names,
    );
    expect(picked.map((p) => p.isbn13)).toEqual(['9788983928207']);
    // 원서만 있으면 원서
    expect(
      pickSourceBooks(
        [hp('9781408855652', "Harry Potter and the Philosopher's Stone")],
        titles,
        names,
      ),
    ).toHaveLength(1);
  });

  it('저자 — 원작자 다른 이름(한국어 표기)과 정확히 같을 때만', () => {
    expect(hasSourceAuthor(['조남주'], ['Cho Nam-ju', '조남주', 'Jo Nam-ju'])).toBe(true);
    expect(hasSourceAuthor(['J.K. 롤링'], ['J. K. 롤링', 'JK Rowling'])).toBe(true);
    expect(hasSourceAuthor(['조남주 외'], ['조남주'])).toBe(false);
    expect(hasSourceAuthor(['사라 워터스'], ['Sarah Waters'])).toBe(false);
  });

  it('카카오 후보에서 제목 · 저자가 맞는 책만, 같은 책은 한 권', () => {
    const base = { translators: [], publisher: '민음사', date: '2016-10-14', coverUrl: null };
    const picked = pickSourceBooks(
      [
        { ...base, isbn13: '9788937473135', title: '82년생 김지영', authors: ['조남주'] },
        {
          ...base,
          isbn13: '9788937473999',
          title: '82년생 김지영(코멘터리 에디션)',
          authors: ['조남주'],
        },
        { ...base, isbn13: '9791111111111', title: '82년생 김지영', authors: ['다른 사람'] },
        { ...base, isbn13: '9792222222222', title: '82년생 김지영 각본집', authors: ['조남주'] },
        { ...base, isbn13: 'bad', title: '82년생 김지영', authors: ['조남주'] },
      ],
      ['82년생 김지영', null],
      ['Cho Nam-ju', '조남주'],
    );
    expect(picked.map((p) => p.isbn13)).toEqual(['9788937473135']);
  });

  it('저장된 jsonb 읽기', () => {
    expect(
      parseBasedOn([
        { isbn13: '9788937473135', title: '82년생 김지영', authors: ['조남주'], coverUrl: 'x' },
        { isbn13: '12', title: 'x' },
        null,
      ]),
    ).toEqual([
      {
        isbn13: '9788937473135',
        title: '82년생 김지영',
        authors: ['조남주'],
        translators: [],
        publisher: null,
        date: null,
        coverUrl: 'x',
        groupKey: workGroupKey('82년생 김지영', ['조남주']),
      },
    ]);
    expect(parseBasedOn('x')).toEqual([]);
  });
});

describe('원작 책 카드', () => {
  const b = parseBasedOn([
    { isbn13: '9788937473135', title: '82년생 김지영(오늘의 젊은 작가 13)', authors: ['조남주'] },
    { isbn13: '9788983928207', title: '해리 포터와 마법사의 돌', authors: ['조앤 K. 롤링'] },
  ]);
  it('내가 기록한 책(ISBN 또는 같은 제목·저자)이면 상태 배지', () => {
    const mine = [
      {
        workId: 'w1',
        title: '82년생 김지영',
        sourceId: '9788937400000',
        creators: [{ role: 'author', name: '조남주' }],
        status: 'done' as const,
      },
    ];
    const items = basedOnItems(b, mine);
    // 판본 표시만 떼고 시리즈 표시는 남김 (검색 결과와 같음)
    expect(items[0]).toMatchObject({
      title: '82년생 김지영(오늘의 젊은 작가 13)',
      recorded: { workId: 'w1', status: 'done', round: 1, editionId: null },
    });
    expect(items[1].recorded).toBeNull();
  });
});
