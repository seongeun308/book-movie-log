import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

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
}: {
  year: number;
  month: number;
  kinds: ReadonlyMap<IsoDate, DayKind>;
  today: IsoDate;
  /** 원 크기 상한 (웹 W1: 38px). 놓인 자리가 좁으면 그 폭에 맞춰 줄어듦. 없으면 폭에 맞춤(최대 34) */
  circleSize?: number;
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
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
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
          return (
            <View key={d} style={[styles.cell, { width: cell, height: cell }]}>
              <View
                style={[
                  styles.ring,
                  {
                    width: size + 6,
                    height: size + 6,
                    borderRadius: (size + 6) / 2,
                    borderColor: isToday ? colors.text : 'transparent',
                  },
                ]}>
                <View
                  style={[
                    styles.circle,
                    { width: size, height: size, borderRadius: size / 2 },
                    fill ?? (future ? null : { borderWidth: 1, borderColor: colors.borderStrong }),
                  ]}>
                  <Text variant="small" color={textColor} style={numeric}>
                    {Number(d.slice(8))}
                  </Text>
                </View>
              </View>
            </View>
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
  ring: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
