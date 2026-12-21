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
  drift: 140000, // 랜딩 장면의 표지 줄이 한 바퀴 흐르는 시간 — 눈치채기 어려울 만큼 느리게
} as const;

/** 들어올 때 out, 나갈 때 in, 자리 이동은 inOut */
export const easing = {
  out: Easing.bezier(0.22, 1, 0.36, 1),
  in: Easing.bezier(0.55, 0, 1, 0.45),
  inOut: Easing.bezier(0.65, 0, 0.35, 1),
  /** 끝없이 같은 속도로 흐르는 것(drift)에만 */
  linear: Easing.linear,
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

/** 장면 연출(stage)에서 물건이 올라오는 거리(px) — 화면 단위라 enterOffset 보다 큼 */
export const stageOffset = 32;

/** 누를 때 줄어드는 비율 */
export const pressScale = 0.97;

/** 숫자가 굴러 바뀔 때(RollingNumber) 자릿수마다 늦게 출발하는 간격 — 왼쪽 자리부터 */
export const rollStep = 30;

/**
 * 문장이 단어 단위로 차오를 때(Read along). 단어마다 step 씩 늦게, 다만 전체가 span 안에 끝나게
 * 긴 문장은 간격을 줄임. 아직 안 읽힌 단어는 from 투명도로 흐리게 보임.
 */
export const readAlong = { step: 70, span: 1600, from: 0.18 } as const;

/** 웹 hover 로 작품(액자 · 책등 · 더미 · 문장 카드)이 떠오르는 거리(px) — 그림자 대신 미세한 이동 */
export const hoverLift = 3;

/** 마우스를 따라 기우는 미리보기(Parallax ticket) — 최대 각도(도)와 원근 거리(px) */
export const tilt = { max: 2.5, perspective: 900 } as const;

/** 별점처럼 고른 것 하나가 살짝 커졌다 돌아올 때의 최대 비율 */
export const pickScale = 1.15;
