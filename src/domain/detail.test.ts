import { describe, expect, it } from 'vitest';

import {
  basicInfoRows,
  countryName,
  isLongOverview,
  roundPeriod,
  defaultDateChoice,
  detailEdition,
  editionLine,
  formatDotDate,
  formatMonthDay,
  resolveDate,
  statusTimeline,
} from './detail';

const minumsa = { id: 'a', publisher: '민음사', publishedDate: '2009-01-20', editionLabel: null };
const recover = {
  id: 'b',
  publisher: '민음사',
  publishedDate: '2019-05-01',
  editionLabel: '리커버',
};

describe('editionLine', () => {
  it('회차마다 판본이 다르면 회차 순으로 이어 붙인다', () => {
    const rounds = [
      { round: 2, editionId: 'b' },
      { round: 1, editionId: 'a' },
      { round: 3, editionId: 'a' },
    ];
    expect(editionLine(rounds, [minumsa, recover])).toBe('민음사 2009 · 리커버 2019');
  });

  it('판본이 하나뿐이면 null', () => {
    expect(
      editionLine(
        [
          { round: 1, editionId: 'a' },
          { round: 2, editionId: 'a' },
        ],
        [minumsa],
      ),
    ).toBeNull();
  });

  it('판본 정보가 없는 회차(영화)는 건너뛴다', () => {
    expect(editionLine([{ round: 1, editionId: null }], [])).toBeNull();
  });
});

describe('detailEdition', () => {
  const plain = { id: 'a', coverUrl: null };
  const covered = { id: 'b', coverUrl: 'https://covers/b.jpg' };

  it('고른 회차가 있으면 그 회차의 판본 — 표지가 없어도 다른 판본으로 바꾸지 않는다', () => {
    expect(detailEdition({ editionId: 'a' }, [plain, covered])).toBe(plain);
    expect(detailEdition({ editionId: null }, [plain, covered])).toBeNull();
  });

  it('기록이 없으면 표지가 있는 첫 판본', () => {
    expect(detailEdition(undefined, [plain, covered])).toBe(covered);
  });

  it('기록도 표지도 없으면 첫 판본, 판본이 없으면(영화) null', () => {
    expect(detailEdition(null, [plain])).toBe(plain);
    expect(detailEdition(null, [])).toBeNull();
  });
});

describe('statusTimeline', () => {
  it('날짜가 있는 상태만 예정 → 진행 중 → 완료 순으로', () => {
    expect(
      statusTimeline('book', {
        plannedDate: null,
        startedDate: '2026-03-01',
        finishedDate: '2026-03-10',
      }),
    ).toEqual([
      { status: 'in_progress', label: '읽는 중', date: '2026-03-01' },
      { status: 'done', label: '읽음', date: '2026-03-10' },
    ]);
  });
});

describe('defaultDateChoice', () => {
  const record = { plannedDate: null, startedDate: '2026-03-01', finishedDate: null };

  it('고른 상태에 날짜가 있으면 그 날짜를 고른 상태로', () => {
    expect(defaultDateChoice(record, 'in_progress', '2026-03-05')).toEqual({
      choice: 'pick',
      date: '2026-03-01',
    });
  });

  it('설정이 "날짜 없음"이면 없는 날짜는 비워 둠, 있는 날짜는 그대로', () => {
    expect(defaultDateChoice(record, 'done', '2026-03-05', 'none')).toEqual({
      choice: 'none',
      date: '2026-03-05',
    });
    expect(defaultDateChoice(record, 'in_progress', '2026-03-05', 'none').choice).toBe('pick');
    expect(defaultDateChoice(null, 'done', '2026-03-05', 'none').choice).toBe('none');
  });

  it('없으면 오늘', () => {
    expect(defaultDateChoice(record, 'done', '2026-03-05')).toEqual({
      choice: 'today',
      date: '2026-03-05',
    });
  });

  it('기존 날짜가 오늘이면 "오늘"', () => {
    expect(defaultDateChoice(record, 'in_progress', '2026-03-01').choice).toBe('today');
  });
});

describe('formatters', () => {
  it('날짜 표기', () => {
    expect(formatDotDate('2026-12-01')).toBe('2026.12.01');
    expect(formatMonthDay('2026-12-01')).toBe('12월 1일');
  });

  it('resolveDate', () => {
    expect(resolveDate('today', '2026-01-01', '2026-02-02')).toBe('2026-02-02');
    expect(resolveDate('pick', '2026-01-01', '2026-02-02')).toBe('2026-01-01');
    expect(resolveDate('none', '2026-01-01', '2026-02-02')).toBeNull();
  });
});

describe('roundPeriod', () => {
  const r = (over: Partial<Parameters<typeof roundPeriod>[0]>) => ({
    status: 'done' as const,
    plannedDate: null,
    startedDate: null,
    finishedDate: null,
    ...over,
  });
  it('시작~완료, 같은 해면 뒤 연도 생략', () => {
    expect(roundPeriod(r({ startedDate: '2026-03-01', finishedDate: '2026-03-10' }))).toBe(
      '2026.03.01 ~ 03.10',
    );
    expect(roundPeriod(r({ startedDate: '2025-12-30', finishedDate: '2026-01-02' }))).toBe(
      '2025.12.30 ~ 2026.01.02',
    );
  });
  it('진행 중 · 날짜 하나 · 없음', () => {
    expect(roundPeriod(r({ status: 'in_progress', startedDate: '2026-03-01' }))).toBe(
      '2026.03.01 ~',
    );
    expect(roundPeriod(r({ finishedDate: '2026-03-10' }))).toBe('2026.03.10');
    expect(roundPeriod(r({ status: 'planned' }))).toBeNull();
  });
});

describe('basicInfoRows', () => {
  const movie = {
    type: 'movie' as const,
    title: '기생충',
    originalTitle: '기생충',
    releaseDate: '2019-05-30',
    runtime: 132,
    country: 'KR',
  };
  it('영화 — 원제가 제목과 같으면 뺌, 국가 코드는 한국어로', () => {
    expect(basicInfoRows(movie, null)).toEqual([
      { label: '개봉', value: '2019.05.30' },
      { label: '상영 시간', value: '132분' },
      { label: '국가', value: '한국' },
    ]);
  });
  it('책 — 판본 값을 쓰고, 출간일이 없으면 작품 날짜', () => {
    const book = {
      ...movie,
      type: 'book' as const,
      originalTitle: 'Demian',
      runtime: null,
      country: null,
    };
    expect(
      basicInfoRows(book, {
        publisher: '민음사',
        publishedDate: null,
        pageCount: 248,
        editionLabel: null,
        isbn13: '9788937460449',
      }),
    ).toEqual([
      { label: '원제', value: 'Demian' },
      { label: '출판사', value: '민음사' },
      { label: '출간일', value: '2019.05.30' },
      { label: '쪽수', value: '248쪽' },
      { label: 'ISBN', value: '9788937460449' },
    ]);
  });
});

describe('countryName', () => {
  it('모르는 코드·한국어 이름은 그대로', () => {
    expect(countryName('us')).toBe('미국');
    expect(countryName('한국')).toBe('한국');
    expect(countryName('ZZ')).toBe('ZZ');
    expect(countryName(null)).toBeNull();
  });
});

describe('isLongOverview', () => {
  it('160자 넘으면 접음', () => {
    expect(isLongOverview('가'.repeat(160))).toBe(false);
    expect(isLongOverview('가'.repeat(161))).toBe(true);
  });
});
