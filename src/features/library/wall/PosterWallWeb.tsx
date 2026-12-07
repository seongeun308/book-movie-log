import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactElement } from 'react';
import { FlatList, Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { PageContainer } from '@/components/PageContainer';
import { RatingStars } from '@/components/RatingStars';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  cellWidth,
  frameSize,
  popoverLeft,
  posterLook,
  WALL_WEB,
  wallColumns,
  wallCountLabel,
  type WallRow,
  type WallSort,
} from '@/domain/posterWall';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { DEFAULT_WALL_DECOR, effectiveWallDecor, FRAME_BORDER, type WallDecor } from '@/domain/decor';
import { wallPalette } from '@/theme/decor';
import { fonts, radius, spacing } from '@/theme/tokens';

import { WallBackdrop } from '../WallBackdrop';
import { useWall } from './useWall';
import { WallRowView } from './WallRowView';

const CARD_WIDTH = 300;
const FADE = 96;

type Props = {
  items: readonly WorkListItem[];
  sort: WallSort;
  showPlanned: boolean;
  /** 본문 폭 (PageContainer 안쪽) */
  width: number;
  header: ReactElement;
  /** 정렬·필터·'볼 예정'이 바뀌면 처음 18편부터 */
  resetKey: string;
  onChangeStatus: (item: WorkListItem) => void;
  /** 벽 꾸미기(21) 자리 — 지금은 기본 벽 하나 */
  /** 21 서재 꾸미기 — 벽지 · 액자 */
  decor?: WallDecor;
};

/**
 * W4 영화 서재 · 포스터 벽 — 화면 폭 전체 벽(#D6D3CE) 위에 연도 명패로 구분된 흰 액자 포스터(약 6열).
 * 줄마다 위쪽 조명, 포스터에 마우스를 올리면 살짝 떠오름. 누르면 옆에 요약 카드
 * (포스터 · 제목 · 감독 · 평점 · 회차 · 상세 보기 · 상태 바꾸기), Esc 로 닫기.
 * 18편씩 세로 무한 스크롤, 더 있으면 아래 가장자리 흐림, 끝에 "48편 중 N편".
 */
export function PosterWallWeb({
  items,
  sort,
  showPlanned,
  width,
  header,
  resetKey,
  onChangeStatus,
  decor = DEFAULT_WALL_DECOR,
}: Props) {
  const { scheme, colors } = useTheme();
  const { wallpaper, frame } = effectiveWallDecor(decor);
  const wall = wallPalette(wallpaper, frame, scheme);
  const border = FRAME_BORDER[frame];
  const columns = wallColumns(width);
  const size = useMemo(
    () => frameSize(cellWidth(width, columns, WALL_WEB.gap), border.ratio, border.min),
    [width, columns, border],
  );
  const { rows, shown, total, done, more, reset } = useWall(items, sort, showPlanned, columns);
  const [selected, setSelected] = useState<string | null>(null);

  // 정렬·필터를 바꾸면 처음 18편부터, 연 카드도 닫음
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
    (it: WorkListItem) => setSelected((cur) => (cur === it.workId ? null : it.workId)),
    [],
  );

  const renderItem = ({ item: row }: { item: WallRow<WorkListItem> }) => {
    const index = row.kind === 'cells' ? row.items.findIndex((it) => it.workId === selected) : -1;
    const pick = row.kind === 'cells' && index >= 0 ? row.items[index] : null;
    return (
      <View style={[styles.band, pick && styles.raised]}>
        <PageContainer>
          <WallRowView
            row={row}
            size={size}
            gap={WALL_WEB.gap}
            wall={wall}
            onPress={toggle}
            selectedId={selected}
            overlay={
              pick ? (
                <SummaryCard
                  item={pick}
                  left={popoverLeft(index, size.width, WALL_WEB.gap, CARD_WIDTH, width)}
                  onClose={() => setSelected(null)}
                  onChangeStatus={onChangeStatus}
                />
              ) : null
            }
          />
        </PageContainer>
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: wall.wall }]}>
      <WallBackdrop backdrop={wall.backdrop} />
      <FlatList
        key={`${resetKey}:${columns}`}
        data={rows}
        keyExtractor={(r) => r.key}
        renderItem={renderItem}
        extraData={`${selected}:${size.width}`}
        ListHeaderComponent={
          // 머리는 화면 바탕 위, 벽지는 그 아래부터
          <View style={[styles.head, { backgroundColor: colors.background }]}>{header}</View>
        }
        ListFooterComponent={
          total > 0 ? (
            <View style={[styles.band, styles.footer]}>
              <RNText style={[styles.count, { color: wall.muted }]}>
                {wallCountLabel(shown, total)}
              </RNText>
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
              backgroundImage: `linear-gradient(to bottom, ${wall.wall}00 0%, ${wall.wall} 100%)`,
            },
          ]}
        />
      ) : null}
    </View>
  );
}

function SummaryCard({
  item,
  left,
  onClose,
  onChangeStatus,
}: {
  item: WorkListItem;
  left: number;
  onClose: () => void;
  onChangeStatus: (item: WorkListItem) => void;
}) {
  const { colors } = useTheme();
  const { badge, planned } = posterLook(item);
  const year = item.releaseDate?.slice(0, 4);
  return (
    <View
      accessibilityRole="summary"
      style={[styles.card, { left, backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardTop}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type="movie"
          width={72}
          fallbackColor={item.palette?.[0]}
          dimmed={planned}
        />
        <View style={styles.cardMeta}>
          <Text variant="bodyMedium" numberOfLines={2}>
            {item.title}
          </Text>
          {item.creators.length || year ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {[item.creators.join(', '), year].filter(Boolean).join(' · ')}
            </Text>
          ) : null}
          {item.rating !== null ? <RatingStars value={item.rating} size={14} /> : null}
          <Text variant="caption" color="textSecondary">
            {statusLabel('movie', item.status)}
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
          onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId } })}
        />
        <Button label="상태 바꾸기" variant="secondary" onPress={() => onChangeStatus(item)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingTop: spacing.xxl },
  band: { width: '100%' },
  // 요약 카드가 아래 줄에 걸치면 그 줄을 위로 (뒤 줄이 카드를 덮지 않게)
  raised: { zIndex: 2 },
  footer: { paddingTop: spacing.lg, paddingBottom: 80 },
  count: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: FADE },
  card: {
    position: 'absolute',
    top: spacing.xl,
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
