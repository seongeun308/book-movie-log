import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import Animated, {
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { CardGrid } from '@/components/CardGrid';
import { Reveal } from '@/components/motion/Reveal';
import { Cover } from '@/components/Cover';
import { FullBleed, PageContainer } from '@/components/PageContainer';
import { QuoteCard } from '@/components/QuoteCard';
import { RatingStars } from '@/components/RatingStars';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { formatDotDate, roundPeriod } from '@/domain/detail';
import { genreName } from '@/domain/genre';
import { quotesForRound } from '@/domain/quote';
import { averageRating, formatRating } from '@/domain/rating';
import { reviewEmptyText, reviewsForRound } from '@/domain/review';
import {
  canWriteReview,
  DATE_FIELD,
  durationDays,
  REWATCH_LABEL,
  START_ACTIONS,
  statusLabel,
} from '@/domain/status';
import type { RecordStatus, WorkType } from '@/domain/types';
import { WorkFavoriteButton } from '@/features/favorites/WorkFavoriteButton';
import { openExport } from '@/features/export/openExport';
import { quoteFooter } from '@/features/quote/quoteFooter';
import { ReviewFull } from '@/features/review/ReviewCard';
import { showActions } from '@/lib/actionSheet';
import type { WebPressState } from '@/lib/responsive';
import { showSaveError } from '@/lib/saveError';
import { useSetRating, type RoundRecord, type WorkDetail, type WorkInfo } from '@/queries/records';
import { useWorkQuotes, useWorkReviews } from '@/queries/reviews';
import { RoundProgress } from '@/features/progress/RoundProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { RoundMeta } from './RoundMeta';
import { useDetailModel } from './useDetailModel';
import { WorkHeadBar } from './WorkHeadBar';
import { WorkInfoSections } from './WorkInfoSections';
import { openNewQuote } from '@/features/quote/openNewQuote';

/** 리뷰 한 줄 길이 제한 (46자 안팎, SCREENS W3) */
const REVIEW_MAX_WIDTH = 720;

/**
 * W3 작품 상세 (웹 ≥768px) — 기능은 04 와 같고 배치만 다름.
 * 표지를 흐리게 깐 히어로(스크롤하면 가라앉으며 흐려지고, 작은 머리 띠가 위에 붙음) → 내 기록(회차 카드 가로 나열 · 진행 단계 막대 · 평점) → 선택 회차 리뷰(펼침) → 문장 카드 3열
 * → 작품 정보(기본 정보 · 감독/저자 · 출연 · 카테고리 · 소개).
 */
export function WorkDetailWeb({
  data,
  initialRecordId,
}: {
  data: WorkDetail;
  initialRecordId?: string;
}) {
  const { colors } = useTheme();
  const { work, records } = data;
  const model = useDetailModel(data, initialRecordId);
  const { selected } = model;
  // 히어로 접힘 — 스크롤 위치와 히어로 높이를 UI 스레드에서 읽음
  const scrollY = useSharedValue(0);
  const heroHeight = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollY.set(e.contentOffset.y);
  });

  const openStatus = () =>
    selected &&
    router.push({
      pathname: '/sheets/status',
      params: {
        workId: work.id,
        recordId: selected.id,
        type: work.type,
        title: work.title,
        mode: 'change',
      },
    });
  // 아직 기록 없는 작품(검색에서 상세로 온 경우) — 고른 상태로 첫 기록 (W11)
  const startRecord = (status: RecordStatus) =>
    router.push({
      pathname: '/sheets/status',
      params: {
        workId: work.id,
        editionId: data.editions[0]?.id ?? '',
        type: work.type,
        title: work.title,
        mode: 'create',
        status,
      },
    });
  const openNewRound = () =>
    router.push({ pathname: '/sheets/new-round', params: { workId: work.id } });
  const writeReview = () =>
    selected &&
    router.push({
      pathname: '/review/[recordId]',
      params: { recordId: selected.id, workId: work.id },
    });
  const addQuote = () => openNewQuote(work.id, work.type, selected?.id);
  const openMenu = () =>
    showActions(
      work.title,
      [
        {
          label: work.type === 'movie' ? '포스터 바꾸기' : '표지 바꾸기',
          onPress: model.openCoverMenu,
        },
        ...(selected
          ? [
              {
                label: `${selected.round}회차 기록 삭제`,
                destructive: true,
                onPress: model.confirmDelete,
              },
            ]
          : []),
      ],
      { waitForDismiss: false },
    );

  const fallbackColor = model.edition?.palette?.[0] ?? work.palette?.[0];
  const heart = (
    <WorkFavoriteButton
      data={data}
      editionId={model.edition?.id ?? null}
      cover={model.cover}
      style={[styles.more, { backgroundColor: colors.card, borderColor: colors.border }]}
    />
  );
  // 머리 띠의 주 버튼 하나 — 기록이 있으면 상태 변경, 없으면 첫 시작 동작
  const barAction = selected
    ? { label: '상태 변경', onPress: openStatus }
    : {
        label: START_ACTIONS[work.type][0].label,
        onPress: () => startRecord(START_ACTIONS[work.type][0].status),
      };

  return (
    <View style={[styles.flex, { backgroundColor: colors.page }]}>
      <Stack.Screen options={{ headerShown: false, title: work.title }} />
      <WorkHeadBar
        work={work}
        cover={model.cover}
        fallbackColor={fallbackColor}
        action={barAction}
        scrollY={scrollY}
        heroHeight={heroHeight}
      />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.flex}
        contentContainerStyle={styles.scroll}>
        <Hero
          work={work}
          model={model}
          scrollY={scrollY}
          onHeight={(h) => heroHeight.set(h)}
          actions={
            !selected ? (
              <>
                {START_ACTIONS[work.type].map((a, i) => (
                  <Button
                    key={a.status}
                    label={a.label}
                    variant={i === 0 ? 'primary' : 'secondary'}
                    onPress={() => startRecord(a.status)}
                    style={styles.heroButton}
                  />
                ))}
                {heart}
              </>
            ) : (
              <>
                <Button label="상태 변경" onPress={openStatus} style={styles.heroButton} />
                <Button
                  label="리뷰 쓰기"
                  variant="secondary"
                  disabled={!selected || !canWriteReview(selected.status)}
                  onPress={writeReview}
                  style={styles.heroButton}
                />
                <Button
                  label={work.type === 'movie' ? '대사 남기기' : '문장 남기기'}
                  variant="secondary"
                  onPress={addQuote}
                  style={styles.heroButton}
                />
                {selected ? (
                  <Button
                    label="내보내기"
                    variant="secondary"
                    onPress={() => openExport(work.id, 'record', { recordId: selected.id })}
                    style={styles.heroButton}
                  />
                ) : null}
                {heart}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="더 보기"
                  onPress={openMenu}
                  style={({ hovered }: WebPressState) => [
                    styles.more,
                    {
                      backgroundColor: hovered ? colors.surface : colors.card,
                      borderColor: colors.border,
                    },
                  ]}>
                  <SymbolView name="ellipsis" tintColor={colors.text} size={20} />
                </Pressable>
              </>
            )
          }
          hint={
            selected && !canWriteReview(selected.status)
              ? `리뷰는 ${statusLabel(work.type, 'done')} 상태인 회차에 남길 수 있어요.`
              : null
          }
        />

        <PageContainer style={styles.body}>
          {selected ? (
            <>
              <MyRecords
                work={work}
                records={records}
                selected={selected}
                onSelect={model.setSelectedId}
                onAddRound={openNewRound}
                onEdit={openStatus}
              />
              <Reviews work={work} selected={selected} onWrite={writeReview} />
              <Quotes work={work} selected={selected} onAdd={addQuote} />
            </>
          ) : (
            <View
              style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text color="textSecondary">
                아직 기록이 없어요. 위에서 상태를 골라 기록을 시작해 보세요.
              </Text>
            </View>
          )}
          <WorkInfoSections
            work={work}
            edition={model.edition ?? data.editions[0] ?? null}
            editions={data.editions}
            layout="web"
          />
        </PageContainer>
      </Animated.ScrollView>
    </View>
  );
}

type Model = ReturnType<typeof useDetailModel>;

/** 표지를 흐리게 깐 화면 폭 전체 띠 + 큰 표지 · 제목 · 메타 · 버튼 */
function Hero({
  work,
  model,
  actions,
  hint,
  scrollY,
  onHeight,
}: {
  work: WorkInfo;
  model: Model;
  actions: ReactNode;
  hint: string | null;
  scrollY: SharedValue<number>;
  onHeight: (h: number) => void;
}) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const [height, setHeight] = useState(0);
  const { cover, edition } = model;
  const tint = edition?.palette?.[0] ?? work.palette?.[0] ?? colors[work.type];
  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    setHeight(h);
    onHeight(h);
  };

  // 흐린 표지는 절반 속도로 따라 내려가 깊이감, 앞의 표지·글은 가라앉으며 흐려짐 → 머리 띠가 이어받음
  const backStyle = useAnimatedStyle(() => {
    const y = Math.max(scrollY.get(), 0);
    return { transform: [{ translateY: reduced ? 0 : y * 0.5 }] };
  });
  const frontStyle = useAnimatedStyle(() => {
    const y = Math.max(scrollY.get(), 0);
    const h = Math.max(height, 1);
    return {
      opacity: interpolate(y, [0, h * 0.7], [1, 0], 'clamp'),
      transform: reduced
        ? []
        : [
            { translateY: interpolate(y, [0, h], [0, h * 0.3], 'clamp') },
            { scale: interpolate(y, [0, h], [1, 0.94], 'clamp') },
          ],
    };
  });

  return (
    <FullBleed style={[styles.hero, { backgroundColor: tint }]}>
      <View onLayout={onLayout} style={StyleSheet.absoluteFill} pointerEvents="none" />
      <Animated.View style={[StyleSheet.absoluteFill, backStyle]} pointerEvents="none">
        {cover.uri ? (
          <Image
            source={{ uri: cover.uri, cacheKey: cover.cacheKey }}
            blurRadius={40}
            contentFit="cover"
            style={[StyleSheet.absoluteFill, styles.heroImage]}
            accessible={false}
          />
        ) : null}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: colors.scrim,
            },
          ]}
        />
      </Animated.View>
      <Animated.View style={frontStyle}>
        <PageContainer style={styles.heroInner}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${work.type === 'movie' ? '포스터' : '표지'} 바꾸기`}
            onPress={model.openCoverMenu}
            style={({ hovered }: WebPressState) => [
              styles.coverWrap,
              hovered && styles.coverHover,
            ]}>
            <Cover
              key={cover.uri ?? 'none'}
              uri={cover.uri}
              cacheKey={cover.cacheKey}
              title={work.title}
              type={work.type}
              width={200}
              fallbackColor={edition?.palette?.[0] ?? work.palette?.[0]}
            />
            {model.coverBusy ? (
              <View style={styles.coverBusy}>
                <ActivityIndicator color={colors.onOverlay} />
              </View>
            ) : null}
          </Pressable>
          <View style={styles.heroMeta}>
            <Text
              variant="caption"
              style={{ color: work.type === 'movie' ? colors.movie : colors.bookText }}>
              {work.type === 'movie' ? '영화' : '책'}
            </Text>
            <Text variant="pageTitle">{work.title}</Text>
            {work.originalTitle && work.originalTitle !== work.title ? (
              <Text color="textSecondary">{work.originalTitle}</Text>
            ) : null}
            {model.people ? <Text>{model.people}</Text> : null}
            {model.facts.length ? (
              <Text color="textSecondary">{model.facts.join(' · ')}</Text>
            ) : null}
            {work.commonGenres.length ? (
              <Text variant="caption" color="textSecondary">
                {work.commonGenres.map(genreName).join(' · ')}
              </Text>
            ) : null}
            {model.editionsText ? (
              <Text variant="caption" color="textSecondary">
                판본: {model.editionsText}
              </Text>
            ) : null}
            <View style={styles.heroActions}>{actions}</View>
            {hint ? (
              <Text variant="caption" color="textSecondary">
                {hint}
              </Text>
            ) : null}
          </View>
        </PageContainer>
      </Animated.View>
    </FullBleed>
  );
}

/** 섹션 머리 — 제목 · 보조 글 · 오른쪽 링크 */
function SectionHead({ title, sub, right }: { title: string; sub?: string; right?: ReactNode }) {
  return (
    <View style={styles.sectionHead}>
      <Text variant="title" style={styles.sectionTitle}>
        {title}
      </Text>
      {sub ? (
        <Text variant="caption" color="textSecondary" style={styles.flex}>
          {sub}
        </Text>
      ) : (
        <View style={styles.flex} />
      )}
      {right}
    </View>
  );
}

function HeadLink({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ hovered }: WebPressState) => ({ opacity: hovered ? 0.65 : 1 })}>
      <Text variant="bodyMedium" style={styles.underline}>
        {label}
      </Text>
    </Pressable>
  );
}

/** 내 기록 — 회차 카드 가로 나열 + "다시 읽기" 카드, 선택 회차의 진행 단계 · 기간 · 평점 */
function MyRecords({
  work,
  records,
  selected,
  onSelect,
  onAddRound,
  onEdit,
}: {
  work: WorkInfo;
  records: RoundRecord[];
  selected: RoundRecord;
  onSelect: (id: string) => void;
  onAddRound: () => void;
  onEdit: () => void;
}) {
  const { colors } = useTheme();
  const type = work.type;
  const avg = averageRating(records);
  const setRating = useSetRating(work.id);
  const rate = (recordId: string, rating: number | null): void =>
    setRating.mutate(
      { recordId, rating },
      { onError: (e) => showSaveError(e, { retry: () => rate(recordId, rating) }) },
    );
  const days = durationDays(selected);
  const sorted = [...records].sort((a, b) => a.round - b.round);

  return (
    <View style={styles.section}>
      <SectionHead
        title="내 기록"
        sub={
          records.length > 1
            ? `총 ${records.length}회 · 전체 평균 ${avg.average !== null ? `★ ${formatRating(avg.average)}` : '없음'}`
            : undefined
        }
      />
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.rounds}>
        {sorted.map((r, i) => {
          const isSelected = r.id === selected.id;
          return (
            <Reveal key={r.id} index={i}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${r.round}회차 ${statusLabel(type, r.status)}`}
                onPress={() => onSelect(r.id)}
                style={({ hovered }: WebPressState) => [
                  styles.roundCard,
                  {
                    backgroundColor: colors.card,
                    borderColor: isSelected
                      ? colors.text
                      : hovered
                        ? colors.borderStrong
                        : colors.border,
                    borderWidth: isSelected ? 2 : 1,
                  },
                ]}>
                <View style={styles.row}>
                  <Text variant="heading" style={styles.flex}>
                    {r.round}회차
                  </Text>
                  <StatusBadge type={type} status={r.status} />
                </View>
                <Text variant="caption" color="textSecondary">
                  {roundPeriod(r) ?? '날짜 없음'}
                </Text>
                <Text variant="caption" color={r.rating !== null ? 'text' : 'textSecondary'}>
                  {r.rating !== null ? `★ ${formatRating(r.rating)}` : '평점 없음'}
                </Text>
              </Pressable>
            </Reveal>
          );
        })}
        <Reveal index={sorted.length}>
          <Pressable
            accessibilityRole="button"
            onPress={onAddRound}
            style={({ hovered }: WebPressState) => [
              styles.roundCard,
              styles.addCard,
              { borderColor: hovered ? colors.text : colors.borderStrong },
            ]}>
            <SymbolView name="plus" tintColor={colors.text} size={20} />
            <Text variant="bodyMedium">{REWATCH_LABEL[type]}</Text>
            <Text variant="small" color="textSecondary">
              새 회차
            </Text>
          </Pressable>
        </Reveal>
      </ScrollView>

      <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.row}>
          <Text variant="heading" style={styles.flex}>
            {selected.round}회차 진행
          </Text>
          <HeadLink label="상태 · 날짜 고치기" onPress={onEdit} />
        </View>
        <Steps type={type} record={selected} />
        {days !== null ? (
          <Text variant="caption" color="textSecondary">
            {type === 'movie' ? '관람' : '완독'} 기간 {days}일
          </Text>
        ) : null}
        <RoundMeta type={type} medium={selected.medium} tags={selected.tags} onEdit={onEdit} />
        <RoundProgress workId={work.id} type={type} record={selected} />
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
        <View style={styles.row}>
          <Text variant="bodyMedium">이 회차 평점</Text>
          <RatingStars value={selected.rating} onChange={(v) => rate(selected.id, v)} size={26} />
          <Text variant="bodyMedium">
            {selected.rating !== null ? formatRating(selected.rating) : ''}
          </Text>
          <View style={styles.flex} />
          {selected.rating !== null ? (
            <HeadLink label="지우기" onPress={() => rate(selected.id, null)} />
          ) : (
            <Text variant="caption" color="textSecondary">
              별 왼쪽 절반 = 0.5점
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const STEPS: RecordStatus[] = ['planned', 'in_progress', 'done'];

/** 진행 단계 막대 — 예정 → 진행 중 → 완료. 현재 상태까지 채우고, 단계마다 그 상태 날짜 */
function Steps({ type, record }: { type: WorkType; record: RoundRecord }) {
  const { colors } = useTheme();
  const at = STEPS.indexOf(record.status);
  return (
    <View style={styles.steps}>
      {STEPS.map((s, i) => {
        const reached = i <= at;
        const date = record[DATE_FIELD[s]];
        return (
          <View key={s} style={styles.step}>
            <View
              style={[styles.stepBar, { backgroundColor: reached ? colors[type] : colors.border }]}
            />
            <Text
              variant="caption"
              color={i === at ? 'text' : 'textSecondary'}
              style={i === at && styles.bold}>
              {statusLabel(type, s)}
            </Text>
            <Text variant="small" color="textSecondary">
              {date ? formatDotDate(date) : '—'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** 선택 회차 리뷰 — 펼친 채로, 한 줄 길이 제한 */
function Reviews({
  work,
  selected,
  onWrite,
}: {
  work: WorkInfo;
  selected: RoundRecord;
  onWrite: () => void;
}) {
  const reviews = useWorkReviews(work.id);
  const all = reviews.data ?? [];
  const list = reviewsForRound(all, selected.id);
  const hidden = all.filter((r) => r.recordId === selected.id && r.hidden).length;
  const total = all.filter((r) => !r.hidden).length;
  const writable = canWriteReview(selected.status);
  return (
    <View style={styles.section}>
      <SectionHead
        title="리뷰"
        sub={`${selected.round}회차`}
        right={
          <View style={styles.links}>
            {total > 0 ? (
              <HeadLink
                label={`전체 리뷰 보기 (${total})`}
                onPress={() => router.push(`/work/${work.id}/reviews`)}
              />
            ) : null}
            {writable ? <HeadLink label="+ 리뷰 쓰기" onPress={onWrite} /> : null}
          </View>
        }
      />
      {reviews.isPending ? (
        <ActivityIndicator />
      ) : list.length ? (
        <View style={styles.reviews}>
          {list.map((r) => (
            <ReviewFull
              key={r.id}
              review={r}
              onEdit={() =>
                router.push({
                  pathname: '/review/[recordId]',
                  params: { recordId: r.recordId, workId: work.id, reviewId: r.id },
                })
              }
            />
          ))}
        </View>
      ) : (
        <EmptyBox
          text={reviewEmptyText(selected.status, hidden)}
          action={writable ? { label: '리뷰 쓰기', onPress: onWrite } : undefined}
        />
      )}
    </View>
  );
}

/** 선택 회차 문장 카드 — 3열 그리드 */
function Quotes({
  work,
  selected,
  onAdd,
}: {
  work: WorkInfo;
  selected: RoundRecord;
  onAdd: () => void;
}) {
  const quotes = useWorkQuotes(work.id);
  const all = quotes.data ?? [];
  const list = quotesForRound(all, selected.id);
  const noun = work.type === 'movie' ? '대사' : '문장';
  return (
    <View style={styles.section}>
      <SectionHead
        title={work.type === 'movie' ? '대사 · 장면' : '문장'}
        sub={`${selected.round}회차`}
        right={
          <View style={styles.links}>
            {all.length > 0 ? (
              <HeadLink
                label={`전체 카드 보기 (${all.length})`}
                onPress={() => router.push(`/work/${work.id}/quotes`)}
              />
            ) : null}
            <HeadLink label={`+ ${noun} 남기기`} onPress={onAdd} />
          </View>
        }
      />
      {quotes.isPending ? (
        <ActivityIndicator />
      ) : list.length ? (
        <CardGrid minItemWidth={300} maxColumns={3}>
          {list.map((q, i) => (
            <Reveal key={q.id} index={i}>
              <QuoteCard
                text={q.text}
                theme={q.theme}
                memo={q.memo}
                footer={quoteFooter(work.type, q, false)}
                onPress={() =>
                  router.push({
                    pathname: '/quote/new',
                    params: { workId: work.id, quoteId: q.id },
                  })
                }
                accessibilityHint="카드를 고쳐요"
              />
            </Reveal>
          ))}
        </CardGrid>
      ) : (
        <EmptyBox
          text={`이 회차에 남긴 ${work.type === 'movie' ? '대사가' : '문장이'} 없어요.`}
          action={{ label: `첫 ${noun} 남기기`, onPress: onAdd }}
        />
      )}
    </View>
  );
}

function EmptyBox({
  text,
  action,
}: {
  text: string;
  action?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.emptyBox, { borderColor: colors.border }]}>
      <Text color="textSecondary">{text}</Text>
      {action ? <HeadLink label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xxxl * 2 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  underline: { textDecorationLine: 'underline' },
  bold: { fontWeight: '700' },
  hero: { overflow: 'hidden' },
  heroImage: { transform: [{ scale: 1.2 }], opacity: 0.9 },
  heroInner: {
    flexDirection: 'row',
    gap: spacing.xxl,
    paddingVertical: spacing.xxxl,
    alignItems: 'flex-end',
  },
  coverWrap: { borderRadius: radius.cover, boxShadow: '0 8px 28px rgba(0,0,0,0.25)' } as object,
  coverHover: { opacity: 0.9 },
  coverBusy: {
    position: 'absolute',
    inset: 0,
    borderRadius: radius.cover,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMeta: { flex: 1, gap: spacing.xs, minWidth: 0 },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  heroButton: { paddingHorizontal: spacing.lg },
  more: {
    width: 44,
    height: 44,
    borderRadius: radius.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingTop: spacing.xxxl, gap: 56 },
  section: { gap: spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.md },
  sectionTitle: { flexShrink: 0 },
  links: { flexDirection: 'row', gap: spacing.lg },
  rounds: { gap: spacing.md, paddingBottom: spacing.xs },
  // Reveal 로 감싸도 줄 높이를 채워 카드 높이가 맞게
  roundCard: {
    flexGrow: 1,
    width: 200,
    padding: spacing.lg,
    borderRadius: radius.card,
    gap: spacing.xs,
  },
  addCard: {
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    width: 160,
  },
  panel: { padding: spacing.xl, borderRadius: radius.card, borderWidth: 1, gap: spacing.lg },
  steps: { flexDirection: 'row', gap: spacing.xs },
  step: { flex: 1, gap: spacing.xs },
  stepBar: { height: 6, borderRadius: radius.pill },
  divider: { height: StyleSheet.hairlineWidth },
  reviews: { gap: spacing.md, maxWidth: REVIEW_MAX_WIDTH },
  empty: {
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1,
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  emptyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
});
