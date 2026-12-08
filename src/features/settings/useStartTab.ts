import { router, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { DEFAULT_SETTINGS, startTabRedirect } from '@/domain/settings';
import { initialNotificationUrl } from '@/lib/notifications';
import { isWeb } from '@/lib/responsive';
import { loadSettings } from '@/queries/settings';

/** 설정을 이만큼 기다려도 못 받으면 홈으로 시작 (스플래시가 오래 남지 않게) */
const WAIT_MS = 1500;

/**
 * 18 '앱 시작 화면' — 앱을 새로 열 때 한 번, 고른 탭으로 (iOS · Android).
 * 딥링크로 다른 화면이 열렸거나 알림을 눌러 열었으면 그쪽이 먼저. 로그인 전에 열었으면 적용하지 않음.
 * 웹은 주소가 곧 화면이라 적용하지 않음. 정해질 때까지 false → 그동안 스플래시 유지.
 */
export function useStartTab(userId: string | undefined, sessionLoading: boolean): boolean {
  const pathname = usePathname();
  const openedPath = useRef(pathname);
  const decided = useRef(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (decided.current || sessionLoading) return;
    if (isWeb || !userId) {
      decided.current = true; // 로그인 전에 열었으면 적용하지 않음 (아래 반환값이 바로 true)
      return;
    }
    decided.current = true;
    let done = false;
    const finish = (href: string | null) => {
      if (done) return;
      done = true;
      if (href) router.replace(href as never);
      setReady(true);
    };
    // 정리 함수에서 지우지 않음 — 받기가 늦어져도 스플래시는 반드시 걷히게
    setTimeout(() => finish(null), WAIT_MS);
    const path = openedPath.current;
    void Promise.all([loadSettings().catch(() => DEFAULT_SETTINGS), initialNotificationUrl()]).then(
      ([s, url]) => finish(startTabRedirect(s.startTab, path, !!url)),
    );
  }, [sessionLoading, userId]);

  return isWeb || ready || (!sessionLoading && !userId);
}
