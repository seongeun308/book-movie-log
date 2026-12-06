import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { periodLabel, type TypeFilter } from '@/domain/calendar';
import {
  allPeriodLabel,
  canGoNext,
  compareCounts,
  countFor,
  doneCounts,
  firstDoneDate,
  shiftStatsPeriod,
  statsPeriodOf,
  unitFor,
  type DoneRound,
  type StatsPeriod,
  type StatsPeriodKind,
} from '@/domain/stats';
import type { WorkType } from '@/domain/types';
import { openRecords } from '@/features/records/openRecords';
import { today as todayIso } from '@/lib/date';
import { useDoneRounds } from '@/queries/stats';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

const PERIODS = [
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
  { value: 'year', label: '년' },
  { value: 'all', label: '전체' },
] as const satisfies readonly { value: StatsPeriodKind; label: string }[];

const SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: TypeFilter; label: string }[];

const NO_ROUNDS: readonly DoneRound[] = [];

/**
 * 09 통계 (MVP: 숫자만) — 기간(주/월/년/전체) × 범위(전체/영화/책)별 완료 수와 이전 기간 대비.
 * 회차별로 셈(§2.3). 카드를 누르면 같은 조건의 08 리스트(완료 탭)로.
 * 그래프·장르·평점은 Phase 2 통계 확장.
 */
export function StatsScreen() {
  const today = todayIso();
  const [period, setPeriod] = useState<StatsPeriod>(() => statsPeriodOf('month', today));
  const [scope, setScope] = useState<TypeFilter>('all');
  const query = useDoneRounds();
  const rounds = query.data ?? NO_ROUNDS;

  const { current, previous, first } = useMemo(
    () => ({
      current: doneCounts(rounds, period),
      previous: period.view === 'all' ? null : doneCounts(rounds, shiftStatsPeriod(period, -1)),
      first: firstDoneDate(rounds),
    }),
    [rounds, period],
  );

  const changeKind = (kind: StatsPeriodKind) => {
    // 지금 보던 기간의 시작일을 기준으로 바꿈 (전체에서 돌아오면 오늘)
    const anchor = period.view === 'all' || kind === 'all' ? today : minDate(period.from, today);
    setPeriod(statsPeriodOf(kind, anchor));
  };

  const openList = (type: TypeFilter) =>
    openRecords({
      mode: 'list',
      scope: type,
      status: 'done',
      ...(period.view === 'all' ? {} : { from: period.from, to: period.to }),
    });

  const comparison = (n: number, prev: number, unit: string) =>
    period.view === 'all' || previous === null ? null : compareCounts(n, prev, period.view, unit);

  const types: WorkType[] = scope === 'all' ? ['movie', 'book'] : [scope];
  const total = countFor(current, scope);

  return (
    <Screen scroll>
      <Text variant="title">통계</Text>
      <Segmented options={PERIODS} value={period.view} onChange={changeKind} />

      <View style={styles.navRow}>
        {period.view === 'all' ? (
          <Text variant="bodyMedium" style={styles.navLabel}>
            {allPeriodLabel(first, today)}
          </Text>
        ) : (
          <>
            <NavButton
              label="이전 기간"
              icon="chevron.left"
              onPress={() => setPeriod((p) => shiftStatsPeriod(p, -1))}
            />
            <Text variant="bodyMedium" style={styles.navLabel} accessibilityRole="header">
              {periodLabel(period)}
            </Text>
            <NavButton
              label="다음 기간"
              icon="chevron.right"
              disabled={!canGoNext(period, today)}
              onPress={() => setPeriod((p) => shiftStatsPeriod(p, 1))}
            />
          </>
        )}
      </View>

      <Segmented options={SCOPES} value={scope} onChange={setScope} />

      {query.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : query.error && !query.data ? (
        <View style={styles.error}>
          <Text variant="body" color="textSecondary">
            통계를 불러오지 못했어요.
          </Text>
          <Button label="다시 시도" variant="secondary" onPress={() => query.refetch()} />
        </View>
      ) : (
        <>
          <StatCard
            title={scope === 'movie' ? '본 영화' : scope === 'book' ? '읽은 책' : '완료한 기록'}
            value={total}
            unit={unitFor(scope)}
            note={comparison(total, previous ? countFor(previous, scope) : 0, unitFor(scope))?.text}
            large
            onPress={() => openList(scope)}
          />
          {scope === 'all' ? (
            <View style={styles.pair}>
              {types.map((t) => (
                <StatCard
                  key={t}
                  title={t === 'movie' ? '본 영화' : '읽은 책'}
                  value={current[t]}
                  unit={unitFor(t)}
                  dot={t}
                  note={comparison(current[t], previous?.[t] ?? 0, unitFor(t))?.text}
                  onPress={() => openList(t)}
                />
              ))}
            </View>
          ) : null}
          <Text variant="caption" color="textSecondary">
            {period.view === 'all'
              ? '날짜를 넣지 않은 완료 기록도 함께 셌어요.'
              : '완료한 날짜 기준으로, 다시 보거나 읽은 것은 회차마다 셌어요.'}
          </Text>
        </>
      )}
    </Screen>
  );
}

const minDate = (a: string, b: string) => (a < b ? a : b);

function StatCard({
  title,
  value,
  unit,
  note,
  dot,
  large,
  onPress,
}: {
  title: string;
  value: number;
  unit: string;
  note?: string | null;
  dot?: WorkType;
  large?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} ${value}${unit}${note ? `, ${note}` : ''}`}
      accessibilityHint="이 조건의 기록 리스트로 가요"
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        !large && styles.flex,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.85 : 1 },
      ]}>
      <View style={styles.cardHead}>
        {dot ? <View style={[styles.dot, { backgroundColor: colors[dot] }]} /> : null}
        <Text variant="caption" color="textSecondary">
          {title}
        </Text>
      </View>
      <Text variant="title" style={large ? styles.big : undefined}>
        {value}
        <Text variant="body" color="textSecondary">
          {` ${unit}`}
        </Text>
      </Text>
      {note ? (
        <Text variant="small" color="textSecondary">
          {note}
        </Text>
      ) : null}
    </Pressable>
  );
}

function NavButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: 'chevron.left' | 'chevron.right';
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={6}
      style={styles.nav}>
      <SymbolView
        name={{
          ios: icon,
          android: icon === 'chevron.left' ? 'chevron_left' : 'chevron_right',
          web: icon === 'chevron.left' ? 'chevron_left' : 'chevron_right',
        }}
        tintColor={disabled ? colors.textDisabled : colors.text}
        size={18}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  navRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  navLabel: { flex: 1, textAlign: 'center' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  loading: { marginTop: spacing.xl },
  error: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  big: { fontSize: 34, lineHeight: 42 },
});
