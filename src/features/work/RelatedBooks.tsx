import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { SearchItem } from '@/domain/search';
import { basedOnItems, otherBooksByAuthor } from '@/domain/workExtras';
import { openAuthor } from '@/features/author/openAuthor';
import { useAddFromSearch } from '@/features/search/useAddFromSearch';
import type { WebPressState } from '@/lib/responsive';
import { useAuthor, useMyBookWorks } from '@/queries/people';
import type { EditionDetail, WorkInfo } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Layout = 'app' | 'web';

export type RelatedBooks = {
  key: 'author-books' | 'based-on';
  title: string;
  items: SearchItem[];
  /** 책: 저자 상세로 ("한강 저자 정보 ›") */
  more: { label: string; open: () => void } | null;
};

/**
 * 04 · W3 관련 책 — 책: 이 저자의 다른 책(저자 상세의 저서에서 지금 책을 뺀 것, domain/workExtras otherBooksByAuthor),
 * 영화: 원작 책(works.based_on). 없으면 null → 카드를 숨김.
 * 저자는 첫 저자 한 명. 전거 조회 전(kac 키 없음)인 카카오 책은 소개 채우기가 끝나 전거가 정해진 뒤 부름
 */
export function useRelatedBooks(work: WorkInfo, editions: EditionDetail[]): RelatedBooks | null {
  const { from } = useLocalSearchParams<{ from?: string }>();
  const author = work.type === 'book' ? work.creators.find((c) => c.role === 'author') : undefined;
  const ready = !!author && (work.source !== 'kakao' || author.kac !== undefined);
  const authorQuery = useAuthor(
    ready && author
      ? author.kac
        ? { kac: author.kac, name: author.name }
        : { kac: null, name: author.name }
      : null,
  );
  const mine = useMyBookWorks(work.type === 'movie' && work.basedOn.length > 0);

  if (work.type === 'movie') {
    if (!work.basedOn.length) return null;
    return {
      key: 'based-on',
      title: '원작 책',
      items: basedOnItems(work.basedOn, mine.data ?? []),
      more: null,
    };
  }
  if (!author || !authorQuery.data) return null;
  const items = otherBooksByAuthor(authorQuery.data.books, {
    workId: work.id,
    title: work.title,
    authors: work.creators.filter((c) => c.role === 'author').map((c) => c.name),
    isbns: editions.map((e) => e.isbn13).filter((i): i is string => !!i),
  });
  if (!items.length) return null;
  return {
    key: 'author-books',
    title: '이 저자의 다른 책',
    items,
    more: {
      label: `${author.name} 저자 정보`,
      open: () => openAuthor(author, from === 'search' ? 'search' : null),
    },
  };
}

/** 가로로 넘기는 책 카드 — 표지 · 제목 · 연도 · 내 상태 배지, 표지 위 "+" 로 바로 기록 */
export function RelatedBookList({ related, layout }: { related: RelatedBooks; layout: Layout }) {
  const { colors } = useTheme();
  const { from } = useLocalSearchParams<{ from?: string }>();
  const add = useAddFromSearch({ detailFrom: from === 'search' ? 'search' : null });
  const width = layout === 'web' ? 112 : 92;
  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={layout === 'web'}
        contentContainerStyle={[styles.list, layout === 'web' && styles.listWeb]}
        style={[styles.scroller, layout === 'web' && styles.scrollerWeb]}
        accessibilityLabel={related.title}>
        {related.items.map((item) => {
          const busy = add.importingId === item.sourceId;
          const year = item.date?.slice(0, 4);
          return (
            <View key={item.key} style={[styles.card, { width }]}>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`${item.title}${year ? `, ${year}` : ''}, 상세 보기`}
                accessibilityState={{ disabled: add.pending, busy }}
                disabled={add.pending}
                onPress={() => add.openDetail(item)}
                style={({ hovered, pressed }: WebPressState) => [
                  styles.cardBody,
                  (hovered || pressed) && { opacity: 0.8 },
                ]}>
                <Cover uri={item.coverUrl} title={item.title} type="book" width={width} />
                <Text variant="caption" numberOfLines={2} style={styles.title}>
                  {item.title}
                </Text>
                {related.key === 'based-on' && item.creators.length ? (
                  // 원작 책은 저자가 영화와 달라 이름도 (이 저자의 다른 책은 저자가 같아 생략)
                  <Text variant="small" numberOfLines={1}>
                    {item.creators.join(', ')}
                  </Text>
                ) : null}
                <Text variant="small" color="textSecondary" numberOfLines={1}>
                  {[year, item.publisher].filter(Boolean).join(' · ') || '출간일 미정'}
                </Text>
                {item.recorded ? (
                  <StatusBadge
                    type="book"
                    status={item.recorded.status}
                    round={item.recorded.round}
                  />
                ) : item.otherEdition ? (
                  <Text variant="small" color="textSecondary" numberOfLines={1}>
                    다른 판본 기록
                  </Text>
                ) : null}
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.title} 기록하기`}
                disabled={add.pending}
                onPress={() => add.choose(item)}
                hitSlop={6}
                style={({ hovered, pressed }: WebPressState) => [
                  styles.add,
                  {
                    left: width - 34,
                    top: Math.round(width * 1.48) - 34,
                    backgroundColor: hovered || pressed ? colors.border : colors.card,
                    borderColor: colors.border,
                  },
                ]}>
                {busy ? (
                  <ActivityIndicator color={colors.text} size="small" />
                ) : (
                  <SymbolView
                    name={{ ios: 'plus', android: 'add', web: 'add' }}
                    tintColor={colors.text}
                    size={16}
                  />
                )}
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      {related.more ? (
        <Pressable
          accessibilityRole="link"
          onPress={related.more.open}
          hitSlop={8}
          style={({ hovered, pressed }: WebPressState) => [
            styles.more,
            (hovered || pressed) && { backgroundColor: colors.surface },
          ]}>
          <Text variant="caption" color="textSecondary">
            {related.more.label} ›
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  // 카드 안쪽 여백까지 가로로 넘기게 (앱 카드 padding lg)
  scroller: { marginHorizontal: -spacing.lg },
  list: { paddingHorizontal: spacing.lg, gap: spacing.md },
  // 웹 카드 padding xl
  scrollerWeb: { marginHorizontal: -spacing.xl },
  listWeb: { paddingHorizontal: spacing.xl, gap: spacing.lg },
  card: { position: 'relative' },
  cardBody: { gap: spacing.xs },
  title: { marginTop: spacing.xxs },
  add: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  more: {
    alignSelf: 'flex-start',
    borderRadius: radius.button,
    paddingHorizontal: spacing.xxs,
    marginHorizontal: -spacing.xxs,
  },
});
