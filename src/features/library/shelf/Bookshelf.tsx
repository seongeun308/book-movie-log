import { FlashList } from '@shopify/flash-list';
import { router } from 'expo-router';
import { useCallback, type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { SHELF_SCALE_MOBILE, shelfCountLabel, type ShelfRow, type ShelfSort } from '@/domain/shelf';
import type { WorkListItem } from '@/domain/workList';
import { Alert } from '@/lib/alert';
import { showActions } from '@/lib/actionSheet';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, shelfPalettes, spacing } from '@/theme/tokens';

import { ShelfRowView, type Book, type ShelfDims } from './ShelfRowView';
import { useShelf } from './useShelf';

/** iOS 11 — 신국판 책 + 책갈피 여유 */
export const MOBILE_DIMS: ShelfDims = {
  rowHeight: Math.round(270 * SHELF_SCALE_MOBILE.heightPxPerMm) + 14,
  gap: 1,
  bookendWidth: 18,
  inset: 10,
};

const FADE = 72;

type Props = {
  items: readonly WorkListItem[];
  sort: ShelfSort;
  /** 선반 폭 (화면 폭 - 좌우 여백) */
  width: number;
  header: ReactElement;
  /** 목록이 바뀌면(정렬) 다시 처음 칸부터 — FlashList key 로도 씀 */
  resetKey: string;
};

export const openSpineSheet = (workId: string) =>
  router.push({ pathname: '/sheets/spine', params: { workId } });

/**
 * 11 도서 서재 · 책장 (iOS) — 책등을 선반 칸에 세움. 칸 단위로 이어 붙이는 무한 스크롤,
 * 더 있으면 아래 가장자리를 벽 색으로 흐리게, 끝에 "86권 중 N권".
 * 책 탭 → 상세, 길게 누르기 → 책등 색 바꾸기 · 책등 사진(준비 중) · 상태 바꾸기.
 */
export function Bookshelf({ items, sort, width, header, resetKey }: Props) {
  const { scheme } = useTheme();
  const shelf = shelfPalettes[scheme];
  const { rows, books, total, done, more } = useShelf(
    items,
    sort,
    width,
    SHELF_SCALE_MOBILE,
    MOBILE_DIMS,
  );

  const open = useCallback(
    (b: Book) => router.push({ pathname: '/work/[id]', params: { id: b.item.workId } }),
    [],
  );
  const actions = useCallback((b: Book) => {
    const it = b.item;
    showActions(
      it.title,
      [
        { label: '책등 색 바꾸기', onPress: () => openSpineSheet(it.workId) },
        {
          label: '책등 사진 찍기 (준비 중)',
          onPress: () =>
            Alert.alert('준비 중이에요', '실제 책등 사진으로 바꾸는 기능은 곧 열릴 예정이에요.'),
        },
        {
          label: '상태 바꾸기',
          onPress: () =>
            router.push({
              pathname: '/sheets/status',
              params: {
                workId: it.workId,
                type: it.type,
                title: it.title,
                mode: 'change',
                recordId: it.latestRecordId,
              },
            }),
        },
      ],
      // 다른 시트를 띄우므로 액션 시트가 닫힌 뒤
      { waitForDismiss: true },
    );
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: ShelfRow<Book> }) => (
      <ShelfRowView
        row={item}
        shelf={shelf}
        dims={MOBILE_DIMS}
        onPress={open}
        onLongPress={actions}
      />
    ),
    [shelf, open, actions],
  );

  const footer =
    total > 0 ? (
      <Text style={[styles.count, { color: shelf.muted }]}>{shelfCountLabel(books, total)}</Text>
    ) : null;

  return (
    <View style={[styles.root, { backgroundColor: shelf.wall }]}>
      <FlashList
        key={resetKey}
        data={rows}
        keyExtractor={(r) => r.key}
        getItemType={(r) => r.kind}
        renderItem={renderItem}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        onEndReached={more}
        onEndReachedThreshold={0.6}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        style={{ backgroundColor: shelf.wall }}
      />
      {/* 더 있으면 아래 가장자리 흐림 — 벽 색으로 사라지게 */}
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl },
  count: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingVertical: spacing.lg,
  },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
});
