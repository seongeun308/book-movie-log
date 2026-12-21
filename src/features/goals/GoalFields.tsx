import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/Text';
import { GOAL_LABEL, GOAL_MAX, GOAL_TYPES, GOAL_UNIT } from '@/domain/goal';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

import type { GoalForm } from './useGoalForm';

/** 책 · 영화 목표 입력 — 숫자 칸 + −/+ (iOS 시트 · 웹 모달 공용) */
export function GoalFields({ form, year }: { form: GoalForm; year: number }) {
  return (
    <View style={styles.root}>
      {GOAL_TYPES.map((type) => (
        <GoalField key={type} form={form} type={type} year={year} />
      ))}
      <Text variant="caption" color="textSecondary">
        {year}년에 완료한 회차를 세요 (같은 작품을 두 번 끝내면 2). 비우면 목표를 지워요.
      </Text>
    </View>
  );
}

function GoalField({ form, type, year }: { form: GoalForm; type: WorkType; year: number }) {
  const { colors } = useTheme();
  const value = form.valueOf(type);
  const error = form.errorOf(type);
  const n = /^\d+$/.test(value.trim()) ? Number(value) : 0;
  const step = (d: number) =>
    form.change(type, String(Math.min(GOAL_MAX, Math.max(1, (n || 0) + d))));
  const label = `${year}년 ${GOAL_LABEL[type]} 목표`;
  return (
    <View style={styles.field}>
      <View style={styles.row}>
        <View
          style={[styles.dot, { backgroundColor: type === 'movie' ? colors.movie : colors.book }]}
        />
        <Text variant="bodyMedium" style={styles.flex}>
          {GOAL_LABEL[type]}
        </Text>
        <StepButton
          label="−"
          a11y={`${GOAL_LABEL[type]} 목표 하나 줄이기`}
          onPress={() => step(-1)}
        />
        <TextInput
          autoComplete="off"
          value={value}
          onChangeText={(v) => form.change(type, v.replace(/[^\d]/g, ''))}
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
        <StepButton
          label="+"
          a11y={`${GOAL_LABEL[type]} 목표 하나 늘리기`}
          onPress={() => step(1)}
        />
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
        { backgroundColor: pressed || hovered ? colors.border : colors.surface },
      ]}>
      <Text variant="heading">{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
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
    fontFamily: fonts.sansMedium,
    fontSize: 18,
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
