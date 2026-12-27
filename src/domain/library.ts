/**
 * 웹 서재 W4 · W5 (MVP 단순 그리드) — 연도 구분 머리와 가상 목록 행.
 * 연도는 작품 한 칸의 날짜(최신 회차의 현재 상태 날짜, 08 리스트 날짜와 같음) 기준.
 */
import type { IsoDate } from './types';

type Dated = { statusDate: IsoDate | null };

export type LibraryGroup<T> = {
  /** 'YYYY' · 날짜 없음은 'none' · 묶지 않으면 'all' */
  key: string;
  /** "2026년" · "날짜 없음" · '' */
  label: string;
  items: T[];
};

/**
 * 이미 정렬된 목록을 순서대로 연도별로 묶음 (날짜순일 때). 같은 해가 떨어져 있으면 따로 묶임.
 * byYear 가 false 면 머리 없는 한 묶음.
 */
export function libraryGroups<T extends Dated>(
  items: readonly T[],
  byYear: boolean,
): LibraryGroup<T>[] {
  if (!byYear) return items.length ? [{ key: 'all', label: '', items: [...items] }] : [];
  const groups: LibraryGroup<T>[] = [];
  for (const it of items) {
    const key = it.statusDate ? it.statusDate.slice(0, 4) : 'none';
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(it);
    else groups.push({ key, label: key === 'none' ? '날짜 없음' : `${key}년`, items: [it] });
  }
  return groups;
}

export type LibraryRow<T> =
  | { kind: 'head'; key: string; label: string; count: number }
  | { kind: 'cells'; key: string; items: T[] };

/** 가상 목록용 행 — 묶음마다 머리(라벨이 있을 때) + columns 칸씩 나눈 줄 */
export function libraryRows<T>(
  groups: readonly LibraryGroup<T>[],
  columns: number,
): LibraryRow<T>[] {
  const n = Math.max(1, Math.floor(columns));
  const rows: LibraryRow<T>[] = [];
  groups.forEach((g, gi) => {
    const id = `${g.key}:${gi}`;
    if (g.label) rows.push({ kind: 'head', key: `h:${id}`, label: g.label, count: g.items.length });
    for (let i = 0; i < g.items.length; i += n) {
      rows.push({ kind: 'cells', key: `r:${id}:${i}`, items: g.items.slice(i, i + n) });
    }
  });
  return rows;
}

/** 끝 개수("12편")를 보일 필요가 없는지 — 다 보였고 묶음이 하나면 머리("2026년 12편")와 같은 말 */
export function headingSaysAll(rows: readonly { kind: string }[], done: boolean): boolean {
  return done && rows.filter((r) => r.kind === 'head' || r.kind === 'plaque').length === 1;
}
