import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { today as todayIso } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useGoalProgress } from '@/queries/goals';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { GoalBar } from './GoalBars';
import { openGoals } from './openGoals';

/**
 * 17 MY 올해 목표 — 책 · 영화 진행 막대 + 수정. 목표가 없으면 "목표 정하기" 안내.
 * W7 은 MyWeb 에서 카드 2개(남은 기간 안내 포함)로 따로 그림
 */
export function GoalsCard() {
  const { colors } = useTheme();
  const today = todayIso();
  const year = Number(today.slice(0, 4));
  const { progress, loaded, hasGoal } = useGoalProgress(year);
  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <Text variant="caption" color="textSecondary" style={styles.flex}>
          {year}년 목표
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hasGoal ? '올해 목표 수정' : '올해 목표 정하기'}
          hitSlop={8}
          onPress={openGoals}
          style={({ pressed, hovered }: WebPressState) => ({
            opacity: pressed || hovered ? 0.6 : 1,
          })}>
          <Text variant="caption" color="primary">
            {hasGoal ? '수정' : '정하기'}
          </Text>
        </Pressable>
      </View>
      <View style={[styles.card, { backgroundColor: colors.card }]}>
        {!loaded ? (
          <Text variant="caption" color="textSecondary">
            {' '}
          </Text>
        ) : hasGoal ? (
          progress.map((p) => <GoalBar key={p.type} item={p} today={today} year={year} thick />)
        ) : (
          <Pressable accessibilityRole="button" onPress={openGoals} style={styles.empty}>
            <Text>올해 책 몇 권, 영화 몇 편?</Text>
            <Text variant="caption" color="textSecondary">
              목표를 정하면 여기와 홈에 진행 막대가 생겨요.
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xs },
  flex: { flex: 1 },
  card: { borderRadius: radius.card, padding: spacing.lg, gap: spacing.lg },
  empty: { gap: spacing.xxs, minHeight: 44, justifyContent: 'center' },
});
