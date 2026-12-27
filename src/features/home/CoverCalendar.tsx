import { Pressable, StyleSheet, View } from 'react-native';

import { Cover } from '@/components/Cover';
import { Text } from '@/components/Text';
import { cellPreview, leadingBlanks, monthDays, type CalendarItem } from '@/domain/calendar';
import type { IsoDate } from '@/domain/types';
import type { WebPressState } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, numeric, radius, spacing, typography } from '@/theme/tokens';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** 요일 줄 높이 · 그 아래 간격 — 오른쪽 고른 날(DayRecords)도 같은 값을 써서 첫 줄이 나란히 섬 */
export const PANEL_HEAD = { height: 32, gap: spacing.sm } as const;
/** 날짜 숫자 원 */
const DAY = 26;
/** 칸 안 표지 폭 — 390 화면의 칸(약 50)에도 양옆이 남게 */
const COVER = 34;

/**
 * 웹 홈 이번 달 기록 — 기록한 날 칸에 그날의 표지가 놓이는 달력(표지가 있는 주만 높아짐). 여러 작품이면 첫 표지에 "+N".
 * 고른 날 = 이달의 색으로 채운 숫자, 오늘 = 회색 링.
 */
export function CoverCalendar({
  year,
  month,
  records,
  today,
  selected,
  onSelect,
}: {
  year: number;
  month: number;
  /** 날짜 → 그날의 기록 (앞에 있는 것이 칸에 보임) */
  records: ReadonlyMap<IsoDate, readonly CalendarItem[]>;
  today: IsoDate;
  selected: IsoDate;
  onSelect: (day: IsoDate) => void;
}) {
  const { colors } = useTheme();
  const cells: (IsoDate | null)[] = [
    ...Array<null>(leadingBlanks(year, month)).fill(null),
    ...monthDays(year, month),
  ];
  while (cells.length % 7) cells.push(null);
  // 주마다 한 줄 — 표지가 있는 주만 높게 해서 기록이 적은 달이 휑하지 않게
  const weeks = Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));

  const lastHasCover = weeks[weeks.length - 1].some((d) => d && records.get(d)?.length);

  return (
    <View style={styles.root}>
      <View style={[styles.row, styles.head]}>
        {WEEKDAYS.map((w) => (
          <Text key={w} variant="label" color="textSecondary" style={styles.weekday}>
            {w}
          </Text>
        ))}
      </View>
      {/* 오른쪽 목록이 더 길면 주 사이를 고르게 벌려 끝줄을 맞춤 */}
      <View style={[styles.weeks, !lastHasCover && styles.trimLast]}>
        {weeks.map((week, w) => (
          <View key={w} style={styles.row}>
            {week.map((d, i) => {
              if (!d) return <View key={`e${i}`} style={styles.cell} />;
              const items = records.get(d) ?? [];
              const { shown, more } = cellPreview(items, 1);
              const first = shown[0];
              const future = d > today;
              const isSelected = d === selected;
              const isToday = d === today;
              const n = Number(d.slice(8));
              return (
                <Pressable
                  key={d}
                  disabled={future}
                  accessibilityRole="button"
                  accessibilityLabel={[
                    `${n}일`,
                    isToday ? '오늘' : '',
                    items.length ? `기록 ${items.length}개` : '',
                  ]
                    .filter(Boolean)
                    .join(', ')}
                  aria-pressed={isSelected}
                  aria-disabled={future}
                  onPress={() => onSelect(d)}
                  style={styles.cell}>
                  {({ hovered }: WebPressState) => (
                    <>
                      <View
                        style={[
                          styles.day,
                          isToday && { borderWidth: 1, borderColor: colors.borderStrong },
                          hovered && !future && { backgroundColor: colors.tint },
                          isSelected && { backgroundColor: colors.pick, borderColor: colors.pick },
                        ]}>
                        <Text
                          style={[
                            styles.num,
                            {
                              color: isSelected
                                ? colors.onPick
                                : future
                                  ? colors.textDisabled
                                  : colors.text,
                            },
                            isSelected && styles.numStrong,
                          ]}>
                          {n}
                        </Text>
                      </View>
                      {first ? (
                        <View style={[styles.cover, { borderColor: colors.border }]}>
                          <Cover
                            uri={first.coverUrl}
                            cacheKey={first.coverCacheKey}
                            title={first.title}
                            type={first.type}
                            width={COVER}
                            fallbackColor={first.palette?.[0]}
                          />
                          {more ? (
                            <View style={[styles.more, { backgroundColor: colors.overlayDeep }]}>
                              <Text variant="small" color="onOverlay">{`+${more}`}</Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}
                    </>
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 1, gap: PANEL_HEAD.gap, width: '100%' },
  row: { flexDirection: 'row' },
  head: { height: PANEL_HEAD.height, alignItems: 'center' },
  weeks: { flexGrow: 1, justifyContent: 'space-between' },
  // 마지막 주에 표지가 없으면 숫자 아래 남는 누르는 영역만큼 당김 — 숫자 끝이 옆 목록 끝과 맞게
  trimLast: { marginBottom: -(hitSize - DAY) },
  weekday: { flex: 1, textAlign: 'center' },
  num: { ...typography.caption, ...numeric },
  numStrong: { fontFamily: fonts.sansBold },
  cell: { flex: 1, minHeight: hitSize, alignItems: 'center', gap: spacing.xs },
  day: {
    width: DAY,
    height: DAY,
    borderRadius: DAY / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 흰 표지가 흰 바탕에 묻히지 않게 가는 테두리
  cover: { borderWidth: 1, borderRadius: radius.cover, overflow: 'hidden' },
  more: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xs,
    paddingVertical: 1,
    borderTopLeftRadius: radius.cover,
  },
});
