import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { RatingStars } from '@/components/RatingStars';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { formatDotDate } from '@/domain/detail';
import { spineColor } from '@/domain/shelf';
import { statusLabel } from '@/domain/status';
import type { WorkListItem } from '@/domain/workList';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { SheetBody } from '../../record/StatusSheet';

export type StackSheetParams = {
  /** 더미의 작품 id — 위에서 아래 순서, 쉼표로 이음 */
  ids: string;
  /** "2026 (1/2)" · "더미 3" */
  title: string;
};

/** 읽은 날 — "2026.03.02 읽음" · "2026.11.01 읽는 중" · "읽을 예정" */
function dateLine(it: WorkListItem): string {
  const status = statusLabel('book', it.status);
  return it.statusDate ? `${formatDotDate(it.statusDate)} ${status}` : status;
}

/**
 * 12 쌓아보기 · W5 더미 누르기 → 그 더미의 책 목록 (iOS 바텀시트, 웹은 가운데 모달).
 * 행: 표지 · 제목 · 작가 · 읽은 날 · 평점. 행을 누르면 작품 상세로.
 */
export function StackSheet() {
  const { ids, title } = useLocalSearchParams<StackSheetParams>();
  const { colors } = useTheme();
  const list = useWorkList();

  const items = useMemo(() => {
    const byId = new Map((list.data ?? []).map((i) => [i.workId, i]));
    return (ids ?? '')
      .split(',')
      .map((id) => byId.get(id))
      .filter((i): i is WorkListItem => !!i);
  }, [ids, list.data]);

  const caption = items.length ? `쌓아보기 · ${items.length.toLocaleString()}권` : '쌓아보기';

  return (
    <SheetBody caption={caption} title={title ?? ''}>
      {list.isPending ? (
        <ActivityIndicator color={colors.textSecondary} />
      ) : items.length ? (
        <View style={styles.list}>
          {items.map((it) => (
            <Pressable
              key={it.workId}
              accessibilityRole="button"
              accessibilityLabel={[
                it.title,
                it.creators[0],
                dateLine(it),
                it.rating !== null ? `평점 ${it.rating}` : null,
              ]
                .filter(Boolean)
                .join(', ')}
              accessibilityHint="작품 상세로 가요"
              onPress={() => router.replace({ pathname: '/work/[id]', params: { id: it.workId } })}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.6 }]}>
              <Cover
                uri={it.coverUrl}
                cacheKey={it.coverCacheKey}
                title={it.title}
                type="book"
                width={44}
                fallbackColor={spineColor(it).color}
                dimmed={it.status === 'planned'}
              />
              <View style={styles.meta}>
                <Text variant="bodyMedium" numberOfLines={1}>
                  {it.title}
                </Text>
                {it.creators.length ? (
                  <Text variant="caption" color="textSecondary" numberOfLines={1}>
                    {it.creators.join(', ')}
                  </Text>
                ) : null}
                <View style={styles.bottom}>
                  <Text variant="caption" color={it.statusDate ? 'textSecondary' : 'textDisabled'}>
                    {dateLine(it)}
                  </Text>
                  {it.rating !== null ? <RatingStars value={it.rating} size={12} /> : null}
                </View>
              </View>
              <SymbolView name="chevron.right" tintColor={colors.textDisabled} size={14} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text color="textSecondary">이 더미의 책을 찾지 못했어요.</Text>
      )}
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  meta: { flex: 1, gap: 2 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
