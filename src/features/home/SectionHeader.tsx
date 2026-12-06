import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { spacing } from '@/theme/tokens';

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
        <Pressable accessibilityRole="link" hitSlop={10} onPress={onLink} style={styles.link}>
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
  link: { minHeight: 32, justifyContent: 'center' },
});
