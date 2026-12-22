import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  groupSearchItems,
  isScopeFailure,
  representative,
  type SearchGroup,
  type SearchItem,
  type SearchScope,
} from '@/domain/search';
import { isWeb, useIsWideWeb } from '@/lib/responsive';
import { useSearchQuery } from '@/lib/useSearchQuery';
import { useWarmUpSearch, useWorkSearch } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { field, radius, spacing } from '@/theme/tokens';

import { useSearchFavorites } from '@/features/favorites/useSearchFavorites';
import { SearchedPeople } from '@/features/person/SearchedPeople';

import { goBarcode } from './goBarcode';
import { SearchResultCard } from './SearchResultCard';
import { EmptyState, ErrorState } from './SearchStates';
import { SearchResultsPage } from './SearchResultsPage';
import { goManual, useAddFromSearch } from './useAddFromSearch';

const SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const;

/** 03 검색 · 웹 넓은 화면은 W10 검색 결과 페이지 */
export function SearchScreen() {
  const wide = useIsWideWeb();
  useWarmUpSearch();
  return wide ? <SearchResultsPage /> : <MobileSearch />;
}

/** 03 검색 — 디바운스(한글 조합 중엔 대기), 범위 탭(화면에서 거름), 판본 묶음, 내 기록 표시, 결과 없음(25)·실패(27) */
function MobileSearch() {
  const { colors } = useTheme();
  // 웹 상단 메뉴 검색창에서 넘어온 검색어 (W10)
  // 바코드 스캔(scan-barcode)에서 돌아오면 isbn — 책 범위로 그 판본을 찾고 하나면 바로 고름
  const { q, isbn } = useLocalSearchParams<{ q?: string; isbn?: string }>();
  const [text, setText] = useState(isbn ?? q ?? '');
  const [scope, setScope] = useState<SearchScope>(isbn ? 'book' : 'all');
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    if (q) setText(q);
  }
  const [lastIsbn, setLastIsbn] = useState(isbn);
  if (isbn !== lastIsbn) {
    setLastIsbn(isbn);
    if (isbn) {
      setText(isbn);
      setScope('book');
    }
  }
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const query = useSearchQuery(text);
  const search = useWorkSearch(query, scope);
  const { choose, openDetail, pending, importingId } = useAddFromSearch();
  const favorites = useSearchFavorites();

  const groups = search.data ? groupSearchItems(search.data.items) : [];

  // 스캔한 ISBN 결과가 그 판본 하나면 바로 등록 흐름으로 (한 번만)
  const autoChosen = useRef<string | null>(null);
  const scanned =
    isbn && query === isbn && !search.isPlaceholderData
      ? search.data?.items.filter((i) => i.isbn13 === isbn)
      : undefined;
  const single = scanned?.length === 1 ? scanned[0] : undefined;
  useEffect(() => {
    if (!single || !isbn || autoChosen.current === isbn) return;
    autoChosen.current = isbn;
    choose(single);
  }, [single, isbn, choose]);
  const showingStale = search.isPlaceholderData || query !== text.trim();

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const renderGroup = ({ item: group }: { item: SearchGroup }) => {
    const main = representative(group);
    const others = group.items.filter((i) => i !== main);
    const open = expanded.has(group.key);
    const card = (i: SearchItem, nested = false) => (
      <SearchResultCard
        key={i.key}
        item={i}
        nested={nested}
        busy={importingId === i.sourceId}
        disabled={pending}
        favorite={{
          on: favorites.isFavorite(i),
          saving: favorites.isSaving(i),
          ready: favorites.ready,
          onToggle: () => favorites.toggle(i),
        }}
        onPress={() => openDetail(i)}
        onAdd={() => choose(i)}
      />
    );
    return (
      <View>
        {card(main)}
        {others.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => toggle(group.key)}
            style={styles.editions}>
            <Text variant="caption" color="textSecondary">
              {open ? '판본 접기' : `판본 ${group.items.length}개 보기`}
            </Text>
            <SymbolView
              name={{
                ios: open ? 'chevron.up' : 'chevron.down',
                android: 'expand_more',
                web: 'expand_more',
              }}
              tintColor={colors.textSecondary}
              size={12}
            />
          </Pressable>
        ) : null}
        {open ? others.map((o) => card(o, true)) : null}
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.page }]}>
      <View style={styles.top}>
        <View style={[styles.inputBox, { backgroundColor: colors.surface }]}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            tintColor={colors.textSecondary}
            size={16}
          />
          <TextInput
            autoComplete="off"
            value={text}
            onChangeText={setText}
            placeholder="영화·책 제목, 감독, 배우, 저자"
            placeholderTextColor={colors.textDisabled}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
            accessibilityLabel="검색어"
            style={[styles.input, { color: colors.text }]}
          />
          {isWeb ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="바코드로 찾기"
              hitSlop={8}
              onPress={goBarcode}
              style={styles.barcode}>
              <SymbolView name="barcode.viewfinder" tintColor={colors.text} size={22} />
            </Pressable>
          )}
        </View>
        <Segmented<SearchScope> options={SCOPES} value={scope} onChange={setScope} />
      </View>

      {!query ? (
        <Hint />
      ) : (search.isError && !search.data) || isScopeFailure(search.data) ? (
        <ErrorState error={search.error} onRetry={() => search.refetch()} />
      ) : search.isPending ? (
        <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
      ) : (
        <FlatList
          data={groups}
          keyExtractor={(g) => g.key}
          renderItem={renderGroup}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          style={showingStale && styles.stale}
          ListHeaderComponent={
            <>
              {search.data?.failedSources.length ? (
                <Text variant="caption" color="textSecondary" style={styles.notice}>
                  {search.data.failedSources.some((s) => s === 'kakao')
                    ? '책 정보를 불러오지 못했어요. 영화 결과만 보여요.'
                    : '영화 정보를 불러오지 못했어요. 책 결과만 보여요.'}
                </Text>
              ) : null}
              {/* 감독·배우·저자 이름으로 찾았으면 인물 상세 바로가기 (28) */}
              <View style={styles.people}>
                <SearchedPeople
                  items={search.data?.items}
                  query={query}
                  from={isWeb ? null : 'search'}
                />
              </View>
            </>
          }
          ListEmptyComponent={showingStale ? undefined : <EmptyState />}
          ListFooterComponent={groups.length ? <ManualLink /> : undefined}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

function Hint() {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <Text color="textSecondary" style={styles.centerText}>
        영화는 제목이나 원제로,{'\n'}책은 제목·저자나 ISBN으로 찾아보세요.
      </Text>
      {isWeb ? null : (
        <Pressable accessibilityRole="button" onPress={goBarcode} style={styles.hintBarcode}>
          <SymbolView name="barcode.viewfinder" tintColor={colors.textSecondary} size={18} />
          <Text variant="caption" color="textSecondary" style={styles.underline}>
            책 뒷면 바코드로 찾기
          </Text>
        </Pressable>
      )}
    </View>
  );
}

function ManualLink() {
  return (
    <Pressable accessibilityRole="link" onPress={goManual} style={styles.manual}>
      <Text variant="caption" color="textSecondary">
        찾는 작품이 없나요?{' '}
        <Text variant="caption" style={styles.underline}>
          직접 등록하기
        </Text>
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { padding: spacing.lg, gap: spacing.md },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.button,
    minHeight: 44,
  },
  input: { flex: 1, ...field.text, paddingVertical: spacing.sm },
  barcode: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
  hintBarcode: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, padding: spacing.sm },
  list: { paddingBottom: spacing.xxxl },
  stale: { opacity: 0.6 },
  loading: { marginTop: spacing.xxl },
  notice: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  people: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  editions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingLeft: spacing.lg + 52 + spacing.md,
    paddingBottom: spacing.sm,
    minHeight: 32,
  },
  center: { alignItems: 'center', gap: spacing.md, padding: spacing.xxl, paddingTop: spacing.xxxl },
  centerText: { textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  manual: { alignItems: 'center', padding: spacing.xl },
  underline: { textDecorationLine: 'underline' },
});
