import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { HeartButton } from '@/components/HeartButton';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { matchedPersonLabel, type SearchItem } from '@/domain/search';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  item: SearchItem;
  /** 카드를 누르면 작품 상세 */
  onPress: () => void;
  /** 오른쪽 + 를 누르면 바로 기록 추가 */
  onAdd: () => void;
  busy?: boolean;
  /** 찜 하트 */
  favorite: { on: boolean; saving: boolean; ready: boolean; onToggle: () => void };
  disabled?: boolean;
  /** 묶음 안의 다른 판본 (들여쓰기) */
  nested?: boolean;
};

/**
 * 03 검색 결과 카드 — 종류, 표지, 제목, 감독/저자·출판사·연도, 판본 표시, 내 기록 상태,
 * 인물로 찾았으면 "출연 송강호" 같은 표시.
 * 카드는 작품 상세, 오른쪽 하트는 찜, + 는 바로 기록 추가.
 */
export function SearchResultCard({
  item,
  onPress,
  onAdd,
  busy,
  favorite,
  disabled,
  nested,
}: Props) {
  const { colors } = useTheme();
  const year = item.date?.slice(0, 4);
  const meta =
    item.type === 'movie'
      ? [year, item.creators.join(', ') || null, item.originalTitle].filter(Boolean)
      : [item.creators.slice(0, 2).join(', '), item.publisher, year].filter(Boolean);
  const matched = matchedPersonLabel(item.matchedPerson);

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.type === 'movie' ? '영화' : '책'} ${item.title}${item.editionLabel ? ` ${item.editionLabel}` : ''}, 상세 보기`}
      accessibilityState={{ disabled: !!disabled, busy: !!busy }}
      // 카드 전체가 한 요소로 읽혀 안쪽 하트에 닿지 못하므로 동작으로도
      accessibilityActions={[{ name: 'favorite', label: favorite.on ? '찜 풀기' : '찜하기' }]}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'favorite') favorite.onToggle();
      }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        nested && styles.nested,
        { backgroundColor: pressed ? colors.surface : 'transparent' },
      ]}>
      <Cover uri={item.coverUrl} title={item.title} type={item.type} width={nested ? 40 : 52} />
      <View style={styles.body}>
        <Text
          variant="small"
          style={{ color: item.type === 'movie' ? colors.movie : colors.bookText }}>
          {item.type === 'movie' ? '영화' : '책'}
        </Text>
        <Text variant="bodyMedium" numberOfLines={2}>
          {item.title}
        </Text>
        {meta.length ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {meta.join(' · ')}
          </Text>
        ) : null}
        <View style={styles.tags}>
          {matched ? (
            <Text variant="small" color="textSecondary" numberOfLines={1}>
              {matched}
            </Text>
          ) : null}
          {item.editionLabel ? (
            <View style={[styles.edition, { borderColor: colors.borderStrong }]}>
              <Text variant="small" color="textSecondary">
                {item.editionLabel}
              </Text>
            </View>
          ) : null}
          {item.recorded ? (
            <StatusBadge
              type={item.type}
              status={item.recorded.status}
              round={item.recorded.round}
            />
          ) : item.otherEdition ? (
            <Text variant="small" color="textSecondary">
              다른 판본 기록 있음
            </Text>
          ) : null}
        </View>
      </View>
      <HeartButton
        title={item.title}
        favorite={favorite.on}
        busy={favorite.saving}
        disabled={!favorite.ready}
        onPress={favorite.onToggle}
        style={styles.heart}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.title} 기록하기`}
        disabled={disabled}
        onPress={onAdd}
        hitSlop={4}
        style={({ pressed }) => [
          styles.add,
          { backgroundColor: pressed ? colors.border : colors.surface },
        ]}>
        {busy ? (
          <ActivityIndicator color={colors.text} />
        ) : (
          <SymbolView
            name={{ ios: 'plus', android: 'add', web: 'add' }}
            tintColor={colors.text}
            size={18}
          />
        )}
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  nested: { paddingLeft: spacing.xxxl },
  body: { flex: 1, gap: 2 },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 2,
  },
  edition: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 1,
  },
  // 표지 · 글 자리를 덜 빼앗게 카드 간격 안으로 (누르는 자리는 그대로)
  heart: { marginHorizontal: -spacing.sm },
  add: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
