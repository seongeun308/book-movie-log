import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SymbolView } from '@/components/Symbol';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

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
  // 웹은 상단 메뉴에 "+ 기록 추가"가 있어 기본 + 버튼은 띄우지 않음
  if (Platform.OS === 'web' && !onPress) return null;
  return (
    <SafeAreaView edges={['bottom']} pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <View pointerEvents="box-none" style={styles.anchor}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          onPress={onPress ?? (() => router.push('/search'))}
          style={({ pressed }) => [
            styles.fab,
            { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 },
          ]}>
          <SymbolView
            name={{ ios: 'plus', android: 'add', web: 'add' }}
            tintColor={colors.onPrimary}
            size={24}
          />
        </Pressable>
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
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
});
