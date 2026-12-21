import { StyleSheet, TextInput, View } from 'react-native';

import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

import { ProgressBar } from './ProgressBar';
import type { ProgressForm } from './useProgressForm';

/** 현재 페이지 칸 + 미리보기 (iOS 시트 · 웹 모달 공용) */
export function ProgressFields({ form, onSubmit }: { form: ProgressForm; onSubmit: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={styles.row}>
        <TextInput
          autoComplete="off"
          value={form.value}
          onChangeText={form.change}
          placeholder="0"
          placeholderTextColor={colors.textDisabled}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={5}
          autoFocus
          selectTextOnFocus
          returnKeyType="done"
          onSubmitEditing={onSubmit}
          accessibilityLabel="지금 읽고 있는 쪽"
          style={[
            styles.input,
            { color: colors.text, borderColor: form.error ? colors.danger : colors.borderStrong },
          ]}
        />
        <Text variant="bodyMedium" color="textSecondary">
          {form.pageCount ? `/ ${form.pageCount.toLocaleString('ko-KR')}쪽` : '쪽'}
        </Text>
      </View>
      {form.error ? (
        <Text variant="caption" color="danger">
          {form.error}
        </Text>
      ) : form.preview ? (
        <ProgressBar progress={form.preview} thick />
      ) : (
        <Text variant="caption" color="textSecondary">
          비우고 저장하면 진행률을 지워요.
        </Text>
      )}
      {!form.pageCount ? (
        <Text variant="caption" color="textSecondary">
          이 판본은 전체 쪽수를 몰라서 진행률(%) 없이 쪽 번호만 보여요.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    width: 120,
    minHeight: hitSize,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.button,
    textAlign: 'center',
    fontFamily: fonts.sansMedium,
    fontSize: 20,
  },
});
