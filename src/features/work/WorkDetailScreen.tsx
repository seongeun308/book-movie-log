import { router, Stack, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { Text } from '@/components/Text';
import { editionLine } from '@/domain/detail';
import { genreName } from '@/domain/genre';
import { latestRound, REWATCH_LABEL } from '@/domain/status';
import { useDeleteRecord, useWorkDetail, type WorkDetail } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, spacing } from '@/theme/tokens';

import { MyRecordCard } from './MyRecordCard';

/**
 * 04 작품 상세 — 상단 메타 + 내 기록(회차 선택·상태·날짜·평점) + 회차별 리뷰·문장 자리(M4).
 * TODO(M3 후속): 표지 길게 눌러 바꾸기 (책 사진 / 영화 TMDB 포스터)
 */
export function WorkDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const detail = useWorkDetail(id);

  if (detail.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  if (!detail.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text color="textSecondary">{detail.error?.message ?? '작품을 찾을 수 없어요.'}</Text>
        <Button label="다시 시도" variant="secondary" onPress={() => detail.refetch()} />
      </View>
    );
  }
  return <Detail data={detail.data} />;
}

function Detail({ data }: { data: WorkDetail }) {
  const { colors } = useTheme();
  const { work, editions, records } = data;
  const latest = latestRound(records);
  // 고른 회차는 그때의 최신 회차와 함께 기억 — 새 회차가 생기거나 최신 회차가 지워지면 최신으로 (05-1)
  const [pick, setPick] = useState<{ id: string; latestId: string | undefined } | null>(null);
  const selected =
    (pick?.latestId === latest?.id && records.find((r) => r.id === pick?.id)) || latest;
  const setSelectedId = (id: string) => setPick({ id, latestId: latest?.id });
  const remove = useDeleteRecord(work.id);

  const edition = editions.find((e) => e.id === selected?.editionId) ?? null;
  const coverUrl = edition?.coverUrl ?? work.coverUrl;
  const year = (edition?.publishedDate ?? work.releaseDate)?.slice(0, 4);
  const directors = work.creators.filter((c) => c.role === 'director').map((c) => c.name);
  const authors = work.creators.filter((c) => c.role === 'author').map((c) => c.name);
  const translator =
    edition?.translator ??
    (work.creators
      .filter((c) => c.role === 'translator')
      .map((c) => c.name)
      .join(', ') ||
      null);
  const people =
    work.type === 'movie'
      ? directors.length
        ? `감독 ${directors.join(', ')}`
        : null
      : [authors.join(', ') || null, translator ? `${translator} 옮김` : null]
          .filter(Boolean)
          .join(' · ') || null;
  const facts =
    work.type === 'movie'
      ? [year, work.runtime ? `${work.runtime}분` : null, work.country]
      : [edition?.publisher, year, edition?.pageCount ? `${edition.pageCount}쪽` : null];
  const editionsText = editionLine(records, editions);

  const confirmDelete = () => {
    if (!selected) return;
    const last = records.length === 1;
    Alert.alert(
      `${selected.round}회차 기록을 삭제할까요?`,
      last
        ? '이 작품의 마지막 기록이라 목록·서재·캘린더에서 사라져요.'
        : '이 회차의 상태·날짜·평점이 사라져요. 다른 회차 기록은 그대로 남아요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () =>
            remove.mutate(selected.id, {
              onSuccess: () => {
                if (last) router.back();
              },
              onError: (e) => Alert.alert('삭제하지 못했어요', e.message),
            }),
        },
      ],
    );
  };

  const openMenu = () =>
    Alert.alert(work.title, undefined, [
      { text: `${selected?.round}회차 기록 삭제`, style: 'destructive', onPress: confirmDelete },
      { text: '취소', style: 'cancel' },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: selected
            ? () => (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="더 보기"
                  hitSlop={8}
                  onPress={openMenu}
                  style={styles.headerButton}>
                  <SymbolView name="ellipsis" tintColor={colors.text} size={20} />
                </Pressable>
              )
            : undefined,
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Cover
            uri={coverUrl}
            title={work.title}
            type={work.type}
            width={112}
            fallbackColor={edition?.palette?.[0] ?? work.palette?.[0]}
          />
          <View style={styles.meta}>
            <Text
              variant="small"
              style={{ color: work.type === 'movie' ? colors.movie : colors.bookText }}>
              {work.type === 'movie' ? '영화' : '책'}
            </Text>
            <Text variant="title">{work.title}</Text>
            {work.originalTitle && work.originalTitle !== work.title ? (
              <Text variant="caption" color="textSecondary">
                {work.originalTitle}
              </Text>
            ) : null}
            {people ? <Text variant="caption">{people}</Text> : null}
            <Text variant="caption" color="textSecondary">
              {facts.filter(Boolean).join(' · ')}
            </Text>
            {work.commonGenres.length ? (
              <Text variant="caption" color="textSecondary">
                {work.commonGenres.map(genreName).join(' · ')}
              </Text>
            ) : null}
            {editionsText ? (
              <Text variant="caption" color="textSecondary">
                판본: {editionsText}
              </Text>
            ) : null}
          </View>
        </View>

        {selected ? (
          <MyRecordCard
            work={work}
            records={records}
            selected={selected}
            onSelect={setSelectedId}
            onAddRound={() =>
              router.push({ pathname: '/sheets/new-round', params: { workId: work.id } })
            }
          />
        ) : (
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <Text color="textSecondary">아직 기록이 없어요.</Text>
            <Button
              label={`${REWATCH_LABEL[work.type]}`}
              variant="secondary"
              onPress={() =>
                router.push({ pathname: '/sheets/new-round', params: { workId: work.id } })
              }
            />
          </View>
        )}

        {selected ? (
          <>
            <Section title="리뷰">
              <Text variant="caption" color="textSecondary">
                {selected.status === 'done'
                  ? '이 회차에 남긴 리뷰가 없어요.'
                  : '완료 후 리뷰를 남길 수 있어요.'}
              </Text>
            </Section>
            <Section title={work.type === 'movie' ? '대사·장면' : '문장'}>
              <Text variant="caption" color="textSecondary">
                이 회차에 남긴 문장이 없어요.
              </Text>
            </Section>
          </>
        ) : null}
      </ScrollView>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <Text variant="heading">{title}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  top: { flexDirection: 'row', gap: spacing.lg },
  meta: { flex: 1, gap: spacing.xs },
  card: { padding: spacing.lg, borderRadius: 12, gap: spacing.md },
  headerButton: {
    width: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
