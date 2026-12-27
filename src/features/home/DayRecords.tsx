import { router } from 'expo-router';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { RatingStars } from '@/components/RatingStars';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { CalendarItem } from '@/domain/calendar';
import { neighborDays, weekdayName } from '@/domain/home';
import type { IsoDate } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, numeric, radius, spacing } from '@/theme/tokens';

const STATUS_WORD = {
  book: { done: '다 읽음', in_progress: '읽는 중' },
  movie: { done: '다 봄', in_progress: '보는 중' },
} as const;

/** 줄 앞 작은 표지 폭 */
const COVER = 32;
/** 이보다 좁으면 상태 · 별점을 저자와 같은 둘째 줄로 */
const NARROW = 480;

/**
 * W1 이번 달 기록 — 고른 날의 기록. 큰 날짜 + 요일 · 앞뒤로 기록한 날로 넘기는 ‹ ›,
 * 줄마다 표지 · 제목 · 저자/감독 · 상태(명조 글씨) · 별점. 누르면 작품 상세.
 */
export function DayRecords({
  day,
  records,
  recordedDays,
  today,
  onDay,
}: {
  day: IsoDate;
  records: CalendarItem[];
  recordedDays: Iterable<IsoDate>;
  today: IsoDate;
  onDay: (day: IsoDate) => void;
}) {
  const { prev, next } = neighborDays(recordedDays, day, today);
  const d = Number(day.slice(8));
  return (
    <View style={styles.root} accessibilityLiveRegion="polite" aria-live="polite">
      <View style={styles.head}>
        <View style={styles.date}>
          <Text variant="dayFigure" style={numeric} accessibilityRole="header">
            {`${d}일`}
          </Text>
          <Text variant="body" color="textSecondary">
            {day === today ? `${weekdayName(day)} · 오늘` : weekdayName(day)}
          </Text>
        </View>
        <View style={styles.arrows}>
          <Arrow dir="left" target={prev} onDay={onDay} />
          <Arrow dir="right" target={next} onDay={onDay} />
        </View>
      </View>

      {records.length ? (
        <View style={styles.list}>
          <Text variant="caption" color="textSecondary">{`기록 ${records.length}개`}</Text>
          <View>
            {records.map((r) => (
              <Row key={r.recordId} item={r} />
            ))}
          </View>
        </View>
      ) : (
        <View style={styles.empty}>
          <Text variant="bodyMedium">이 날은 기록이 없어요</Text>
          <Text variant="caption" color="textSecondary">
            {prev
              ? '‹ 를 눌러 앞서 기록한 날로 가 보세요.'
              : '달력에서 점이 찍힌 날을 눌러 보세요.'}
          </Text>
        </View>
      )}
    </View>
  );
}

function Arrow({
  dir,
  target,
  onDay,
}: {
  dir: 'left' | 'right';
  target: IsoDate | null;
  onDay: (day: IsoDate) => void;
}) {
  const { colors } = useTheme();
  const label = dir === 'left' ? '앞서 기록한 날' : '다음에 기록한 날';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={target ? `${label}, ${Number(target.slice(8))}일` : label}
      accessibilityState={{ disabled: !target }}
      disabled={!target}
      onPress={() => target && onDay(target)}
      style={({ hovered }: WebPressState) => [
        styles.arrow,
        // 누를 수 있을 땐 정보선(borderStrong) · 본문 회색 화살표로 또렷하게, 못 누를 땐 옅게
        { borderColor: target ? colors.borderStrong : colors.border },
        hovered && target ? { backgroundColor: colors.surface } : null,
      ]}>
      <SymbolView
        name={`chevron.${dir}`}
        tintColor={target ? colors.textSecondary : colors.textDisabled}
        size={16}
      />
    </Pressable>
  );
}

/** 한 줄 — 작은 표지 | 제목 · 저자/감독 | 상태 | 별점. 상자 없이 가로 선으로만 나눔 */
function Row({ item }: { item: CalendarItem }) {
  const { colors } = useTheme();
  const narrow = useWindowDimensions().width < NARROW;
  const word = item.status === 'planned' ? '' : STATUS_WORD[item.type][item.status];
  const by = item.creators.slice(0, 2).join(', ');
  const second = [by, item.round > 1 ? `${item.round}회차` : ''].filter(Boolean).join(' · ');
  const meta = (
    <>
      {/* 상태는 고정 폭 열 가운데에 — 명조 글씨만 (상자 · 점 없이) */}
      <View style={styles.status}>
        {word ? (
          <Text variant="serifCaption" color="textSecondary">
            {word}
          </Text>
        ) : null}
      </View>
      <View style={styles.rating}>
        {item.rating != null ? <RatingStars value={item.rating} size={12} /> : null}
      </View>
    </>
  );
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${[item.title, second, word].filter(Boolean).join(', ')} 상세`}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId } })}
      style={({ hovered }: WebPressState) => [
        styles.row,
        { borderBottomColor: colors.border },
        hovered && { backgroundColor: colors.tint },
      ]}>
      {/* 흰 표지가 흰 바탕에 묻히지 않게 가는 테두리 */}
      <View style={[styles.cover, { borderColor: colors.border }]}>
        <Cover
          uri={item.coverUrl}
          cacheKey={item.coverCacheKey}
          title={item.title}
          type={item.type}
          width={COVER}
          fallbackColor={item.palette?.[0]}
        />
      </View>
      <View style={styles.rowText}>
        <Text variant="bodyMedium" numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.second}>
          <Text variant="caption" color="textSecondary" numberOfLines={1} style={styles.by}>
            {second}
          </Text>
          {narrow ? meta : null}
        </View>
      </View>
      {narrow ? null : meta}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  second: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  by: { flex: 1, minWidth: 0 },
  status: { width: 68, alignItems: 'center' },
  // RatingStars 가 스스로 왼쪽에 붙어서 줄 방향으로 끝에 맞춤
  rating: { width: 72, flexDirection: 'row', justifyContent: 'flex-end' },
  cover: { borderWidth: 1, borderRadius: radius.cover, overflow: 'hidden' },
  root: { gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  date: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  arrows: { flexDirection: 'row', gap: spacing.xs },
  arrow: {
    width: hitSize,
    height: hitSize,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: spacing.sm },
  empty: { paddingVertical: spacing.lg, gap: spacing.xs },
});
