import type { ViewStyle } from 'react-native';

import type { Palette } from './tokens';

/**
 * 버튼 모양 — 회색(surface) 상자로 채우지 않음. 채운 버튼은 화면의 주 동작(primary)뿐이고 나머지는 선이나 글자로 구분.
 * surface 는 입력 칸 · 안내 상자 · 목록 줄의 마우스 올림에만 씀.
 */

/** 보조 버튼 — 흰 바탕에 얇은 선. 마우스를 올리거나 누르면 선이 진해짐 */
export const outlineButton = (colors: Palette, active = false): ViewStyle => ({
  backgroundColor: colors.card,
  borderWidth: 1,
  borderColor: active ? colors.borderStrong : colors.border,
});

/** 글자 · 아이콘만 있는 버튼(닫기, 이전/다음) — 마우스를 올리거나 누르면 옅어짐 */
export const plainButton = (active = false): ViewStyle => ({ opacity: active ? 0.55 : 1 });
