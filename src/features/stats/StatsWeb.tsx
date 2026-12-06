import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { CardGrid } from '@/components/CardGrid';
import { PageContainer } from '@/components/PageContainer';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { periodLabel, type TypeFilter } from '@/domain/calendar';
import { allPeriodLabel, canGoNext, countFor, unitFor } from '@/domain/stats';
import type { WorkType } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { NavButton, PERIODS, SCOPES } from './StatsScreen';
import { useStatsModel } from './useStatsModel';

const TITLE: Record<TypeFilter, string> = {
  all: '완료한 기록',
  movie: '본 영화',
  book: '읽은 책',
};

/**
 * W6 통계 (웹 MVP · 숫자만) — 기간 이동 · 주/월/년/전체 · 전체/영화/책 → 요약 카드.
 * 숫자·규칙은 09 와 같음(회차마다 셈, 이전 기간 대비). 카드를 누르면 같은 조건의 W17 리스트.
 * 꺾은선 · 도넛 · 취향 · 평점 분포 · W16 전체 기간 화면은 Phase 2.
 */
export function StatsWeb() {
  const { colors } = useTheme();
  const m = useStatsModel();
  const { period, scope, current, previous } = m;
  const types: WorkType[] = scope === 'all' ? ['movie', 'book'] : [];

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}>
      <PageContainer style={styles.page}>
        <View style={styles.head}>
          <Text variant="title" accessibilityRole="header">
            통계
          </Text>
          <View style={styles.nav}>
            {period.view === 'all' ? (
              <Text variant="heading">{allPeriodLabel(m.first, m.today)}</Text>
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
          <View style={styles.controls}>
            <View style={styles.periods}>
              <Segmented options={PERIODS} value={period.view} onChange={m.changeKind} />
            </View>
            <View style={styles.scopes}>
              <Segmented options={SCOPES} value={scope} onChange={m.setScope} />
            </View>
          </View>
        </View>

        {m.query.isPending ? (
          <ActivityIndicator style={styles.loading} color={colors.textSecondary} />
        ) : m.query.error && !m.query.data ? (
          <View style={styles.error}>
            <Text color="textSecondary">통계를 불러오지 못했어요.</Text>
            <Button label="다시 시도" variant="secondary" onPress={() => m.query.refetch()} />
          </View>
        ) : (
          <View style={styles.section}>
            <CardGrid minItemWidth={260} maxColumns={3}>
              {[
                <SummaryCard
                  key={scope}
                  title={TITLE[scope]}
                  value={m.total}
                  unit={unitFor(scope)}
                  note={
                    m.comparison(
                      m.total,
                      previous ? countFor(previous, scope) : 0,
                      unitFor(scope),
                    )?.text
                  }
                  dot={scope === 'all' ? undefined : scope}
                  onPress={() => m.openList(scope)}
                />,
                ...types.map((t) => (
                  <SummaryCard
                    key={t}
                    title={TITLE[t]}
                    value={current[t]}
                    unit={unitFor(t)}
                    dot={t}
                    note={m.comparison(current[t], previous?.[t] ?? 0, unitFor(t))?.text}
                    onPress={() => m.openList(t)}
                  />
                )),
              ]}
            </CardGrid>
            <Text variant="caption" color="textSecondary">
              {period.view === 'all'
                ? '날짜를 넣지 않은 완료 기록도 함께 셌어요.'
                : '완료한 날짜 기준으로, 다시 보거나 읽은 것은 회차마다 셌어요. 카드를 누르면 그 기록 리스트로 가요.'}
            </Text>
          </View>
        )}

        <View style={[styles.soon, { borderColor: colors.border }]}>
          <Text variant="bodyMedium" color="textSecondary">
            월별 그래프 · 장르 · 평점 분포
          </Text>
          <Text variant="caption" color="textSecondary">
            준비 중이에요.
          </Text>
        </View>
      </PageContainer>
    </ScrollView>
  );
}

function SummaryCard({
  title,
  value,
  unit,
  note,
  dot,
  onPress,
}: {
  title: string;
  value: number;
  unit: string;
  note?: string | null;
  dot?: WorkType;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title} ${value}${unit}${note ? `, ${note}` : ''}`}
      accessibilityHint="이 조건의 기록 리스트로 가요"
      onPress={onPress}
      style={({ hovered }: WebPressState) => [
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: hovered ? colors.borderStrong : colors.border,
        },
      ]}>
      <View style={styles.cardHead}>
        {dot ? <View style={[styles.dot, { backgroundColor: colors[dot] }]} /> : null}
        <Text variant="caption" color="textSecondary">
          {title}
        </Text>
      </View>
      <Text variant="title" style={styles.big}>
        {value.toLocaleString()}
        <Text variant="body" color="textSecondary">
          {` ${unit}`}
        </Text>
      </Text>
      <Text variant="small" color="textSecondary">
        {note ?? ' '}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingTop: spacing.xxl, paddingBottom: 80 },
  page: { gap: spacing.xxl },
  head: { gap: spacing.lg },
  nav: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  navLabel: { minWidth: 160, textAlign: 'center' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  periods: { width: 280 },
  scopes: { width: 220 },
  loading: { marginTop: spacing.xl },
  error: { gap: spacing.md, alignItems: 'flex-start' },
  section: { gap: spacing.md },
  card: {
    borderRadius: radius.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.xl,
    gap: spacing.xs,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: 4 },
  big: { fontSize: 40, lineHeight: 50 },
  soon: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radius.card,
    padding: spacing.xl,
    gap: spacing.xxs,
  },
});
