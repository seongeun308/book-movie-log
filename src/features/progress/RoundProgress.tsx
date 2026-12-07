import { Pressable, StyleSheet, View } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { canTrackProgress, readingProgress } from '@/domain/progress';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useWorkDetail, type RoundRecord } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { ProgressBar } from './ProgressBar';
import { openProgress } from './openProgress';

/**
 * 04 내 기록 · W3 회차 진행 — 읽는 중인 책 회차의 진행률. 누르면 현재 페이지 입력.
 * 판본 쪽수는 이미 받아 둔 상세(같은 쿼리)에서 찾음.
 */
export function RoundProgress({
  workId,
  type,
  record,
}: {
  workId: string;
  type: WorkType;
  record: RoundRecord;
}) {
  const { colors } = useTheme();
  const detail = useWorkDetail(workId);
  if (!canTrackProgress(type, record.status)) return null;
  const pageCount = detail.data?.editions.find((e) => e.id === record.editionId)?.pageCount ?? null;
  const progress = readingProgress(record.currentPage, pageCount);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="지금 읽고 있는 쪽을 적어요"
      onPress={() => openProgress(workId, record.id)}
      style={({ pressed, hovered }: WebPressState) => [
        styles.root,
        { borderColor: hovered ? colors.borderStrong : colors.border, opacity: pressed ? 0.7 : 1 },
      ]}>
      <View style={styles.head}>
        <Text variant="bodyMedium" style={styles.flex}>
          읽은 만큼
        </Text>
        <Text variant="caption" color="textSecondary">
          {progress ? '현재 페이지 고치기' : '현재 페이지 적기'}
        </Text>
        <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
      </View>
      {progress ? (
        <ProgressBar progress={progress} thick />
      ) : (
        <Text variant="caption" color="textSecondary">
          지금 몇 쪽을 읽고 있는지 적으면 진행률을 보여 줘요.
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderRadius: radius.card },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
});
