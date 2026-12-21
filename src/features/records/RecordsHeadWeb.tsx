import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import type { CalendarView } from '@/domain/calendar';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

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
  /** 주·달·해 하나를 보고 있을 때만 이동 (리스트 '전체'·직접 고른 기간은 이동 없음) */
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
      <View style={styles.row}>
        <Text variant="title" style={styles.flex}>
          기록
        </Text>
        <View style={styles.modes}>
          <Segmented options={MODES} value={mode} onChange={onMode} />
        </View>
      </View>
      <View style={[styles.row, styles.wrap]}>
        <View style={styles.nav}>
          <ArrowButton
            label="이전 기간 (←)"
            icon="chevron.left"
            disabled={!canMove}
            onPress={() => onMove(-1)}
          />
          <Text
            variant="heading"
            numberOfLines={1}
            accessibilityRole="header"
            aria-live="polite"
            style={styles.label}>
            {label}
          </Text>
          <ArrowButton
            label="다음 기간 (→)"
            icon="chevron.right"
            disabled={!canMove}
            onPress={() => onMove(1)}
          />
          {fetching ? <ActivityIndicator size="small" color={colors.textSecondary} /> : null}
        </View>
        <View style={styles.flex} />
        <Pressable
          accessibilityRole="button"
          onPress={onToday}
          style={({ hovered }: WebPressState) => [
            styles.today,
            { borderColor: colors.border, backgroundColor: hovered ? colors.surface : colors.card },
          ]}>
          <Text variant="caption">오늘</Text>
        </Pressable>
        <View style={mode === 'list' ? styles.viewsWide : styles.views}>
          <Segmented
            options={mode === 'list' ? LIST_VIEWS : CAL_VIEWS}
            value={view}
            onChange={(v) => {
              if (v !== 'custom') onView(v);
            }}
          />
        </View>
      </View>
      {summary}
    </View>
  );
}

function ArrowButton({
  label,
  icon,
  disabled,
  onPress,
}: {
  label: string;
  icon: 'chevron.left' | 'chevron.right';
  disabled: boolean;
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
      style={({ hovered }: WebPressState) => [
        styles.arrow,
        { backgroundColor: hovered && !disabled ? colors.surface : 'transparent' },
      ]}>
      <SymbolView name={icon} size={20} tintColor={disabled ? colors.textDisabled : colors.text} />
    </Pressable>
  );
}

/** 요약 칩 하나 — "영화 7편" */
export function SummaryChip({ label, dotColor }: { label: string; dotColor?: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.chip, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {dotColor ? <View style={[styles.dot, { backgroundColor: dotColor }]} /> : null}
      <Text variant="caption">{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  wrap: { flexWrap: 'wrap', rowGap: spacing.sm },
  flex: { flex: 1 },
  modes: { width: 200 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minWidth: 0 },
  label: { minWidth: 120, textAlign: 'center', fontFamily: fonts.sansBold },
  arrow: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  today: {
    minHeight: 34,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
  },
  views: { width: 180 },
  viewsWide: { width: 240 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 32,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
});
