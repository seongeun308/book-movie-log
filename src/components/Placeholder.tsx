import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

/** 아직 만들지 않은 영역 표시 — 어느 마일스톤에서 채울지 적어 둠 */
export function Placeholder({ title, milestone }: { title: string; milestone: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.box, { borderColor: colors.border, backgroundColor: colors.card }]}>
      <Text variant="bodyMedium">{title}</Text>
      <Text variant="caption" color="textSecondary">
        {milestone}에서 구현
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.xs,
  },
});
