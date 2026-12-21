import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View, type ViewStyle } from 'react-native';
import { router } from 'expo-router';

import { Cover } from '@/components/Cover';
import { ReadAlongText } from '@/components/motion/ReadAlongText';
import { quoteLocation } from '@/domain/quote';
import type { WebPressState } from '@/lib/responsive';
import type { QuoteFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing, typography } from '@/theme/tokens';

/**
 * W1 오늘의 문장 — 홈 머리 오른쪽의 표지 같은 카드 (잡지 표지 자리).
 * 원본 표지를 흐리게(블러 + 투명도 45%) 깔고 어두운 오버레이(토큰 overlay)로 흰 글자 대비를 지킴 (02 와 같은 규칙).
 * 문장을 누르면 다른 문장. 처음 보이는 문장만 단어 단위로 읽히듯 차오름 — 눌러서 바꾼 문장은 바로 보임.
 */
export function TodayQuoteCard({
  quote,
  onNext,
  style,
}: {
  quote: QuoteFeedItem;
  onNext: () => void;
  style?: ViewStyle;
}) {
  const { colors } = useTheme();
  const { work } = quote;
  const base = work.palette?.[0] ?? colors[work.type];
  const where = quoteLocation(work.type, quote);
  const footer = [work.title, where].filter(Boolean).join(', ');
  const [moved, setMoved] = useState(false);
  const next = () => {
    setMoved(true);
    onNext();
  };
  const soft = { color: colors.onOverlaySoft };
  return (
    <View style={[styles.card, { backgroundColor: base }, style]}>
      {work.coverUrl ? (
        <Image
          source={{ uri: work.coverUrl }}
          style={[StyleSheet.absoluteFill, styles.bg]}
          contentFit="cover"
          blurRadius={32}
          cachePolicy="disk"
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      <View style={styles.top}>
        <RNText style={[styles.label, soft]}>오늘의 문장</RNText>
        <Pressable
          accessibilityRole="link"
          hitSlop={10}
          onPress={() => router.push('/quotes')}
          style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.7 : 1 })}>
          <RNText style={[styles.label, soft]}>모아보기 ›</RNText>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`오늘의 문장. ${quote.text}. ${footer}`}
        accessibilityHint="다른 문장을 보여 줘요"
        onPress={next}
        style={({ hovered }: WebPressState) => [styles.body, { opacity: hovered ? 0.9 : 1 }]}>
        <ReadAlongText
          text={quote.text}
          numberOfLines={7}
          style={[styles.text, { color: colors.onOverlay }]}
          play={!moved}
        />
        <View style={styles.bottom}>
          <Cover
            uri={work.coverUrl}
            title={work.title}
            type={work.type}
            width={44}
            fallbackColor={base}
          />
          <View style={styles.flex}>
            <RNText numberOfLines={1} style={[styles.footer, { color: colors.onOverlay }]}>
              {footer}
            </RNText>
            <RNText style={[styles.label, soft]}>눌러서 다른 문장 보기</RNText>
          </View>
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', borderRadius: radius.card, padding: spacing.xl, gap: spacing.lg },
  bg: { opacity: 0.45 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  body: { flex: 1, justifyContent: 'space-between', gap: spacing.xl },
  text: { ...typography.quoteLarge, fontSize: 22, lineHeight: 36 },
  bottom: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  flex: { flex: 1, gap: spacing.xxs },
  footer: { ...typography.bodyMedium },
  label: { ...typography.small },
});
