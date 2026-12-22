import { router } from 'expo-router';
import { useEffect, type ComponentType, type ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  FadeIn,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { isDialogOpen } from '@/lib/webDialog';
import { useMarkModalOpen } from '@/lib/webModal';
import { duration, easing, enterOffset } from '@/theme/motion';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const DEFAULT_WIDTH = 520;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const backdropEntering = FadeIn.duration(duration.slow).easing(easing.out);

/**
 * 카드 등장 — 살짝 떠오르며 (동작 줄이기면 페이드만).
 * entering(FadeInDown.withInitialValues)은 쓰지 않음: Reanimated 웹이 끝난 뒤 카드 위치 · 크기를 px 로 굳혀서
 * 창 크기를 바꾸거나 휴대폰을 돌리면 카드가 어긋나고 잘림.
 */
function useCardEnter() {
  const reduced = useReducedMotion();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      withTiming(1, {
        duration: duration.slow,
        easing: easing.out,
        reduceMotion: ReduceMotion.Never,
      }),
    );
  }, [progress]);
  return useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: reduced ? 0 : (1 - progress.get()) * enterOffset }],
  }));
}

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
  onClose = closeModal,
}: {
  children: ReactNode;
  width?: number;
  label?: string;
  /** 기본은 라우트 닫기(뒤로) — 라우트가 아닌 곳(컴포넌트 갤러리)에서 띄울 때만 넘김 */
  onClose?: () => void;
}) {
  const { colors, scheme } = useTheme();
  const cardEnter = useCardEnter();
  useMarkModalOpen();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 한글 조합 중 Esc 는 조합 취소, 대화상자가 떠 있으면 대화상자가 먼저 닫힘
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || isDialogOpen()) return;
      onClose();
    };
    // 캡처 단계 — react-native-web TextInput 이 keydown 전파를 막아서 입력 칸 안에서도 받으려면 필요
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return (
    <View style={styles.root}>
      <AnimatedPressable
        entering={backdropEntering}
        accessibilityLabel="닫기"
        onPress={onClose}
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
      />
      <Animated.View
        role="dialog"
        aria-modal
        aria-label={label}
        style={[
          styles.card,
          { maxWidth: width, backgroundColor: colors.card },
          scheme === 'dark'
            ? { borderWidth: 1, borderColor: colors.border }
            : (styles.shadow as ViewStyle),
          cardEnter,
        ]}>
        {children}
      </Animated.View>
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
