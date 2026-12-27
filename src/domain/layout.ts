/**
 * auto-fill 그리드 열 수 (SCREENS §5) — CSS `repeat(auto-fill, minmax(min, 1fr))` 와 같은 규칙.
 * 폭을 아직 모르면(0) 1열. 최소 폭보다 좁아도 1열은 둠.
 */
export function gridColumns(
  width: number,
  minItemWidth: number,
  gap: number,
  maxColumns = Infinity,
): number {
  if (width <= 0 || minItemWidth <= 0) return 1;
  const fit = Math.floor((width + gap) / (minItemWidth + gap));
  return Math.max(1, Math.min(fit, maxColumns));
}

/** 위에서 아래로 rows 개씩 채운 열들 — [1,2,3,4], 3 → [[1,2,3],[4]] */
export function columnChunks<T>(items: readonly T[], rows: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += rows) out.push(items.slice(i, i + rows));
  return out;
}

// ───────────────────────── 옆으로 넘기는 줄 (components/Rail) ─────────────────────────

/** 앞 · 뒤에 더 있는지 — 소수점 오차 1px 은 끝으로 봄 */
export function railEdges(x: number, view: number, content: number) {
  return { prev: x > 1, next: view > 0 && x + view < content - 1 };
}

/**
 * 버튼을 눌렀을 때 옮겨 갈 자리 — 온전히 보이는 칸 수만큼(적어도 한 칸), 칸 시작에 맞춰, 끝을 넘지 않게.
 * stride 는 칸 폭 + 간격, view 는 칸이 놓이는 폭.
 */
export function railTarget(r: {
  x: number;
  view: number;
  max: number;
  stride: number;
  gap: number;
  dir: 1 | -1;
}): number {
  const step = Math.max(1, Math.floor((r.view + r.gap + 0.5) / r.stride));
  // 끝까지 밀려 칸 중간에 걸쳐 있으면, 앞으로 갈 때 걸친 칸부터 온전히 보이게
  const at = r.x / r.stride;
  const from = r.dir > 0 ? Math.floor(at + 0.01) : Math.ceil(at - 0.01);
  return Math.min(Math.max(0, r.max), Math.max(0, (from + step * r.dir) * r.stride));
}
