import { useMemo, useState } from 'react';

import { DEFAULT_SHELF_PROPS, type ShelfProps } from '@/domain/decor';
import { libraryGroups } from '@/domain/library';
import {
  SHELF_PAGE,
  shelfRows,
  sortShelf,
  takeShelves,
  toShelfBook,
  type ShelfRow,
  type ShelfSort,
  type SpineScale,
} from '@/domain/shelf';
import type { WorkListItem } from '@/domain/workList';

import type { Book, ShelfDims } from './ShelfRowView';

/**
 * 책장 줄 계산 + 칸 단위 무한 스크롤 (11 · W5). 날짜순이면 연도 명패로 묶음.
 * 소품(북엔드 · 화분 · 조명)은 꾸미기 21 값대로 — 자리는 domain/shelf shelfRows.
 * 정렬·필터를 바꿀 때는 부르는 쪽이 reset() — 책등 색만 바뀐 새 목록에서는 보던 자리 유지.
 */
export function useShelf(
  items: readonly WorkListItem[],
  sort: ShelfSort,
  width: number,
  scale: SpineScale,
  dims: ShelfDims,
  props: ShelfProps = DEFAULT_SHELF_PROPS,
) {
  const rows = useMemo<ShelfRow<Book>[]>(() => {
    if (width <= 0) return [];
    const groups = libraryGroups(sortShelf(items, sort), sort === 'date');
    return shelfRows(
      groups,
      (it) => toShelfBook(it, scale),
      {
        width: width - dims.inset * 2,
        gap: dims.gap,
        bookendWidth: dims.bookendWidth,
        propWidth: dims.propWidth,
      },
      props,
    );
  }, [items, sort, width, scale, dims, props]);

  const [shelves, setShelves] = useState(SHELF_PAGE);

  const taken = useMemo(() => takeShelves(rows, shelves), [rows, shelves]);
  const more = () => {
    if (!taken.done) setShelves((n) => n + SHELF_PAGE);
  };
  const reset = () => setShelves(SHELF_PAGE);
  return { ...taken, total: items.length, more, reset };
}
