import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { layerFontSize, type Pile, type StackBook } from '@/domain/stack';
import type { WorkListItem } from '@/domain/workList';
import type { WebPressState } from '@/lib/responsive';
import type { ShelfPalette } from '@/theme/decor';
import { fonts } from '@/theme/tokens';

import { WallText } from '../WallText';

export type LyingBook = StackBook<WorkListItem>;
export type BookPile = Pile<LyingBook>;

/** 층 사이 간격 — 책 사이 그늘 한 줄 */
export const LAYER_GAP = 1;
/** 읽는 중 책갈피가 책 끝에서 삐져나오는 길이 — 더미 양옆 여유 */
export const RIBBON_OUT = 10;

/** 더미를 누르면 바텀시트(웹은 가운데 모달)로 그 더미의 책 목록 */
export function openPile(pile: BookPile, index: number) {
  router.push({
    pathname: '/sheets/stack',
    params: {
      ids: pile.books.map((b) => b.item.workId).join(','),
      title: pile.label ?? `더미 ${index + 1}`,
    },
  });
}

/**
 * 눕힌 책 한 권 (12 · W5) — 가로 길이 = 책 높이, 두께 = 책 두께, 색 = 책등 색.
 * 제목은 눕혀 가로쓰기. 읽는 중이면 오른쪽 끝에 빨간 책갈피, 읽을 예정이면 반투명.
 */
const LyingBookView = memo(function LyingBookView({
  book,
  shelf,
}: {
  book: LyingBook;
  shelf: ShelfPalette;
}) {
  const { item, length, layer, color, textColor, reading, planned, offset } = book;
  const size = layerFontSize(layer);
  return (
    <View style={{ width: length, height: layer, transform: [{ translateX: offset }] }}>
      <View
        style={[
          styles.body,
          { backgroundColor: color, opacity: planned ? 0.5 : 1, paddingHorizontal: 8 },
        ]}>
        {/* 양 끝 장식 띠 — 책등의 헤드밴드를 눕힌 것 */}
        <View style={[styles.band, styles.bandLeft, { backgroundColor: textColor }]} />
        <Text
          allowFontScaling={false}
          numberOfLines={1}
          style={[styles.title, { color: textColor, fontSize: size, lineHeight: layer - 2 }]}>
          {item.title}
        </Text>
        <View style={[styles.band, styles.bandRight, { backgroundColor: textColor }]} />
      </View>
      {/* 층 사이 그늘 — 아래 가장자리 */}
      <View pointerEvents="none" style={[styles.edge, { backgroundColor: shelf.shadow }]} />
      {reading ? (
        <View
          pointerEvents="none"
          style={[
            styles.ribbon,
            { backgroundColor: shelf.ribbon, top: Math.max(1, layer / 2 - 3) },
          ]}
        />
      ) : null}
    </View>
  );
});

type Props = {
  pile: BookPile;
  index: number;
  shelf: ShelfPalette;
  /** 더미가 서는 높이 — 모든 더미가 같은 바닥에 서도록 */
  areaHeight: number;
  onPress: (pile: BookPile, index: number) => void;
};

/**
 * 더미 하나 — 위에서 아래로 정렬 순서대로 쌓고 바닥(areaHeight 아래 끝)에 붙임.
 * 누르면 그 더미의 책 목록. 바닥 선과 아래 문구는 부르는 쪽이 그림.
 */
export const PileView = memo(function PileView({ pile, index, shelf, areaHeight, onPress }: Props) {
  const titles = pile.books
    .slice(0, 3)
    .map((b) => b.item.title)
    .join(', ');
  const more = pile.books.length > 3 ? ` 외 ${pile.books.length - 3}권` : '';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${pile.caption} 더미. ${titles}${more}`}
      accessibilityHint="이 더미의 책 목록을 보여 줘요"
      onPress={() => onPress(pile, index)}
      style={(s: WebPressState) => [
        styles.pile,
        {
          width: pile.width + RIBBON_OUT * 2,
          height: areaHeight,
          transform: [{ translateY: s.hovered ? -4 : s.pressed ? -2 : 0 }],
        },
      ]}>
      <View style={{ gap: LAYER_GAP, alignItems: 'center' }}>
        {pile.books.map((b) => (
          <LyingBookView key={b.item.workId} book={b} shelf={shelf} />
        ))}
      </View>
    </Pressable>
  );
});

/** 더미 아래 문구 — "2026 · 12권" */
export function PileCaption({
  pile,
  shelf,
  width,
}: {
  pile: BookPile;
  shelf: ShelfPalette;
  width: number;
}) {
  return (
    <WallText tone={shelf} numberOfLines={2} style={{ width }} textStyle={styles.caption}>
      {pile.caption}
    </WallText>
  );
}

const styles = StyleSheet.create({
  pile: { justifyContent: 'flex-end', alignItems: 'center' },
  body: {
    flex: 1,
    justifyContent: 'center',
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    overflow: 'hidden',
  },
  title: { fontFamily: fonts.sansBold, textAlign: 'center' },
  band: { position: 'absolute', top: 0, bottom: 0, width: 2, opacity: 0.35 },
  bandLeft: { left: 4 },
  bandRight: { right: 4 },
  edge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 },
  ribbon: {
    position: 'absolute',
    right: -RIBBON_OUT,
    width: RIBBON_OUT + 4,
    height: 6,
    borderTopRightRadius: 1,
    borderBottomRightRadius: 1,
  },
  caption: {
    fontFamily: fonts.sansMedium,
    textAlign: 'center',
  },
});
