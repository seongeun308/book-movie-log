import type { QuoteTheme } from '@/domain/quote';

/**
 * 문장 카드 스타일 (PLANNING §4.9 "배경 색 · 폰트 몇 가지") — 앱 테마(라이트/다크)와 상관없이 고정.
 * 본문은 배경 대비 7:1 이상, 보조 글자는 4.5:1 이상.
 */
export type QuoteThemeColors = {
  background: string;
  text: string;
  sub: string;
  border: string;
  /** 본문 글꼴 — 세리프 기본, 밤은 굵은 세리프 */
  bold: boolean;
};

export const quoteThemeColors: Record<QuoteTheme, QuoteThemeColors> = {
  paper: { background: '#FFFFFF', text: '#1A1A1A', sub: '#5F5F5F', border: '#E6E7EA', bold: false },
  ivory: { background: '#F6EFE2', text: '#2E2418', sub: '#6B5A45', border: '#E7DCC8', bold: false },
  sage: { background: '#E5ECE3', text: '#1F2A1E', sub: '#4E5E4C', border: '#D3DDD0', bold: false },
  slate: { background: '#4A5A6E', text: '#FFFFFF', sub: '#DCE2EA', border: '#4A5A6E', bold: false },
  night: { background: '#17181C', text: '#F1EDE4', sub: '#B4B0A6', border: '#2A2B30', bold: true },
};
