import { useMemo, type ReactElement } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';

import { PageContainer } from '@/components/PageContainer';
import { SHELF_SCALE_WEB } from '@/domain/shelf';
import { pileRows, stackPiles, stackSummary, type StackSort } from '@/domain/stack';
import type { WorkListItem } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { DEFAULT_SHELF_DECOR, type ShelfDecor, wallPhoto } from '@/domain/decor';
import { shelfPalette, wallLabel } from '@/theme/decor';
import { fonts, spacing } from '@/theme/tokens';

import { Reveal } from '@/components/motion/Reveal';
import { RevealSeen, useFirstReveal } from '../useFirstReveal';
import { WallBackdrop } from '../WallBackdrop';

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
  /** 21 서재 꾸미기 — 벽지 · 바닥(책장 재질 색) */
  decor?: ShelfDecor;
};

type PileRow = { key: string; piles: { pile: BookPile; index: number }[]; area: number };

/**
 * W5 책 서재 · 쌓아보기 — 벽(#EFEAE2) 위에 더미를 왼쪽부터 늘어놓고 폭이 차면 다음 줄로(줄바꿈).
 * 줄마다 바닥 선이 화면 폭 전체로 이어지고, 더미 아래 "2026 · 12권".
 * 더미를 누르면 가운데 모달로 그 더미의 책 목록(시트 라우트 /sheets/stack — 웹은 ModalFrame).
 * 처음 보이는 줄의 더미만 왼쪽 위부터 차례로 나타남(useFirstReveal) — 다시 붙는 줄은 그대로. 바닥 선은 늘 그대로.
 */
export function BookStackWeb({
  items,
  sort,
  byYear,
  width,
  header,
  decor = DEFAULT_SHELF_DECOR,
}: Props) {
  const { scheme, colors } = useTheme();
  const shelf = shelfPalette(decor.wallpaper, decor.material, scheme);
  // 벽지가 없으면 다른 화면과 같은 바탕 (연말 눈도 비침)
  const bare = decor.wallpaper === 'none';
  const reveal = useFirstReveal(`${sort}:${byYear}`);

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

  const renderItem = ({ item: row, index }: { item: PileRow; index: number }) => {
    const order = reveal.orderOf(row.key, index);
    return (
      <View style={styles.band}>
        <RevealSeen plan={reveal} id={row.key} />
        <View
          pointerEvents="none"
          style={[
            styles.floor,
            {
              top: BAND_TOP + row.area,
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
              top: BAND_TOP + row.area + FLOOR,
              backgroundImage: `linear-gradient(to bottom, ${shelf.shadow} 0%, ${shelf.wall}00 100%)`,
            },
          ]}
        />
        <PageContainer>
          <View style={styles.row}>
            {row.piles.map(({ pile, index: pileIndex }, i) => (
              <Reveal
                key={pile.key}
                index={(order ?? 0) + i}
                animate={order !== undefined}
                style={styles.slot}>
                <PileView
                  pile={pile}
                  index={pileIndex}
                  shelf={shelf}
                  areaHeight={row.area}
                  onPress={openPile}
                />
                <View style={styles.captionRow}>
                  <PileCaption pile={pile} shelf={shelf} width={pile.width + RIBBON_OUT * 2} />
                </View>
              </Reveal>
            ))}
          </View>
        </PageContainer>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: bare ? colors.page : shelf.wall }]}>
      {bare ? null : (
        <WallBackdrop
          backdrop={shelf.backdrop}
          photo={wallPhoto(decor)}
          photoPos={decor.photoPos}
        />
      )}
      <FlatList
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={renderItem}
        ListHeaderComponent={
          <View>
            <View
              style={[styles.head, { backgroundColor: bare ? colors.page : colors.background }]}>
              {header}
            </View>
            <PageContainer style={styles.summaryWrap}>
              <Text style={[styles.summary, wallLabel(shelf)]}>{stackSummary(piles)}</Text>
            </PageContainer>
          </View>
        }
        ListFooterComponent={<View style={styles.footer} />}
        initialNumToRender={4}
        windowSize={7}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingTop: spacing.xxl },
  band: { width: '100%', paddingTop: BAND_TOP },
  summaryWrap: { paddingTop: spacing.lg, paddingBottom: spacing.md },
  summary: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, alignSelf: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: PILE_GAP },
  slot: { alignItems: 'center' },
  captionRow: { paddingTop: FLOOR + spacing.sm, paddingBottom: spacing.md },
  floor: { position: 'absolute', left: 0, right: 0, height: FLOOR },
  floorShadow: { position: 'absolute', left: 0, right: 0, height: 10 },
  footer: { height: 80 },
});
