import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { progressLabel, type ReadingProgress } from '@/domain/progress';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/**
 * 책 진행률 막대 — "123 / 320쪽 · 38%". 쪽수를 모르면 막대 없이 "123쪽까지".
 * 02 지금 읽는 중 카드 · 04 내 기록 · 진행률 시트 미리보기
 */
export function ProgressBar({ progress, thick }: { progress: ReadingProgress; thick?: boolean }) {
  const { colors } = useTheme();
  const label = progressLabel(progress);
  return (
    <View
      style={styles.root}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`진행률 ${label}`}
      accessibilityValue={
        progress.percent !== null ? { min: 0, max: 100, now: progress.percent } : undefined
      }>
      {progress.ratio !== null ? (
        <View style={[styles.track, thick && styles.thick, { backgroundColor: colors.surface }]}>
          <View
            style={[
              styles.fill,
              { width: `${progress.ratio * 100}%`, backgroundColor: colors.book },
            ]}
          />
        </View>
      ) : null}
      <Text variant="small" color="textSecondary">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  track: { height: 4, borderRadius: radius.pill, overflow: 'hidden' },
  thick: { height: 8, borderRadius: radius.pill },
  fill: { height: '100%', borderRadius: radius.pill },
});
