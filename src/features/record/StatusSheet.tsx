import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { MiniCalendar } from '@/components/MiniCalendar';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { REWATCH_LABEL, statusLabel } from '@/domain/status';
import { RECORD_STATUSES, type IsoDate, type RecordStatus, type WorkType } from '@/domain/types';
import { today as getToday } from '@/lib/date';
import { useCreateRecord } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

export type StatusSheetParams = {
  workId: string;
  editionId?: string;
  type: WorkType;
  title: string;
  /** create: 처음 기록 · newRound: 다시 보기/읽기 (예정은 고를 수 없음) */
  mode: 'create' | 'newRound';
};

type DateChoice = 'today' | 'pick' | 'none';

/**
 * 05 상태·날짜 시트 (M2: 새 기록 만들기). 기존 회차의 상태 바꾸기는 M3 작품 상세에서 같은 시트를 씀.
 * 기본값: 날짜는 오늘. 상태는 영화 "봄", 책 "읽는 중" (영화는 대부분 본 뒤에 기록 — PLANNING §2.1)
 */
export function StatusSheet() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<StatusSheetParams>();
  const type: WorkType = params.type === 'movie' ? 'movie' : 'book';
  const newRound = params.mode === 'newRound';
  const statuses = newRound ? RECORD_STATUSES.filter((s) => s !== 'planned') : RECORD_STATUSES;

  const today = getToday();
  const [status, setStatus] = useState<RecordStatus>(type === 'movie' ? 'done' : 'in_progress');
  const [choice, setChoice] = useState<DateChoice>('today');
  const [picked, setPicked] = useState<IsoDate>(today);
  const create = useCreateRecord();

  const date = choice === 'today' ? today : choice === 'pick' ? picked : null;

  const save = () => {
    create.mutate(
      { workId: params.workId, editionId: params.editionId || null, status, date },
      {
        onSuccess: () => router.back(),
        onError: (e) => Alert.alert('저장하지 못했어요', e.message, [{ text: '확인' }]),
      },
    );
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      style={{ backgroundColor: colors.card }}
      keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Text variant="caption" color="textSecondary">
          {newRound
            ? `${REWATCH_LABEL[type]} · 새 회차`
            : type === 'movie'
              ? '영화 기록하기'
              : '책 기록하기'}
        </Text>
        <Text variant="heading" numberOfLines={2}>
          {params.title}
        </Text>
      </View>

      <View accessibilityRole="radiogroup" style={styles.statusRow}>
        {statuses.map((s) => {
          const selected = s === status;
          return (
            <Pressable
              key={s}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => setStatus(s)}
              style={[
                styles.statusOption,
                {
                  backgroundColor: selected ? colors[type] : colors.surface,
                  borderColor: selected ? colors[type] : colors.border,
                },
              ]}>
              <Text
                variant="bodyMedium"
                color={selected ? (type === 'movie' ? 'onMovie' : 'onBook') : 'text'}>
                {statusLabel(type, s)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.section}>
        <Text variant="bodyMedium">{statusLabel(type, status)} 날짜</Text>
        <Segmented<DateChoice>
          options={[
            { value: 'today', label: '오늘' },
            { value: 'pick', label: choice === 'pick' ? formatDate(picked) : '날짜 선택' },
            { value: 'none', label: '날짜 없음' },
          ]}
          value={choice}
          onChange={setChoice}
        />
        {choice === 'pick' ? (
          <MiniCalendar value={picked} onChange={setPicked} today={today} />
        ) : null}
        <Text variant="caption" color="textSecondary">
          {status === 'planned'
            ? '예정은 캘린더에 표시되지 않아요.'
            : date
              ? `캘린더에는 ${formatDate(date)}에 "${statusLabel(type, status)}"으로 표시돼요.`
              : '날짜가 없으면 캘린더에는 나오지 않고 목록·서재에만 보여요.'}
        </Text>
      </View>

      {/* TODO(M4): 완료면 "저장하고 리뷰 쓰기" → 06 리뷰 작성 */}
      <Button label="저장" onPress={save} loading={create.isPending} fullWidth />
    </ScrollView>
  );
}

function formatDate(d: IsoDate): string {
  return `${Number(d.slice(5, 7))}월 ${Number(d.slice(8))}일`;
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.xl },
  head: { gap: spacing.xs },
  statusRow: { flexDirection: 'row', gap: spacing.sm },
  statusOption: {
    flex: 1,
    minHeight: 48,
    borderRadius: radius.button,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: spacing.md },
});
