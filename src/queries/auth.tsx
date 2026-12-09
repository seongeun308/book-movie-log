import { useMutation, useQuery } from '@tanstack/react-query';
import { createContext, use, useEffect, useState, type ReactNode } from 'react';

import {
  canReauthenticateApple,
  getSession,
  isAppleSignInAvailable,
  signInWith,
  signInWithDevSample,
  signOut,
  subscribeSession,
  type AuthProvider,
  type Session,
} from '@/repositories/auth';

import { queryClient } from './client';
import { queryKeys } from './keys';

export {
  AuthCancelledError,
  devLogin,
  isDevSampleSignInAvailable,
  PendingChangesError,
  pendingBeforeSignOut,
  type AuthProvider,
  type Session,
} from '@/repositories/auth';

type SessionState = { session: Session | null; loading: boolean };

const SessionContext = createContext<SessionState>({ session: null, loading: true });

/** 앱 전체 세션 — 로그인·로그아웃·토큰 갱신을 구독해 라우트 가드에 알려 줌 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, loading: true });

  useEffect(() => {
    let alive = true;
    let userId: string | undefined;
    const apply = (session: Session | null) => {
      if (!alive) return;
      // 다른 사용자로 바뀌거나 로그아웃하면 이전 사용자의 캐시를 비움
      if (userId !== undefined && userId !== session?.user.id) queryClient.clear();
      userId = session?.user.id;
      setState({ session, loading: false });
    };
    getSession()
      .catch(() => null)
      .then(apply);
    const unsubscribe = subscribeSession(apply);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return <SessionContext value={state}>{children}</SessionContext>;
}

export function useSession(): SessionState {
  return use(SessionContext);
}

export function useSignIn() {
  return useMutation({ mutationFn: (provider: AuthProvider) => signInWith(provider) });
}

/** 개발용 이메일 로그인(로컬 샘플 · 원격 테스트 계정) — isDevSampleSignInAvailable 일 때만 버튼을 보여 줌 */
export function useDevSampleSignIn() {
  return useMutation({ mutationFn: signInWithDevSample });
}

export function useSignOut() {
  return useMutation({ mutationFn: (opts?: { confirmedLoss?: boolean }) => signOut(opts) });
}

export function useAppleSignInAvailable(): boolean {
  const { data } = useQuery({
    queryKey: [...queryKeys.session, 'apple-available'],
    queryFn: isAppleSignInAvailable,
    staleTime: Infinity,
  });
  return data ?? false;
}

/** 계정 삭제 전 Apple 재인증을 띄울 수 있는지 (iOS) — domain/accountDeletion */
export function useCanReauthApple(): boolean {
  const { data } = useQuery({
    queryKey: [...queryKeys.session, 'apple-reauth'],
    queryFn: canReauthenticateApple,
    staleTime: Infinity,
  });
  return data ?? false;
}
