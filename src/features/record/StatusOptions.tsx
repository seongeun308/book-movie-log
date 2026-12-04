import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { statusLabel } from '@/domain/status';
import type { RecordStatus, WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  type: WorkType;
  statuses: readonly RecordStatus[];
  value: RecordStatus;
  onChange: (s: RecordStatus) => void;
};

/** 05 · 05-1 상태 버튼 줄 — 영화·책에 따라 문구와 색이 바뀜 */
export function StatusOptions({ type, statuses, value, onChange }: Props) {
  const { colors } = useTheme();
  return (
    <View accessibilityRole="radiogroup" style={styles.row}>
      {statuses.map((s) => {
        const selected = s === value;
        return (
          <Pressable
            key={s}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => onChange(s)}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors[type] : colors.surface,
                borderColor: selected ? colors[type] : colors.border,
              },
            ]}>
            <Text
              variant="bodyMedium"
              color={selected ? (type === 'movie' ? 'onMovie' : 'onBook') : 'text'}>
              {statusLabel(type, s)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.sm },
  option: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
