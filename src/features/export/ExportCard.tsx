import type { Ref } from 'react';
import { StyleSheet, Text, View, type HostInstance, type ViewStyle } from 'react-native';

import {
  aspect,
  charLength,
  QUOTE_LINE_HEIGHT,
  reviewOneLinerScale,
  type CardContent,
  type ExportBackground,
  type ExportRatio,
} from '@/domain/exportCard';
import { formatRating } from '@/domain/rating';
import { fonts } from '@/theme/tokens';

export const WATERMARK = 'Book Movie Log';

type Props = {
  content: CardContent;
  background: ExportBackground;
  ratio: ExportRatio;
  /** 카드 가로 (포인트) — 글자·여백은 모두 이 값에 비례 */
  width: number;
  watermark: boolean;
  ref?: Ref<HostInstance>;
};

/**
 * 내보내기 템플릿 (14 · W19) — 작품 대표색 배경 + 큰 명조체. 실제 표지·포스터는 넣지 않음 (§12 #11).
 * 앱 테마와 상관없이 늘 같은 모양으로 그려야 해서 Text 컴포넌트 대신 RN Text 에 색을 직접 줌.
 * 미리보기와 저장용(1080px)을 같은 컴포넌트로 그리므로 모든 크기는 width 에 비례.
 */
export function ExportCard({ content, background: bg, ratio, width, watermark, ref }: Props) {
  const u = width / 100; // 1u = 가로의 1%
  const height = Math.round(width * aspect(ratio));
  const backgroundStyle: ViewStyle = bg.image
    ? {
        backgroundImage: bg.image,
        ...(bg.patternSize
          ? { backgroundSize: `${bg.patternSize * width}px ${bg.patternSize * width}px` }
          : null),
      }
    : {};

  return (
    <View
      ref={ref}
      collapsable={false}
      style={[
        styles.card,
        { width, height, padding: 8 * u, backgroundColor: bg.base },
        backgroundStyle,
      ]}>
      <View style={styles.body}>
        {content.kind === 'quote' ? (
          <QuoteBody content={content} u={u} width={width} bg={bg} />
        ) : content.kind === 'record' ? (
          <RecordBody content={content} u={u} bg={bg} />
        ) : (
          <ReviewBody content={content} u={u} bg={bg} />
        )}
      </View>
      {watermark ? (
        <Text style={[styles.watermark, { color: bg.sub, fontSize: 2.6 * u, marginTop: 3 * u }]}>
          {WATERMARK}
        </Text>
      ) : null}
    </View>
  );
}

type BodyProps<K extends CardContent['kind']> = {
  content: Extract<CardContent, { kind: K }>;
  u: number;
  bg: ExportBackground;
};

function QuoteBody({ content, u, width, bg }: BodyProps<'quote'> & { width: number }) {
  const size = content.fontScale * width;
  return (
    <View style={[styles.center, { gap: 6 * u }]}>
      <Text style={[styles.mark, { color: bg.sub, fontSize: 12 * u, lineHeight: 12 * u }]}>“</Text>
      <Text
        style={{
          fontFamily: fonts.serif,
          fontSize: size,
          lineHeight: Math.round(size * QUOTE_LINE_HEIGHT),
          color: bg.text,
        }}>
        {content.text}
      </Text>
      {content.source ? (
        <Text style={[styles.sans, { color: bg.sub, fontSize: 3.2 * u, lineHeight: 4.6 * u }]}>
          — {content.source}
        </Text>
      ) : null}
    </View>
  );
}

function RecordBody({ content, u, bg }: BodyProps<'record'>) {
  return (
    <View style={[styles.center, { gap: 3 * u }]}>
      <Text style={[styles.sansMedium, { color: bg.sub, fontSize: 3.2 * u, lineHeight: 4.4 * u }]}>
        {content.label}
      </Text>
      <Text
        numberOfLines={3}
        style={{
          fontFamily: fonts.serifBold,
          fontSize: 8.4 * u,
          lineHeight: 11.4 * u,
          color: bg.text,
        }}>
        {content.title}
      </Text>
      {content.people ? (
        <Text
          numberOfLines={1}
          style={[styles.sans, { color: bg.sub, fontSize: 3.6 * u, lineHeight: 5 * u }]}>
          {content.people}
        </Text>
      ) : null}
      {content.rating !== null || content.period ? (
        <View style={[styles.metaRow, { gap: 3 * u, marginTop: 2 * u }]}>
          {content.rating !== null ? <Rating value={content.rating} u={u} color={bg.text} /> : null}
          {content.period ? (
            <Text style={[styles.sans, { color: bg.sub, fontSize: 3.4 * u, lineHeight: 5 * u }]}>
              {content.period}
            </Text>
          ) : null}
        </View>
      ) : null}
      {content.oneLiner ? (
        <Text
          numberOfLines={4}
          style={{
            marginTop: 5 * u,
            fontFamily: fonts.serif,
            fontSize: 5 * u,
            lineHeight: 8 * u,
            color: bg.text,
          }}>
          “{content.oneLiner}”
        </Text>
      ) : null}
    </View>
  );
}

function ReviewBody({ content, u, bg }: BodyProps<'review'>) {
  const oneLinerSize = reviewOneLinerScale(charLength(content.oneLiner ?? '')) * 100 * u;
  return (
    <View style={[styles.center, { gap: 3 * u }]}>
      <Text
        numberOfLines={2}
        style={[styles.sansMedium, { color: bg.sub, fontSize: 3.4 * u, lineHeight: 4.8 * u }]}>
        {content.label}
      </Text>
      {content.rating !== null ? <Rating value={content.rating} u={u} color={bg.text} /> : null}
      {content.spoilerHidden ? (
        <Text
          style={{
            marginTop: 4 * u,
            fontFamily: fonts.serif,
            fontSize: 5 * u,
            lineHeight: 8 * u,
            color: bg.sub,
          }}>
          스포일러가 있어 내용을 가렸어요
        </Text>
      ) : null}
      {content.oneLiner ? (
        <Text
          style={{
            marginTop: 4 * u,
            fontFamily: fonts.serifBold,
            fontSize: oneLinerSize,
            lineHeight: oneLinerSize * 1.5,
            color: bg.text,
          }}>
          {content.oneLiner}
        </Text>
      ) : null}
      {content.body ? (
        <Text
          style={{
            marginTop: 3 * u,
            fontFamily: fonts.serif,
            fontSize: 4 * u,
            lineHeight: 6.8 * u,
            color: bg.text,
          }}>
          {content.body}
        </Text>
      ) : null}
      {content.people ? (
        <Text
          numberOfLines={1}
          style={[
            styles.sans,
            { color: bg.sub, fontSize: 3.2 * u, lineHeight: 4.6 * u, marginTop: 3 * u },
          ]}>
          {content.people}
        </Text>
      ) : null}
    </View>
  );
}

/** "★ 4.5" — 별 반 개를 그리는 대신 숫자로 (이미지 안에서 또렷하게) */
function Rating({ value, u, color }: { value: number; u: number; color: string }) {
  return (
    <Text
      accessibilityLabel={`평점 ${formatRating(value)}`}
      style={[styles.sansBold, { color, fontSize: 4.2 * u, lineHeight: 5.6 * u }]}>
      ★ {formatRating(value)}
    </Text>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  body: { flex: 1, justifyContent: 'center' },
  center: { justifyContent: 'center' },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  mark: { fontFamily: fonts.serifBold },
  sans: { fontFamily: fonts.sans },
  sansMedium: { fontFamily: fonts.sansMedium },
  sansBold: { fontFamily: fonts.sansBold },
  watermark: { fontFamily: fonts.sansMedium, letterSpacing: 0.5 },
});
