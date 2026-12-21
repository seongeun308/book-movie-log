import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { usePressScale } from '@/components/motion/usePressScale';
import { SymbolView } from '@/components/Symbol';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/**
 * 화면 오른쪽 아래 고정 + 버튼. 기본은 03 검색, 04-2 에서는 문장 카드 추가.
 * 네이티브 SafeAreaView 가 놓인 자리의 인셋(iOS 떠 있는 탭 바 포함)을 재서 탭 바 위로 올림.
 */
export function AddButton({
  label = '기록 추가',
  onPress,
}: {
  label?: string;
  onPress?: () => void;
} = {}) {
  const { colors } = useTheme();
  const press = usePressScale();
  // 웹은 상단 메뉴에 "+ 기록 추가"가 있어 기본 + 버튼은 띄우지 않음
  if (Platform.OS === 'web' && !onPress) return null;
  return (
    <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View pointerEvents="box-none" style={styles.anchor}>
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress ?? (() => router.push('/search'))}
          onPressIn={press.onPressIn}
          onPressOut={press.onPressOut}
          style={[styles.fab, { backgroundColor: colors.primary }, press.style]}>
          <SymbolView
            name={{ ios: 'plus', android: 'add', web: 'add' }}
            tintColor={colors.onPrimary}
            size={24}
          />
        </AnimatedPressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  anchor: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: spacing.lg,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
