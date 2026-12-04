export type AuthProvider = 'apple' | 'google' | 'kakao';

/** 사용자가 로그인 창을 닫은 경우 — 화면에서는 조용히 무시 */
export class AuthCancelledError extends Error {
  constructor() {
    super('로그인을 취소했습니다.');
    this.name = 'AuthCancelledError';
  }
}
