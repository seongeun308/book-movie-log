import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { MEDIUM_TITLE, mediumFor, MEDIUM_LABEL } from '@/domain/medium';
import { tagLabel } from '@/domain/tags';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

/**
 * 04 · W3 선택 회차의 관람 · 독서 방식과 태그. 누르면 상태 시트(05 · W11)에서 고침.
 * 둘 다 없으면 "본 곳 · 태그 추가" 링크만
 */
export function RoundMeta({
  type,
  medium,
  tags,
  onEdit,
}: {
  type: WorkType;
  medium: string | null;
  tags: string[];
  onEdit: () => void;
}) {
  const { colors } = useTheme();
  const m = mediumFor(type, medium);
  const empty = !m && !tags.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        empty
          ? `${MEDIUM_TITLE[type]} · 태그 추가`
          : [m ? `${MEDIUM_TITLE[type]} ${MEDIUM_LABEL[m]}` : null, ...tags.map(tagLabel)]
              .filter(Boolean)
              .join(', ') + '. 고치기'
      }
      onPress={onEdit}
      style={({ pressed, hovered }: WebPressState) => [
        styles.row,
        { opacity: pressed || hovered ? 0.7 : 1 },
      ]}>
      {empty ? (
        <Text variant="caption" color="textSecondary" style={Platform.OS !== 'web' && styles.link}>
          + {MEDIUM_TITLE[type]} · 태그 추가
        </Text>
      ) : (
        <>
          {m ? (
            <View style={[styles.pill, { borderColor: colors.borderStrong }]}>
              <Text variant="caption">{MEDIUM_LABEL[m]}</Text>
            </View>
          ) : null}
          {tags.map((t) => (
            <View key={t} style={[styles.pill, { backgroundColor: colors.surface }]}>
              <Text variant="caption" color="textSecondary">
                {tagLabel(t)}
              </Text>
            </View>
          ))}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    // 웹은 누르는 영역 44, 늘어난 만큼 바깥 여백을 당김
    minHeight: Platform.OS === 'web' ? hitSize : 32,
    marginVertical: Platform.OS === 'web' ? -spacing.sm : 0,
  },
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
  },
  link: { textDecorationLine: 'underline' },
});
