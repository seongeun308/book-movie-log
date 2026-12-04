import { StyleSheet, View } from 'react-native';

import { statusLabel } from '@/domain/status';
import type { RecordStatus, WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Props = { type: WorkType; status: RecordStatus; round?: number };

/** 상태 배지 — 진행 중·완료는 영화/책 색, 예정은 옅은 면 */
export function StatusBadge({ type, status, round }: Props) {
  const { colors } = useTheme();
  const filled = status !== 'planned';
  const bg = filled ? colors[type] : colors.surface;
  const fg = filled ? (type === 'movie' ? 'onMovie' : 'onBook') : 'textSecondary';
  const label =
    round && round > 1 ? `${statusLabel(type, status)} · ${round}회차` : statusLabel(type, status);

  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text variant="small" color={fg}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
});
