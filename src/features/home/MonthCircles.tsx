import { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Text } from '@/components/Text';
import { leadingBlanks, monthDays, type DayKind } from '@/domain/calendar';
import type { IsoDate } from '@/domain/types';
import { kindFill } from '@/features/calendar/kindStyle';
import { useTheme } from '@/theme/ThemeProvider';
import { numeric, spacing } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** 처음 그릴 때(실제 폭을 재기 전) 쓰는 어림 폭 = 화면 - 좌우 여백 - 카드 패딩 */
const INSET = spacing.lg * 2 + spacing.lg * 2;
const MAX_CIRCLE = 34;

/**
 * 02 이번 달 날짜 원 달력 (일~토). SCREENS 02:
 * 기록 없음 = 비움(얇은 강한 선 테두리) · 영화/책 색 · 둘 다 = 그라데이션.
 * 오늘은 바깥 링, 아직 오지 않은 날은 테두리 없음.
 */
export function MonthCircles({
  year,
  month,
  kinds,
  today,
  circleSize,
  selected,
  onSelect,
}: {
  year: number;
  month: number;
  kinds: ReadonlyMap<IsoDate, DayKind>;
  today: IsoDate;
  /** 원 크기 상한 (웹 W1: 38px). 놓인 자리가 좁으면 그 폭에 맞춰 줄어듦. 없으면 폭에 맞춤(최대 34) */
  circleSize?: number;
  /** 웹 W1: 눌러서 고른 날 (그날 기록을 옆에 펼침) — 강조 색 링 */
  selected?: IsoDate;
  /** 주면 지나간 날을 눌러 고를 수 있음 */
  onSelect?: (day: IsoDate) => void;
}) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  // 놓인 자리의 실제 폭 — 375px 웹처럼 원 크기를 고정해도 7칸이 넘치지 않게
  const [avail, setAvail] = useState<number | null>(null);
  const fit = Math.floor((avail ?? width - INSET) / 7);
  const cell = circleSize ? Math.min(circleSize + 14, fit) : fit;
  const size = Math.min(circleSize ?? MAX_CIRCLE, cell - 8);
  const cells: (IsoDate | null)[] = [
    ...Array<null>(leadingBlanks(year, month)).fill(null),
    ...monthDays(year, month),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <View
      importantForAccessibility={onSelect ? 'auto' : 'no-hide-descendants'}
      accessibilityElementsHidden={!onSelect}
      onLayout={(e) => setAvail(e.nativeEvent.layout.width)}
      style={styles.fill}>
      <View style={[styles.row, { width: cell * 7 }]}>
        {WEEKDAYS.map((w) => (
          <Text
            key={w}
            variant="small"
            color="textSecondary"
            style={[styles.weekday, { width: cell }]}>
            {w}
          </Text>
        ))}
      </View>
      <View style={[styles.grid, { width: cell * 7 }]}>
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={{ width: cell, height: cell }} />;
          const kind = kinds.get(d) ?? null;
          const fill = kindFill(kind, colors);
          const future = d > today;
          const isToday = d === today;
          const textColor =
            kind === 'book' ? 'onBook' : kind ? 'onMovie' : future ? 'textDisabled' : 'text';
          const isSelected = d === selected;
          const day = Number(d.slice(8));
          return (
            <Pressable
              key={d}
              disabled={!onSelect || future}
              onPress={() => onSelect?.(d)}
              accessibilityRole={onSelect ? 'button' : undefined}
              accessibilityLabel={
                onSelect ? `${month}월 ${day}일${kind ? ', 기록 있음' : ''}` : undefined
              }
              accessibilityState={onSelect ? { selected: isSelected, disabled: future } : undefined}
              style={[styles.cell, { width: cell, height: cell }]}>
              <View
                style={[
                  styles.ring,
                  {
                    width: size + 6,
                    height: size + 6,
                    borderRadius: (size + 6) / 2,
                    borderColor: isSelected ? colors.accent : isToday ? colors.text : 'transparent',
                    borderWidth: isSelected ? 2 : 1.5,
                  },
                ]}>
                <View
                  style={[
                    styles.circle,
                    { width: size, height: size, borderRadius: size / 2 },
                    fill ?? (future ? null : { borderWidth: 1, borderColor: colors.borderStrong }),
                  ]}>
                  <Text variant="small" color={textColor} style={numeric}>
                    {day}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { alignSelf: 'stretch', alignItems: 'center' },
  row: { flexDirection: 'row' },
  weekday: { textAlign: 'center', paddingBottom: spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', justifyContent: 'center' },
  ring: { alignItems: 'center', justifyContent: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
