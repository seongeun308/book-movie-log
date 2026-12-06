import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import type { WorkType } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** 24 서재 비어 있음 — 빈 액자 자리(점선) 한 줄만 걸어 두고 첫 작품 안내. 책장도 같은 방식 */
export function LibraryEmpty({ type, cellWidth }: { type: WorkType; cellWidth: number }) {
  const { colors } = useTheme();
  const movie = type === 'movie';
  return (
    <View style={styles.root}>
      <View
        style={styles.frames}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        {Array.from({ length: 3 }, (_, i) => (
          <View
            key={i}
            style={[
              styles.frame,
              {
                width: cellWidth,
                height: Math.round(cellWidth * 1.48),
                borderColor: colors.borderStrong,
              },
            ]}
          />
        ))}
      </View>
      <Text variant="heading" style={styles.center}>
        {movie ? '아직 걸린 포스터가 없어요' : '아직 꽂힌 책이 없어요'}
      </Text>
      <Text variant="caption" color="textSecondary" style={styles.center}>
        {movie
          ? '본 영화나 볼 영화를 추가하면 여기에 걸려요.'
          : '읽은 책이나 읽을 책을 추가하면 여기에 꽂혀요.'}
      </Text>
      <Button
        label={movie ? '첫 영화 걸기' : '첫 책 꽂기'}
        onPress={() => router.push('/search')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md, paddingTop: spacing.sm },
  frames: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.lg,
    marginBottom: spacing.md,
  },
  frame: { borderWidth: 1.5, borderStyle: 'dashed', borderRadius: radius.cover },
  center: { textAlign: 'center' },
});
