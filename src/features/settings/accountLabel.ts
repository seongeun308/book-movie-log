import type { Session } from '@/queries/auth';

const PROVIDER_LABEL: Record<string, string> = {
  apple: 'Apple',
  google: 'Google',
  kakao: '카카오',
};

/** "Google · me@example.com" */
export function accountLabel(session: Session | null): string {
  const user = session?.user;
  const raw = user?.app_metadata.provider ?? '';
  const provider = PROVIDER_LABEL[raw] ?? raw;
  return [provider, user?.email].filter(Boolean).join(' · ') || '알 수 없음';
}
