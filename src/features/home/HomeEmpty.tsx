import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';
import { Alert } from '@/lib/alert';
import { openGoals } from '@/features/goals/openGoals';

const comingSoon = (what: string) => Alert.alert(what, '준비 중이에요.');

const GUIDE = [
  {
    title: '지금 읽는 책 추가',
    desc: '읽는 중으로 등록하면 홈에 카드가 생겨요',
    onPress: () => router.push('/search'),
  },
  {
    title: '올해 목표 정하기',
    desc: '책 몇 권, 영화 몇 편',
    onPress: openGoals,
  },
  {
    title: '다른 앱에서 가져오기',
    desc: '쓰던 기록 앱의 기록을 옮겨요',
    onPress: () => comingSoon('가져오기'),
  },
] as const;

/** 23 홈 첫 가입 — 점선 표지·책등 그림 + 검색하기 / 직접 등록 + 시작 가이드 3단계 */
export function HomeEmpty() {
  const { colors } = useTheme();
  const dashed = {
    borderColor: colors.borderStrong,
    borderStyle: 'dashed' as const,
    borderWidth: 1.5,
  };
  return (
    <View style={styles.root}>
      <View
        style={styles.art}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants">
        <View style={[styles.poster, dashed]} />
        <View style={[styles.poster, styles.posterTall, dashed]} />
        <View style={styles.spines}>
          {[86, 100, 78, 94].map((h, i) => (
            <View key={i} style={[styles.spine, dashed, { height: h }]} />
          ))}
        </View>
      </View>
      <View style={styles.copy}>
        <Text variant="heading" style={styles.center}>
          첫 기록을 남겨 보세요
        </Text>
        <Text variant="caption" color="textSecondary" style={styles.center}>
          본 영화, 읽은 책을 찾아 추가하면 이번 달 기록이 여기에 모여요.
        </Text>
      </View>
      <Button label="검색하기" fullWidth onPress={() => router.push('/search')} />
      <Pressable
        accessibilityRole="link"
        hitSlop={8}
        onPress={() => router.push('/manual-add')}
        style={styles.link}>
        <Text variant="caption" color="textSecondary" style={styles.underline}>
          찾는 작품이 없으면 직접 등록
        </Text>
      </Pressable>

      <View style={[styles.guide, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Text variant="bodyMedium" accessibilityRole="header">
          시작 가이드
        </Text>
        {GUIDE.map((g, i) => (
          <Pressable
            key={g.title}
            accessibilityRole="button"
            onPress={g.onPress}
            style={({ pressed }) => [styles.step, { opacity: pressed ? 0.7 : 1 }]}>
            <View style={[styles.num, { backgroundColor: colors.surface }]}>
              <Text variant="small">{i + 1}</Text>
            </View>
            <View style={styles.flex}>
              <Text variant="body">{g.title}</Text>
              <Text variant="caption" color="textSecondary">
                {g.desc}
              </Text>
            </View>
            <Text variant="body" color="textSecondary">
              ›
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg, paddingTop: spacing.lg },
  art: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    gap: spacing.md,
    height: 120,
  },
  poster: { width: 60, height: 88, borderRadius: radius.cover },
  posterTall: { height: 104 },
  spines: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, marginLeft: spacing.sm },
  spine: { width: 16, borderRadius: 2 },
  copy: { gap: spacing.xs },
  center: { textAlign: 'center' },
  link: { alignSelf: 'center', minHeight: 32, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  guide: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 48 },
  num: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
