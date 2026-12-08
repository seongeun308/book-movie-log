import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { periodLabel, type TypeFilter } from '@/domain/calendar';
import { allPeriodLabel, canGoNext, type StatsPeriodKind } from '@/domain/stats';
import { ApiError } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import {
  FiveStarPanel,
  GenreMixPanel,
  GenrePanels,
  MomentsPanel,
  RatingPanel,
  RevisitedPanel,
  SummaryTile,
  summaryTiles,
  TastePanels,
  TrendPanel,
  YearBarsPanel,
  type StatsModel,
} from './StatsParts';
import { useStatsModel } from './useStatsModel';

export const PERIODS = [
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
  { value: 'year', label: '년' },
  { value: 'all', label: '전체' },
] as const satisfies readonly { value: StatsPeriodKind; label: string }[];

export const SCOPES = [
  { value: 'all', label: '전체' },
  { value: 'movie', label: '영화' },
  { value: 'book', label: '책' },
] as const satisfies readonly { value: TypeFilter; label: string }[];

/**
 * 09 통계 · 09-1 전체 기간 — 기간(주/월/년/전체) × 범위(전체/영화/책).
 * 요약 카드 → 기록 추이 꺾은선 → 장르(전체: 같이 있는 장르 막대, 영화·책: 도넛) → 취향 키워드 ·
 * 자주 본 감독 · 자주 읽은 작가 → 평점 분포 → ★5.0 작품 → "전체 기간 통계 보기".
 * 전체 기간: 연도별 쌓은 막대(누르면 그해 연간) · 평점 분포 · 장르별 영화/책 비율 · 감독·작가 Top 3 ·
 * 여러 번 찾은 작품 · 기록의 순간들. 카드를 누르면 같은 조건의 08 리스트로.
 */
export function StatsScreen() {
  const m = useStatsModel();
  const { today, period, scope, setScope, query, first, changeKind, shift } = m;
  const all = period.view === 'all';
  const firstDate = all ? (m.allTime.data?.firstDate ?? first) : first;

  return (
    <Screen scroll>
      <Text variant="title">통계</Text>
      <Segmented options={PERIODS} value={period.view} onChange={changeKind} />

      <View style={styles.navRow}>
        {all ? (
          <Text variant="bodyMedium" style={styles.navLabel}>
            {allPeriodLabel(firstDate, today)}
          </Text>
        ) : (
          <>
            <NavButton label="이전 기간" icon="chevron.left" onPress={() => shift(-1)} />
            <Text variant="bodyMedium" style={styles.navLabel} accessibilityRole="header">
              {periodLabel(period)}
            </Text>
            <NavButton
              label="다음 기간"
              icon="chevron.right"
              disabled={!canGoNext(period, today)}
              onPress={() => shift(1)}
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
            {errorText(query.error, '통계를 불러오지 못했어요.')}
          </Text>
          <Button label="다시 시도" variant="secondary" onPress={() => query.refetch()} />
        </View>
      ) : (
        <>
          <Tiles m={m} />
          {m.overview.error && !m.overview.data ? (
            <View style={styles.error}>
              <Text variant="caption" color="textSecondary">
                {errorText(m.overview.error, '그래프를 불러오지 못했어요.')}
              </Text>
              <Button label="다시 시도" variant="secondary" onPress={() => m.overview.refetch()} />
            </View>
          ) : !m.overview.data ? (
            <ActivityIndicator style={styles.loading} />
          ) : all ? (
            <>
              <YearBarsPanel m={m} />
              <RatingPanel m={m} />
              <GenreMixPanel m={m} />
              <TastePanels m={m} />
              <RevisitedPanel m={m} />
              <MomentsPanel m={m} />
            </>
          ) : (
            <>
              <TrendPanel m={m} />
              <GenrePanels m={m} />
              <TastePanels m={m} />
              <RatingPanel m={m} />
              <FiveStarPanel m={m} />
              <Button
                label="전체 기간 통계 보기"
                variant="secondary"
                onPress={() => changeKind('all')}
              />
            </>
          )}
          <Text variant="caption" color="textSecondary">
            {all
              ? '날짜를 넣지 않은 완료 기록도 함께 셌어요.'
              : '완료한 날짜 기준으로, 다시 보거나 읽은 것은 회차마다 셌어요. 장르·평점은 작품마다 한 번.'}
          </Text>
        </>
      )}
    </Screen>
  );
}

/** 요약 카드 — 2열 */
function Tiles({ m }: { m: StatsModel }) {
  const tiles = summaryTiles(m);
  const rows: (typeof tiles)[] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={styles.tiles}>
      {rows.map((row) => (
        <View key={row.map((t) => t.key).join()} style={styles.pair}>
          {row.map((t) => (
            <SummaryTile key={t.key} tile={t} />
          ))}
          {row.length === 1 ? <View style={styles.flex} /> : null}
        </View>
      ))}
    </View>
  );
}

export function NavButton({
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

/** 오프라인이면 "인터넷에 연결되면 볼 수 있어요" (26 — 통계는 이번 범위에서 온라인 전용) */
function errorText(error: unknown, fallback: string): string {
  return error instanceof ApiError && error.code === 'network' ? error.message : fallback;
}

const styles = StyleSheet.create({
  navRow: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  navLabel: { flex: 1, textAlign: 'center' },
  nav: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  loading: { marginTop: spacing.xl },
  error: { gap: spacing.md },
  tiles: { gap: spacing.md },
  pair: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
});
