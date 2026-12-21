import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { CardGrid } from '@/components/CardGrid';
import { Chip } from '@/components/Chip';
import { PageContainer } from '@/components/PageContainer';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  EXTENT_BATCH_GROUPS,
  extentBatches,
  groupSearchItems,
  isScopeFailure,
  type SearchExtent,
  type SearchGroup,
  type SearchScope,
} from '@/domain/search';
import type { WebPressState } from '@/lib/responsive';
import { useSearchQuery } from '@/lib/useSearchQuery';
import {
  useRecordedSummaries,
  useSearchExtents,
  useWorkSearch,
  type RecordedSummary,
} from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { SearchedPeople } from '@/features/person/SearchedPeople';

import { EmptyState, ErrorState } from './SearchStates';
import { goManual, useAddFromSearch } from './useAddFromSearch';
import { WebSearchCard } from './WebSearchCard';

const SCOPES: { value: SearchScope; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'book', label: '책' },
  { value: 'movie', label: '영화' },
];

/**
 * W10 검색 결과 · 기록 추가 (웹 ≥768px) — 홈 검색바에서 Enter 로 넘어온 검색어(?q=)로 결과 페이지.
 * 맨 위 검색 칸에서 검색어를 고치면 입력을 따라(디바운스) 결과가 바뀜.
 * 전체/책/영화 칩 → 책 · 영화 묶음별 2열 카드 → 맨 아래 직접 등록. 결과 없음(25) · 실패(27).
 */
export function SearchResultsPage() {
  const { colors } = useTheme();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const query = (q ?? '').trim();
  const [scope, setScope] = useState<SearchScope>('all');
  // 범위는 화면에서 거름 — 칩을 바꿔도 새 요청 없음 (queries/works useWorkSearch)
  const search = useWorkSearch(query, scope);
  const add = useAddFromSearch();

  const groups = search.data ? groupSearchItems(search.data.items) : [];
  const recordedIds = groups.flatMap((g) =>
    g.items.map((i) => i.recorded?.workId).filter((id): id is string => !!id),
  );
  const summaries = useRecordedSummaries(recordedIds);
  const byWork = new Map((summaries.data ?? []).map((s) => [s.workId, s]));
  const books = groups.filter((g) => g.items[0].type === 'book');
  const movies = groups.filter((g) => g.items[0].type === 'movie');
  const stale = search.isPlaceholderData;

  // 쪽수·러닝타임은 카드가 뜬 뒤 따로 (검색 API 에 없음) — 화면에 보이는 묶음까지만, 스크롤하면 다음 묶음
  const [visible, setVisible] = useState({ key: '', count: EXTENT_BATCH_GROUPS });
  const resultKey = `${query}|${scope}`;
  const visibleCount = visible.key === resultKey ? visible.count : EXTENT_BATCH_GROUPS;
  const extents = useSearchExtents(stale ? [] : extentBatches([...books, ...movies], visibleCount));
  // 지금 보이는 곳(+반 화면)까지의 묶음 수를 스크롤 위치 비율로 어림 — 카드 높이가 거의 같아서 충분.
  // 화면 순서: 책 묶음 → 영화 묶음. 첫 화면은 onContentSizeChange 로
  const [viewport, setViewport] = useState(0);
  const reveal = (offset: number, contentHeight: number) => {
    if (!viewport || !contentHeight) return;
    const seen = Math.ceil(((offset + viewport * 1.5) / contentHeight) * groups.length);
    if (seen > visibleCount) setVisible({ key: resultKey, count: seen });
  };
  const scrollY = useRef(0);
  const onScroll = ({ nativeEvent: e }: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollY.current = e.contentOffset.y;
    reveal(e.contentOffset.y, e.contentSize.height);
  };

  const section = (title: string, list: SearchGroup[]) =>
    list.length ? (
      <Section
        title={title}
        count={list.length}
        groups={list}
        byWork={byWork}
        extents={extents}
        add={add}
      />
    ) : null;

  return (
    <>
      <Stack.Screen
        options={{ headerShown: false, title: query ? `${query} 검색` : '기록 추가' }}
      />
      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={200}
        onLayout={(e) => setViewport(e.nativeEvent.layout.height)}
        onContentSizeChange={(_w, h) => reveal(scrollY.current, h)}
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={styles.scroll}>
        <PageContainer style={styles.page}>
          {query ? (
            <View style={styles.head}>
              <View style={styles.query}>
                <QueryInput live />
              </View>
              <Text variant="title">
                &ldquo;{query}&rdquo; 검색 결과
                {search.data ? (
                  <Text variant="title" color="textSecondary">
                    {' '}
                    {groups.length}
                  </Text>
                ) : null}
              </Text>
              <View accessibilityRole="tablist" style={styles.chips}>
                {SCOPES.map((s) => (
                  <Chip
                    key={s.value}
                    label={s.label}
                    selected={scope === s.value}
                    onPress={() => setScope(s.value)}
                  />
                ))}
              </View>
            </View>
          ) : (
            <StartBox />
          )}

          {!query ? null : (search.isError && !search.data) || isScopeFailure(search.data) ? (
            <ErrorState error={search.error} onRetry={() => search.refetch()} />
          ) : search.isPending ? (
            <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
          ) : (
            <View style={[styles.results, stale && styles.stale]}>
              {search.data?.failedSources.length ? (
                <Text variant="caption" color="textSecondary">
                  {search.data.failedSources.some((s) => s === 'kakao')
                    ? '책 정보를 불러오지 못했어요. 영화 결과만 보여요.'
                    : '영화 정보를 불러오지 못했어요. 책 결과만 보여요.'}
                </Text>
              ) : null}
              {/* 감독·배우·저자 이름으로 찾았으면 인물 상세 바로가기 (W21) */}
              <SearchedPeople items={search.data?.items} query={query} />
              {groups.length === 0 ? <EmptyState /> : null}
              {section('책', books)}
              {section('영화', movies)}
            </View>
          )}

          {query && groups.length ? <ManualBlock /> : null}
        </PageContainer>
      </ScrollView>
    </>
  );
}

function Section({
  title,
  count,
  groups,
  byWork,
  extents,
  add,
}: {
  title: string;
  count: number;
  groups: SearchGroup[];
  byWork: Map<string, RecordedSummary>;
  extents: Record<string, SearchExtent> | undefined;
  add: ReturnType<typeof useAddFromSearch>;
}) {
  return (
    <View style={styles.section}>
      <Text variant="heading">
        {title}{' '}
        <Text variant="heading" color="textSecondary">
          {count}
        </Text>
      </Text>
      <CardGrid minItemWidth={440} maxColumns={2}>
        {groups.map((g) => {
          const workId = g.items.find((i) => i.recorded)?.recorded?.workId;
          return (
            <WebSearchCard
              key={g.key}
              group={g}
              summary={workId ? byWork.get(workId) : undefined}
              extents={extents}
              onStart={add.startWith}
              onOpen={add.openDetail}
              busyId={add.importingId}
              disabled={add.pending}
            />
          );
        })}
      </CardGrid>
    </View>
  );
}

/** 검색어 없이 들어왔을 때(상단 검색 아이콘 · "+ 기록 추가") — 큰 검색창 */
function StartBox() {
  return (
    <View style={styles.start}>
      <Text variant="title">무엇을 기록할까요?</Text>
      <QueryInput autoFocus />
      <Text variant="caption" color="textSecondary">
        영화는 제목이나 원제로, 책은 제목·저자로 찾아보세요.
      </Text>
      <ManualBlock />
    </View>
  );
}

/**
 * 검색어 칸 — Enter 로 ?q= 를 바꿈. live: 결과를 보고 있는 동안은 입력을 따라(디바운스, 한글 조합 중엔 대기) 바꿈.
 * 뒤로 가기로 ?q= 가 바뀌면 칸도 따라감.
 */
function QueryInput({ live, autoFocus }: { live?: boolean; autoFocus?: boolean }) {
  const { colors } = useTheme();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const current = q ?? '';
  const [text, setText] = useState(current);
  const [shown, setShown] = useState(current);
  if (current !== shown) {
    setShown(current);
    setText(current);
  }
  const query = useSearchQuery(text);
  useEffect(() => {
    if (live && query && query !== current.trim()) router.setParams({ q: query });
    // current 는 일부러 뺌 — 뒤로 가기로 q 가 바뀌면 위의 shown 처리로 칸이 따라감
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, query]);
  const submit = () => {
    const next = text.trim();
    if (next) router.setParams({ q: next });
  };
  return (
    <View
      style={[
        styles.startInput,
        { backgroundColor: colors.card, borderColor: colors.borderStrong },
      ]}>
      <SymbolView name="magnifyingglass" tintColor={colors.textSecondary} size={18} />
      <TextInput
        autoComplete="off"
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        autoFocus={autoFocus}
        placeholder="영화·책 제목, 감독, 배우, 저자"
        placeholderTextColor={colors.textDisabled}
        accessibilityLabel="검색어"
        enterKeyHint="search"
        style={[styles.input, { color: colors.text }]}
      />
    </View>
  );
}

function ManualBlock() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={goManual}
      style={({ hovered }: WebPressState) => [
        styles.manual,
        { borderColor: hovered ? colors.borderStrong : colors.border },
      ]}>
      <View style={styles.flex}>
        <Text variant="bodyMedium">찾는 작품이 없나요?</Text>
        <Text variant="caption" color="textSecondary">
          독립출판물·해외 원서·영화제 상영작은 직접 등록할 수 있어요.
        </Text>
      </View>
      <Text variant="bodyMedium" style={styles.underline}>
        직접 등록하기
      </Text>
      <SymbolView name="chevron.right" tintColor={colors.text} size={14} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xxxl * 2 },
  page: { paddingTop: spacing.xxl, gap: spacing.xxl },
  head: { gap: spacing.lg },
  query: { maxWidth: 640, width: '100%' },
  chips: { flexDirection: 'row', gap: spacing.sm },
  loading: { marginTop: spacing.xxl },
  results: { gap: spacing.xxxl },
  stale: { opacity: 0.6 },
  section: { gap: spacing.lg },
  start: {
    gap: spacing.lg,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
    paddingTop: spacing.xxl,
  },
  startInput: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    height: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.button,
    borderWidth: 1,
  },
  input: { flex: 1, height: '100%', fontFamily: fonts.sans, fontSize: 17 },
  manual: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  flex: { flex: 1 },
  underline: { textDecorationLine: 'underline' },
});
