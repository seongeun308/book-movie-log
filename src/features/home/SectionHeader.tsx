import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { hitSize, spacing } from '@/theme/tokens';

/** 홈 영역 머리 — 제목(+개수) · 오른쪽 링크("전체 보기 ›") */
export function SectionHeader({
  title,
  count,
  link,
  onLink,
}: {
  title: string;
  count?: number;
  link?: string;
  onLink?: () => void;
}) {
  return (
    <View style={styles.row}>
      <Text variant="heading" accessibilityRole="header" style={styles.title}>
        {title}
        {count != null ? (
          <Text variant="body" color="textSecondary">
            {`  ${count}`}
          </Text>
        ) : null}
      </Text>
      {link && onLink ? (
        <Pressable accessibilityRole="link" onPress={onLink} style={styles.link}>
          <Text variant="caption" color="textSecondary">
            {link} ›
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1 },
  // 누르는 영역은 44 — 웹은 hitSlop 이 안 먹어 실제 크기로 키우고, 늘어난 만큼 바깥 여백을 당김
  link: { minHeight: hitSize, marginVertical: -(hitSize - 32) / 2, justifyContent: 'center' },
});
