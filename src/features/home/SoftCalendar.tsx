import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { Text } from '@/components/Text';
import { leadingBlanks, monthDays, type DayKind } from '@/domain/calendar';
import type { IsoDate } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, glass, hitSize, spacing, typography } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const DOT = 36;

/**
 * 웹 홈 달 기록 — 선 없는 종이 달력. 숫자는 명조. 표시는 세 가지뿐:
 * 고른 날 = 이달의 색 단색 채움, 오늘 = 1px 링, 기록 있음 = 숫자 아래 4px 점(책 초록 · 영화 청색).
 */
export function SoftCalendar({
  year,
  month,
  kinds,
  today,
  selected,
  onSelect,
}: {
  year: number;
  month: number;
  kinds: ReadonlyMap<IsoDate, DayKind>;
  today: IsoDate;
  selected: IsoDate;
  onSelect: (day: IsoDate) => void;
}) {
  const { colors, scheme } = useTheme();
  const cells: (IsoDate | null)[] = [
    ...Array<null>(leadingBlanks(year, month)).fill(null),
    ...monthDays(year, month),
  ];
  while (cells.length % 7) cells.push(null);

  return (
    <View style={styles.root}>
      <View style={styles.row}>
        {WEEKDAYS.map((w) => (
          <Text key={w} color="textSecondary" style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (!d) return <View key={`e${i}`} style={styles.cell} />;
          const kind = kinds.get(d) ?? null;
          const future = d > today;
          const isSelected = d === selected;
          const isToday = d === today;
          const n = Number(d.slice(8));
          const ink = isSelected ? colors.onPick : future ? colors.textDisabled : colors.text;
          return (
            // 보이는 원은 36 이지만 누르는 영역은 칸 전체
            <Pressable
              key={d}
              disabled={future}
              accessibilityRole="button"
              accessibilityLabel={`${n}일${kind ? ', 기록 있음' : ''}`}
              accessibilityState={{ selected: isSelected, disabled: future }}
              onPress={() => onSelect(d)}
              style={styles.cell}>
              {({ hovered }: WebPressState) => (
                <>
                  <View
                    style={[
                      styles.dot,
                      // 고른 날 = 이달의 색 단색 채움 + 아주 얕은 그림자, 오늘 = 같은 색 1px 링
                      isSelected
                        ? ({
                            backgroundColor: colors.pick,
                            boxShadow: glass[scheme].lift,
                          } as ViewStyle)
                        : hovered && !future && { backgroundColor: colors.tint },
                      isToday && !isSelected && { borderWidth: 1, borderColor: colors.pick },
                    ]}>
                    <Text style={[styles.num, { color: ink }, isSelected && styles.numStrong]}>
                      {n}
                    </Text>
                  </View>
                  {/* 기록 있음 = 숫자 아래 4px 점 — 책 초록 · 영화 청색, 둘 다면 둘 */}
                  <View style={styles.marks}>
                    {kind === 'book' || kind === 'both' ? (
                      <View style={[styles.mark, { backgroundColor: colors.book }]} />
                    ) : null}
                    {kind === 'movie' || kind === 'both' ? (
                      <View style={[styles.mark, { backgroundColor: colors.movie }]} />
                    ) : null}
                  </View>
                </>
              )}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm, width: '100%' },
  row: { flexDirection: 'row' },
  // 숫자 · 요일은 명조 — 인쇄된 탁상 달력처럼, 모던한 고딕 숫자 대신
  weekday: { flex: 1, textAlign: 'center', ...typography.label, fontFamily: fonts.serif },
  num: typography.serifBody,
  numStrong: { fontFamily: fonts.serifBold },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: {
    width: `${100 / 7}%`,
    minHeight: hitSize,
    height: DOT + 20,
    alignItems: 'center',
    paddingTop: 2,
    gap: 4,
  },
  marks: { flexDirection: 'row', gap: 3, height: 4 },
  mark: { width: 4, height: 4, borderRadius: 2 },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
