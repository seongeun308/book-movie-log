import { useEffect, useRef, useState } from 'react';
import { Platform, type HostInstance } from 'react-native';

/**
 * 요소가 화면에 처음 들어왔는지 — 차트가 "처음 보일 때 한 번" 그려지게.
 * 웹은 IntersectionObserver(react-native-web 의 View ref 는 DOM 요소), 앱·지원 안 하는 환경은 바로 true.
 * 한 번 true 가 되면 다시 false 가 되지 않음.
 */
export function useSeenOnce() {
  const ref = useRef<HostInstance>(null);
  const observable = Platform.OS === 'web' && typeof IntersectionObserver !== 'undefined';
  const [seen, setSeen] = useState(!observable);

  useEffect(() => {
    if (seen) return;
    const node = ref.current as unknown as Element | null;
    if (!node) {
      setSeen(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(node);
    return () => io.disconnect();
  }, [seen]);

  return { ref, seen };
}
