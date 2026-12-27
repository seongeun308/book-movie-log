import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { RatingStars } from '@/components/RatingStars';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { formatDotDate, statusTimeline } from '@/domain/detail';
import { averageRating, formatRating } from '@/domain/rating';
import { currentStatusDate, durationDays, REWATCH_LABEL, statusLabel } from '@/domain/status';
import { showSaveError } from '@/lib/saveError';
import { useSetRating, type RoundRecord, type WorkInfo } from '@/queries/records';
import { RoundProgress } from '@/features/progress/RoundProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { outlineButton } from '@/theme/buttons';
import { radius, spacing } from '@/theme/tokens';

import { RoundMeta } from './RoundMeta';

type Props = {
  work: WorkInfo;
  records: RoundRecord[];
  selected: RoundRecord;
  onSelect: (id: string) => void;
  onAddRound: () => void;
};

const ROW_HEIGHT = 52;

/** 04 내 기록: 회차 선택("2회차 / 총 2회 ▾"), 상태 버튼(→05), 날짜 타임라인, 기간, 평점 */
export function MyRecordCard({ work, records, selected, onSelect, onAddRound }: Props) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const setRating = useSetRating(work.id);
  // 낙관적으로 바로 바뀌고, 실패하면 되돌린 뒤 알림(27)에서 다시 시도
  const rate = (recordId: string, rating: number | null): void =>
    setRating.mutate(
      { recordId, rating },
      { onError: (e) => showSaveError(e, { retry: () => rate(recordId, rating) }) },
    );
  const type = work.type;
  const timeline = statusTimeline(type, selected);
  const days = durationDays(selected);
  const avg = averageRating(records);

  const openStatus = () =>
    router.push({
      pathname: '/sheets/status',
      params: {
        workId: work.id,
        recordId: selected.id,
        type,
        title: work.title,
        mode: 'change',
      },
    });

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.row}>
        <Text variant="heading">내 기록</Text>
        <View style={styles.spacer} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${selected.round}회차, 총 ${records.length}회. 회차 고르기`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((v) => !v)}
          style={[styles.roundButton, outlineButton(colors)]}>
          <Text variant="bodyMedium">
            {selected.round}회차 / 총 {records.length}회
          </Text>
          <SymbolView
            name={open ? 'chevron.up' : 'chevron.down'}
            tintColor={colors.textSecondary}
            size={12}
          />
        </Pressable>
      </View>

      {open ? (
        <View style={[styles.dropdown, { borderColor: colors.border }]}>
          <ScrollView
            style={{ maxHeight: ROW_HEIGHT * 4 }}
            nestedScrollEnabled
            showsVerticalScrollIndicator={records.length > 4}>
            {records.map((r) => {
              const date = currentStatusDate(r);
              const isSelected = r.id === selected.id;
              return (
                <Pressable
                  key={r.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  onPress={() => {
                    onSelect(r.id);
                    setOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.option,
                    { backgroundColor: pressed ? colors.surface : 'transparent' },
                  ]}>
                  <Text variant="bodyMedium" style={styles.optionRound}>
                    {r.round}회차
                  </Text>
                  <Text variant="caption" color="textSecondary" style={styles.optionMeta}>
                    {[
                      statusLabel(type, r.status),
                      date ? formatDotDate(date) : null,
                      r.rating !== null ? `★ ${formatRating(r.rating)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  {isSelected ? (
                    <SymbolView name="checkmark" tintColor={colors.text} size={14} />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setOpen(false);
              onAddRound();
            }}
            style={({ pressed }) => [
              styles.option,
              styles.addOption,
              {
                borderTopColor: colors.border,
                backgroundColor: pressed ? colors.surface : 'transparent',
              },
            ]}>
            <SymbolView name="plus" tintColor={colors.text} size={14} />
            <Text variant="bodyMedium">{REWATCH_LABEL[type]} (새 회차)</Text>
          </Pressable>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`상태 ${statusLabel(type, selected.status)}. 바꾸기`}
        onPress={openStatus}
        style={[styles.statusButton, { borderColor: colors.border }]}>
        <View style={styles.spacer}>
          <StatusBadge type={type} status={selected.status} />
        </View>
        <Text variant="caption" color="textSecondary">
          상태 바꾸기
        </Text>
        <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
      </Pressable>

      {timeline.length ? (
        <View style={styles.timeline}>
          {timeline.map((t) => (
            <View key={t.status} style={styles.row}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: t.status === selected.status ? colors[type] : colors.border,
                  },
                ]}
              />
              <Text variant="caption" style={styles.timelineLabel}>
                {t.label}
              </Text>
              <Text
                variant="caption"
                color={t.status === selected.status ? 'text' : 'textSecondary'}>
                {formatDotDate(t.date)}
              </Text>
            </View>
          ))}
          {days !== null ? (
            <Text variant="caption" color="textSecondary">
              {type === 'movie' ? '관람' : '완독'} 기간 {days}일
            </Text>
          ) : null}
        </View>
      ) : (
        <Text variant="caption" color="textSecondary">
          날짜 없이 기록했어요.
        </Text>
      )}

      <RoundMeta type={type} medium={selected.medium} tags={selected.tags} onEdit={openStatus} />
      <RoundProgress workId={work.id} type={type} record={selected} />

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.ratingBlock}>
        <View style={styles.row}>
          <Text variant="bodyMedium">이 회차 평점</Text>
          <View style={styles.spacer} />
          {selected.rating !== null ? (
            <>
              <Text variant="bodyMedium">★ {formatRating(selected.rating)}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="평점 지우기"
                hitSlop={8}
                onPress={() => rate(selected.id, null)}>
                <Text variant="caption" color="textSecondary">
                  지우기
                </Text>
              </Pressable>
            </>
          ) : (
            <Text variant="caption" color="textSecondary">
              별을 눌러 매겨요
            </Text>
          )}
        </View>
        <RatingStars
          value={selected.rating}
          onChange={(rating) => rate(selected.id, rating)}
          size={30}
        />
        {records.length > 1 ? (
          <Text variant="caption" color="textSecondary">
            전체 평균 {avg.average !== null ? `★ ${formatRating(avg.average)}` : '없음'} ·{' '}
            {avg.rounds}회
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, borderRadius: radius.card, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  spacer: { flex: 1 },
  roundButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radius.pill,
  },
  dropdown: { borderWidth: 1, borderRadius: radius.button, overflow: 'hidden' },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: ROW_HEIGHT,
    paddingHorizontal: spacing.md,
  },
  optionRound: { width: 52 },
  optionMeta: { flex: 1 },
  addOption: { borderTopWidth: StyleSheet.hairlineWidth },
  statusButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.button,
  },
  timeline: { gap: spacing.xs },
  dot: { width: 8, height: 8, borderRadius: radius.pill },
  timelineLabel: { width: 56 },
  divider: { height: StyleSheet.hairlineWidth },
  ratingBlock: { gap: spacing.sm },
});
