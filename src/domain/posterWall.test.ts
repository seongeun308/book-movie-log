import { describe, expect, it } from 'vitest';

import {
  cellWidth,
  frameSize,
  popoverLeft,
  posterLook,
  sortWall,
  takeWall,
  WALL_PAGE,
  wallColumns,
  wallCountLabel,
  wallItems,
  wallRows,
  zoomColumns,
} from './posterWall';
import type { RecordStatus } from './types';

type M = {
  workId: string;
  title: string;
  creators: string[];
  releaseDate: string | null;
  statusDate: string | null;
  rating: number | null;
  status: RecordStatus;
  roundCount: number;
};

const movie = (workId: string, over: Partial<M> = {}): M => ({
  workId,
  title: workId,
  creators: [],
  releaseDate: null,
  statusDate: null,
  rating: null,
  status: 'done',
  roundCount: 1,
  ...over,
});

const ids = (xs: readonly { workId: string }[]) => xs.map((x) => x.workId);

describe('정렬', () => {
  const a = movie('a', {
    title: '가',
    creators: ['봉준호'],
    releaseDate: '2019-05-30',
    statusDate: '2026-03-01',
    rating: 4,
  });
  const b = movie('b', {
    title: '나',
    creators: ['박찬욱'],
    releaseDate: '2003-11-21',
    statusDate: '2025-07-10',
    rating: 5,
  });
  const c = movie('c', { title: '다' }); // 날짜·감독·평점 없음
  const items = [c, b, a];

  it('관람일순 — 최근 먼저, 날짜 없는 작품은 맨 뒤', () => {
    expect(ids(sortWall(items, 'date'))).toEqual(['a', 'b', 'c']);
  });
  it('제목순 · 감독순(가나다, 없으면 뒤)', () => {
    expect(ids(sortWall(items, 'title'))).toEqual(['a', 'b', 'c']);
    expect(ids(sortWall(items, 'director'))).toEqual(['b', 'a', 'c']);
  });
  it('개봉순 · 평점순 — 최근·높은 먼저, 없으면 뒤', () => {
    expect(ids(sortWall(items, 'release'))).toEqual(['a', 'b', 'c']);
    expect(ids(sortWall(items, 'rating'))).toEqual(['b', 'a', 'c']);
  });
  it('같으면 제목순, 원본은 그대로', () => {
    const x = movie('x', { title: '하', rating: 3 });
    const y = movie('y', { title: '가', rating: 3 });
    const src = [x, y];
    expect(ids(sortWall(src, 'rating'))).toEqual(['y', 'x']);
    expect(ids(src)).toEqual(['x', 'y']);
  });
});

describe('볼 예정', () => {
  const items = [
    movie('a'),
    movie('p', { status: 'planned' }),
    movie('w', { status: 'in_progress' }),
  ];

  it('끄면 볼 예정만 빠짐', () => {
    expect(ids(wallItems(items, true))).toEqual(['a', 'p', 'w']);
    expect(ids(wallItems(items, false))).toEqual(['a', 'w']);
  });

  it('반투명 + 스티커, 두 번 이상이면 회차 배지', () => {
    expect(posterLook({ status: 'planned', roundCount: 1 })).toEqual({
      planned: true,
      badge: null,
    });
    expect(posterLook({ status: 'done', roundCount: 3 })).toEqual({
      planned: false,
      badge: '3회차',
    });
  });
});

describe('열 · 핀치 줌', () => {
  it('웹 — 1120px 본문에서 6열, 좁으면 줄되 2열 이상, 최대 8열', () => {
    expect(wallColumns(1120)).toBe(6);
    expect(wallColumns(700)).toBe(4);
    expect(wallColumns(327)).toBe(2);
    expect(wallColumns(0)).toBe(1);
    expect(wallColumns(3000)).toBe(8);
  });

  it('벌리면 열이 줄고(크게) 오므리면 늘어남, 2~4열 안에서 한 단계씩', () => {
    expect(zoomColumns(3, 1.5)).toBe(2);
    expect(zoomColumns(3, 0.6)).toBe(4);
    expect(zoomColumns(2, 2)).toBe(2);
    expect(zoomColumns(4, 0.3)).toBe(4);
    expect(zoomColumns(3, 1.1)).toBe(3);
    expect(zoomColumns(3, 0.9)).toBe(3);
  });

  it('단계에 없는 열 수는 가장 가까운 단계에서', () => {
    expect(zoomColumns(6, 1)).toBe(4);
    expect(zoomColumns(1, 0.5)).toBe(3);
  });

  it('칸 폭은 간격을 빼고 나눔', () => {
    expect(cellWidth(358, 3, 16)).toBe(108);
    expect(cellWidth(1120, 6, 28)).toBe(163);
  });

  it('흰 액자 — 테두리 6%(최소 4px), 안에 2:3 포스터', () => {
    expect(frameSize(108)).toEqual({
      width: 108,
      border: 6,
      posterWidth: 96,
      posterHeight: 142,
      height: 154,
    });
    expect(frameSize(40).border).toBe(4);
  });
});

describe('줄 · 무한 스크롤', () => {
  const items = [
    ...Array.from({ length: 5 }, (_, i) => movie(`a${i}`, { statusDate: '2026-05-01' })),
    ...Array.from({ length: 4 }, (_, i) => movie(`b${i}`, { statusDate: '2025-05-01' })),
    movie('n'),
  ];

  it('관람일순이면 연도 명패(날짜 없음 포함), 열 수만큼 칸', () => {
    const rows = wallRows(items, 'date', 3);
    expect(rows.map((r) => (r.kind === 'head' ? r.label : r.items.length))).toEqual([
      '2026년',
      3,
      2,
      '2025년',
      3,
      1,
      '날짜 없음',
      1,
    ]);
  });

  it('다른 정렬은 명패 없이', () => {
    const rows = wallRows(items, 'title', 3);
    expect(rows.every((r) => r.kind === 'cells')).toBe(true);
    expect(rows).toHaveLength(4);
  });

  it('n편까지 줄 단위로, 끝에 명패만 남기지 않음', () => {
    const rows = wallRows(items, 'date', 3);
    const first = takeWall(rows, 5);
    expect(first.shown).toBe(5);
    expect(first.done).toBe(false);
    expect(first.rows[first.rows.length - 1].kind).toBe('cells');

    const part = takeWall(rows, 4);
    expect(part.shown).toBe(5); // 넘긴 줄은 끝까지

    const all = takeWall(rows, 100);
    expect(all.shown).toBe(10);
    expect(all.done).toBe(true);
  });

  it('18편씩 — 3열·6열 모두 줄이 맞음', () => {
    const many = Array.from({ length: 48 }, (_, i) => movie(`m${i}`));
    for (const cols of [3, 6]) {
      const t = takeWall(wallRows(many, 'title', cols), WALL_PAGE);
      expect(t.shown).toBe(18);
    }
  });

  it('끝 문구', () => {
    expect(wallCountLabel(18, 48)).toBe('48편 중 18편');
    expect(wallCountLabel(48, 48)).toBe('48편');
  });
});

describe('W4 요약 카드 위치', () => {
  it('오른쪽에 자리가 있으면 오른쪽, 없으면 왼쪽, 둘 다 없으면 폭 안으로', () => {
    expect(popoverLeft(0, 160, 28, 300, 1120)).toBe(174);
    expect(popoverLeft(5, 160, 28, 300, 1120)).toBe(626);
    expect(popoverLeft(0, 160, 28, 300, 400)).toBe(0);
  });
});
