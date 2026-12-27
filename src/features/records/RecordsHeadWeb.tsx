import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { TextTabs } from '@/components/TextTabs';
import type { CalendarView } from '@/domain/calendar';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { plainButton } from '@/theme/buttons';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

export type RecordsMode = 'calendar' | 'list';
/** 머리의 기간 단위 — 리스트는 '전체'(기간 없음)도, 필터에서 고른 기간이면 'custom'(아무것도 선택 안 됨) */
export type HeadView = CalendarView | 'all' | 'custom';

const MODES = [
  { value: 'calendar', label: '캘린더' },
  { value: 'list', label: '리스트' },
] as const satisfies readonly { value: RecordsMode; label: string }[];

const CAL_VIEWS: readonly { value: HeadView; label: string }[] = [
  { value: 'week', label: '주' },
  { value: 'month', label: '월' },
  { value: 'year', label: '년' },
];
const LIST_VIEWS: readonly { value: HeadView; label: string }[] = [
  ...CAL_VIEWS,
  { value: 'all', label: '전체' },
];

type Props = {
  mode: RecordsMode;
  onMode: (mode: RecordsMode) => void;
  view: HeadView;
  onView: (view: CalendarView | 'all') => void;
  label: string;
  /** 주·달·해 하나를 보고 있을 때만 화살표 · 오늘로를 보임 (리스트 '전체'·직접 고른 기간은 옮길 곳이 없음) */
  canMove: boolean;
  onMove: (delta: number) => void;
  onToday: () => void;
  fetching?: boolean;
  /** 요약 칩 줄 (W2) */
  summary?: ReactNode;
};

/**
 * W2 · W17 공통 머리 — 제목 · 캘린더/리스트 전환 / ‹ 기간 › · 오늘 · 주/월/년(리스트는 + 전체) / 요약 칩.
 * ← → 키 이동은 RecordsWeb 이 받음.
 */
export function RecordsHeadWeb({
  mode,
  onMode,
  view,
  onView,
  label,
  canMove,
  onMove,
  onToday,
  fetching,
  summary,
}: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={styles.titleBlock}>
        <Text variant="title">기록</Text>
        <TextTabs label="보기" options={MODES} value={mode} onChange={onMode} underline />
      </View>
      <View style={[styles.row, styles.wrap]}>
        <View style={styles.nav}>
          {canMove ? (
            <ArrowButton label="이전 기간 (←)" icon="chevron.left" onPress={() => onMove(-1)} />
          ) : null}
          <Text
            variant="heading"
            numberOfLines={1}
            accessibilityRole="header"
            aria-live="polite"
            style={[styles.label, canMove && styles.labelBetween]}>
            {label}
          </Text>
          {canMove ? (
            <>
              <ArrowButton label="다음 기간 (→)" icon="chevron.right" onPress={() => onMove(1)} />
              <Pressable
                accessibilityRole="button"
                onPress={onToday}
                style={({ hovered }: WebPressState) => [styles.today, plainButton(hovered)]}>
                <Text variant="body" color="textSecondary">
                  오늘로
                </Text>
              </Pressable>
            </>
          ) : null}
          {fetching ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
        </View>
        <View style={styles.flex} />
        <TextTabs
          label="기간"
          options={mode === 'list' ? LIST_VIEWS : CAL_VIEWS}
          value={view}
          onChange={(v) => {
            if (v !== 'custom') onView(v);
          }}
        />
      </View>
      {summary}
    </View>
  );
}

function ArrowButton({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon: 'chevron.left' | 'chevron.right';
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ hovered }: WebPressState) => [styles.arrow, plainButton(hovered)]}>
      <SymbolView name={icon} size={20} tintColor={colors.text} />
    </Pressable>
  );
}

/** 요약 한 마디 — "영화 7편". 누를 수 없으므로 버튼처럼 보이는 테두리를 두지 않음 */
export function SummaryChip({ label, dotColor }: { label: string; dotColor?: string }) {
  return (
    <View style={styles.chip}>
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text variant="caption">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  titleBlock: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  wrap: { flexWrap: 'wrap', rowGap: spacing.sm },
  flex: { flex: 1 },
  // 화살표가 없는 '전체 기간'에서도 줄 높이가 그대로이게
  nav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minWidth: 0,
    minHeight: hitSize,
  },
  label: { fontFamily: fonts.sansBold },
  labelBetween: { minWidth: 120, textAlign: 'center' },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: { minHeight: hitSize, justifyContent: 'center', marginLeft: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
});
