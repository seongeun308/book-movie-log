/** 숫자만 남겨 양의 정수로 (없거나 0이면 null) — 15 · W20 연도·쪽수·러닝타임 */
export const toPositiveInt = (s: string) => {
  const n = Number(s.replace(/[^\d]/g, ''));
  return Number.isFinite(n) && n > 0 ? n : null;
};
