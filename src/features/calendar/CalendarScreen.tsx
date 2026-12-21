import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import {
  Directions,
  GestureDetector,
  useFlingGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  calendarEntries,
  countByType,
  dayKinds,
  groupByDate,
  periodLabel,
  periodOf,
  periodShortLabel,
  progressCoverage,
  recordedDayCount,
  shiftPeriod,
  summaryText,
  topRated,
  type CalendarItem,
  type CalendarView,
  type Period,
  type TypeFilter,
} from '@/domain/calendar';
import { formatMonthDay } from '@/domain/detail';
import type { IsoDate, WorkType } from '@/domain/types';
import { today as todayIso } from '@/lib/date';
import { prefetchCalendarItems, useCalendarItems } from '@/queries/calendar';
import { useSettings } from '@/queries/settings';
import { useWorkList } from '@/queries/workList';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, spacing } from '@/theme/tokens';

import { CalendarEntryRow } from './CalendarEntryRow';
import { MonthView } from './MonthView';
import { WeekView } from './WeekView';
import { YearView } from './YearView';

/** 연간 "기록 전체 보기" → 08 리스트에 걸어 줄 조건 */
export type ListPreset = { scope: TypeFilter; from: IsoDate; to: IsoDate };

const VIEWS = [
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
  { value: 'year', label: '년' },
] as const satisfies readonly { value: CalendarView; label: string }[];

const NO_ITEMS: readonly CalendarItem[] = [];
const NO_BARS: ReadonlyMap<IsoDate, WorkType[]> = new Map();

/**
 * 07 캘린더 (월간) · 07-1 주간 · 07-2 연간.
 * 현재 상태 날짜만 표시(§2.2, v_calendar_entries + domain/calendar). 좌우 스와이프·화살표로 기간 이동, "오늘".
 * 영화/책 범례를 누르면 그 종류만 — 칸·요약·목록·Top 5 에 함께 적용.
 */
export function CalendarScreen({ onOpenList }: { onOpenList: (preset: ListPreset) => void }) {
  const { colors } = useTheme();
  const today = todayIso();
  const [period, setPeriod] = useState<Period>(() => periodOf('month', today));
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selected, setSelected] = useState<IsoDate | null>(null);
  const settings = useSettings();
  const query = useCalendarItems(period.from, period.to);
  const items = query.data ?? NO_ITEMS;

  // 스와이프하면 바로 보이게 앞뒤 기간을 미리 받아 둠
  useEffect(() => {
    for (const d of [-1, 1]) {
      const p = shiftPeriod(period, d);
      void prefetchCalendarItems(p.from, p.to);
    }
  }, [period]);

  const typed = useMemo(
    () => (typeFilter === 'all' ? items : items.filter((i) => i.type === typeFilter)),
    [items, typeFilter],
  );
  // 기간 안에 표시될 회차 — 막대용으로 같이 받은 '기간 전 시작, 아직 읽는 중'은 여기서 빠짐
  const entries = useMemo(
    () => calendarEntries(typed, period.from, period.to),
    [typed, period.from, period.to],
  );
  const byDate = useMemo(() => groupByDate(entries), [entries]);
  const bars = useMemo(
    () =>
      settings.progressBar && period.view !== 'year'
        ? progressCoverage(typed, period.from, period.to, today)
        : NO_BARS,
    [settings.progressBar, typed, period, today],
  );

  // 상태 갱신 함수만 쓰므로 한 번 만든 그대로 — 제스처 콜백이 옛 값을 잡을 일이 없음
  const move = useCallback((delta: number) => {
    setPeriod((p) => shiftPeriod(p, delta));
    setSelected(null);
  }, []);
  const swipeLeft = useFlingGesture({
    direction: Directions.LEFT,
    runOnJS: true,
    onActivate: () => move(1),
  });
  const swipeRight = useFlingGesture({
    direction: Directions.RIGHT,
    runOnJS: true,
    onActivate: () => move(-1),
  });
  const swipe = useSimultaneousGestures(swipeLeft, swipeRight);

  const changeView = (view: CalendarView) => {
    // 오늘이 보던 기간 안이면 오늘 기준, 아니면 보던 기간의 첫날 기준
    const anchor = today >= period.from && today <= period.to ? today : period.from;
    setPeriod(periodOf(view, anchor));
    setSelected(null);
  };
  const goToday = () => {
    setPeriod(periodOf(period.view, today));
    setSelected(null);
  };
  const toggleType = (t: WorkType) => setTypeFilter((cur) => (cur === t ? 'all' : t));
  const [year, month] = period.from.split('-').map(Number);

  return (
    <View style={styles.root}>
      <Segmented options={VIEWS} value={period.view} onChange={changeView} />

      <View style={styles.nav}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="이전 기간"
          hitSlop={8}
          onPress={() => move(-1)}
          style={styles.arrow}>
          <SymbolView name="chevron.left" size={18} tintColor={colors.text} />
        </Pressable>
        <Text
          variant={period.view === 'week' ? 'body' : 'heading'}
          style={[styles.navLabel, styles.bold]}
          numberOfLines={1}>
          {periodLabel(period)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="다음 기간"
          hitSlop={8}
          onPress={() => move(1)}
          style={styles.arrow}>
          <SymbolView name="chevron.right" size={18} tintColor={colors.text} />
        </Pressable>
        {query.isFetching ? <ActivityIndicator size="small" /> : null}
        <View style={styles.flex} />
        <Chip label="오늘" selected={false} onPress={goToday} />
      </View>

      <View style={styles.legend}>
        <Chip
          label="영화"
          dotColor={colors.movie}
          selected={typeFilter === 'movie'}
          onPress={() => toggleType('movie')}
        />
        <Chip
          label="책"
          dotColor={colors.book}
          selected={typeFilter === 'book'}
          onPress={() => toggleType('book')}
        />
        {settings.progressBar && period.view !== 'year' ? (
          <Text variant="small" color="textSecondary">
            막대 = 읽는 중 기간
          </Text>
        ) : null}
      </View>

      {query.error && !query.data ? (
        <View style={styles.error}>
          <Text variant="body" color="textSecondary">
            {query.error.message}
          </Text>
          <Button label="다시 시도" variant="secondary" onPress={() => query.refetch()} />
        </View>
      ) : (
        <GestureDetector gesture={swipe}>
          <View collapsable={false} style={styles.body}>
            {period.view === 'month' ? (
              <MonthBody
                year={year}
                month={month}
                period={period}
                byDate={byDate}
                bars={bars}
                entries={entries}
                today={today}
                selected={selected}
                onSelect={(d) => setSelected((cur) => (cur === d ? null : d))}
              />
            ) : period.view === 'week' ? (
              <>
                <Text variant="caption" color="textSecondary">
                  {weekSummary(countByType(entries.map((e) => e.record)))}
                </Text>
                <WeekView period={period} byDate={byDate} bars={bars} today={today} />
              </>
            ) : (
              <YearBody
                year={year}
                entries={entries}
                typeFilter={typeFilter}
                onOpenMonth={(m) =>
                  setPeriod(periodOf('month', `${year}-${String(m).padStart(2, '0')}-01`))
                }
                onOpenList={() =>
                  onOpenList({ scope: typeFilter, from: period.from, to: period.to })
                }
              />
            )}
          </View>
        </GestureDetector>
      )}
    </View>
  );
}

function weekSummary(c: Record<WorkType, number>) {
  return `영화 ${c.movie} · 책 ${c.book}`;
}

type MonthBodyProps = {
  year: number;
  month: number;
  period: Period;
  byDate: ReadonlyMap<IsoDate, CalendarItem[]>;
  bars: ReadonlyMap<IsoDate, WorkType[]>;
  entries: { date: IsoDate; record: CalendarItem }[];
  today: IsoDate;
  selected: IsoDate | null;
  onSelect: (date: IsoDate) => void;
};

/** 월간 격자 + 기간 목록(요약, 날짜를 누르면 그날만) */
function MonthBody({
  year,
  month,
  period,
  byDate,
  bars,
  entries,
  today,
  selected,
  onSelect,
}: MonthBodyProps) {
  const shown = selected ? entries.filter((e) => e.date === selected) : entries;
  const label = selected ? formatMonthDay(selected) : periodShortLabel(period);
  return (
    <>
      <MonthView
        year={year}
        month={month}
        byDate={byDate}
        bars={bars}
        today={today}
        selected={selected}
        onSelect={onSelect}
      />
      <View style={styles.listHead}>
        <Text variant="heading" style={styles.flex}>
          {summaryText(label, countByType(shown.map((e) => e.record)))}
        </Text>
        {selected ? <Chip label="달 전체" onPress={() => onSelect(selected)} /> : null}
      </View>
      <View style={styles.list}>
        {shown.length ? (
          // 기간 목록은 최근 날짜가 위로
          [...shown]
            .reverse()
            .map((e) => <CalendarEntryRow key={e.record.recordId} item={e.record} date={e.date} />)
        ) : (
          <Text variant="caption" color="textSecondary">
            {selected ? '이날은 기록이 없어요.' : '이 달에는 캘린더에 표시할 기록이 없어요.'}
          </Text>
        )}
      </View>
    </>
  );
}

type YearBodyProps = {
  year: number;
  entries: { date: IsoDate; record: CalendarItem }[];
  typeFilter: TypeFilter;
  onOpenMonth: (month: number) => void;
  onOpenList: () => void;
};

/** 연간 머리(기록한 날 · 종류별 수) + 월별 점 + Top 5 */
function YearBody({ year, entries, typeFilter, onOpenMonth, onOpenList }: YearBodyProps) {
  // Top 5 는 대표 평점(최신 회차, 결정 #8) — 08 리스트와 같은 데이터에서 가져옴
  const workList = useWorkList();
  const ratingByWork = useMemo(
    () => new Map((workList.data ?? []).map((w) => [w.workId, w.rating])),
    [workList.data],
  );
  const kinds = useMemo(() => dayKinds(entries), [entries]);
  const top = useMemo(
    () => (workList.data ? topRated(entries, (id) => ratingByWork.get(id)) : []),
    [entries, ratingByWork, workList.data],
  );
  const counts = countByType(entries.map((e) => e.record));
  return (
    <>
      <View style={styles.yearHead}>
        <Text variant="heading">기록한 날 · {recordedDayCount(entries)}일</Text>
        <Text variant="caption" color="textSecondary">
          영화 {counts.movie} · 책 {counts.book}
        </Text>
      </View>
      <YearView
        year={year}
        kinds={kinds}
        top={top}
        topLabel={typeFilter === 'movie' ? '영화' : typeFilter === 'book' ? '책' : '영화/책'}
        onOpenMonth={onOpenMonth}
        onOpenList={onOpenList}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  arrow: { width: 32, height: 44, alignItems: 'center', justifyContent: 'center' },
  navLabel: { flexShrink: 1 },
  bold: { fontFamily: fonts.sansBold },
  flex: { flex: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  body: { gap: spacing.md },
  listHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  list: { gap: spacing.sm },
  yearHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  error: { gap: spacing.md, alignItems: 'flex-start', paddingVertical: spacing.lg },
});
