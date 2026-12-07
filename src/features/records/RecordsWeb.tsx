import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { Button } from '@/components/Button';
import { PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import {
  calendarEntries,
  groupByDate,
  matchPeriod,
  periodLabel,
  periodOf,
  periodShortLabel,
  periodSummary,
  progressCoverage,
  shiftPeriod,
  type CalendarItem,
  type CalendarView,
  type Period,
  type TypeFilter,
} from '@/domain/calendar';
import { formatRating } from '@/domain/rating';
import type { IsoDate, WorkType } from '@/domain/types';
import {
  EMPTY_FILTER,
  periodLabel as rangeLabel,
  type ListFilter,
  type ListTabs,
} from '@/domain/workList';
import { MonthGridWeb } from '@/features/calendar/MonthGridWeb';
import { PeriodCardsWeb } from '@/features/calendar/PeriodCardsWeb';
import { WeekColumnsWeb } from '@/features/calendar/WeekColumnsWeb';
import { WeekView } from '@/features/calendar/WeekView';
import { YearWeb } from '@/features/calendar/YearWeb';
import { RecordsTableWeb } from '@/features/list/RecordsTableWeb';
import { today as todayIso } from '@/lib/date';
import { useIsWideWeb } from '@/lib/responsive';
import { prefetchCalendarItems, useCalendarItems } from '@/queries/calendar';
import { useSettings } from '@/queries/settings';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { RecordsHeadWeb, SummaryChip, type HeadView, type RecordsMode } from './RecordsHeadWeb';
import { paramsFilter, type RecordsParams } from './RecordsScreen';

const NO_ITEMS: readonly CalendarItem[] = [];
const NO_BARS: ReadonlyMap<IsoDate, WorkType[]> = new Map();

/** 리스트 처음 상태 — 표는 key 로 다시 마운트해 범위·상태 탭을 새로 받음 */
type ListState = { key: number; tabs?: Partial<ListTabs> };

function paramsToList(p: RecordsParams): { tabs: Partial<ListTabs>; filter: ListFilter } {
  return {
    tabs: { ...(p.scope ? { scope: p.scope } : {}), ...(p.status ? { status: p.status } : {}) },
    filter: { ...EMPTY_FILTER, from: p.from || null, to: p.to || null, ...paramsFilter(p) },
  };
}

const CALENDAR_VIEWS: readonly CalendarView[] = ['week', 'month', 'year'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** 주소의 캘린더 기간(view·date) — 새로고침해도 보던 주·달·해로. 없거나 틀리면 이번 달 */
function periodFromParams(p: WebRecordsParams, today: IsoDate): Period {
  const view = CALENDAR_VIEWS.find((v) => v === p.view);
  const date = p.date && ISO_DATE.test(p.date) ? p.date : null;
  return periodOf(view ?? 'month', date ?? today);
}

/** 웹만 쓰는 주소 값 — 캘린더 보기 단위와 기준일 */
type WebRecordsParams = RecordsParams & { view?: string; date?: string };

/** 입력 중이거나 모달(W11·필터)이 떠 있으면 ← → 를 기간 이동으로 쓰지 않음 */
function arrowKeysFree(e: KeyboardEvent): boolean {
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return false;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return false;
  return !document.querySelector('[aria-modal="true"]');
}

/**
 * 웹 기록 — W2 캘린더(월간 · 07-1 주간 · 07-2 연간) ⇄ W17 리스트. 같은 머리(기간 이동 · 주/월/년 · 전환).
 * 리스트의 기간은 필터 기간(from·to)과 같은 값이라, 머리에서 옮기거나 필터에서 고치면 양쪽이 함께 바뀜.
 * 기능·규칙은 07 · 08 · 16 과 같음 (domain/calendar · domain/workList).
 */
export function RecordsWeb() {
  const { colors } = useTheme();
  const wide = useIsWideWeb();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const params = useLocalSearchParams<WebRecordsParams>();
  const today = todayIso();
  const settings = useSettings();

  const fromParams = params.mode === 'list' ? paramsToList(params) : null;
  const [mode, setMode] = useState<RecordsMode>(params.mode === 'list' ? 'list' : 'calendar');
  const [period, setPeriod] = useState<Period>(() => periodFromParams(params, today));
  const [selected, setSelected] = useState<IsoDate | null>(null);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [listFilter, setListFilter] = useState<ListFilter>(
    () => fromParams?.filter ?? EMPTY_FILTER,
  );
  const [listState, setListState] = useState<ListState>(() => ({ key: 0, tabs: fromParams?.tabs }));

  // 홈·통계에서 조건을 걸고 넘어올 때 (탭 화면은 남아 있으므로 k 가 바뀔 때마다) — 렌더 중에 맞춤
  const [seenK, setSeenK] = useState(params.k);
  if (params.k && params.k !== seenK) {
    setSeenK(params.k);
    if (params.mode === 'list') {
      const next = paramsToList(params);
      setListFilter(next.filter);
      setListState((s) => ({ key: s.key + 1, tabs: next.tabs }));
      setMode('list');
    } else if (params.mode === 'calendar') {
      setMode('calendar');
    }
  }

  // 보는 상태를 주소에 남김 → 새로고침·링크 복사해도 같은 화면 (캘린더: 보기·기준일, 리스트: 기간)
  useEffect(() => {
    router.setParams(
      mode === 'calendar'
        ? {
            mode: 'calendar',
            view: period.view,
            date: period.from,
            from: undefined,
            to: undefined,
            scope: undefined,
            status: undefined,
          }
        : {
            mode: 'list',
            view: undefined,
            date: undefined,
            from: listFilter.from ?? undefined,
            to: listFilter.to ?? undefined,
          },
    );
  }, [mode, period.view, period.from, listFilter.from, listFilter.to]);

  // 캘린더 ⇄ 리스트를 바꾸면 맨 위부터 (연간 맨 아래 "기록 전체 보기"에서 넘어올 때 등)
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [mode]);

  // ───── 캘린더 데이터 ─────
  const query = useCalendarItems(period.from, period.to);
  const items = query.data ?? NO_ITEMS;
  useEffect(() => {
    if (mode !== 'calendar') return;
    for (const d of [-1, 1]) {
      const p = shiftPeriod(period, d);
      void prefetchCalendarItems(p.from, p.to);
    }
  }, [period, mode]);
  // 기간 안에 표시될 회차 — 막대용으로 같이 받은 '기간 전 시작, 아직 읽는 중'은 여기서 빠짐
  const entries = useMemo(
    () => calendarEntries(items, period.from, period.to),
    [items, period.from, period.to],
  );
  const byDate = useMemo(() => groupByDate(entries), [entries]);
  const bars = useMemo(
    () =>
      settings.progressBar && period.view !== 'year'
        ? progressCoverage(items, period.from, period.to, today)
        : NO_BARS,
    [settings.progressBar, items, period, today],
  );
  const summary = useMemo(() => periodSummary(entries), [entries]);

  // ───── 머리 ─────
  const listPeriod = matchPeriod(listFilter.from, listFilter.to);
  const hasListRange = !!(listFilter.from || listFilter.to);
  const headView: HeadView =
    mode === 'calendar'
      ? period.view
      : listPeriod
        ? listPeriod.view
        : hasListRange
          ? 'custom'
          : 'all';
  const headLabel =
    mode === 'calendar'
      ? periodLabel(period)
      : listPeriod
        ? periodLabel(listPeriod)
        : hasListRange
          ? rangeLabel(listFilter.from, listFilter.to)
          : '전체 기간';
  const canMove = mode === 'calendar' || !!listPeriod;

  const setListRange = (p: Period | null) =>
    setListFilter((f) => ({ ...f, from: p?.from ?? null, to: p?.to ?? null }));

  const move = useCallback(
    (delta: number) => {
      if (mode === 'calendar') {
        setPeriod((p) => shiftPeriod(p, delta));
        setSelected(null);
      } else {
        setListFilter((f) => {
          const p = matchPeriod(f.from, f.to);
          if (!p) return f;
          const next = shiftPeriod(p, delta);
          return { ...f, from: next.from, to: next.to };
        });
      }
    },
    [mode],
  );

  // ← → 로 기간 이동
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (!canMove || !arrowKeysFree(e)) return;
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, canMove]);

  const changeView = (view: CalendarView | 'all') => {
    if (mode === 'calendar') {
      if (view === 'all') return;
      // 오늘이 보던 기간 안이면 오늘 기준, 아니면 보던 기간의 첫날 기준 (07 과 같음)
      const anchor = today >= period.from && today <= period.to ? today : period.from;
      setPeriod(periodOf(view, anchor));
      setSelected(null);
      return;
    }
    if (view === 'all') return setListRange(null);
    const cur =
      listPeriod ??
      (listFilter.from ? { from: listFilter.from, to: listFilter.to ?? today } : null);
    const anchor = !cur || (today >= cur.from && today <= cur.to) ? today : cur.from;
    setListRange(periodOf(view, anchor));
  };
  const goToday = () => {
    if (mode === 'calendar') {
      setPeriod(periodOf(period.view, today));
      setSelected(null);
    } else {
      setListRange(periodOf(listPeriod?.view ?? 'month', today));
    }
  };
  const changeMode = (m: RecordsMode) => {
    if (m === mode) return;
    if (m === 'list') {
      // 보던 기간을 그대로 리스트 기간으로
      setListRange(period);
    } else if (listPeriod) {
      setPeriod(listPeriod);
      setSelected(null);
    }
    setMode(m);
  };
  // 07-2 "기록 전체 보기" → 그해 · 그 범위로 W17 (정렬은 리스트에서)
  const openYearList = () => {
    setListFilter({ ...EMPTY_FILTER, from: period.from, to: period.to });
    setListState((s) => ({ key: s.key + 1, tabs: { scope: typeFilter } }));
    setMode('list');
  };

  const [year, month] = period.from.split('-').map(Number);

  const summaryChips =
    mode === 'calendar' ? (
      <View style={styles.chips} accessibilityLabel={`${periodShortLabel(period)} 요약`}>
        <SummaryChip label={`영화 ${summary.movie}편`} dotColor={colors.movie} />
        <SummaryChip label={`책 ${summary.book}권`} dotColor={colors.book} />
        <SummaryChip label={`기록한 날 ${summary.days}일`} />
        <SummaryChip
          label={
            summary.avgRating === null ? '평균 평점 —' : `평균 ★ ${formatRating(summary.avgRating)}`
          }
        />
        {settings.progressBar && period.view !== 'year' ? (
          <Text variant="small" color="textSecondary">
            막대 = 읽는 중 기간
          </Text>
        ) : null}
      </View>
    ) : null;

  return (
    <ScrollView
      ref={scrollRef}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled">
      <PageContainer style={styles.page}>
        <RecordsHeadWeb
          mode={mode}
          onMode={changeMode}
          view={headView}
          onView={changeView}
          label={headLabel}
          canMove={canMove}
          onMove={move}
          onToday={goToday}
          fetching={mode === 'calendar' && query.isFetching}
          summary={summaryChips}
        />

        {mode === 'list' ? (
          <RecordsTableWeb
            key={listState.key}
            initialTabs={listState.tabs}
            filter={listFilter}
            onFilter={setListFilter}
          />
        ) : query.error && !query.data ? (
          <View style={styles.error}>
            <Text color="textSecondary">{query.error.message}</Text>
            <Button label="다시 시도" variant="secondary" onPress={() => query.refetch()} />
          </View>
        ) : period.view === 'month' ? (
          <>
            <MonthGridWeb
              year={year}
              month={month}
              byDate={byDate}
              bars={bars}
              today={today}
              selected={selected}
              onSelect={(d) => setSelected((cur) => (cur === d ? null : d))}
            />
            <PeriodCardsWeb
              periodName={`${month}월`}
              entries={entries}
              selected={selected}
              onClearSelected={() => setSelected(null)}
              typeFilter={typeFilter}
              onTypeFilter={setTypeFilter}
            />
          </>
        ) : period.view === 'week' ? (
          wide ? (
            <WeekColumnsWeb period={period} byDate={byDate} bars={bars} today={today} />
          ) : (
            <WeekView period={period} byDate={byDate} bars={bars} today={today} />
          )
        ) : (
          <YearWeb
            year={year}
            entries={entries}
            typeFilter={typeFilter}
            onTypeFilter={setTypeFilter}
            onOpenMonth={(m) => {
              setPeriod(periodOf('month', `${year}-${String(m).padStart(2, '0')}-01`));
              setSelected(null);
            }}
            onOpenList={openYearList}
          />
        )}
      </PageContainer>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xxl, paddingBottom: spacing.xxxl },
  page: { gap: spacing.xxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  error: { gap: spacing.md, alignItems: 'flex-start', paddingVertical: spacing.lg },
});
