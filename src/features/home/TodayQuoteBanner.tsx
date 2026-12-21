import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { ReadAlongText } from '@/components/motion/ReadAlongText';
import { FullBleed, PageContainer } from '@/components/PageContainer';
import { quoteLocation } from '@/domain/quote';
import type { WebPressState } from '@/lib/responsive';
import type { QuoteFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

/**
 * W1 오늘의 문장 띠 — 화면 폭 전체. 표지를 흐리게(블러 + 투명도 45%) 깔고 어두운 오버레이(토큰 overlay)로
 * 흰 글자 대비를 지킴 (02 와 같은 규칙). 큰 명조체 본문 + 오른쪽 작은 원본 표지. 누르면 다른 문장.
 * 처음 보이는 문장만 단어 단위로 읽히듯 차오름 — 눌러서 바꾼 문장은 바로 보임.
 */
export function TodayQuoteBanner({ quote, onNext }: { quote: QuoteFeedItem; onNext: () => void }) {
  const { colors } = useTheme();
  const { work } = quote;
  const base = work.palette?.[0] ?? colors[work.type];
  const where = quoteLocation(work.type, quote);
  const footer = [work.title, where].filter(Boolean).join(' · ');
  const [moved, setMoved] = useState(false);
  const next = () => {
    setMoved(true);
    onNext();
  };
  return (
    <FullBleed>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`오늘의 문장. ${quote.text}. ${footer}`}
        accessibilityHint="다른 문장을 보여 줘요"
        onPress={next}
        style={({ hovered }: WebPressState) => [
          styles.band,
          { backgroundColor: base, opacity: hovered ? 0.96 : 1 },
        ]}>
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
        <PageContainer style={styles.row}>
          <View style={styles.body}>
            <ReadAlongText text={quote.text} numberOfLines={6} style={styles.text} play={!moved} />
            <RNText numberOfLines={1} style={styles.footer}>
              {footer}
            </RNText>
            <RNText style={styles.hint}>눌러서 다른 문장 보기</RNText>
          </View>
          <Cover
            uri={work.coverUrl}
            title={work.title}
            type={work.type}
            width={88}
            fallbackColor={base}
          />
        </PageContainer>
      </Pressable>
    </FullBleed>
  );
}

const styles = StyleSheet.create({
  band: { overflow: 'hidden', paddingVertical: spacing.xxxl },
  bg: { opacity: 0.45 },
  row: { flexDirection: 'row', gap: spacing.xxl, alignItems: 'center' },
  body: { flex: 1, gap: spacing.md, maxWidth: 820 },
  text: { fontFamily: fonts.serif, fontSize: 26, lineHeight: 44, color: '#FFFFFF' },
  footer: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: 'rgba(255,255,255,0.85)' },
  hint: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: 'rgba(255,255,255,0.85)' },
});
