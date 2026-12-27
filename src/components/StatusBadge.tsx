import { StyleSheet, View } from 'react-native';

import { statusLabel } from '@/domain/status';
import type { RecordStatus, WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { rgbOf } from '@/theme/decor';
import { radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Props = { type: WorkType; status: RecordStatus; round?: number };

/** 갈래 색이 비치는 정도 — 다크는 색이 밝아 더 옅게 해야 밝은 글자가 읽힘 (모든 바탕에서 4.5 이상) */
const FILL = { light: 0.55, dark: 0.35 } as const;

/** 상태 배지 — 진행 중·완료는 반투명한 영화/책 색, 예정은 옅은 면 */
export function StatusBadge({ type, status, round }: Props) {
  const { colors, scheme } = useTheme();
  const filled = status !== 'planned';
  const bg = filled ? `rgba(${rgbOf(colors[type])},${FILL[scheme]})` : colors.surface;
  const fg = filled ? 'text' : 'textSecondary';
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
