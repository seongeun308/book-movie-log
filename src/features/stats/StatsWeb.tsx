import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardGrid } from '@/components/CardGrid';
import { PageContainer } from '@/components/PageContainer';
import { Text } from '@/components/Text';
import { TextButton } from '@/components/TextButton';
import { TextTabs } from '@/components/TextTabs';
import { periodLabel } from '@/domain/calendar';
import { canGoNext, countFor } from '@/domain/stats';
import { firstRecordLong } from '@/domain/statsCharts';
import { useIsWideWeb } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { NavButton, PERIODS, SCOPES } from './StatsScreen';
import {
  FiveStarPanel,
  GenreMixPanel,
  GenrePanels,
  MomentsPanel,
  RatingPanel,
  SummaryTile,
  summaryTiles,
  TastePanels,
  TrendPanel,
  YearBarsPanel,
} from './StatsParts';
import { useStatsModel } from './useStatsModel';

/**
 * W6 통계(연간) · W16 전체 기간 — 1120px 본문, 섹션 사이 넉넉히.
 * W6: 요약 카드 4개 → 기록 추이 꺾은선을 폭 전체로(오른쪽에 고른 달 요약) → 영화 도넛 · 책 도넛 ·
 *     같이 있는 장르 한 줄 → 취향 키워드 · 자주 본 감독 · 자주 읽은 작가 3단 → 평점 분포 | ★5.0 작품 →
 *     "전체 기간 통계 보기"
 * W16: "2019년 8월 1일 첫 기록부터 · 7년 3개월" → 요약 4개(영화·총 시간 / 책·총 쪽수 / 리뷰 / 문장) →
 *     연도별 쌓은 막대 폭 전체(누르면 그해 W6) → 평점 분포 | 장르별 영화/책 비율 →
 *     감독 · 작가 · 여러 번 찾은 작품 3단 → 기록의 순간들
 * 좁은 창에서는 줄이 접힘 (useIsWideWeb).
 */
export function StatsWeb() {
  const { colors } = useTheme();
  const m = useStatsModel();
  const wide = useIsWideWeb();
  const { period } = m;
  const all = period.view === 'all';
  // 종류 옆 개수 — 이 기간에 완료한 수
  const scopes = SCOPES.map((s) => ({
    ...s,
    count: m.query.data ? countFor(m.current, s.value) : undefined,
  }));

  return (
    <ScrollView style={{ backgroundColor: colors.page }} contentContainerStyle={styles.scroll}>
      <PageContainer style={styles.page}>
        <View style={styles.head}>
          <Text variant="title" accessibilityRole="header">
            {all ? '통계 · 전체 기간' : '통계'}
          </Text>
          <View style={styles.periodRow}>
            <View style={styles.nav}>
              {all ? (
                <Text variant="heading">
                  {firstRecordLong(m.allTime.data?.firstDate ?? m.first, m.today)}
                </Text>
              ) : (
                <>
                  <NavButton label="이전 기간" icon="chevron.left" onPress={() => m.shift(-1)} />
                  <Text variant="heading" style={styles.navLabel}>
                    {periodLabel(period)}
                  </Text>
                  <NavButton
                    label="다음 기간"
                    icon="chevron.right"
                    disabled={!canGoNext(period, m.today)}
                    onPress={() => m.shift(1)}
                  />
                </>
              )}
            </View>
            <TextTabs label="기간" options={PERIODS} value={period.view} onChange={m.changeKind} />
          </View>
          <TextTabs label="종류" options={scopes} value={m.scope} onChange={m.setScope} />
        </View>

        {m.query.isPending ? (
          <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
        ) : m.query.error && !m.query.data ? (
          <View style={styles.error}>
            <Text color="textSecondary">통계를 불러오지 못했어요.</Text>
            <Button label="다시 시도" variant="secondary" onPress={() => m.query.refetch()} />
          </View>
        ) : (
          <>
            {/* 좁은 화면에서도 2×2 — 숫자 하나에 한 줄을 다 쓰지 않게 */}
            <CardGrid minItemWidth={150} maxColumns={4}>
              {summaryTiles(m).map((t) => (
                <SummaryTile key={t.key} tile={t} big />
              ))}
            </CardGrid>

            {m.overview.error && !m.overview.data ? (
              <View style={styles.error}>
                <Text color="textSecondary">그래프를 불러오지 못했어요.</Text>
                <Button
                  label="다시 시도"
                  variant="secondary"
                  onPress={() => m.overview.refetch()}
                />
              </View>
            ) : !m.overview.data ? (
              <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
            ) : all ? (
              <>
                <YearBarsPanel m={m} wide />
                <View style={[styles.row, !wide && styles.column]}>
                  <RatingPanel m={m} style={wide && styles.flex} />
                  <GenreMixPanel m={m} style={wide && styles.flex} />
                </View>
                <TastePanels m={m} wide={wide} />
                <MomentsPanel m={m} wide={wide} />
              </>
            ) : (
              <>
                <TrendPanel m={m} wide={wide} />
                <GenrePanels m={m} wide={wide} />
                <TastePanels m={m} wide={wide} />
                <View style={[styles.row, !wide && styles.column]}>
                  {/* 분포는 0.5점 칸 열 개라 넓게, ★5.0 은 옆으로 넘겨 보므로 좁게 */}
                  <RatingPanel m={m} style={wide && styles.rating} />
                  <FiveStarPanel m={m} style={wide && styles.fiveStar} />
                </View>
                <View style={styles.more}>
                  <TextButton label="전체 기간 통계 보기" onPress={() => m.changeKind('all')} />
                </View>
              </>
            )}
            <Text variant="caption" color="textSecondary">
              {all
                ? '날짜를 넣지 않은 완료 기록도 함께 셌어요. 카드를 누르면 그 기록 리스트로 가요.'
                : '완료한 날짜 기준으로, 다시 보거나 읽은 것은 회차마다 셌어요. 장르·감독·작가·평점은 작품마다 한 번. 카드를 누르면 그 기록 리스트로 가요.'}
            </Text>
          </>
        )}
      </PageContainer>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xxl, paddingBottom: 80 },
  page: { gap: spacing.xxxl },
  head: { gap: spacing.lg },
  nav: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  navLabel: { minWidth: 160, textAlign: 'center' },
  periodRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.xxl,
  },
  loading: { marginTop: spacing.xl },
  error: { gap: spacing.md, alignItems: 'flex-start' },
  row: { flexDirection: 'row', gap: spacing.lg, alignItems: 'stretch' },
  column: { flexDirection: 'column' },
  flex: { flex: 1 },
  rating: { flex: 2, minWidth: 0 },
  fiveStar: { flex: 1, minWidth: 0 },
  more: { alignItems: 'flex-start' },
});
