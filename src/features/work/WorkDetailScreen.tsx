import { router, Stack, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { SymbolView } from '@/components/Symbol';
import { SyncBadge } from '@/components/SyncStatus';
import { Text } from '@/components/Text';
import { genreName } from '@/domain/genre';
import { START_ACTIONS } from '@/domain/status';
import { WorkFavoriteButton } from '@/features/favorites/WorkFavoriteButton';
import { openExport } from '@/features/export/openExport';
import { Alert } from '@/lib/alert';
import { useIsWideWeb } from '@/lib/responsive';
import {
  useWorkDetail,
  useWorkExtrasRefresh,
  useWorkInfoRefresh,
  type WorkDetail,
} from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { MyRecordCard } from './MyRecordCard';
import { RoundQuotes, RoundReviews } from './RoundSections';
import { useDetailModel } from './useDetailModel';
import { WorkDetailWeb } from './WorkDetailWeb';
import { WorkInfoSections } from './WorkInfoSections';

/**
 * 04 작품 상세 — 상단 메타 + 내 기록(회차 선택·상태·날짜·평점) + 회차별 리뷰·문장 카드
 * + 작품 정보(기본 정보 · 감독/저자 · 출연 · 카테고리 · 소개).
 * 표지 길게 누르기 → 바꾸기 (책: 사진 찍기·앨범 / 영화: TMDB 포스터 목록)
 */
export function WorkDetailScreen() {
  const { id, recordId } = useLocalSearchParams<{ id: string; recordId?: string }>();
  const { colors } = useTheme();
  const detail = useWorkDetail(id);
  const wide = useIsWideWeb();
  // 소개·출연진이 생기기 전에 저장된 작품이면 한 번 채움
  useWorkInfoRefresh(detail.data?.work);
  // 책 목차 · 영화 원작 책 (30일마다)
  useWorkExtrasRefresh(detail.data?.work);

  if (detail.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.page }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  if (!detail.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.page }]}>
        <Text color="textSecondary">{detail.error?.message ?? '작품을 찾을 수 없어요.'}</Text>
        <Button label="다시 시도" variant="secondary" onPress={() => detail.refetch()} />
      </View>
    );
  }
  return wide ? (
    <WorkDetailWeb data={detail.data} initialRecordId={recordId} />
  ) : (
    <Detail data={detail.data} initialRecordId={recordId} />
  );
}

function Detail({ data, initialRecordId }: { data: WorkDetail; initialRecordId?: string }) {
  const { colors } = useTheme();
  // 검색 시트에서 열면 그 위에 시트로 한 겹 더 올라와 뒤로 버튼이 없음 → 닫기
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { work, records } = data;
  const {
    selected,
    setSelectedId,
    edition,
    cover,
    coverBusy,
    people,
    facts,
    editionsText,
    confirmDelete,
    openCoverMenu,
  } = useDetailModel(data, initialRecordId);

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
          // 웹을 넓게 열었다 줄이면 WorkDetailWeb 의 headerShown:false 가 남으므로 다시 켬
          headerShown: true,
          headerLeft:
            from === 'search'
              ? () => (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="닫기"
                    hitSlop={4}
                    onPress={() => router.back()}
                    style={styles.headerButton}>
                    <SymbolView name="xmark" tintColor={colors.text} size={20} />
                  </Pressable>
                )
              : undefined,
          headerRight: () => (
            <View style={styles.headerButtons}>
              <WorkFavoriteButton data={data} editionId={edition?.id ?? null} cover={cover} />
              {selected ? (
                <>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="이미지로 내보내기"
                    hitSlop={4}
                    onPress={() => openExport(work.id, 'record', { recordId: selected.id })}
                    style={styles.headerButton}>
                    <SymbolView name="square.and.arrow.up" tintColor={colors.text} size={20} />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="더 보기"
                    hitSlop={4}
                    onPress={openMenu}
                    style={styles.headerButton}>
                    <SymbolView name="ellipsis" tintColor={colors.text} size={20} />
                  </Pressable>
                </>
              ) : null}
            </View>
          ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.page }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}>
        <View style={styles.top}>
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={`${work.title} ${work.type === 'movie' ? '포스터' : '표지'}`}
            accessibilityHint="길게 눌러 표지를 바꿔요"
            accessibilityActions={[{ name: 'longpress', label: '표지 바꾸기' }]}
            onAccessibilityAction={openCoverMenu}
            onLongPress={openCoverMenu}
            delayLongPress={400}>
            <Cover
              key={cover.uri ?? 'none'}
              uri={cover.uri}
              cacheKey={cover.cacheKey}
              title={work.title}
              type={work.type}
              width={112}
              fallbackColor={edition?.palette?.[0] ?? work.palette?.[0]}
            />
            {coverBusy ? (
              <View style={styles.coverBusy}>
                <ActivityIndicator color={colors.onOverlay} />
              </View>
            ) : null}
          </Pressable>
          <View style={styles.meta}>
            <Text
              variant="small"
              style={{ color: work.type === 'movie' ? colors.movie : colors.bookText }}>
              {work.type === 'movie' ? '영화' : '책'}
            </Text>
            <Text variant="title">{work.title}</Text>
            <SyncBadge workId={work.id} />
            {work.originalTitle && work.originalTitle !== work.title ? (
              <Text variant="caption" color="textSecondary">
                {work.originalTitle}
              </Text>
            ) : null}
            {people ? <Text variant="caption">{people}</Text> : null}
            <Text variant="caption" color="textSecondary">
              {facts.join(' · ')}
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
          // 아직 기록 없는 작품(검색에서 상세로 온 경우) — 고른 상태로 첫 기록 (05)
          <View style={[styles.card, { backgroundColor: colors.card }]}>
            <Text color="textSecondary">아직 기록이 없어요. 상태를 골라 기록을 시작해 보세요.</Text>
            <View style={styles.startActions}>
              {START_ACTIONS[work.type].map((a, i) => (
                <Button
                  key={a.status}
                  label={a.label}
                  variant={i === 0 ? 'primary' : 'secondary'}
                  onPress={() =>
                    router.push({
                      pathname: '/sheets/status',
                      params: {
                        workId: work.id,
                        editionId: data.editions[0]?.id ?? '',
                        type: work.type,
                        title: work.title,
                        mode: 'create',
                        status: a.status,
                      },
                    })
                  }
                />
              ))}
            </View>
          </View>
        )}

        {selected ? (
          <>
            <RoundReviews work={work} selected={selected} />
            <RoundQuotes work={work} selected={selected} />
          </>
        ) : null}

        <WorkInfoSections
          work={work}
          edition={edition ?? data.editions[0] ?? null}
          editions={data.editions}
          layout="app"
        />
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  startActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxxl },
  top: { flexDirection: 'row', gap: spacing.lg },
  meta: { flex: 1, gap: spacing.xs },
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  coverBusy: {
    position: 'absolute',
    inset: 0,
    borderRadius: radius.cover,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtons: { flexDirection: 'row' },
  headerButton: {
    width: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
