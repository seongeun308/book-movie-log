import { router } from 'expo-router';
import { useCallback, useEffect, useState, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { FadeOut } from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { PageContainer } from '@/components/PageContainer';
import { RatingStars } from '@/components/RatingStars';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { SHELF_SCALE_WEB, shelfCountLabel, type ShelfRow, type ShelfSort } from '@/domain/shelf';
import { roundBadge } from '@/domain/stats';
import { statusLabel } from '@/domain/status';
import { headingSaysAll } from '@/domain/library';
import type { WorkListItem } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { DEFAULT_SHELF_DECOR, type ShelfDecor, wallPhoto } from '@/domain/decor';
import { shelfPalette } from '@/theme/decor';
import { duration, easing } from '@/theme/motion';
import { radius, spacing } from '@/theme/tokens';

import { Reveal } from '@/components/motion/Reveal';
import { RevealSeen, useFirstReveal } from '../useFirstReveal';
import { WallBackdrop } from '../WallBackdrop';
import { WallText } from '../WallText';
import { openSpineSheet } from './Bookshelf';
import { ShelfRowView, type Book, type ShelfDims } from './ShelfRowView';
import { useShelf } from './useShelf';

/** W5 — 큰 판형(270mm) + 위로 빠지는 여유 */
const WEB_DIMS: ShelfDims = {
  rowHeight: Math.round(270 * SHELF_SCALE_WEB.heightPxPerMm) + 24,
  gap: 2,
  bookendWidth: 22,
  propWidth: 46,
  inset: 16,
};
/** 선반 판(윗면 5 + 앞면 12 + 그림자 5) — 요약 카드를 판 위에 맞춤 */
const BOARD = 22;
const CARD_WIDTH = 300;
const CARD_GAP = 14;
const FADE = 96;

type Props = {
  items: readonly WorkListItem[];
  sort: ShelfSort;
  /** 본문 폭 (PageContainer 안쪽) */
  width: number;
  header: ReactElement;
  /** 정렬·필터가 바뀌면 처음 칸부터 */
  resetKey: string;
  /** 21 서재 꾸미기 — 벽지 · 책장 재질 · 소품 */
  decor?: ShelfDecor;
};

/**
 * W5 책 서재 · 책장 — 화면 폭 전체 벽(#EFEAE2) 위에 연도 글자 + 나무 선반 여러 단.
 * 책등을 누르면 살짝 위로 빠지면서(spring.object) 옆에 요약 카드(표지 · 제목 · 저자 · 평점 · 읽은 횟수 · 상세 보기).
 * 다른 책등을 누르면 앞 책은 제자리로 내려앉고 카드도 그 책 옆으로.
 * 처음 보이는 선반만 책이 한 칸씩 차례로 나타남(useFirstReveal) — 다시 붙는 칸 · 더 불러온 칸은 그대로.
 * 칸 단위 세로 무한 스크롤, 더 있으면 아래 가장자리 흐림, 끝에 "86권 중 N권".
 */
export function BookshelfWeb({
  items,
  sort,
  width,
  header,
  resetKey,
  decor = DEFAULT_SHELF_DECOR,
}: Props) {
  const { scheme, colors } = useTheme();
  const shelf = shelfPalette(decor.wallpaper, decor.material, scheme);
  // 벽지가 없으면 다른 화면과 같은 바탕 (연말 눈도 비침)
  const bare = decor.wallpaper === 'none';
  const { rows, books, total, done, more, reset } = useShelf(
    items,
    sort,
    width,
    SHELF_SCALE_WEB,
    WEB_DIMS,
    decor.props,
  );
  const [selected, setSelected] = useState<string | null>(null);
  const reveal = useFirstReveal(resetKey);

  // 정렬·필터를 바꾸면 처음 칸부터, 고른 책도 내려놓음
  const [seenKey, setSeenKey] = useState(resetKey);
  if (seenKey !== resetKey) {
    setSeenKey(resetKey);
    setSelected(null);
    reset();
  }

  // Esc 로 요약 카드 닫기
  useEffect(() => {
    if (!selected || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelected(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected]);

  const toggle = useCallback(
    (b: Book) => setSelected((cur) => (cur === b.item.workId ? null : b.item.workId)),
    [],
  );

  const renderItem = ({ item: row, index }: { item: ShelfRow<Book>; index: number }) => {
    const pick = row.kind === 'shelf' ? row.books.find((b) => b.item.workId === selected) : null;
    return (
      <View style={[styles.band, pick && styles.raised]}>
        <RevealSeen plan={reveal} id={row.key} />
        <PageContainer>
          <ShelfRowView
            enterOrder={reveal.orderOf(row.key, index)}
            row={row}
            shelf={shelf}
            dims={WEB_DIMS}
            onPress={toggle}
            selectedId={selected}
            overlay={
              pick && row.kind === 'shelf' ? (
                <SummaryCard
                  key={pick.item.workId}
                  book={pick}
                  left={cardLeft(row.books, pick, width, row.prop === 'lamp')}
                  onClose={() => setSelected(null)}
                />
              ) : null
            }
          />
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
        key={resetKey}
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={renderItem}
        extraData={selected}
        ListHeaderComponent={
          // 머리는 화면 바탕 위, 벽지는 그 아래부터 — 어두운 벽지에서도 글자가 읽히게
          <View style={[styles.head, { backgroundColor: bare ? colors.page : colors.background }]}>
            {header}
          </View>
        }
        ListFooterComponent={
          total > 0 ? (
            <View style={[styles.band, styles.footer]}>
              {headingSaysAll(rows, done) ? null : (
                <WallText tone={shelf} style={styles.count}>
                  {shelfCountLabel(books, total)}
                </WallText>
              )}
            </View>
          ) : undefined
        }
        onEndReached={more}
        onEndReachedThreshold={0.8}
        initialNumToRender={8}
        windowSize={9}
      />
      {!done ? (
        <View
          pointerEvents="none"
          style={[
            styles.fade,
            {
              backgroundImage: `linear-gradient(to bottom, ${shelf.wall}00 0%, ${shelf.wall} 100%)`,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

/** 요약 카드 왼쪽 위치 — 고른 책 오른쪽, 자리가 없으면 왼쪽 (왼쪽 끝 조명 자리는 건너뜀) */
function cardLeft(books: readonly Book[], pick: Book, width: number, lamp: boolean): number {
  let x = WEB_DIMS.inset + (lamp ? WEB_DIMS.propWidth + WEB_DIMS.gap : 0);
  for (const b of books) {
    if (b === pick) break;
    x += b.width + WEB_DIMS.gap;
  }
  const right = x + pick.width + CARD_GAP;
  if (right + CARD_WIDTH <= width) return right;
  return Math.max(0, x - CARD_GAP - CARD_WIDTH);
}

function SummaryCard({ book, left, onClose }: { book: Book; left: number; onClose: () => void }) {
  const { colors } = useTheme();
  const it = book.item;
  const badge = roundBadge(it.roundCount);
  return (
    <Reveal
      accessibilityRole="summary"
      exiting={FadeOut.duration(duration.fast).easing(easing.in)}
      style={[
        styles.card,
        { left, bottom: BOARD + 6, backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      <View style={styles.cardTop}>
        <Cover
          uri={it.coverUrl}
          cacheKey={it.coverCacheKey}
          title={it.title}
          type="book"
          width={72}
          fallbackColor={book.color}
        />
        <View style={styles.cardMeta}>
          <Text variant="bodyMedium" numberOfLines={2}>
            {it.title}
          </Text>
          {it.creators.length ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {it.creators.join(', ')}
            </Text>
          ) : null}
          {it.rating !== null ? <RatingStars value={it.rating} size={14} /> : null}
          <Text variant="caption" color="textSecondary">
            {statusLabel('book', it.status)}
            {badge ? ` · ${badge}` : ''}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="요약 닫기"
          onPress={onClose}
          hitSlop={8}
          style={styles.close}>
          <SymbolView name="xmark" tintColor={colors.textSecondary} size={16} />
        </Pressable>
      </View>
      <View style={styles.cardButtons}>
        <Button
          label="상세 보기"
          onPress={() => router.push({ pathname: '/work/[id]', params: { id: it.workId } })}
        />
        <Button label="책등 색" variant="secondary" onPress={() => openSpineSheet(it.workId)} />
      </View>
    </Reveal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingTop: spacing.xxl },
  band: { width: '100%' },
  // 요약 카드가 위 선반에 걸치면 그 줄을 위로 (뒤 줄이 카드를 덮지 않게)
  raised: { zIndex: 2 },
  footer: { paddingTop: spacing.lg, paddingBottom: 80 },
  count: { alignSelf: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
  card: {
    position: 'absolute',
    width: CARD_WIDTH,
    padding: spacing.lg,
    gap: spacing.md,
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    boxShadow: '0 8px 24px rgba(0,0,0,0.18)',
  },
  cardTop: { flexDirection: 'row', gap: spacing.md },
  cardMeta: { flex: 1, gap: spacing.xs },
  close: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  cardButtons: { flexDirection: 'row', gap: spacing.sm },
});
