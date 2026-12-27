import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { HeartButton } from '@/components/HeartButton';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { formatRating } from '@/domain/rating';
import {
  extentLabel,
  matchedPersonLabel,
  representative,
  type SearchExtent,
  type SearchGroup,
  type SearchItem,
} from '@/domain/search';
import { REWATCH_LABEL, START_ACTIONS, statusLabel } from '@/domain/status';
import type { RecordStatus } from '@/domain/types';
import type { useSearchFavorites } from '@/features/favorites/useSearchFavorites';
import type { WebPressState } from '@/lib/responsive';
import type { RecordedSummary } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  group: SearchGroup;
  summary: RecordedSummary | undefined;
  /** 쪽수·러닝타임 (판본 키 → 값) — 늦게 오거나 없을 수 있음 */
  extents: Record<string, SearchExtent> | undefined;
  onStart: (item: SearchItem, status: RecordStatus) => void;
  /** 표지·제목을 누르면 작품 상세 */
  onOpen: (item: SearchItem) => void;
  favorites: ReturnType<typeof useSearchFavorites>;
  busyId: string | null;
  disabled: boolean;
};

/** 판본 칩 이름 — "10주년 리커버" / "민음사 2009" / "기본판" */
function editionName(i: SearchItem) {
  if (i.editionLabel) return i.editionLabel;
  const year = i.date?.slice(0, 4);
  return [i.publisher, year].filter(Boolean).join(' ') || '기본판';
}

/**
 * W10 검색 결과 카드 — 표지 · 제목 · 저자/감독 · 출판사 · 연도 · 쪽수/러닝타임, 인물로 찾은 이유, 판본 묶음(칩으로 고르기),
 * 오른쪽 위 하트로 찜, 카드에서 바로 상태 버튼 → W11. 이미 기록한 작품은 "이미 기록했어요 · N회 · ★" + 기록 보기 / 다시 읽기.
 */
export function WebSearchCard({
  group,
  summary,
  extents,
  onStart,
  onOpen,
  favorites,
  busyId,
  disabled,
}: Props) {
  const { colors } = useTheme();
  const main = representative(group);
  const [activeKey, setActiveKey] = useState(main.key);
  const [showEditions, setShowEditions] = useState(false);
  const item = group.items.find((i) => i.key === activeKey) ?? main;
  const type = item.type;
  const year = item.date?.slice(0, 4);
  const people =
    type === 'movie'
      ? item.creators.length
        ? `감독 ${item.creators.join(', ')}`
        : null
      : [
          item.creators.slice(0, 2).join(', ') || null,
          item.translators.length ? `${item.translators[0]} 옮김` : null,
        ]
          .filter(Boolean)
          .join(' · ') || null;
  // 인물로 찾았으면 "출연 송강호" — 감독으로 찾은 영화는 위 줄("감독 봉준호")과 같아 생략
  const matchedPerson =
    item.matchedPerson ?? group.items.find((i) => i.matchedPerson)?.matchedPerson;
  const matched =
    type === 'movie' &&
    matchedPerson?.role === 'director' &&
    item.creators.includes(matchedPerson.name)
      ? null
      : matchedPersonLabel(matchedPerson);
  const facts = [
    type === 'book' ? item.publisher : item.originalTitle,
    year,
    extentLabel(type, extents?.[item.key]),
  ].filter(Boolean);
  const recorded = item.recorded;
  const busy = busyId === item.sourceId;

  const recordedLine = () => {
    if (!recorded) return null;
    const n = summary?.roundCount ?? recorded.round;
    const count =
      recorded.status === 'done'
        ? `${n}회 ${type === 'movie' ? '봄' : '읽음'}`
        : `${recorded.round}회차 ${statusLabel(type, recorded.status)}`;
    const rating = summary?.rating != null ? `★ ${formatRating(summary.rating)}` : null;
    return ['이미 기록했어요', count, rating].filter(Boolean).join(' · ');
  };

  return (
    <View
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
      accessibilityLabel={`${type === 'movie' ? '영화' : '책'} ${item.title}`}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`${item.title} 상세 보기`}
        disabled={disabled}
        onPress={() => onOpen(item)}
        style={({ hovered }: WebPressState) => hovered && styles.hovered}>
        <Cover uri={item.coverUrl} title={item.title} type={type} width={92} />
      </Pressable>
      <View style={styles.body}>
        <Pressable
          accessibilityRole="link"
          disabled={disabled}
          onPress={() => onOpen(item)}
          style={({ hovered }: WebPressState) => [styles.info, hovered && styles.hovered]}>
          <Text
            variant="small"
            style={{ color: type === 'movie' ? colors.movie : colors.bookText }}>
            {type === 'movie' ? '영화' : '책'}
          </Text>
          <Text variant="heading" numberOfLines={2}>
            {item.title}
          </Text>
          {people ? (
            <Text variant="caption" numberOfLines={1}>
              {people}
            </Text>
          ) : null}
          {facts.length ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {facts.join(' · ')}
            </Text>
          ) : null}
          {matched ? (
            <Text variant="small" color="textSecondary" numberOfLines={1}>
              {matched}
            </Text>
          ) : null}
        </Pressable>

        {group.items.length > 1 ? (
          <View style={styles.editions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showEditions }}
              onPress={() => setShowEditions((v) => !v)}
              style={styles.editionToggle}>
              <Text variant="caption" color="textSecondary">
                {item.editionLabel ? `${item.editionLabel} · ` : ''}판본 {group.items.length}개
              </Text>
              <SymbolView
                name={showEditions ? 'chevron.up' : 'chevron.down'}
                tintColor={colors.textSecondary}
                size={12}
              />
            </Pressable>
            {showEditions ? (
              <View accessibilityRole="radiogroup" style={styles.editionChips}>
                {group.items.map((e) => {
                  const selected = e.key === item.key;
                  return (
                    <Pressable
                      key={e.key}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      onPress={() => setActiveKey(e.key)}
                      style={({ hovered }: WebPressState) => [
                        styles.editionChip,
                        {
                          borderColor: selected
                            ? colors.text
                            : hovered
                              ? colors.borderStrong
                              : colors.border,
                          backgroundColor: colors.card,
                        },
                      ]}>
                      <Text variant="small" color={selected ? 'text' : 'textSecondary'}>
                        {editionName(e)}
                        {e.recorded ? ' · 기록함' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : item.editionLabel ? (
          <View style={[styles.editionChip, styles.alone, { borderColor: colors.borderStrong }]}>
            <Text variant="small" color="textSecondary">
              {item.editionLabel}
            </Text>
          </View>
        ) : null}

        {recorded ? (
          <View style={[styles.recorded, { backgroundColor: colors.surface }]}>
            <Text variant="caption">{recordedLine()}</Text>
          </View>
        ) : item.otherEdition ? (
          <Text variant="caption" color="textSecondary">
            다른 판본 기록 있음
          </Text>
        ) : null}

        <View style={styles.actions}>
          {recorded ? (
            <>
              <Button
                label="기록 보기"
                variant="secondary"
                onPress={() => router.push(`/work/${recorded.workId}`)}
                style={styles.button}
              />
              <Button
                label={`+ ${REWATCH_LABEL[type]}`}
                variant="ghost"
                onPress={() =>
                  router.push({
                    pathname: '/sheets/new-round',
                    params: { workId: recorded.workId },
                  })
                }
                style={styles.button}
              />
            </>
          ) : (
            START_ACTIONS[type].map((a, i) => (
              <Button
                key={a.status}
                label={a.label}
                variant={i === 0 ? 'primary' : 'secondary'}
                loading={busy && i === 0}
                disabled={disabled}
                onPress={() => onStart(item, a.status)}
                style={styles.button}
              />
            ))
          )}
        </View>
      </View>
      <HeartButton
        title={item.title}
        favorite={favorites.isFavorite(item)}
        busy={favorites.isSaving(item)}
        disabled={!favorites.ready}
        onPress={() => favorites.toggle(item)}
        style={styles.heart}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: spacing.lg,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    height: '100%',
  },
  body: { flex: 1, gap: spacing.sm, minWidth: 0 },
  // 누르는 자리(44)는 두고 하트가 카드 모서리에 맞게
  heart: { marginTop: -spacing.sm, marginRight: -spacing.sm, marginLeft: -spacing.sm },
  info: { gap: 2, alignSelf: 'flex-start' },
  hovered: { opacity: 0.75 },
  editions: { gap: spacing.xs },
  editionToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    alignSelf: 'flex-start',
    minHeight: 24,
  },
  editionChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  editionChip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
  },
  alone: { alignSelf: 'flex-start' },
  recorded: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.button,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: 'auto',
    paddingTop: spacing.xs,
  },
  button: { minHeight: 36, paddingHorizontal: spacing.md },
});
