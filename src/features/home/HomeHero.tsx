import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/Text';
import { monthGreeting, monthPhrase } from '@/domain/home';
import type { IsoDate } from '@/domain/types';
import { openGoals } from '@/features/goals/openGoals';
import type { WebPressState } from '@/lib/responsive';
import { useGoalProgress } from '@/queries/goals';
import { useTheme } from '@/theme/ThemeProvider';
import { numeric, spacing } from '@/theme/tokens';

import { TodayQuoteCard } from './TodayQuoteCard';
import { useThisMonth, useTodayQuote } from './useHomeModel';

const UNIT = { book: '권', movie: '편' } as const;
const NAME = { book: '책', movie: '영화' } as const;

/**
 * W1 홈 머리 — 잡지 표지처럼. 왼쪽: 작은 "12월," + 달마다 다른 큰 포인트 문구 + 한 줄 요약(명조)
 * + 굵은 선 아래 숫자 줄(기록한 날 · 올해 목표). 오른쪽: 오늘의 문장 카드(표지 자리). 좁으면 아래로.
 */
export function HomeHero({
  today,
  month,
  wide,
}: {
  today: IsoDate;
  month: ReturnType<typeof useThisMonth>;
  wide: boolean;
}) {
  const { colors } = useTheme();
  const { quote, next } = useTodayQuote(today);
  return (
    <View style={[styles.hero, wide && styles.heroRow]}>
      <View style={[styles.main, wide && styles.flex]}>
        <View>
          <Text variant="title" color="textSecondary">{`${month.month}월,`}</Text>
          <Text
            variant="heroTitle"
            accessibilityRole="header"
            accessibilityLabel={`${month.month}월, ${monthPhrase(month.month)}`}
            style={!wide && styles.narrowTitle}>
            {monthPhrase(month.month)}
          </Text>
        </View>
        <Text variant="quote" style={styles.standfirst}>
          {month.loaded ? `${monthGreeting(month.counts)}을 기록했어요.` : ' '}
        </Text>
        <View style={[styles.figures, { borderTopColor: colors.text }]}>
          <Figure value={`${month.kinds.size}일`} label="기록한 날" first />
          <GoalFigures today={today} />
        </View>
      </View>
      {quote ? (
        <TodayQuoteCard
          quote={quote}
          onNext={next}
          style={wide ? styles.quoteWide : styles.quoteNarrow}
        />
      ) : null}
    </View>
  );
}

/** 올해 목표 숫자 칸 — 누르면 목표 고치기. 없으면 "올해 목표 정하기" 한 칸 */
function GoalFigures({ today }: { today: IsoDate }) {
  const year = Number(today.slice(0, 4));
  const { progress, loaded, hasGoal } = useGoalProgress(year);
  if (!loaded) return null;
  if (!hasGoal) return <Figure value="정하기 ›" label={`${year}년 목표`} onPress={openGoals} />;
  return (
    <>
      {progress
        .filter((p) => p.target != null)
        .map((p) => (
          <Figure
            key={p.type}
            value={`${p.done}/${p.target}${UNIT[p.type]}`}
            label={`올해 ${NAME[p.type]} 목표`}
            onPress={openGoals}
          />
        ))}
    </>
  );
}

function Figure({
  value,
  label,
  first,
  onPress,
}: {
  value: string;
  label: string;
  first?: boolean;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const body = (
    <>
      <Text variant="title" style={numeric}>
        {value}
      </Text>
      <Text variant="caption" color="textSecondary">
        {label}
      </Text>
    </>
  );
  const cell = [styles.figure, !first && [styles.divided, { borderLeftColor: colors.border }]];
  if (!onPress) {
    return (
      <View style={cell} accessible accessibilityLabel={`${label} ${value}`}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label} ${value}`}
      accessibilityHint="올해 목표를 고쳐요"
      onPress={onPress}
      style={({ hovered }: WebPressState) => [cell, { opacity: hovered ? 0.7 : 1 }]}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.xxl },
  heroRow: { flexDirection: 'row', alignItems: 'stretch' },
  flex: { flex: 1 },
  main: { gap: spacing.lg, justifyContent: 'flex-end' },
  narrowTitle: { fontSize: 34, lineHeight: 44, letterSpacing: -1 },
  standfirst: { maxWidth: 520 },
  figures: { flexDirection: 'row', borderTopWidth: 2, paddingTop: spacing.md },
  figure: { flexShrink: 1, paddingRight: spacing.lg, gap: spacing.xxs },
  divided: { borderLeftWidth: StyleSheet.hairlineWidth, paddingLeft: spacing.lg },
  quoteWide: { width: 400, minHeight: 340 },
  quoteNarrow: { minHeight: 280 },
});
