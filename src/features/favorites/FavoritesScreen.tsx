import { router, Stack } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { HeartButton } from '@/components/HeartButton';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import {
  favoriteCounts,
  listFavorites,
  type Favorite,
  type FavoriteFilter,
} from '@/domain/favorite';
import { gridColumns } from '@/domain/layout';
import { SCOPE_OPTIONS } from '@/features/review/scopeOptions';
import { CONTENT_MAX_WIDTH, isWeb, type WebPressState } from '@/lib/responsive';
import { useFavorites } from '@/queries/favorites';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { useToggleFavorite } from './useToggleFavorite';

/** 웹 넓은 화면 카드 최소 폭 — 1120px 에서 3열, 좁으면 한 줄에 하나 */
const CARD_MIN_WIDTH = 320;
const GAP = spacing.md;

const EMPTY_TITLE: Record<FavoriteFilter, string> = {
  all: '아직 찜한 작품이 없어요',
  movie: '찜한 영화가 없어요',
  book: '찜한 책이 없어요',
};

/** 찜한 작품 — 전체/영화/책, 최근 찜한 순. 누르면 상세, 하트로 바로 풀기. iOS 와 웹이 같이 씀(웹은 넓으면 여러 열) */
export function FavoritesScreen() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const favorites = useFavorites();
  const { set } = useToggleFavorite();
  const [filter, setFilter] = useState<FavoriteFilter>('all');

  const all = favorites.data ?? [];
  const list = listFavorites(all, filter);
  const count = favoriteCounts(all)[filter];
  const padding = isWeb ? spacing.xl : spacing.lg;
  const columns = isWeb
    ? gridColumns(Math.min(width, CONTENT_MAX_WIDTH) - padding * 2, CARD_MIN_WIDTH, GAP)
    : 1;

  return (
    <View style={[styles.root, { backgroundColor: colors.page }]}>
      <Stack.Screen options={{ title: '찜한 작품', headerShown: !isWeb }} />
      {favorites.isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
      ) : !favorites.data ? (
        <View style={styles.center}>
          <Text color="textSecondary">{favorites.error?.message}</Text>
          <Button label="다시 시도" variant="secondary" onPress={() => favorites.refetch()} />
        </View>
      ) : (
        <FlatList
          // 열 수는 그린 뒤에 바꿀 수 없어 바뀌면 새로 그림
          key={columns}
          data={list}
          numColumns={columns}
          keyExtractor={(f) => f.workId}
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={[styles.content, { padding }]}
          columnWrapperStyle={columns > 1 ? styles.columns : undefined}
          ListHeaderComponent={
            <View style={styles.header}>
              {isWeb ? (
                <Text variant="title" accessibilityRole="header">
                  찜한 작품
                </Text>
              ) : null}
              <View style={isWeb && styles.scope}>
                <Segmented<FavoriteFilter>
                  options={SCOPE_OPTIONS}
                  value={filter}
                  onChange={setFilter}
                />
              </View>
              {list.length ? (
                <Text variant="caption" color="textSecondary">
                  {count}개 · 최근 찜한 순
                </Text>
              ) : null}
            </View>
          }
          ListEmptyComponent={<Empty filter={filter} />}
          renderItem={({ item }) => (
            // 마지막 줄에 카드가 모자라도 같은 폭
            <View style={columns > 1 ? { width: `${100 / columns}%`, flexShrink: 1 } : undefined}>
              <FavoriteCard
                item={item}
                onRemove={() => set({ workId: item.workId, favorite: false })}
              />
            </View>
          )}
        />
      )}
    </View>
  );
}

function FavoriteCard({ item, onRemove }: { item: Favorite; onRemove: () => void }) {
  const { colors } = useTheme();
  const kind = item.type === 'movie' ? '영화' : '책';
  const people = item.creators.slice(0, 2).join(', ');
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={[`${kind} ${item.title}`, people, '상세 보기']
          .filter(Boolean)
          .join(', ')}
        onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId } })}
        style={({ pressed, hovered }: WebPressState) => [
          styles.open,
          (pressed || hovered) && styles.dim,
        ]}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={60}
        />
        <View style={styles.texts}>
          <Text
            variant="small"
            style={{ color: item.type === 'movie' ? colors.movie : colors.bookText }}>
            {kind}
          </Text>
          <Text variant="bodyMedium" numberOfLines={2}>
            {item.title}
          </Text>
          {people ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {people}
            </Text>
          ) : null}
        </View>
      </Pressable>
      <HeartButton title={item.title} favorite onPress={onRemove} />
    </View>
  );
}

function Empty({ filter }: { filter: FavoriteFilter }) {
  return (
    <View style={styles.empty}>
      <Text variant="heading">{EMPTY_TITLE[filter]}</Text>
      <Text color="textSecondary" style={styles.centerText}>
        검색 결과나 작품 상세에서 하트를 누르면 여기에 모여요.
      </Text>
      <Button label="작품 찾기" onPress={() => router.push('/search')} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loading: { marginTop: spacing.xxxl },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: {
    gap: GAP,
    paddingBottom: spacing.xxxl,
    width: '100%',
    maxWidth: CONTENT_MAX_WIDTH,
    alignSelf: 'center',
  },
  columns: { gap: GAP },
  header: { gap: spacing.md, marginBottom: spacing.xs },
  scope: { maxWidth: 280 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.card,
    borderWidth: 1,
    paddingRight: spacing.xs,
  },
  open: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  dim: { opacity: 0.7 },
  texts: { flex: 1, minWidth: 0, gap: spacing.xxs },
  empty: { alignItems: 'center', gap: spacing.md, paddingTop: spacing.xxxl },
  centerText: { textAlign: 'center' },
});
