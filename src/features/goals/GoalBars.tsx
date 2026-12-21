import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { GOAL_LABEL, paceHint, progressLabel, type GoalProgress } from '@/domain/goal';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/**
 * 올해 목표 진행 막대 한 줄 — 책 · 영화 색, "21 / 30권".
 * showPace: W7 "남은 기간에 필요한 양" 한 줄 더
 */
export function GoalBar({
  item,
  today,
  year,
  showPace,
  thick,
}: {
  item: GoalProgress;
  today: string;
  year: number;
  showPace?: boolean;
  thick?: boolean;
}) {
  const { colors } = useTheme();
  const color = item.type === 'movie' ? colors.movie : colors.book;
  const label = progressLabel(item);
  const pace = showPace ? paceHint(item, today, year) : null;
  const percent = Math.round(item.ratio * 100);
  return (
    <View
      style={styles.row}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${GOAL_LABEL[item.type]} 목표 ${label}`}
      accessibilityValue={item.target ? { min: 0, max: 100, now: percent } : undefined}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Text variant="caption" color="textSecondary" style={styles.flex}>
          {GOAL_LABEL[item.type]}
        </Text>
        <Text variant={thick ? 'bodyMedium' : 'caption'}>{label}</Text>
      </View>
      <View
        style={[
          styles.track,
          thick && styles.thick,
          { backgroundColor: item.target ? colors.surface : 'transparent' },
          !item.target && { borderColor: colors.border, borderWidth: 1, borderStyle: 'dashed' },
        ]}>
        {item.target ? (
          <View style={[styles.fill, { width: `${percent}%`, backgroundColor: color }]} />
        ) : null}
      </View>
      {pace ? (
        <Text variant="caption" color={item.achieved ? 'text' : 'textSecondary'}>
          {pace}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.xs },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  flex: { flex: 1 },
  track: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  thick: { height: 10, borderRadius: radius.pill },
  fill: { height: '100%', borderRadius: radius.pill },
});
