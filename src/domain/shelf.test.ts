import { describe, expect, it } from 'vitest';

import { genreColor } from './genre';
import { libraryGroups } from './library';
import {
  contrastRatio,
  DEFAULT_THICKNESS_MM,
  isSpineColor,
  normalizeSpineColor,
  SHELF_SCALE_MOBILE,
  shelfCountLabel,
  shelfPropFor,
  shelfPropSide,
  shelfRows,
  sortShelf,
  spineColor,
  spineColorChoices,
  spineHeightMm,
  spineSize,
  spineTextColor,
  spineThicknessMm,
  splitShelves,
  takeShelves,
  toShelfBook,
  verticalChars,
  type SpineInfo,
} from './shelf';

const spine = (over: Partial<SpineInfo> = {}): SpineInfo => ({
  heightMm: null,
  thicknessMm: null,
  pageCount: null,
  editionColor: null,
  overrideColor: null,
  ...over,
});

describe('책등 색', () => {
  const base = { palette: ['#112233', '#445566'], genres: ['novel' as const] };

  it('오버라이드 > 판본 > 표지 대표색 첫 색 > 장르 색', () => {
    expect(
      spineColor({ ...base, spine: spine({ overrideColor: '#abcdef', editionColor: '#000000' }) }),
    ).toEqual({ color: '#ABCDEF', source: 'override' });
    expect(spineColor({ ...base, spine: spine({ editionColor: '#000000' }) })).toEqual({
      color: '#000000',
      source: 'edition',
    });
    expect(spineColor({ ...base, spine: spine() })).toEqual({
      color: '#112233',
      source: 'palette',
    });
    expect(spineColor({ palette: null, genres: ['novel'], spine: spine() })).toEqual({
      color: genreColor('novel', 'light'),
      source: 'genre',
    });
  });

  it('장르도 없으면 기타 색, 모양이 잘못된 값은 건너뜀', () => {
    expect(spineColor({ palette: [], genres: [], spine: null }).color).toBe(genreColor('etc'));
    expect(
      spineColor({
        palette: ['red', '#445566'],
        genres: [],
        spine: spine({ overrideColor: '#12' }),
      }),
    ).toEqual({ color: '#445566', source: 'palette' });
  });

  it('색 모양 검사·정리 (DB 제약과 같음)', () => {
    expect(isSpineColor('#A1b2C3')).toBe(true);
    expect(isSpineColor('#A1B2C')).toBe(false);
    expect(isSpineColor('A1B2C3')).toBe(false);
    expect(isSpineColor(null)).toBe(false);
    expect(normalizeSpineColor(' #a1b2c3 ')).toBe('#A1B2C3');
    expect(normalizeSpineColor('rgb(0,0,0)')).toBeNull();
  });

  it('글자색은 대비가 큰 쪽 — 어두운 책등엔 흰 글자, 밝은 책등엔 검정', () => {
    expect(spineTextColor('#1F2A44')).toBe('#FFFFFF');
    expect(spineTextColor('#E9E1D0')).toBe('#1A1A1A');
    expect(spineTextColor('#C9A227')).toBe('#1A1A1A');
    // 중간 밝기 최악(검정 #1A1A1A·흰색 대비가 같아지는 색)도 4:1 이상 — 책등 글자는 굵게 그림
    for (const c of ['#777777', '#7891B6', '#AD6963', '#528F99']) {
      expect(contrastRatio(c, spineTextColor(c))).toBeGreaterThan(4);
    }
  });

  it('색 고르기 목록: 표지 대표색 먼저, 중복 없이', () => {
    const choices = spineColorChoices(['#1f2a44', '#ABCDEF', 'bad']);
    expect(choices[0]).toBe('#1F2A44');
    expect(choices[1]).toBe('#ABCDEF');
    expect(new Set(choices).size).toBe(choices.length);
    expect(choices.every(isSpineColor)).toBe(true);
  });
});

describe('책등 크기', () => {
  it('높이는 판형 비례, 없으면 신국판(225mm), 이상한 값은 범위로', () => {
    expect(spineHeightMm(spine({ heightMm: 188 }))).toBe(188);
    expect(spineHeightMm(spine())).toBe(225);
    expect(spineHeightMm(null)).toBe(225);
    expect(spineHeightMm(spine({ heightMm: 20 }))).toBe(110);
    expect(spineHeightMm(spine({ heightMm: 900 }))).toBe(330);
    const small = spineSize(spine({ heightMm: 148 }), SHELF_SCALE_MOBILE).height;
    const big = spineSize(spine({ heightMm: 257 }), SHELF_SCALE_MOBILE).height;
    expect(big / small).toBeCloseTo(257 / 148, 1);
  });

  it('두께: 실제 값 → 쪽수 추정 → 기본값', () => {
    expect(spineThicknessMm(spine({ thicknessMm: 30, pageCount: 100 }))).toBe(30);
    expect(spineThicknessMm(spine({ pageCount: 300 }))).toBe(17);
    expect(spineThicknessMm(spine())).toBe(DEFAULT_THICKNESS_MM);
  });

  it('두께 px 는 최소·최대로 자름, 쪽수가 많을수록 두꺼움', () => {
    const w = (pageCount: number) => spineSize(spine({ pageCount }), SHELF_SCALE_MOBILE).width;
    expect(w(40)).toBe(SHELF_SCALE_MOBILE.minThickness);
    expect(w(3000)).toBe(SHELF_SCALE_MOBILE.maxThickness);
    expect(w(200)).toBeLessThan(w(500));
  });
});

describe('세로쓰기', () => {
  it('한 글자씩, 공백은 하나로', () => {
    expect(verticalChars('소년이  온다', 10)).toEqual(['소', '년', '이', ' ', '온', '다']);
  });
  it('넘치면 마지막 칸을 ⋮ 로 (끝 공백은 지움)', () => {
    expect(verticalChars('작별하지 않는다', 5)).toEqual(['작', '별', '하', '지', '⋮']);
    expect(verticalChars('ab cd', 4)).toEqual(['a', 'b', '⋮']);
    expect(verticalChars('가나다', 1)).toEqual(['⋮']);
    expect(verticalChars('가나다', 0)).toEqual([]);
    expect(verticalChars(null, 5)).toEqual([]);
  });
  it('이모지·결합 문자도 한 글자로', () => {
    expect(verticalChars('📚책', 5)).toEqual(['📚', '책']);
  });
});

describe('선반 나누기', () => {
  const b = (width: number) => ({ width });
  const m = { width: 100, gap: 2, bookendWidth: 10 };

  it('폭이 차면 다음 칸으로', () => {
    const rows = splitShelves([b(40), b(40), b(40), b(10)], m);
    expect(rows.map((r) => r.map((x) => x.width))).toEqual([
      [40, 40],
      [40, 10],
    ]);
  });

  it('마지막 칸에 북엔드 자리가 없으면 마지막 책을 새 칸으로', () => {
    // 40+2+40+2+14 = 98 → 북엔드(2+10) 못 들어감
    const rows = splitShelves([b(40), b(40), b(14)], m);
    expect(rows.map((r) => r.length)).toEqual([2, 1]);
    // 한 권뿐인 칸은 그대로
    expect(splitShelves([b(100)], m).length).toBe(1);
  });

  it('빈 목록은 칸 없음', () => {
    expect(splitShelves([], m)).toEqual([]);
  });

  it('연도 묶음마다 명패 + 칸, 묶음의 마지막 칸에 북엔드', () => {
    const items = [
      { statusDate: '2026-03-01', width: 60 },
      { statusDate: '2026-01-01', width: 60 },
      { statusDate: '2025-05-01', width: 30 },
    ];
    const rows = shelfRows(libraryGroups(items, true), (i) => i, m);
    expect(
      rows.map((r) => (r.kind === 'plaque' ? r.label : `${r.books.length}/${r.bookend}`)),
    ).toEqual(['2026년', '1/false', '1/true', '2025년', '1/true']);
  });

  it('칸 단위로 앞에서 n칸 — 그 안의 권수, 끝에 명패만 남기지 않음', () => {
    const items = [
      { statusDate: '2026-03-01', width: 60 },
      { statusDate: '2026-01-01', width: 60 },
      { statusDate: '2025-05-01', width: 30 },
    ];
    const rows = shelfRows(libraryGroups(items, true), (i) => i, m);
    const two = takeShelves(rows, 2);
    expect(two.books).toBe(2);
    expect(two.done).toBe(false);
    expect(two.rows[two.rows.length - 1].kind).toBe('shelf');
    const all = takeShelves(rows, 10);
    expect(all).toMatchObject({ books: 3, done: true });
  });

  it('북엔드를 끄면 북엔드 자리 없이 꽉 채우고, 어느 칸에도 북엔드 없음', () => {
    const rows = splitShelves([b(40), b(40), b(14)], { ...m, bookend: false });
    expect(rows.map((r) => r.length)).toEqual([3]);
    const items = [{ statusDate: '2026-03-01', width: 60 }];
    const sr = shelfRows(libraryGroups(items, true), (i) => i, m, {
      bookend: false,
      plant: false,
      lamp: false,
    });
    expect(sr.some((r) => r.kind === 'shelf' && r.bookend)).toBe(false);
  });

  it('끝 문구', () => {
    expect(shelfCountLabel(24, 86)).toBe('86권 중 24권');
    expect(shelfCountLabel(86, 86)).toBe('86권');
    expect(shelfCountLabel(1000, 1200)).toBe('1,200권 중 1,000권');
  });
});

describe('책 한 권', () => {
  it('읽는 중 → 책갈피, 읽을 예정 → 반투명', () => {
    const base = {
      workId: 'w',
      palette: ['#1F2A44'],
      genres: [],
      spine: spine({ pageCount: 300 }),
    };
    const reading = toShelfBook({ ...base, status: 'in_progress' as const }, SHELF_SCALE_MOBILE);
    expect(reading).toMatchObject({ reading: true, planned: false, color: '#1F2A44' });
    expect(reading.textColor).toBe('#FFFFFF');
    expect(toShelfBook({ ...base, status: 'planned' as const }, SHELF_SCALE_MOBILE).planned).toBe(
      true,
    );
  });
});

describe('책장 정렬', () => {
  const item = (o: {
    id: string;
    title: string;
    author?: string;
    publisher?: string | null;
    release?: string | null;
    date?: string | null;
    height?: number | null;
  }) => ({
    workId: o.id,
    title: o.title,
    creators: o.author ? [o.author] : [],
    publisher: o.publisher ?? null,
    releaseDate: o.release ?? null,
    statusDate: o.date ?? null,
    spine: spine({ heightMm: o.height ?? null }),
  });
  const items = [
    item({
      id: '1',
      title: '다',
      author: '한강',
      publisher: '창비',
      release: '2014-05-19',
      date: '2026-01-01',
      height: 188,
    }),
    item({
      id: '2',
      title: '가',
      author: '김영하',
      publisher: null,
      release: '2020-01-01',
      date: null,
      height: 257,
    }),
    item({
      id: '3',
      title: '나',
      author: undefined,
      publisher: '문학동네',
      release: null,
      date: '2026-05-01',
      height: null,
    }),
  ];
  const ids = (sort: Parameters<typeof sortShelf>[1]) =>
    sortShelf(items, sort).map((i) => i.workId);

  it('날짜·출판은 최근 먼저, 없는 값은 맨 뒤', () => {
    expect(ids('date')).toEqual(['3', '1', '2']);
    expect(ids('published')).toEqual(['2', '1', '3']);
  });
  it('제목·작가·출판사는 가나다순, 없는 값은 맨 뒤', () => {
    expect(ids('title')).toEqual(['2', '3', '1']);
    expect(ids('author')).toEqual(['2', '1', '3']);
    expect(ids('publisher')).toEqual(['3', '1', '2']);
  });
  it('책 높이순은 큰 책 먼저 (모르면 신국판으로)', () => {
    expect(ids('height')).toEqual(['2', '3', '1']);
  });
});

describe('책장 소품', () => {
  const on = (plant: boolean, lamp: boolean) => ({ plant, lamp });

  it('두 칸에 하나(1, 3, 5…번째 칸), 첫 칸은 비움', () => {
    const at = (n: number) => Array.from({ length: n }, (_, i) => shelfPropFor(i, on(true, false)));
    expect(at(6)).toEqual([null, 'plant', null, 'plant', null, 'plant']);
  });

  it('둘 다 켜면 화분 → 조명 번갈아, 끄면 없음', () => {
    const at = Array.from({ length: 8 }, (_, i) => shelfPropFor(i, on(true, true)));
    expect(at).toEqual([null, 'plant', null, 'lamp', null, 'plant', null, 'lamp']);
    expect(Array.from({ length: 4 }, (_, i) => shelfPropFor(i, on(false, true)))).toEqual([
      null,
      'lamp',
      null,
      'lamp',
    ]);
    expect(Array.from({ length: 4 }, (_, i) => shelfPropFor(i, on(false, false)))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('화분은 오른쪽 끝, 조명은 왼쪽 끝', () => {
    expect(shelfPropSide('plant')).toBe('right');
    expect(shelfPropSide('lamp')).toBe('left');
  });

  it('소품이 있는 칸은 그 폭(+간격)만큼 책을 덜 꽂음', () => {
    const b = (width: number) => ({ width });
    const m = { width: 100, gap: 2, bookendWidth: 10 };
    // 1번 칸에 30px 예약 → 그 칸은 40+2 = 42 + 다음 40 = 84 > 68 이라 한 권
    const rows = splitShelves([b(40), b(40), b(40), b(40), b(10)], m, (i) => (i === 1 ? 32 : 0));
    expect(rows.map((r) => r.map((x) => x.width))).toEqual([[40, 40], [40], [40, 10]]);
  });

  it('칸 번호는 묶음을 넘어 이어짐 — 무한 스크롤로 칸을 더 붙여도 앞 칸 소품은 그대로', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({
      statusDate: i < 6 ? '2026-01-01' : '2025-01-01',
      width: 45,
    }));
    const m = { width: 100, gap: 2, bookendWidth: 10, propWidth: 20 };
    const props = { bookend: true, plant: true, lamp: true };
    const rows = shelfRows(libraryGroups(items, true), (i) => i, m, props);
    const shelves = rows.filter((r) => r.kind === 'shelf');
    expect(shelves.map((r) => (r.kind === 'shelf' ? r.prop : null))).toEqual(
      shelves.map((_, i) => shelfPropFor(i, props)),
    );
    // 소품 + 책 + 북엔드가 폭을 넘지 않음
    for (const r of shelves) {
      if (r.kind !== 'shelf') continue;
      const books = r.books.reduce((s, x, k) => s + x.width + (k ? m.gap : 0), 0);
      const extra = (r.prop ? m.propWidth + m.gap : 0) + (r.bookend ? m.bookendWidth + m.gap : 0);
      if (r.books.length > 1) expect(books + extra).toBeLessThanOrEqual(m.width);
    }
    // 같은 입력 → 같은 결과
    expect(shelfRows(libraryGroups(items, true), (i) => i, m, props)).toEqual(rows);
  });

  it('소품 폭을 안 주면(미리보기 · 이전 호출) 소품 없음', () => {
    const items = Array.from({ length: 6 }, () => ({ statusDate: null, width: 45 }));
    const rows = shelfRows(
      libraryGroups(items, false),
      (i) => i,
      {
        width: 100,
        gap: 2,
        bookendWidth: 10,
      },
      { bookend: true, plant: true, lamp: true },
    );
    expect(rows.every((r) => r.kind !== 'shelf' || r.prop === null)).toBe(true);
  });
});
