import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  groupSearchItems,
  representative,
  type SearchGroup,
  type SearchItem,
  type SearchScope,
} from '@/domain/search';
import { REWATCH_LABEL } from '@/domain/status';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { ApiError, useImportWork, useWorkSearch } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { SearchResultCard } from './SearchResultCard';
import { Alert } from '@/lib/alert';

const SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const;

/** 03 검색 — 300ms 디바운스, 범위 탭, 판본 묶음, 내 기록 표시, 결과 없음(25)·실패(27) */
export function SearchScreen() {
  const { colors } = useTheme();
  // 웹 상단 메뉴 검색창에서 넘어온 검색어 (W10)
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [text, setText] = useState(q ?? '');
  const [lastQ, setLastQ] = useState(q);
  if (q !== lastQ) {
    setLastQ(q);
    if (q) setText(q);
  }
  const [scope, setScope] = useState<SearchScope>('all');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const query = useDebouncedValue(text.trim(), 300);
  const search = useWorkSearch(query, scope);
  const importWork = useImportWork();
  const importing = importWork.isPending ? importWork.variables : null;

  const groups = search.data ? groupSearchItems(search.data.items) : [];
  const showingStale = search.isPlaceholderData || query !== text.trim();

  const openSheet = (
    item: SearchItem,
    workId: string,
    editionId: string | null,
    mode: 'create' | 'newRound',
  ) =>
    router.push({
      pathname: '/sheets/status',
      params: { workId, editionId: editionId ?? '', type: item.type, title: item.title, mode },
    });

  const register = (item: SearchItem, mode: 'create' | 'newRound', attachToWorkId?: string) => {
    importWork.mutate(
      item.type === 'movie'
        ? {
            type: 'movie',
            source: item.source === 'kobis' ? 'kobis' : 'tmdb',
            sourceId: item.sourceId,
          }
        : { type: 'book', isbn13: item.isbn13 ?? item.sourceId, attachToWorkId },
      {
        onSuccess: ({ workId, editionId }) => openSheet(item, workId, editionId, mode),
        onError: (e) =>
          Alert.alert(
            item.type === 'movie' ? '영화 정보를 불러오지 못했어요' : '책 정보를 불러오지 못했어요',
            e instanceof ApiError ? e.message : '잠시 후 다시 시도해 주세요.',
            [
              { text: '직접 등록하기', onPress: goManual },
              { text: '확인', style: 'cancel' },
            ],
          ),
      },
    );
  };

  // 이미 기록한 작품 → 다시 보기/읽기 확인, 다른 판본 → 두 갈래 선택 (SCREENS 03)
  const choose = (item: SearchItem) => {
    const again = REWATCH_LABEL[item.type];
    if (item.recorded) {
      const workId = item.recorded.workId;
      Alert.alert('이미 기록한 작품이에요', `${again}로 새 회차를 추가할까요?`, [
        { text: `${again}로 추가`, onPress: () => register(item, 'newRound') },
        { text: '기록 보기', onPress: () => router.push(`/work/${workId}`) },
        { text: '취소', style: 'cancel' },
      ]);
    } else if (item.otherEdition) {
      const workId = item.otherEdition.workId;
      Alert.alert('다른 판본을 기록한 책이에요', '같은 책을 다른 판본으로 다시 읽는 건가요?', [
        { text: '다른 판본으로 다시 읽기', onPress: () => register(item, 'newRound', workId) },
        { text: '별개의 책으로 추가', onPress: () => register(item, 'create') },
        { text: '취소', style: 'cancel' },
      ]);
    } else register(item, 'create');
  };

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
        busy={importing !== null && importKey(importing) === i.sourceId}
        disabled={importWork.isPending}
        onPress={() => choose(i)}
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
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.top}>
        <View style={[styles.inputBox, { backgroundColor: colors.surface }]}>
          <SymbolView
            name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            tintColor={colors.textSecondary}
            size={16}
          />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="영화·책 제목, 감독, 저자"
            placeholderTextColor={colors.textDisabled}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
            accessibilityLabel="검색어"
            style={[styles.input, { color: colors.text }]}
          />
        </View>
        <Segmented<SearchScope> options={SCOPES} value={scope} onChange={setScope} />
      </View>

      {!query ? (
        <Hint />
      ) : search.isError && !search.data ? (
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
            search.data?.failedSources.length ? (
              <Text variant="caption" color="textSecondary" style={styles.notice}>
                {search.data.failedSources.some((s) => s === 'kakao')
                  ? '책 정보를 불러오지 못했어요. 영화 결과만 보여요.'
                  : '영화 정보를 불러오지 못했어요. 책 결과만 보여요.'}
              </Text>
            ) : undefined
          }
          ListEmptyComponent={showingStale ? undefined : <EmptyState />}
          ListFooterComponent={groups.length ? <ManualLink /> : undefined}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

function importKey(input: { type: string; sourceId?: string; isbn13?: string }) {
  return 'isbn13' in input ? input.isbn13 : input.sourceId;
}

const goManual = () => router.push('/manual-add');

function Hint() {
  return (
    <View style={styles.center}>
      <Text color="textSecondary" style={styles.centerText}>
        영화는 제목이나 원제로,{'\n'}책은 제목·저자로 찾아보세요.
      </Text>
    </View>
  );
}

/** 25 검색 결과 없음 */
function EmptyState() {
  return (
    <View style={styles.center}>
      <Text variant="heading">찾는 작품이 없어요</Text>
      <Text color="textSecondary" style={styles.centerText}>
        원제나 감독·작가 이름으로 다시 찾아보세요.{'\n'}독립출판물·영화제 상영작은 직접 등록할 수
        있어요.
      </Text>
      <Button label="직접 등록하기" variant="secondary" onPress={goManual} />
    </View>
  );
}

/** 27 외부 API 실패 */
function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const offline = error instanceof ApiError && error.code === 'network';
  return (
    <View style={styles.center}>
      <Text variant="heading">작품 정보를 불러오지 못했어요</Text>
      <Text color="textSecondary" style={styles.centerText}>
        {offline
          ? '인터넷 연결을 확인한 뒤 다시 시도해 주세요.'
          : '영화·책 정보 서비스가 잠시 응답하지 않아요.\n조금 뒤 다시 시도하거나 직접 등록해 주세요.'}
      </Text>
      <View style={styles.actions}>
        <Button label="다시 시도" onPress={onRetry} />
        <Button label="직접 등록하기" variant="secondary" onPress={goManual} />
      </View>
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
  input: { flex: 1, fontFamily: fonts.sans, fontSize: 16, paddingVertical: spacing.sm },
  list: { paddingBottom: spacing.xxxl },
  stale: { opacity: 0.6 },
  loading: { marginTop: spacing.xxl },
  notice: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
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
