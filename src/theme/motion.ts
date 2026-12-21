import { Easing } from 'react-native-reanimated';

/**
 * 모션 토큰 — "조용한 서재, 움직이는 건 작품뿐".
 * 화면 대부분은 움직이지 않고, 표지·포스터·숫자·문장과 누름 반응에만 쓴다.
 * 모든 Reanimated 애니메이션은 기본값(ReduceMotion.System)으로 기기의
 * '동작 줄이기'를 따른다. 움직임 대신 페이드만 보여줄 곳은 useReducedMotion 으로 나눈다.
 */

/** ms. 작은 요소 150~250, 화면 단위 연출(히어로·랜딩)만 stage */
export const duration = {
  fast: 150, // 누름·토글·선택 표시
  base: 200, // 목록 항목 등장, 모달 안 전환
  slow: 250, // 시트·모달 등장
  stage: 480, // 히어로·랜딩 같은 장면 연출 전용
} as const;

/** 들어올 때 out, 나갈 때 in, 자리 이동은 inOut */
export const easing = {
  out: Easing.bezier(0.22, 1, 0.36, 1),
  in: Easing.bezier(0.55, 0, 1, 0.45),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
} as const;

/** withSpring 설정. 튕김은 거의 없게 — 손맛만 */
export const spring = {
  /** 누름 반응: 빠르게 눌리고 바로 돌아옴 */
  press: { damping: 22, stiffness: 420, mass: 0.6 },
  /** 선택 표시·인디케이터가 자리를 옮길 때 */
  settle: { damping: 26, stiffness: 260, mass: 0.8 },
  /** 책등이 빠지는 것처럼 물건이 움직이는 느낌이 필요할 때만 */
  object: { damping: 16, stiffness: 180, mass: 1 },
} as const;

/** 목록이 차례로 들어올 때. max 개 이후는 같은 지연이라 긴 목록도 금방 끝남 */
export const stagger = { step: 40, max: 8 } as const;

/** 등장할 때 아래에서 올라오는 거리(px) */
export const enterOffset = 12;

/** 누를 때 줄어드는 비율 */
export const pressScale = 0.97;

/** 웹 hover 로 작품(액자 · 책등 · 더미)이 떠오르는 거리(px) — 그림자 대신 미세한 이동 */
export const hoverLift = 3;
