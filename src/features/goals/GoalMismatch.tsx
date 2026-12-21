import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import {
  GOAL_LABEL,
  GOAL_MAX,
  GOAL_UNIT,
  mismatchLabel,
  type YearGoalMismatch,
} from '@/domain/goal';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/**
 * 이번 달 목표대로 가면 올해 목표와 어긋남 — 어느 종류가 얼마나인지 (iOS 시트 · 웹 모달 공용).
 * 고르는 버튼(올해 목표 고치기 · 이번 달 목표 다시 정하기)은 시트 · 모달이 각자 둠
 */
export function GoalMismatch({
  items,
  month,
  canFixYear,
}: {
  items: readonly YearGoalMismatch[];
  month: number;
  canFixYear: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <Text variant="body">
        {month === 12
          ? '지난달까지 완료한 수에 12월 목표를 더하면 올해 목표와 맞지 않아요.'
          : `지난달까지 완료한 수에 ${month}월부터 12월까지 달마다 목표만큼 더하면 올해 목표와 맞지 않아요. 목표를 정하지 않은 달은 ${month}월 목표와 같다고 봤어요.`}
      </Text>
      {items.map((m) => (
        <View
          key={m.type}
          style={[styles.row, { backgroundColor: colors.surface }]}
          accessibilityLabel={`${GOAL_LABEL[m.type]} 예상 연간 ${mismatchLabel(m)}`}>
          <View
            style={[
              styles.dot,
              { backgroundColor: m.type === 'movie' ? colors.movie : colors.book },
            ]}
          />
          <Text variant="bodyMedium">{GOAL_LABEL[m.type]}</Text>
          <Text variant="body" color="textSecondary" style={styles.flex}>
            {mismatchLabel(m)}
          </Text>
        </View>
      ))}
      {canFixYear ? null : (
        <Text variant="caption" color="danger">
          예상 연간이 목표 한도({GOAL_MAX})보다 커서 올해 목표로 둘 수 없어요. {month}월 목표를 다시
          정해 주세요.
        </Text>
      )}
    </View>
  );
}

/** "올해 목표를 45권으로" · 둘 다면 "올해 목표를 책 45권 · 영화 12편으로" */
export function fixYearLabel(items: readonly YearGoalMismatch[]): string {
  const parts = items.map((m) =>
    items.length > 1
      ? `${GOAL_LABEL[m.type]} ${m.projected}${GOAL_UNIT[m.type]}`
      : `${m.projected}${GOAL_UNIT[m.type]}`,
  );
  return `올해 목표를 ${parts.join(' · ')}으로`;
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  flex: { flex: 1 },
});
