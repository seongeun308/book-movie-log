import { useMemo, useState } from 'react';

import {
  sortWall,
  takeWall,
  WALL_PAGE,
  wallItems,
  wallRows,
  type WallRow,
  type WallSort,
} from '@/domain/posterWall';
import type { WorkListItem } from '@/domain/workList';

/**
 * 포스터 벽 줄 계산 + 18편씩 무한 스크롤 (10 · W4). 관람일순이면 연도 명패로 묶음.
 * 정렬·필터·'볼 예정'을 바꿀 때는 부르는 쪽이 reset() — 상태만 바뀐 새 목록에서는 보던 자리 유지.
 */
export function useWall(
  items: readonly WorkListItem[],
  sort: WallSort,
  showPlanned: boolean,
  columns: number,
) {
  const shownItems = useMemo(() => wallItems(items, showPlanned), [items, showPlanned]);
  const rows = useMemo<WallRow<WorkListItem>[]>(
    () => wallRows(sortWall(shownItems, sort), sort, columns),
    [shownItems, sort, columns],
  );

  const [count, setCount] = useState(WALL_PAGE);
  const taken = useMemo(() => takeWall(rows, count), [rows, count]);
  const more = () => {
    if (!taken.done) setCount((n) => n + WALL_PAGE);
  };
  const reset = () => setCount(WALL_PAGE);
  return { ...taken, total: shownItems.length, more, reset };
}
