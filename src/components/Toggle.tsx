import { Switch, type SwitchProps } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

type Props = Omit<SwitchProps, 'trackColor' | 'thumbColor' | 'ios_backgroundColor'>;

/**
 * 켜고 끄는 스위치 — 색은 앱 것만: 켜짐 colors.movie, 꺼짐 borderStrong, 손잡이 흰색.
 * Switch 를 그대로 쓰면 웹(react-native-web)은 청록 기본색(#009688)이 나와 브랜드 밖 색이 됨.
 */
export function Toggle(props: Props) {
  const { colors } = useTheme();
  // activeThumbColor 는 react-native-web 전용 prop(RN 타입에 없음) — 켜졌을 때 손잡이 색
  const web = { activeThumbColor: colors.onOverlay } as object;
  return (
    <Switch
      trackColor={{ false: colors.borderStrong, true: colors.movie }}
      thumbColor={colors.onOverlay}
      ios_backgroundColor={colors.borderStrong}
      {...web}
      {...props}
    />
  );
}
