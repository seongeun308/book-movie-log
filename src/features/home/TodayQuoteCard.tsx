import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { router } from 'expo-router';

import { Cover } from '@/components/Cover';
import { ReadAlongText } from '@/components/motion/ReadAlongText';
import { FullBleed, PageContainer } from '@/components/PageContainer';
import { quoteLocation } from '@/domain/quote';
import type { WebPressState } from '@/lib/responsive';
import type { QuoteFeedItem } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, spacing, typography } from '@/theme/tokens';

/**
 * W1 오늘의 문장 — 이번 달 책 · 영화 상자 아래, 좌우 여백 없이 화면 폭 전체 띠.
 * 안쪽 내용은 PageContainer 로 다른 구역과 같은 폭 · 여백. 넓으면 문장 | 원본 표지 2단.
 * 원본 표지를 흐리게(블러 + 투명도 45%) 깔고 어두운 오버레이(토큰 overlayDeep)로 작은 보조 글자까지 대비를 지킴.
 * 문장을 누르면 다른 문장. 처음 보이는 문장만 단어 단위로 읽히듯 차오름 — 눌러서 바꾼 문장은 바로 보임.
 */
export function TodayQuoteCard({
  quote,
  onNext,
  wide,
}: {
  quote: QuoteFeedItem;
  onNext: () => void;
  wide: boolean;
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
    <FullBleed style={[styles.band, { backgroundColor: base }]}>
      {work.coverUrl ? (
        <Image
          source={{ uri: work.coverUrl }}
          style={[StyleSheet.absoluteFill, styles.bg]}
          contentFit="cover"
          blurRadius={32}
          cachePolicy="disk"
        />
      ) : null}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlayDeep }]} />
      <PageContainer style={styles.inner}>
        <View style={styles.top}>
          <RNText style={[styles.label, soft]}>오늘의 문장</RNText>
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/quotes')}
            style={({ hovered }: WebPressState) => [styles.link, { opacity: hovered ? 0.7 : 1 }]}>
            <RNText style={[styles.linkText, soft]}>모아보기 ›</RNText>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`오늘의 문장. ${quote.text}. ${footer}`}
          accessibilityHint="다른 문장을 보여 줘요"
          onPress={next}
          style={({ hovered }: WebPressState) => [
            styles.body,
            wide && styles.bodyWide,
            { opacity: hovered ? 0.9 : 1 },
          ]}>
          <View style={[styles.flex, styles.textCol]}>
            <ReadAlongText
              text={quote.text}
              numberOfLines={7}
              style={[styles.text, { color: colors.onOverlay }]}
              play={!moved}
            />
            <View>
              <RNText numberOfLines={1} style={[styles.footer, { color: colors.onOverlay }]}>
                {footer}
              </RNText>
              <RNText style={[styles.label, soft]}>눌러서 다른 문장 보기</RNText>
            </View>
          </View>
          <Cover
            uri={work.coverUrl}
            cacheKey={work.coverCacheKey}
            title={work.title}
            type={work.type}
            width={wide ? 96 : 56}
            fallbackColor={base}
          />
        </Pressable>
      </PageContainer>
    </FullBleed>
  );
}

const styles = StyleSheet.create({
  band: { overflow: 'hidden', paddingVertical: spacing.xxl },
  inner: { gap: spacing.lg },
  bg: { opacity: 0.45 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  body: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.lg },
  bodyWide: { gap: spacing.xxl },
  textCol: { gap: spacing.lg, maxWidth: 820 },
  text: { ...typography.quoteLarge, fontSize: 22, lineHeight: 36 },
  flex: { flex: 1 },
  footer: { ...typography.bodyMedium },
  label: { ...typography.label },
  // 누르는 영역 44 — 늘어난 만큼 바깥 여백을 당겨 띠 높이는 그대로
  link: { minHeight: hitSize, marginVertical: -spacing.md, justifyContent: 'center' },
  linkText: { ...typography.caption },
});
