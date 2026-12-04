import { StyleSheet, View } from 'react-native';

import { MiniCalendar } from '@/components/MiniCalendar';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { formatMonthDay, type DateChoice } from '@/domain/detail';
import { statusLabel } from '@/domain/status';
import type { IsoDate, RecordStatus, WorkType } from '@/domain/types';
import { spacing } from '@/theme/tokens';

type Props = {
  type: WorkType;
  status: RecordStatus;
  choice: DateChoice;
  onChoice: (c: DateChoice) => void;
  picked: IsoDate;
  onPick: (d: IsoDate) => void;
  today: IsoDate;
  /** 옅게 보여 줄 다른 상태 날짜 */
  marks?: { date: IsoDate; label: string }[];
  /** 안내 문구 아래에 덧붙일 말 */
  note?: string | null;
};

/** 고른 상태의 날짜: 오늘 / 날짜 선택 / 날짜 없음 (05) */
export function DateSection({
  type,
  status,
  choice,
  onChoice,
  picked,
  onPick,
  today,
  marks,
  note,
}: Props) {
  const date = choice === 'today' ? today : choice === 'pick' ? picked : null;
  const label = statusLabel(type, status);
  return (
    <View style={styles.section}>
      <Text variant="bodyMedium">{label} 날짜</Text>
      <Segmented<DateChoice>
        options={[
          { value: 'today', label: '오늘' },
          { value: 'pick', label: choice === 'pick' ? formatMonthDay(picked) : '날짜 선택' },
          { value: 'none', label: '날짜 없음' },
        ]}
        value={choice}
        onChange={onChoice}
      />
      {choice === 'pick' ? (
        <MiniCalendar value={picked} onChange={onPick} today={today} marks={marks} />
      ) : null}
      <Text variant="caption" color="textSecondary">
        {status === 'planned'
          ? '예정은 캘린더에 표시되지 않아요.'
          : date
            ? `캘린더에는 ${formatMonthDay(date)}에 "${label}"으로 표시돼요.`
            : '날짜가 없으면 캘린더에는 나오지 않고 목록·서재에만 보여요.'}
        {note ? `\n${note}` : ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
});
