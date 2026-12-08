/**
 * 이용약관 · 개인정보 처리방침에 들어가는 운영자 정보 — 이 파일 한 곳에서만 바꿈.
 * 본문(src/features/legal/documents/)은 `{{운영자}}` 같은 자리 표시를 쓰고, 화면이 그릴 때 아래 값으로 바꿔 넣음.
 *
 * ⚠️ 출시 전에 실제 값으로 바꿀 것. 자리 표시가 남아 있으면 화면 맨 위에 "초안" 띠가 보임.
 */
export const LEGAL = {
  /** 운영자(개인정보 보호책임자) 이름 — 개인 운영이라 운영자가 곧 보호책임자 */
  operator: '{{운영자}}',
  /** 문의 · 권리 행사 · 보호책임자 연락처 */
  contactEmail: '{{문의 이메일}}',
  /** 시행일 (YYYY-MM-DD) — 문서를 바꿀 때마다 새 날짜로 */
  effectiveDate: '{{시행일}}',
  /**
   * 웹 버전 호스팅 사업자. 배포 대상이 정해지면 채움 → 처리방침 "처리 위탁 · 국외 이전" 표에 한 줄이 생김.
   * null 이면 그 줄을 넣지 않음.
   */
  webHosting: null as null | { name: string; country: string; purpose: string },
} as const;

/** 본문에서 쓰는 자리 표시 → 값 */
export const LEGAL_PLACEHOLDERS: Record<string, string> = {
  운영자: LEGAL.operator,
  '문의 이메일': LEGAL.contactEmail,
  시행일: LEGAL.effectiveDate,
};

const TOKEN = /\{\{([^}]+)\}\}/g;

/** `{{운영자}}` 등을 LEGAL 값으로 바꿈. 모르는 자리 표시는 그대로 둠 */
export function fillLegal(text: string, values: Record<string, string> = LEGAL_PLACEHOLDERS) {
  return text.replace(TOKEN, (whole, key: string) => values[key.trim()] ?? whole);
}

/** 바꾼 뒤에도 `{{…}}` 가 남았는지 — 아직 운영자 정보를 채우지 않은 초안 */
export function hasUnfilled(text: string) {
  return /\{\{[^}]+\}\}/.test(text);
}
