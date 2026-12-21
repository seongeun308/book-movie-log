import { useEffect, useMemo, useState } from 'react';

/** 처음 화면에 그려지는 줄 수 — 이 안의 줄만 등장 연출 (목록의 initialNumToRender 이하) */
const FIRST_ROWS = 6;

export type RevealPlan = {
  /** 이 줄의 등장 시작 차례 — 처음 묶음이고 아직 한 번도 안 그린 줄만, 아니면 undefined */
  orderOf: (key: string, rowIndex: number) => number | undefined;
  /** 줄이 화면에 붙은 뒤 기록 — 가상화로 떼었다 다시 붙여도 연출하지 않게 */
  markSeen: (key: string) => void;
};

/**
 * 서재 목록(포스터 벽 · 책장 · 쌓아보기)의 "처음 묶음만 등장" 규칙.
 * - 목록이 처음 열릴 때 보이는 줄(FIRST_ROWS)만 차례로 올라오며 나타남 — 긴 복도를 걸어 들어가듯 위에서 아래로
 * - 스크롤로 떼었다 다시 붙는 줄, 무한 스크롤로 더 불러온 줄은 연출 없이 그대로
 * - resetKey(정렬 · 필터 · 배치)가 바뀌어 목록을 새로 그릴 때만 다시 처음 묶음 연출
 * 줄 안에서는 <RevealSeen> 으로 기록하고, 칸마다 <Reveal index={order + 칸 순서} animate={order !== undefined}> 로 감싼다.
 */
export function useFirstReveal(resetKey: string): RevealPlan {
  // 그린 줄 key — 렌더에서는 읽기만, 기록은 줄이 화면에 붙은 뒤(effect)
  const [seen, setSeen] = useState(() => ({ key: resetKey, keys: new Set<string>() }));
  if (seen.key !== resetKey) setSeen({ key: resetKey, keys: new Set<string>() });
  const keys = seen.keys;
  return useMemo(
    () => ({
      orderOf: (key, rowIndex) => (rowIndex < FIRST_ROWS && !keys.has(key) ? rowIndex : undefined),
      markSeen: (key) => {
        keys.add(key);
      },
    }),
    [keys],
  );
}

/** 줄 안에 두는 빈 표시 — 처음 붙은 뒤 seen 에 기록 */
export function RevealSeen({ plan, id }: { plan: RevealPlan; id: string }) {
  const { markSeen } = plan;
  useEffect(() => {
    markSeen(id);
  }, [markSeen, id]);
  return null;
}
