/**
 * 약관 · 처리방침 본문 구조 — 마크다운 대신 구조화 데이터로 두어 앱 · 웹이 같은 컴포넌트로 그림.
 * 글 안에서는 `**굵게**` 와 `{{운영자}}` 같은 자리 표시(src/lib/legal.ts)만 씀.
 */
export type LegalBlock =
  | { type: 'p'; text: string }
  /** 글머리표 목록 */
  | { type: 'list'; items: string[] }
  /** 번호 목록 (①②… 대신 1. 2. …) */
  | { type: 'ol'; items: string[] }
  /** 표 — 좁은 화면에서는 행마다 "머리: 값" 카드로 풀어 그림 */
  | { type: 'table'; head: string[]; rows: string[][] }
  /** 강조 상자 (요약 · 주의) */
  | { type: 'note'; text: string };

export type LegalSection = {
  /** 목차 · 링크용 (웹 #id) */
  id: string;
  heading: string;
  blocks: LegalBlock[];
};

export type LegalDocument = {
  title: string;
  /** 맨 위 요약 · 머리말 */
  intro: LegalBlock[];
  sections: LegalSection[];
};
