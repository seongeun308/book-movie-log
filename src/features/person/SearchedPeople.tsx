import { Pressable, StyleSheet, View } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { searchedPeople, type SearchItem } from '@/domain/search';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { openAuthor } from '@/features/author/openAuthor';

import { openPerson } from './openPerson';

const ROLE_LABEL = { director: '감독', cast: '배우', author: '저자' } as const;

/**
 * 검색 결과 위 인물 바로가기 — "봉준호"로 찾으면 [봉준호 · 감독 ›], "한강"이면 [한강 · 저자 ›] (28 · W21).
 * 인물 이름으로 찾은 결과(matchedPerson)에서 뽑음 — 영화는 TMDB id, 책 저자는 이름이 검색어와 같을 때. 없으면 아무것도 그리지 않음.
 * compact: 웹 상단 검색 미리보기처럼 좁은 곳 — 테두리 없는 줄
 */
export function SearchedPeople({
  items,
  query,
  from,
  compact,
  onBeforeOpen,
}: {
  items: readonly SearchItem[] | undefined;
  /** 검색어 — 책 저자는 이름이 검색어와 정확히 같을 때만 바로가기 */
  query?: string;
  /** 인물 상세에 넘길 from (앱 검색 시트면 'search') */
  from?: string | null;
  compact?: boolean;
  /** 미리보기 패널 닫기 등 */
  onBeforeOpen?: () => void;
}) {
  const { colors } = useTheme();
  const people = searchedPeople(items ?? [], undefined, query);
  if (!people.length) return null;
  return (
    <View style={compact ? styles.listCompact : styles.list} accessibilityLabel="인물">
      {people.map((p) => (
        <Pressable
          key={p.tmdbId ?? `author:${p.name}`}
          accessibilityRole="link"
          accessibilityLabel={`${ROLE_LABEL[p.role]} ${p.name}, ${p.role === 'author' ? '저자' : '인물'} 정보 보기`}
          onPress={() => {
            onBeforeOpen?.();
            if (p.tmdbId === null) openAuthor({ name: p.name, kac: p.kac }, from);
            else openPerson(p.tmdbId, from);
          }}
          style={({ hovered, pressed }: WebPressState) => [
            compact ? styles.rowCompact : [styles.chip, { borderColor: colors.border }],
            {
              backgroundColor:
                hovered || pressed ? colors.surface : compact ? 'transparent' : colors.card,
            },
          ]}>
          <View style={[styles.icon, { backgroundColor: colors.surface }]}>
            <SymbolView
              name={{ ios: 'person.fill', android: 'person', web: 'person' }}
              tintColor={colors.textSecondary}
              size={14}
            />
          </View>
          <Text variant="bodyMedium" numberOfLines={1} style={styles.name}>
            {p.name}
          </Text>
          <Text variant="caption" color="textSecondary">
            {ROLE_LABEL[p.role]}
          </Text>
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            tintColor={colors.textSecondary}
            size={12}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  listCompact: {},
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: 40,
  },
  rowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flexShrink: 1 },
});
