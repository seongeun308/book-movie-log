import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { monthGreeting, monthPhrase } from '@/domain/home';
import { fonts, spacing } from '@/theme/tokens';

import type { useThisMonth } from './useHomeModel';

/**
 * W1 홈 머리 — 잡지 표지처럼. 작은 "12월," + 달마다 다른 큰 포인트 문구, 크게 띄운 아래에
 * 한 줄 요약(명조). 이번 달 · 올해 목표는 바로 아래 책 · 영화 카드(HomeWeb)가 보여 줌.
 */
export function HomeHero({
  month,
  wide,
}: {
  month: ReturnType<typeof useThisMonth>;
  wide: boolean;
}) {
  return (
    <View style={styles.hero}>
      <View>
        <Text variant="title" color="pick" style={styles.kicker}>
          {`${month.month}월,`}
        </Text>
        <Text
          variant="heroTitle"
          accessibilityRole="header"
          accessibilityLabel={`${month.month}월, ${monthPhrase(month.month)}`}
          style={!wide && styles.narrowTitle}>
          {monthPhrase(month.month)}
        </Text>
      </View>
      <Text variant="quote" style={styles.standfirst}>
        {month.loaded ? `${monthGreeting(month.counts)}을 기록했어요.` : ' '}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.xxl },
  // 달 문구와 한 묶음 — 같은 서체(성곡 세리프)
  kicker: { fontFamily: fonts.display },
  narrowTitle: { fontSize: 34, lineHeight: 44, letterSpacing: -1 },
  standfirst: { maxWidth: 520 },
});
