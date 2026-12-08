import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FullWindowOverlay } from 'react-native-screens';

import { SymbolView } from '@/components/Symbol';
import { showSaveError } from '@/lib/saveError';
import {
  offlineBannerText,
  offlineSupported,
  reconnectToastText,
  useSyncState,
  useWorkPending,
} from '@/queries/sync';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

/**
 * 26 오프라인 — 상단 고정 배너. 탭 첫 화면(Screen) 맨 위에 붙음.
 * "기록은 기기에 저장되고 연결되면 자동 업로드" + 대기 건수. 연결되어 있으면 그리지 않음.
 */
export function OfflineBanner() {
  const { colors } = useTheme();
  const state = useSyncState();
  const text = offlineSupported ? offlineBannerText(state) : null;
  if (!text) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <SymbolView name="icloud.slash" tintColor={colors.textSecondary} size={16} />
      <Text variant="caption" color="textSecondary" style={styles.bannerText}>
        {text}
      </Text>
    </View>
  );
}

/**
 * 26 항목 배지 — 이 작품에 올리지 못한 변경이 있으면 "동기화 대기", 오프라인인데 다 올라가 있으면 "저장됨".
 * 연결되어 있고 대기도 없으면 그리지 않음
 */
export function SyncBadge({ workId }: { workId: string }) {
  const { colors } = useTheme();
  const state = useSyncState();
  const pending = useWorkPending(workId);
  if (!offlineSupported || (!pending && state.online)) return null;
  return (
    <View
      accessibilityLabel={pending ? '동기화 대기' : '저장됨'}
      style={[
        styles.badge,
        {
          borderColor: pending ? colors.borderStrong : colors.border,
          backgroundColor: colors.card,
        },
      ]}>
      <SymbolView
        name={pending ? 'arrow.triangle.2.circlepath' : 'checkmark'}
        tintColor={colors.textSecondary}
        size={10}
      />
      <Text variant="small" color="textSecondary">
        {pending ? '동기화 대기' : '저장됨'}
      </Text>
    </View>
  );
}

const TOAST_MS = 3000;

/**
 * 26 다시 연결되면 하단 토스트 "N건 동기화 중". 서버가 거절해 되돌린 변경이 있으면 27 저장 실패 알림.
 * 앱 루트에 하나만 둠
 */
export function SyncToast() {
  const state = useSyncState();
  const wasOnline = useRef(state.online);
  const rejected = useRef(state.rejected);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);

  useEffect(() => {
    const text = reconnectToastText(wasOnline.current, state);
    wasOnline.current = state.online;
    if (text) setToast({ id: Date.now(), text });
  }, [state]);

  useEffect(() => {
    if (state.rejected > rejected.current) {
      showSaveError(
        {
          code: 'bad_request',
          message: '다른 기기에서 바뀐 내용과 맞지 않아 일부 변경을 서버 기록으로 되돌렸어요.',
        },
        { what: '동기화' },
      );
    }
    rejected.current = state.rejected;
  }, [state.rejected]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  if (!offlineSupported || !toast) return null;
  return (
    <Overlay>
      <ToastView key={toast.id} text={toast.text} />
    </Overlay>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  if (Platform.OS === 'ios') return <FullWindowOverlay>{children}</FullWindowOverlay>;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {children}
    </View>
  );
}

function ToastView({ text }: { text: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View pointerEvents="none" style={[styles.toastWrap, { paddingBottom: insets.bottom + 64 }]}>
      <Animated.View
        entering={FadeInDown}
        exiting={FadeOutDown}
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={[styles.toast, { backgroundColor: colors.primary }]}>
        <SymbolView name="arrow.triangle.2.circlepath" tintColor={colors.onPrimary} size={14} />
        <Text variant="caption" style={{ color: colors.onPrimary }}>
          {text}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.card,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  bannerText: { flex: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xxs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm - 2,
    paddingVertical: 1,
  },
  toastWrap: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
