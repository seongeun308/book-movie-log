import { memo, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { shelfPropSide, type ShelfBook, type ShelfRow } from '@/domain/shelf';
import type { WorkListItem } from '@/domain/workList';
import type { ShelfPalette } from '@/theme/decor';
import { fonts, spacing } from '@/theme/tokens';

import { Reveal } from '@/components/motion/Reveal';
import { ShelfProp } from './ShelfProp';
import { Spine } from './Spine';

export type Book = ShelfBook<WorkListItem>;

/** 선반 칸 치수 — 플랫폼마다 (domain SpineScale 과 같이 고름) */
export type ShelfDims = {
  /** 책이 서는 높이 (가장 큰 판형 + 책갈피 여유) */
  rowHeight: number;
  gap: number;
  bookendWidth: number;
  /** 소품(화분 · 조명) 폭 */
  propWidth: number;
  /** 선반 판 좌우 여백 */
  inset: number;
};

type Props = {
  row: ShelfRow<Book>;
  shelf: ShelfPalette;
  dims: ShelfDims;
  onPress: (book: Book) => void;
  onLongPress?: (book: Book) => void;
  /** W5 — 위로 빠진 책 */
  selectedId?: string | null;
  /** W5 — 고른 책 옆 요약 카드 (선반 위에 겹쳐 그림) */
  overlay?: ReactNode;
  /** 처음 묶음 등장 차례 — 선반 위 책이 한 칸씩 차례로 (없으면 연출 없음, 선반 판은 늘 그대로) */
  enterOrder?: number;
};

/**
 * 책장 한 줄 — 연도 명패 또는 책이 선 선반 한 칸.
 * 묶음 마지막 칸은 북엔드(켰을 때), 소품 칸은 조명이 왼쪽 끝 · 화분이 오른쪽 끝(북엔드 바깥).
 */
export const ShelfRowView = memo(function ShelfRowView({
  row,
  shelf,
  dims,
  onPress,
  onLongPress,
  selectedId,
  overlay,
  enterOrder,
}: Props) {
  if (row.kind === 'plaque') {
    return (
      <View style={styles.plaqueRow}>
        <View style={[styles.plaque, { backgroundColor: shelf.plaque }]}>
          <Text allowFontScaling={false} style={[styles.plaqueText, { color: shelf.onPlaque }]}>
            {row.label}
          </Text>
        </View>
        <Text style={[styles.plaqueCount, { color: shelf.muted }]}>
          {row.count.toLocaleString()}권
        </Text>
      </View>
    );
  }

  const side = row.prop ? shelfPropSide(row.prop) : null;
  const prop = row.prop ? (
    <ShelfProp kind={row.prop} width={dims.propWidth} colors={shelf.prop} />
  ) : null;
  return (
    <View style={styles.shelf}>
      <Reveal
        index={enterOrder}
        animate={enterOrder !== undefined}
        style={[
          styles.books,
          { height: dims.rowHeight, gap: dims.gap, paddingHorizontal: dims.inset },
        ]}>
        {side === 'left' ? prop : null}
        {row.books.map((b) => (
          <Spine
            key={b.item.workId}
            book={b}
            shelf={shelf}
            onPress={onPress}
            onLongPress={onLongPress}
            lifted={selectedId === b.item.workId}
          />
        ))}
        {row.bookend ? <Bookend shelf={shelf} width={dims.bookendWidth} /> : null}
        {side === 'right' ? (
          <>
            {/* 남는 폭을 띄워 화분을 끝으로 (간격 하나는 소품 자리에 이미 셈) */}
            <View style={[styles.flex, { marginLeft: -dims.gap }]} />
            {prop}
          </>
        ) : null}
      </Reveal>
      {/* 선반 판: 윗면 · 앞면 · 아래 그림자 */}
      <View
        style={[
          styles.boardTop,
          { backgroundColor: shelf.boardTop, backgroundImage: shelf.boardImage ?? undefined },
        ]}
      />
      <View
        style={[
          styles.boardFront,
          { backgroundColor: shelf.boardFront, backgroundImage: shelf.boardImage ?? undefined },
        ]}
      />
      <View style={[styles.boardShadow, { backgroundColor: shelf.shadow }]} />
      {overlay}
    </View>
  );
});

/** 북엔드 — ㄴ자 철판 (세운 판 + 바닥 판) */
function Bookend({ shelf, width }: { shelf: ShelfPalette; width: number }) {
  return (
    <View
      style={[styles.bookend, { width }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants">
      <View style={[styles.bookendPlate, { backgroundColor: shelf.bookend }]} />
      <View style={[styles.bookendBase, { backgroundColor: shelf.bookend }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  plaqueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  plaque: {
    paddingHorizontal: spacing.md,
    paddingVertical: 3,
    borderRadius: 3,
  },
  plaqueText: { fontFamily: fonts.sansBold, fontSize: 13, lineHeight: 18, letterSpacing: 1 },
  plaqueCount: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18 },
  shelf: { marginBottom: spacing.lg },
  books: { flexDirection: 'row', alignItems: 'flex-end' },
  flex: { flex: 1 },
  boardTop: { height: 5, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  boardFront: { height: 12 },
  boardShadow: { height: 5, marginHorizontal: 4, opacity: 0.8 },
  bookend: { height: 64, justifyContent: 'flex-end' },
  bookendPlate: { flex: 1, width: 4, borderTopLeftRadius: 2, borderTopRightRadius: 2 },
  bookendBase: { height: 3, width: '100%' },
});
