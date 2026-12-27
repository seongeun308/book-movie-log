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

/**
 * 위에서 아래로 채우는 열들 (캘린더 아래 작품 목록).
 * 한 화면(fit 열 × rows 줄)에 다 들어가면 폭 전체에 고르게 — 5개 · 3열 → 2 · 2 · 1.
 * 4개는 2 · 1 · 1 로 비뚤어지지 않게 두 열에 2 · 2. 넘치면 rows 개씩 꽉 채우고 옆으로 이어짐.
 */
export function balancedColumns<T>(items: readonly T[], fit: number, rows: number): T[][] {
  const out: T[][] = [];
  if (items.length > fit * rows) {
    for (let i = 0; i < items.length; i += rows) out.push(items.slice(i, i + rows));
    return out;
  }
  const count = items.length === 4 ? Math.min(fit, 2) : Math.min(fit, items.length);
  let at = 0;
  for (let c = 0; c < count; c += 1) {
    const size = Math.ceil((items.length - at) / (count - c));
    out.push(items.slice(at, at + size));
    at += size;
  }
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

/**
 * 가운데 하나가 크고 양옆이 이어지는 슬라이드에 그릴 칸. pos 는 끝없이 늘거나 줄 수 있는 자리,
 * index 는 그 자리에 올 항목. 셋 이상이면 끝에서 처음으로 돌고, 둘 이하면 같은 것이 양옆에 보이지 않게 돌지 않음.
 */
export function carouselSlots(
  pos: number,
  count: number,
  reach = 2,
): { pos: number; index: number; offset: number }[] {
  const out: { pos: number; index: number; offset: number }[] = [];
  for (let offset = -reach; offset <= reach; offset++) {
    const p = pos + offset;
    if (count < 1 || (count < 3 && (p < 0 || p >= count))) continue;
    out.push({ pos: p, index: ((p % count) + count) % count, offset });
  }
  return out;
}
