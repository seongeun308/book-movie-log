import { router } from 'expo-router';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { isDialogOpen } from '@/lib/webDialog';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const DEFAULT_WIDTH = 520;

/** 모달 닫기 — 주소로 바로 들어와 뒤로 갈 곳이 없으면 홈으로 */
export function closeModal() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

/**
 * 웹: 시트 라우트를 화면 가운데 모달로 (기본 520px).
 * 라우트는 transparentModal 로 띄우고(_layout), 배경·카드·Esc 닫기를 여기서 그림.
 * 안의 내용 컴포넌트(StatusSheet 등)는 iOS 와 같은 것을 그대로 씀.
 */
export function withModalFrame<P extends object>(
  Component: ComponentType<P>,
  options: { width?: number; label?: string } = {},
): ComponentType<P> {
  function Framed(props: P) {
    return (
      <ModalFrame width={options.width} label={options.label}>
        <Component {...props} />
      </ModalFrame>
    );
  }
  Framed.displayName = `withModalFrame(${Component.displayName ?? Component.name ?? 'Screen'})`;
  return Framed;
}

export function ModalFrame({
  children,
  width = DEFAULT_WIDTH,
  label,
}: {
  children: ReactNode;
  width?: number;
  label?: string;
}) {
  const { colors, scheme } = useTheme();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 한글 조합 중 Esc 는 조합 취소, 대화상자가 떠 있으면 대화상자가 먼저 닫힘
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isDialogOpen()) return;
      closeModal();
    };
    // 캡처 단계 — react-native-web TextInput 이 keydown 전파를 막아서 입력 칸 안에서도 받으려면 필요
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <View style={styles.root}>
      <Pressable
        accessibilityLabel="닫기"
        onPress={closeModal}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
      />
      <View
        role="dialog"
        aria-modal
        aria-label={label}
        style={[
          styles.card,
          { maxWidth: width, backgroundColor: colors.card },
          scheme === 'dark'
            ? { borderWidth: 1, borderColor: colors.border }
            : (styles.shadow as ViewStyle),
        ]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    // 스택 화면 틀(최대 폭 등)과 상관없이 창 전체를 덮음
    position: 'fixed' as 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxHeight: '100%',
    borderRadius: radius.sheet,
    overflow: 'hidden',
  },
  shadow: {
    boxShadow: '0 12px 40px rgba(0,0,0,0.18)',
  } as ViewStyle,
});
