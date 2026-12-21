import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { SymbolView } from '@/components/Symbol';
import type { IsoDate } from '@/domain/types';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { Text } from './Text';

type Mark = { date: IsoDate; label: string };

type Props = {
  value: IsoDate | null;
  onChange: (date: IsoDate) => void;
  /** 오늘 (기기 시간대) */
  today: IsoDate;
  /** 옅게 보여 줄 다른 상태 날짜 (05: 이전 상태 날짜) */
  marks?: Mark[];
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** 05 상태 시트의 미니 달력 — 일요일 시작, 한 달씩 넘김 */
export function MiniCalendar({ value, onChange, today, marks = [] }: Props) {
  const { colors } = useTheme();
  const start = value ?? today;
  const [month, setMonth] = useState({
    y: Number(start.slice(0, 4)),
    m: Number(start.slice(5, 7)),
  });

  const first = new Date(month.y, month.m - 1, 1);
  const days = new Date(month.y, month.m, 0).getDate();
  const cells: (IsoDate | null)[] = [
    ...Array<null>(first.getDay()).fill(null),
    ...Array.from({ length: days }, (_, i) => iso(month.y, month.m, i + 1)),
  ];
  while (cells.length % 7) cells.push(null);

  const shift = (delta: number) => {
    const d = new Date(month.y, month.m - 1 + delta, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() + 1 });
  };
  const markOf = (d: IsoDate) => marks.find((x) => x.date === d);

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <NavButton label="이전 달" icon="chevron.left" onPress={() => shift(-1)} />
        <Text variant="bodyMedium" accessibilityRole="header">
          {month.y}년 {month.m}월
        </Text>
        <NavButton label="다음 달" icon="chevron.right" onPress={() => shift(1)} />
      </View>
      <View style={styles.row}>
        {WEEKDAYS.map((w) => (
          <Text key={w} variant="small" color="textSecondary" style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={styles.cell} />;
          const selected = d === value;
          const mark = markOf(d);
          const isToday = d === today;
          return (
            <Pressable
              key={d}
              accessibilityRole="button"
              accessibilityLabel={`${Number(d.slice(8))}일${mark ? `, ${mark.label}` : ''}${isToday ? ', 오늘' : ''}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(d)}
              style={styles.cell}>
              <View
                style={[
                  styles.day,
                  selected && { backgroundColor: colors.primary },
                  !selected && mark && { backgroundColor: colors.surface },
                  !selected && isToday && { borderWidth: 1.5, borderColor: colors.borderStrong },
                ]}>
                <Text
                  variant="caption"
                  color={selected ? 'onPrimary' : mark ? 'textSecondary' : 'text'}>
                  {Number(d.slice(8))}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {marks.length ? (
        <View style={styles.legend}>
          <View style={[styles.legendDot, { backgroundColor: colors.surface }]} />
          <Text variant="small" color="textSecondary">
            {marks.map((m) => `${m.label} ${m.date.slice(5).replace('-', '/')}`).join(' · ')}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function NavButton({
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
      hitSlop={8}
      style={styles.nav}>
      <SymbolView
        name={{
          ios: icon,
          android: icon === 'chevron.left' ? 'chevron_left' : 'chevron_right',
          web: icon === 'chevron.left' ? 'chevron_left' : 'chevron_right',
        }}
        tintColor={colors.text}
        size={16}
      />
    </Pressable>
  );
}

function iso(y: number, m: number, d: number): IsoDate {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  nav: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, height: 40, alignItems: 'center', justifyContent: 'center' },
  day: {
    width: 34,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingTop: spacing.xs },
  legendDot: { width: 10, height: 10, borderRadius: radius.pill },
});
