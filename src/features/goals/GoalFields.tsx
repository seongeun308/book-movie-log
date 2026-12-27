import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/Text';
import { GOAL_LABEL, GOAL_MAX, GOAL_TYPES, GOAL_UNIT } from '@/domain/goal';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { field, hitSize, radius, spacing } from '@/theme/tokens';

import { GoalWarning } from './GoalWarning';
import { GOAL_SCOPES, type GoalForm, type GoalScope } from './useGoalForm';

/** 올해 · 이번 달 × 책 · 영화 목표 입력 — 숫자 칸 + −/+ (iOS 시트 · 웹 모달 공용) */
export function GoalFields({ form, year }: { form: GoalForm; year: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      {GOAL_SCOPES.map((scope) => (
        <View key={scope} style={styles.section}>
          <Text variant="small" color="textSecondary">
            {scopeTitle(scope, year, form.month)}
          </Text>
          {GOAL_TYPES.map((type) => (
            <GoalField
              key={type}
              form={form}
              scope={scope}
              type={type}
              label={`${scope === 'year' ? `${year}년` : `${form.month}월`} ${GOAL_LABEL[type]}`}
            />
          ))}
          {scope === 'year' ? (
            <View style={[styles.rule, { backgroundColor: colors.border }]} />
          ) : (
            <GoalWarning form={form} />
          )}
        </View>
      ))}
      <Text variant="caption" color="textSecondary">
        그 기간에 완료한 회차를 세요 (같은 작품을 두 번 끝내면 2). 비우면 목표를 지워요. 올해 목표와
        이번 달 목표는 따로 정해요.
      </Text>
    </View>
  );
}

const scopeTitle = (scope: GoalScope, year: number, month: number) =>
  scope === 'year' ? `${year}년 목표` : `${month}월 목표`;

function GoalField({
  form,
  scope,
  type,
  label: scopeLabel,
}: {
  form: GoalForm;
  scope: GoalScope;
  type: WorkType;
  label: string;
}) {
  const { colors } = useTheme();
  const value = form.valueOf(scope, type);
  const error = form.errorOf(scope, type);
  const n = /^\d+$/.test(value.trim()) ? Number(value) : 0;
  const step = (d: number) =>
    form.change(scope, type, String(Math.min(GOAL_MAX, Math.max(1, (n || 0) + d))));
  const label = `${scopeLabel} 목표`;
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <View
          style={[styles.dot, { backgroundColor: type === 'movie' ? colors.movie : colors.book }]}
        />
        <Text variant="bodyMedium" style={styles.flex}>
          {GOAL_LABEL[type]}
        </Text>
        <StepButton label="−" a11y={`${label} 하나 줄이기`} onPress={() => step(-1)} />
        <TextInput
          autoComplete="off"
          value={value}
          onChangeText={(v) => form.change(scope, type, v.replace(/[^\d]/g, ''))}
          placeholder="없음"
          placeholderTextColor={colors.textDisabled}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={3}
          accessibilityLabel={label}
          selectTextOnFocus
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: error ? colors.danger : colors.borderStrong,
              backgroundColor: colors.card,
            },
          ]}
        />
        <Text variant="body" color="textSecondary" style={styles.unit}>
          {GOAL_UNIT[type]}
        </Text>
        <StepButton label="+" a11y={`${label} 하나 늘리기`} onPress={() => step(1)} />
      </View>
      {error ? (
        <Text variant="caption" color="danger">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

function StepButton({
  label,
  a11y,
  onPress,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={onPress}
      style={({ pressed, hovered }: WebPressState) => [
        styles.step,
        outlineButton(colors, pressed || hovered),
      ]}>
      <Text variant="heading">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  section: { gap: spacing.md },
  rule: { height: StyleSheet.hairlineWidth, marginTop: spacing.xs },
  field: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: radius.pill },
  flex: { flex: 1 },
  input: {
    width: 72,
    minHeight: hitSize,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.button,
    textAlign: 'center',
    ...field.number,
  },
  unit: { width: 20 },
  step: {
    width: hitSize,
    height: hitSize,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
