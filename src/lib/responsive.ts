import { Platform, useWindowDimensions, type PressableStateCallbackType } from 'react-native';

/** 웹 배치 기준 (SCREENS §5) */
export const WEB_BREAKPOINT = 768;
export const CONTENT_MAX_WIDTH = 1120;

export const isWeb = Platform.OS === 'web';

/** react-native-web Pressable 은 hovered·focused 도 넘겨주지만 RN 타입에는 없음 */
export type WebPressState = PressableStateCallbackType & { hovered?: boolean; focused?: boolean };

/** 웹이면서 데스크톱 폭 — 상단 메뉴 한 줄·가운데 모달 등 넓은 배치를 쓸 때 */
export function useIsWideWeb(): boolean {
  const { width } = useWindowDimensions();
  return isWeb && width >= WEB_BREAKPOINT;
}
