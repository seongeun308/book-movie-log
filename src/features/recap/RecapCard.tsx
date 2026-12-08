import type { Ref } from 'react';
import { PixelRatio, StyleSheet, Text, View, type HostInstance } from 'react-native';

import { genreName } from '@/domain/genre';
import { RECAP_TILE_LIMIT, recapCountLine, type YearRecap } from '@/domain/recap';
import { fonts } from '@/theme/tokens';

import { WATERMARK } from '@/features/export/ExportCard';

/** 공유 이미지 비율 4:5 (인스타 피드) — 1080 × 1350 */
export const RECAP_CARD_PIXELS = { width: 1080, height: 1350 } as const;
const RATIO = RECAP_CARD_PIXELS.height / RECAP_CARD_PIXELS.width;

const BG = '#16161A';
const TEXT = '#F4F2EE';
const SUB = '#B9B6AF'; // BG 위 8.9:1

type Props = {
  recap: YearRecap;
  /** 카드 가로 (포인트) — 글자 · 여백은 모두 이 값에 비례 */
  width: number;
  watermark: boolean;
  ref?: Ref<HostInstance>;
};

/**
 * 연말 리캡 공유 이미지 (PLANNING §4.13 '기간 리캡') — 그해 끝낸 작품을 대표색 타일 + 제목으로 나열 + 숫자 요약.
 * 실제 표지 · 포스터는 넣지 않음 (§12 #11). 앱 테마와 상관없이 늘 같은 어두운 바탕.
 */
export function RecapCard({ recap, width, watermark, ref }: Props) {
  const u = width / RECAP_CARD_PIXELS.width;
  const shown = recap.tiles.slice(0, RECAP_TILE_LIMIT);
  const more = recap.tiles.length - shown.length;
  const cols = 4;
  const gap = 12 * u;
  const pad = 72 * u;
  // 픽셀 단위로 내림 — 딱 맞는 소수 폭이면 앱(Yoga) 반올림에 넷째 칸이 다음 줄로 밀림
  const px = PixelRatio.get();
  const tileW = Math.floor(((width - pad * 2 - gap * (cols - 1)) / cols) * px) / px;
  const facts = [
    recap.genres[0] ? `많이 본 장르 ${genreName(recap.genres[0].genre)}` : null,
    recap.busiestMonth ? `가장 바빴던 달 ${recap.busiestMonth.month}월` : null,
    recap.topRated[0] ? `최고 평점 ${recap.topRated[0].title}` : null,
  ].filter(Boolean) as string[];

  return (
    <View
      ref={ref}
      collapsable={false}
      style={[styles.card, { width, height: width * RATIO, padding: pad, backgroundColor: BG }]}>
      <Text style={[styles.year, { fontSize: 30 * u, lineHeight: 40 * u }]}>
        {recap.year}년의 기록
      </Text>
      <Text style={[styles.count, { fontSize: 64 * u, lineHeight: 84 * u, marginTop: 8 * u }]}>
        {recapCountLine(recap)}
      </Text>

      <View style={[styles.tiles, { gap, marginTop: 40 * u }]}>
        {shown.map((t) => (
          <View
            key={t.workId}
            style={[
              styles.tile,
              {
                width: tileW,
                height: tileW * 0.5,
                backgroundColor: t.color,
                borderRadius: 10 * u,
                padding: 12 * u,
              },
            ]}>
            <Text
              numberOfLines={2}
              style={[styles.tileTitle, { color: t.text, fontSize: 22 * u, lineHeight: 30 * u }]}>
              {t.title}
            </Text>
          </View>
        ))}
      </View>
      {more > 0 ? (
        <Text style={[styles.sub, { fontSize: 24 * u, lineHeight: 34 * u, marginTop: 16 * u }]}>
          외 {more}편
        </Text>
      ) : null}

      <View style={styles.spacer} />
      <View style={{ gap: 6 * u }}>
        {facts.map((f) => (
          <Text
            key={f}
            numberOfLines={1}
            style={[styles.fact, { fontSize: 28 * u, lineHeight: 40 * u }]}>
            {f}
          </Text>
        ))}
      </View>
      {watermark ? (
        <Text style={[styles.sub, { fontSize: 22 * u, lineHeight: 30 * u, marginTop: 28 * u }]}>
          {WATERMARK}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  year: { fontFamily: fonts.sansMedium, color: SUB },
  count: { fontFamily: fonts.serifBold, color: TEXT },
  tiles: { flexDirection: 'row', flexWrap: 'wrap' },
  tile: { justifyContent: 'flex-end' },
  tileTitle: { fontFamily: fonts.sansBold },
  spacer: { flex: 1 },
  fact: { fontFamily: fonts.sansMedium, color: TEXT },
  sub: { fontFamily: fonts.sans, color: SUB },
});
