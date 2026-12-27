import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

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

import { PANEL_HEAD } from './CoverCalendar';

const STATUS_WORD = {
  book: { done: '다 읽음', in_progress: '읽는 중' },
  movie: { done: '다 봄', in_progress: '보는 중' },
} as const;

/** 줄 앞 작은 표지 폭 */
const COVER = 32;
/** 달력 옆에 둘 때 목록 높이 한도 — 반 줄을 걸쳐 더 있음을 보이고, 달력이 끝없이 벌어지지 않게 */
const MAX_HEIGHT = 420;
/** 이보다 좁으면 상태 · 별점을 저자와 같은 둘째 줄로 */
const NARROW = 480;

/**
 * W1 이번 달 기록 — 고른 날의 기록. 큰 날짜 + 요일 · 앞뒤로 기록한 날로 넘기는 ‹ ›,
 * 줄마다 표지 · 제목 · 저자/감독 · 상태 · 별점. 누르면 작품 상세.
 */
export function DayRecords({
  day,
  records,
  recordedDays,
  today,
  beside,
  onDay,
}: {
  day: IsoDate;
  records: CalendarItem[];
  recordedDays: readonly IsoDate[];
  today: IsoDate;
  /** 달력 옆에 나란히 (아니면 달력 아래) */
  beside: boolean;
  onDay: (day: IsoDate) => void;
}) {
  const { prev, next } = neighborDays(recordedDays, day, today);
  const d = Number(day.slice(8));
  return (
    <View style={styles.root} accessibilityLiveRegion="polite" aria-live="polite">
      <View style={styles.head}>
        <View style={styles.date}>
          <Text variant="title" style={numeric} accessibilityRole="header">
            {`${d}일`}
          </Text>
          <Text variant="body" color="textSecondary">
            {day === today ? `${weekdayName(day)} · 오늘` : weekdayName(day)}
          </Text>
          {records.length ? (
            <Text variant="caption" color="textSecondary">{`기록 ${records.length}개`}</Text>
          ) : null}
        </View>
        <View style={styles.arrows}>
          <Arrow dir="left" target={prev} onDay={onDay} />
          <Arrow dir="right" target={next} onDay={onDay} />
        </View>
      </View>

      {records.length ? (
        <ScrollView style={[styles.list, beside && styles.capped]}>
          {records.map((r) => (
            <Row key={r.recordId} item={r} />
          ))}
        </ScrollView>
      ) : (
        <View style={styles.empty}>
          <Text variant="bodyMedium">이 날은 기록이 없어요</Text>
          <Text variant="caption" color="textSecondary">
            {prev
              ? '‹ 를 눌러 앞서 기록한 날로 가 보세요.'
              : '달력에서 표지가 놓인 날을 눌러 보세요.'}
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
        hovered && target ? { opacity: 0.6 } : null,
      ]}>
      <SymbolView
        name={`chevron.${dir}`}
        tintColor={target ? colors.text : colors.borderStrong}
        size={18}
      />
    </Pressable>
  );
}

/** 한 줄 — 작은 표지 | 제목 · 저자/감독 | 상태 | 별점. 상자 · 선 없이 여백으로 나눔 */
function Row({ item }: { item: CalendarItem }) {
  const { colors } = useTheme();
  const narrow = useWindowDimensions().width < NARROW;
  const word = item.status === 'planned' ? '' : STATUS_WORD[item.type][item.status];
  const by = item.creators.slice(0, 2).join(', ');
  const second = [by, item.round > 1 ? `${item.round}회차` : ''].filter(Boolean).join(' · ');
  const meta = (
    <>
      {/* 상태는 고정 폭 열 가운데에 */}
      <View style={styles.status}>
        {word ? (
          <Text variant="caption" color="textSecondary">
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
      style={({ hovered }: WebPressState) => [styles.row, { opacity: hovered ? 0.7 : 1 }]}>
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
  },
  rowText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  second: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  by: { flex: 1, minWidth: 0 },
  status: { width: 68, alignItems: 'center' },
  // RatingStars 가 스스로 왼쪽에 붙어서 줄 방향으로 끝에 맞춤
  rating: { width: 72, flexDirection: 'row', justifyContent: 'flex-end' },
  cover: { borderWidth: 1, borderRadius: radius.cover, overflow: 'hidden' },
  root: { gap: PANEL_HEAD.gap },
  head: {
    height: PANEL_HEAD.height,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  date: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  // 화살표 그림이 줄 끝에 맞게 — 누르는 영역(44)의 남는 여백만큼 당김
  arrows: { flexDirection: 'row', marginRight: -(hitSize - 18) / 2 },
  arrow: {
    width: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 줄 안쪽 여백만큼 당겨 첫 · 끝 표지가 달력 첫 · 끝 줄과 맞게
  list: { marginVertical: -spacing.sm, flexGrow: 0 },
  capped: { maxHeight: MAX_HEIGHT },
  empty: { gap: spacing.xs },
});
