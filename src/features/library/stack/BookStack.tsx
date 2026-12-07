import { useCallback, useMemo, type ReactElement } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';

import { SHELF_SCALE_MOBILE } from '@/domain/shelf';
import { stackPiles, stackSummary, type StackSort } from '@/domain/stack';
import type { WorkListItem } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { DEFAULT_SHELF_DECOR, type ShelfDecor } from '@/domain/decor';
import { shelfPalette } from '@/theme/decor';
import { fonts, spacing } from '@/theme/tokens';

import { WallBackdrop } from '../WallBackdrop';
import { LAYER_GAP, openPile, PileCaption, PileView, RIBBON_OUT, type BookPile } from './PileView';

/** 어긋남 최대 (px). 더미 사이 간격은 양옆 책갈피 여유(RIBBON_OUT × 2) */
const MAX_OFFSET = 6;
const FLOOR = 3;
/** 위 머리(제목·탭·보기·정렬) + 아래 탭 막대 + 문구 자리 — 더미 높이를 화면에 맞출 때 뺌 */
const CHROME = 400;
const MIN_AREA = 220;
const MAX_AREA = 560;

type Props = {
  items: readonly WorkListItem[];
  sort: StackSort;
  byYear: boolean;
  header: ReactElement;
  /** 21 서재 꾸미기 — 벽지 · 바닥(책장 재질 색) */
  decor?: ShelfDecor;
};

/**
 * 12 도서 서재 · 쌓아보기 (iOS) — 눕힌 책 더미를 가로로 밀어서 봄.
 * 바닥 선은 화면 끝까지 이어지고, 다음 더미가 오른쪽 끝에 걸쳐 보임. 상단 "더미 N개 · N권".
 * 더미 높이는 화면 높이에 맞춰(최대 15권), 더미를 누르면 바텀시트로 그 더미의 책 목록.
 */
export function BookStack({ items, sort, byYear, header, decor = DEFAULT_SHELF_DECOR }: Props) {
  const { scheme, colors } = useTheme();
  const shelf = shelfPalette(decor.wallpaper, decor.material, scheme);
  const { height } = useWindowDimensions();
  const area = Math.min(MAX_AREA, Math.max(MIN_AREA, height - CHROME));

  const piles = useMemo(
    () =>
      stackPiles(items, {
        sort,
        byYear,
        scale: SHELF_SCALE_MOBILE,
        maxOffset: MAX_OFFSET,
        maxHeight: area,
        gap: LAYER_GAP,
      }),
    [items, sort, byYear, area],
  );

  const renderItem = useCallback(
    ({ item, index }: { item: BookPile; index: number }) => (
      <View style={styles.slot}>
        <PileView pile={item} index={index} shelf={shelf} areaHeight={area} onPress={openPile} />
        <View style={styles.captionRow}>
          <PileCaption pile={item} shelf={shelf} width={item.width + RIBBON_OUT * 2} />
        </View>
      </View>
    ),
    [shelf, area],
  );

  return (
    <View style={[styles.root, { backgroundColor: shelf.wall }]}>
    <WallBackdrop backdrop={shelf.backdrop} />
    <ScrollView
      style={styles.list}
      contentContainerStyle={styles.content}
      contentInsetAdjustmentBehavior="automatic">
      {/* 머리(제목 · 탭)는 화면 바탕 위 — 어두운 벽지에서도 글자가 읽히게 */}
      <View style={[styles.head, { backgroundColor: colors.background }]}>{header}</View>
      <Text style={[styles.summary, { color: shelf.muted }]}>{stackSummary(piles)}</Text>
      <View>
        {/* 바닥 선 — 스크롤과 상관없이 화면 끝까지 이어짐 */}
        <View
          pointerEvents="none"
          style={[
            styles.floor,
            {
              top: area,
              backgroundColor: shelf.boardFront,
              backgroundImage: shelf.boardImage ?? undefined,
            },
          ]}
        />
        <View
          pointerEvents="none"
          style={[
            styles.floorShadow,
            {
              top: area + FLOOR,
              backgroundImage: `linear-gradient(to bottom, ${shelf.shadow} 0%, ${shelf.wall}00 100%)`,
            },
          ]}
        />
        <FlatList
          horizontal
          data={piles}
          keyExtractor={(p) => p.key}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
          initialNumToRender={4}
          windowSize={5}
        />
      </View>
    </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { backgroundColor: 'transparent' },
  content: { paddingBottom: spacing.xxl },
  head: { paddingHorizontal: spacing.lg },
  summary: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
  },
  row: { paddingHorizontal: spacing.lg - RIBBON_OUT },
  slot: { alignItems: 'center' },
  captionRow: { paddingTop: FLOOR + spacing.sm },
  floor: { position: 'absolute', left: 0, right: 0, height: FLOOR },
  floorShadow: { position: 'absolute', left: 0, right: 0, height: 8 },
});
