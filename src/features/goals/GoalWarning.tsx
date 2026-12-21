import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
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

import type { GoalForm } from './useGoalForm';

/**
 * 이번 달 목표대로면 올해 목표와 어긋날 때 입력 칸 아래 알림 (iOS 시트 · 웹 모달 공용).
 * 막지 않음 — 버튼으로 올해 목표 칸을 맞추거나, 그냥 저장하면 둘 다 그대로
 */
export function GoalWarning({ form }: { form: GoalForm }) {
  const { colors } = useTheme();
  if (!form.warnings.length) return null;
  return (
    <View
      style={[styles.root, { backgroundColor: colors.surface }]}
      accessibilityLiveRegion="polite">
      <Text variant="body">
        {form.month === 12
          ? '지난달까지 완료한 수에 12월 목표를 더하면'
          : `지난달까지 완료한 수에 ${form.month}월부터 달마다 목표만큼 더하면`}
      </Text>
      {form.warnings.map((m) => (
        <WarningRow
          key={m.type}
          m={m}
          form={form}
          dot={m.type === 'movie' ? colors.movie : colors.book}
        />
      ))}
      <Text variant="caption" color="textSecondary">
        그대로 저장해도 괜찮아요. 올해 목표와 이번 달 목표는 따로 저장돼요.
      </Text>
    </View>
  );
}

function WarningRow({ m, form, dot }: { m: YearGoalMismatch; form: GoalForm; dot: string }) {
  const unit = GOAL_UNIT[m.type];
  const canFix = form.canFixYear(m);
  return (
    <View style={styles.item}>
      <View style={styles.row}>
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <Text variant="bodyMedium" style={styles.flex}>
          {GOAL_LABEL[m.type]} 예상 {mismatchLabel(m)}
        </Text>
      </View>
      {canFix ? (
        <Button
          label={`올해 목표를 ${m.projected}${unit}으로`}
          variant="secondary"
          onPress={() => form.fixYear(m)}
          style={styles.fix}
        />
      ) : (
        <Text variant="caption" color="textSecondary">
          {GOAL_MAX}
          {unit}를 넘어서 올해 목표로 둘 수는 없어요.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md, padding: spacing.md, borderRadius: radius.button },
  item: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  flex: { flex: 1 },
  fix: { alignSelf: 'flex-start' },
});
