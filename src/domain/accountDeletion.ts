/**
 * 18 · W8 계정 삭제 — 로그인 연동 해지 단계 (서버 delete-account/unlink.ts 와 짝).
 * - Apple: 서버가 토큰을 해지하려면 Apple 재인증으로 받은 1회용 코드가 필요 → iOS 앱은 마지막 확인 뒤 Apple 재인증.
 *   웹 · Android 는 Apple 재인증을 띄울 수 없어 코드 없이 삭제를 진행하고, 사용자가 Apple ID 설정에서 끊도록 안내.
 * - 카카오: 서버가 어드민 키로 연결을 끊음 (사용자 단계 없음)
 * - Google: 해지 의무 없음 · 서버에 Google 토큰이 없음 → 하지 않음
 */

type IdentityLike = { provider?: string | null };

/** 이 계정에 연결된 로그인 수단 (중복 없이) */
export function linkedProviders(
  identities: readonly IdentityLike[] | null | undefined,
  fallback?: string | null,
): string[] {
  const list = (identities ?? []).map((i) => i.provider).filter((p): p is string => !!p);
  if (!list.length && fallback) list.push(fallback);
  return [...new Set(list)];
}

/** 삭제 직전에 Apple 재인증을 띄울지 */
export function needsAppleReauth(providers: readonly string[], canReauth: boolean): boolean {
  return canReauth && providers.includes('apple');
}

/** 확인 카드에 덧붙일 연동 해지 안내 (기존 항목은 그대로 두고 아래에 추가) */
export function unlinkNotes(providers: readonly string[], canReauthApple: boolean): string[] {
  const out: string[] = [];
  if (providers.includes('apple')) {
    out.push(
      canReauthApple
        ? "Apple ID 로 한 번 더 확인한 뒤 'Apple로 로그인' 연결도 끊어요."
        : "'Apple로 로그인' 연결은 iPhone 설정 › Apple 계정 › 'Apple로 로그인'에서 직접 끊을 수 있어요.",
    );
  }
  if (providers.includes('kakao')) out.push('카카오 계정과 이 앱의 연결도 끊어요.');
  return out;
}
