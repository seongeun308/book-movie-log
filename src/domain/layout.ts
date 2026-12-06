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
