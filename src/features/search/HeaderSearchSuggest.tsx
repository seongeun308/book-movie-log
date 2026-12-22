import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Cover } from '@/components/Cover';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  groupSearchItems,
  isScopeFailure,
  matchedPersonLabel,
  representative,
  type SearchItem,
} from '@/domain/search';
import type { WebPressState } from '@/lib/responsive';
import { useWorkSearch } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, shadow, spacing } from '@/theme/tokens';

import { SearchedPeople } from '@/features/person/SearchedPeople';

import { goManual } from './useAddFromSearch';

const MAX = 6;

/**
 * 웹 상단 검색창 아래 미리보기 — 입력하는 대로(디바운스) 상위 결과 몇 개. 결과 페이지(W10)와 같은 쿼리를 씀.
 * 결과를 누르면 작품 상세, 오른쪽 + 는 바로 기록 추가, 맨 아래 "모두 보기"는 W10 검색 결과 페이지.
 * 감독·배우·저자 이름으로 찾은 결과는 "감독 봉준호" 처럼 찾은 이유를 보여 줌.
 */
export function HeaderSearchSuggest({
  query,
  onClose,
  onSeeAll,
  onOpen,
  onAdd,
}: {
  query: string;
  onClose: () => void;
  onSeeAll: () => void;
  /** 작품 상세 열기 — 패널이 닫혀도 끝까지 가도록 부모(검색창)가 가진 훅을 받음 */
  onOpen: (item: SearchItem) => void;
  /** 오른쪽 + — 바로 기록 추가 (상태 고르기) */
  onAdd: (item: SearchItem) => void;
}) {
  const { colors, scheme } = useTheme();
  const search = useWorkSearch(query, 'all');
  const groups = search.data ? groupSearchItems(search.data.items).slice(0, MAX) : [];

  const pick = (item: SearchItem) => {
    onClose();
    onOpen(item);
  };
  const add = (item: SearchItem) => {
    onClose();
    onAdd(item);
  };

  let body;
  if ((search.isError && !search.data) || isScopeFailure(search.data)) {
    body = (
      <View style={styles.note}>
        <Text variant="bodyMedium">작품 정보를 불러오지 못했어요</Text>
        <Text variant="caption" color="textSecondary">
          잠시 후 다시 시도하거나 직접 등록해 주세요.
        </Text>
      </View>
    );
  } else if (search.isPending) {
    body = <ActivityIndicator style={styles.note} color={colors.textSecondary} />;
  } else if (!groups.length) {
    body = (
      <View style={styles.note}>
        <Text variant="body" color="textSecondary">
          검색 결과가 없어요
        </Text>
      </View>
    );
  } else {
    body = (
      <View style={search.isPlaceholderData && styles.stale}>
        {/* 감독·배우·저자 이름으로 찾았으면 맨 위에 인물 바로가기 (W21) */}
        <SearchedPeople items={search.data?.items} query={query} compact onBeforeOpen={onClose} />
        {groups.map((g) => {
          const item = representative(g);
          // 인물로 찾았으면 감독/저자 대신 "출연 송강호" 처럼 찾은 이유를
          const person = g.items.find((i) => i.matchedPerson)?.matchedPerson;
          const meta = [
            item.type === 'movie' ? '영화' : '책',
            matchedPersonLabel(person) ?? item.creators.slice(0, 2).join(', '),
            item.date?.slice(0, 4),
          ].filter(Boolean);
          return (
            <Pressable
              key={g.key}
              accessibilityRole="link"
              onPress={() => pick(item)}
              style={({ hovered, pressed }: WebPressState) => [
                styles.row,
                (hovered || pressed) && { backgroundColor: colors.surface },
              ]}>
              <Cover uri={item.coverUrl} title={item.title} type={item.type} width={32} />
              <View style={styles.rowText}>
                <Text variant="bodyMedium" numberOfLines={1}>
                  {item.title}
                </Text>
                <Text variant="caption" color="textSecondary" numberOfLines={1}>
                  {meta.join(' · ')}
                </Text>
              </View>
              {item.recorded ? (
                <Text variant="small" color="textSecondary">
                  기록함
                </Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.title} 기록하기`}
                onPress={() => add(item)}
                style={({ hovered }: WebPressState) => [
                  styles.add,
                  { backgroundColor: hovered ? colors.border : colors.surface },
                ]}>
                <SymbolView name="plus" tintColor={colors.text} size={16} />
              </Pressable>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View
      role="list"
      style={[
        styles.panel,
        scheme === 'light' && styles.shadow,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}>
      {body}
      <View style={[styles.footer, { borderColor: colors.border }]}>
        <Pressable
          accessibilityRole="link"
          onPress={onSeeAll}
          style={({ hovered }: WebPressState) => [
            styles.footerBtn,
            hovered && { backgroundColor: colors.surface },
          ]}>
          <Text variant="caption" numberOfLines={1}>
            &ldquo;{query}&rdquo; 검색 결과 모두 보기
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            onClose();
            goManual();
          }}
          style={({ hovered }: WebPressState) => [
            styles.footerBtn,
            hovered && { backgroundColor: colors.surface },
          ]}>
          <Text variant="caption" color="textSecondary">
            직접 등록하기
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    top: 48,
    // 검색창이 메뉴 오른쪽 끝이라 오른쪽에 맞춰 왼쪽으로 펼침
    right: 0,
    width: 360,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.card,
    paddingTop: spacing.xs,
    overflow: 'hidden',
  },
  shadow: { boxShadow: shadow.popover } as ViewStyle,
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  rowText: { flex: 1, minWidth: 0 },
  add: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stale: { opacity: 0.6 },
  note: { padding: spacing.lg, gap: spacing.xxs, alignItems: 'center' },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: spacing.xs,
    padding: spacing.xs,
  },
  footerBtn: {
    flexShrink: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
});
