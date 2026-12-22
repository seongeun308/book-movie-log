import type { ColorScheme } from './tokens';

/**
 * 이달의 색 — 웹 홈의 달 문구 · 굵은 선 · 달력 고른 날/오늘(colors.pick)에만 씀. 1월부터 차례로.
 * 제철 꽃 · 열매에서 고르되 책 초록 · 영화 청회색 · 오류 체리색과 헷갈리는 색은 피함.
 * 글자로도 쓰이므로 바탕과 4.5 이상 (monthColors.test).
 */
const MONTH_COLORS: readonly Record<ColorScheme, string>[] = [
  { light: '#553266', dark: '#BE9DD2' }, // 1월 짙은 자두
  { light: '#A8325A', dark: '#EE98AE' }, // 2월 동백
  { light: '#9C5A2E', dark: '#DDA880' }, // 3월 봄 흙
  { light: '#B92F7C', dark: '#F08FC4' }, // 4월 진달래
  { light: '#8E3F9E', dark: '#D79AE4' }, // 5월 모란
  { light: '#5A4FA8', dark: '#ABA3F0' }, // 6월 붓꽃
  { light: '#B8500F', dark: '#F5A06A' }, // 7월 능소화
  { light: '#836200', dark: '#D9BC5C' }, // 8월 해바라기
  { light: '#7F3A62', dark: '#D29ABB' }, // 9월 무화과
  { light: '#B04E08', dark: '#F0A562' }, // 10월 감
  { light: '#74492B', dark: '#CBA58A' }, // 11월 낙엽
  { light: '#8E2F3C', dark: '#E0929C' }, // 12월 팥
];

/** month 는 1~12 */
export function monthColor(month: number, scheme: ColorScheme): string {
  return MONTH_COLORS[(month - 1 + 12) % 12][scheme];
}
