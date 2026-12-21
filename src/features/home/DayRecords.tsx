import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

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

/** 이만큼 넘으면 표지 없이 표처럼 한 줄씩 */
const TABLE_FROM = 4;

/**
 * W1 이번 달 기록 — 고른 날의 기록. 4개 이상이면 표지 없는 표 한 줄씩. 큰 날짜 + 요일 · 앞뒤로 기록한 날로 넘기는 ‹ ›,
 * 줄마다 표지 · 제목 · 저자/감독 · 상태(갈래 색으로 옅게) · 별점. 누르면 작품 상세.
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
  const { colors } = useTheme();
  const { prev, next } = neighborDays(recordedDays, day, today);
  const d = Number(day.slice(8));
  return (
    <View style={styles.root} accessibilityLiveRegion="polite" aria-live="polite">
      <View style={styles.head}>
        <View style={styles.date}>
          <Text variant="figure" style={numeric} accessibilityRole="header">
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
          {records.length >= TABLE_FROM ? (
            <View style={[styles.table, { borderTopColor: colors.text }]}>
              {records.map((r) => (
                <TableRow key={r.recordId} item={r} />
              ))}
            </View>
          ) : (
            records.map((r) => <Line key={r.recordId} item={r} />)
          )}
        </View>
      ) : (
        <View style={[styles.empty, { backgroundColor: colors.surface }]}>
          <Text variant="bodyMedium">이 날은 기록이 없어요</Text>
          <Text variant="caption" color="textSecondary">
            {prev
              ? '‹ 를 눌러 앞서 기록한 날로 가 보세요.'
              : '달력에서 색이 칠해진 날을 눌러 보세요.'}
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
        { borderColor: colors.border, opacity: target ? 1 : 0.35 },
        hovered && target ? { backgroundColor: colors.surface } : null,
      ]}>
      <SymbolView name={`chevron.${dir}`} tintColor={colors.text} size={16} />
    </Pressable>
  );
}

function Line({ item }: { item: CalendarItem }) {
  const { colors } = useTheme();
  const soft = item.type === 'book' ? colors.bookSoft : colors.movieSoft;
  const softText = item.type === 'book' ? colors.bookSoftText : colors.movieSoftText;
  const word = item.status === 'planned' ? '' : STATUS_WORD[item.type][item.status];
  const by = item.creators.slice(0, 2).join(', ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.title}${by ? `, ${by}` : ''}, ${word} 상세`}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId } })}
      style={({ hovered }: WebPressState) => [
        styles.line,
        { borderColor: colors.border },
        hovered && { backgroundColor: colors.surface, borderColor: colors.borderStrong },
      ]}>
      <Cover
        uri={item.coverUrl}
        cacheKey={item.coverCacheKey}
        title={item.title}
        type={item.type}
        width={40}
        fallbackColor={item.palette?.[0]}
      />
      <View style={styles.lineText}>
        <Text variant="bodyMedium" numberOfLines={1}>
          {item.title}
        </Text>
        {by ? (
          <Text variant="caption" color="textSecondary" numberOfLines={1}>
            {item.round > 1 ? `${by} · ${item.round}회차` : by}
          </Text>
        ) : null}
      </View>
      <View style={styles.lineEnd}>
        {word ? (
          <View style={[styles.tag, { backgroundColor: soft }]}>
            <Text variant="small" style={{ color: softText }}>
              {word}
            </Text>
          </View>
        ) : null}
        {item.rating != null ? <RatingStars value={item.rating} size={12} /> : null}
      </View>
    </Pressable>
  );
}

/** 표 한 줄 — 제목 · 저자/감독 | 상태 | 별점. 표지 없이 가로 선으로만 나눔 */
function TableRow({ item }: { item: CalendarItem }) {
  const { colors } = useTheme();
  const word = item.status === 'planned' ? '' : STATUS_WORD[item.type][item.status];
  const ink = item.type === 'book' ? colors.bookText : colors.movie;
  const by = item.creators.slice(0, 2).join(', ');
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${item.title}${by ? `, ${by}` : ''}, ${word} 상세`}
      onPress={() => router.push({ pathname: '/work/[id]', params: { id: item.workId } })}
      style={({ hovered }: WebPressState) => [
        styles.tableRow,
        { borderBottomColor: colors.border },
        hovered && { backgroundColor: colors.surface },
      ]}>
      <Text variant="bodyMedium" numberOfLines={1} style={styles.tableTitle}>
        {item.title}
        {by ? (
          <Text variant="caption" color="textSecondary">
            {`  ·  ${by}`}
          </Text>
        ) : null}
      </Text>
      <Text variant="caption" style={[styles.tableStatus, { color: ink }]}>
        {word}
      </Text>
      <View style={styles.tableRating}>
        {item.rating != null ? <RatingStars value={item.rating} size={11} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  table: { borderTopWidth: 2 },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    minHeight: hitSize,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tableTitle: { flex: 1, minWidth: 0 },
  tableStatus: { width: 48 },
  tableRating: { width: 64, alignItems: 'flex-end' },
  root: { gap: spacing.lg },
  head: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  date: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  arrows: { flexDirection: 'row', gap: spacing.xs },
  arrow: {
    width: hitSize - spacing.xs,
    height: hitSize - spacing.xs,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { gap: spacing.sm },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.sm,
    paddingRight: spacing.md,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
  },
  lineText: { flex: 1, minWidth: 0, gap: spacing.xxs },
  lineEnd: { alignItems: 'flex-end', gap: spacing.xs },
  tag: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xxs, borderRadius: radius.pill },
  empty: {
    padding: spacing.xl,
    borderRadius: radius.button,
    gap: spacing.xs,
    alignItems: 'center',
  },
});
