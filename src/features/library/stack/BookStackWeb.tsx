import { useMemo, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { PageContainer } from '@/components/PageContainer';
import { SHELF_SCALE_WEB } from '@/domain/shelf';
import { pileRows, stackPiles, stackSummary, type StackSort } from '@/domain/stack';
import type { WorkListItem } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, shelfPalettes, spacing } from '@/theme/tokens';

import { LAYER_GAP, openPile, PileCaption, PileView, RIBBON_OUT, type BookPile } from './PileView';

const MAX_OFFSET = 8;
/** 더미 높이 한도 — 15권이 대개 들어가고, 아주 두꺼운 책이 많으면 더 일찍 나눔 */
const MAX_HEIGHT = 560;
/** 더미 사이 (책갈피 여유 RIBBON_OUT × 2 에 더해) */
const PILE_GAP = spacing.xl;
/** 위로 살짝 뜨는(hover) 여유 */
const HEADROOM = spacing.lg;
const FLOOR = 4;
const BAND_TOP = spacing.xl;

type Props = {
  items: readonly WorkListItem[];
  sort: StackSort;
  byYear: boolean;
  /** 본문 폭 (PageContainer 안쪽) */
  width: number;
  header: ReactElement;
};

type PileRow = { key: string; piles: { pile: BookPile; index: number }[]; area: number };

/**
 * W5 책 서재 · 쌓아보기 — 벽(#EFEAE2) 위에 더미를 왼쪽부터 늘어놓고 폭이 차면 다음 줄로(줄바꿈).
 * 줄마다 바닥 선이 화면 폭 전체로 이어지고, 더미 아래 "2026 · 12권".
 * 더미를 누르면 가운데 모달로 그 더미의 책 목록(시트 라우트 /sheets/stack — 웹은 ModalFrame).
 */
export function BookStackWeb({ items, sort, byYear, width, header }: Props) {
  const { scheme } = useTheme();
  const shelf = shelfPalettes[scheme];

  const piles = useMemo(
    () =>
      stackPiles(items, {
        sort,
        byYear,
        scale: SHELF_SCALE_WEB,
        maxOffset: MAX_OFFSET,
        maxHeight: MAX_HEIGHT,
        gap: LAYER_GAP,
      }),
    [items, sort, byYear],
  );

  const rows = useMemo<PileRow[]>(() => {
    const slots = piles.map((pile, index) => ({ pile, index, width: pile.width + RIBBON_OUT * 2 }));
    return pileRows(slots, width, PILE_GAP).map((r) => ({
      key: r.map((s) => s.pile.key).join('|'),
      piles: r,
      area: Math.max(...r.map((s) => s.pile.height)) + HEADROOM,
    }));
  }, [piles, width]);

  const renderItem = ({ item: row }: { item: PileRow }) => (
    <View style={[styles.band, { backgroundColor: shelf.wall }]}>
      <View
        pointerEvents="none"
        style={[styles.floor, { top: BAND_TOP + row.area, backgroundColor: shelf.boardFront }]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.floorShadow,
          {
            top: BAND_TOP + row.area + FLOOR,
            backgroundImage: `linear-gradient(to bottom, ${shelf.shadow} 0%, ${shelf.wall}00 100%)`,
          },
        ]}
      />
      <PageContainer>
        <View style={styles.row}>
          {row.piles.map(({ pile, index }) => (
            <View key={pile.key} style={styles.slot}>
              <PileView
                pile={pile}
                index={index}
                shelf={shelf}
                areaHeight={row.area}
                onPress={openPile}
              />
              <View style={styles.captionRow}>
                <PileCaption pile={pile} shelf={shelf} width={pile.width + RIBBON_OUT * 2} />
              </View>
            </View>
          ))}
        </View>
      </PageContainer>
    </View>
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={(r) => r.key}
      renderItem={renderItem}
      ListHeaderComponent={
        <View>
          {header}
          <PageContainer style={styles.summaryWrap}>
            <Text style={[styles.summary, { color: shelf.muted }]}>{stackSummary(piles)}</Text>
          </PageContainer>
        </View>
      }
      ListFooterComponent={<View style={[styles.footer, { backgroundColor: shelf.wall }]} />}
      initialNumToRender={4}
      windowSize={7}
      contentContainerStyle={styles.content}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: spacing.xxl },
  band: { width: '100%', paddingTop: BAND_TOP },
  summaryWrap: { paddingBottom: spacing.md },
  summary: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: PILE_GAP },
  slot: { alignItems: 'center' },
  captionRow: { paddingTop: FLOOR + spacing.sm, paddingBottom: spacing.md },
  floor: { position: 'absolute', left: 0, right: 0, height: FLOOR },
  floorShadow: { position: 'absolute', left: 0, right: 0, height: 10 },
  footer: { height: 80 },
});
