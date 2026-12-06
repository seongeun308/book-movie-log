import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { quoteLocation } from '@/domain/quote';
import type { QuoteFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

/**
 * 02 오늘의 문장 — 그 문장이 나온 표지/포스터를 흐리게(블러 + 투명도 45%) 깔고
 * 어두운 오버레이(토큰 overlay: 라이트 60% · 다크 55%)로 흰 글자 4.5:1 이상. 오른쪽에 작은 원본 표지.
 * 탭 → 다른 문장. (길게 눌러 내보내기는 Phase 2 내보내기와 함께)
 */
export function TodayQuote({ quote, onNext }: { quote: QuoteFeedItem; onNext: () => void }) {
  const { colors } = useTheme();
  const { work } = quote;
  const base = work.palette?.[0] ?? colors[work.type];
  const where = quoteLocation(work.type, quote);
  const footer = [work.title, where].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`오늘의 문장. ${quote.text}. ${footer}`}
      accessibilityHint="다른 문장을 보여 줘요"
      onPress={onNext}
      style={({ pressed }) => [styles.card, { backgroundColor: base, opacity: pressed ? 0.9 : 1 }]}>
      {work.coverUrl ? (
        <Image
          source={{ uri: work.coverUrl }}
          style={[StyleSheet.absoluteFill, styles.bg]}
          contentFit="cover"
          blurRadius={24}
          cachePolicy="disk"
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      <View style={styles.row}>
        <View style={styles.body}>
          <RNText numberOfLines={5} style={styles.text}>
            {quote.text}
          </RNText>
          <RNText numberOfLines={1} style={styles.footer}>
            {footer}
          </RNText>
        </View>
        <Cover
          uri={work.coverUrl}
          title={work.title}
          type={work.type}
          width={44}
          fallbackColor={base}
        />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, overflow: 'hidden', padding: spacing.lg },
  bg: { opacity: 0.45 },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  body: { flex: 1, gap: spacing.sm },
  text: { fontFamily: fonts.serif, fontSize: 16, lineHeight: 27, color: '#FFFFFF' },
  footer: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.85)' },
});
