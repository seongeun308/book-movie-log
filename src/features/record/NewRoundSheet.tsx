import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { formatDotDate, resolveDate, type DateChoice } from '@/domain/detail';
import { formatRating } from '@/domain/rating';
import {
  currentStatusDate,
  latestRound,
  NEW_ROUND_DEFAULT_STATUS,
  nextRoundNumber,
  REWATCH_LABEL,
  statusLabel,
} from '@/domain/status';
import type { IsoDate, RecordStatus, WorkType } from '@/domain/types';
import { today as getToday } from '@/lib/date';
import { showSaveError } from '@/lib/saveError';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useSettings } from '@/queries/settings';
import { useCreateRecord } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { DateSection } from './DateSection';
import { EditionPicker, type EditionMode } from './EditionPicker';
import { StatusOptions } from './StatusOptions';
import { SheetBody } from './StatusSheet';

export type NewRoundSheetParams = { workId: string };

/**
 * 05-1 새 회차 추가 — 상세 회차 메뉴의 "+ 다시 보기/읽기"에서만 열림.
 * 상태는 진행 중(기본)·완료만, 책은 판본 "지난번과 같음 / 다른 판본".
 */
export function NewRoundSheet() {
  const { workId } = useLocalSearchParams<NewRoundSheetParams>();
  const detail = useWorkDetail(workId);
  if (!detail.data) return null;
  return <NewRoundForm detail={detail.data} />;
}

function NewRoundForm({ detail }: { detail: WorkDetail }) {
  const { colors } = useTheme();
  const { work, editions, records } = detail;
  const type: WorkType = work.type;
  const round = nextRoundNumber(records);
  const lastEditionId = latestRound(records)?.editionId ?? null;

  const today = getToday();
  const { defaultDate } = useSettings();
  const [status, setStatus] = useState<RecordStatus>(NEW_ROUND_DEFAULT_STATUS);
  const [choice, setChoice] = useState<DateChoice>(defaultDate);
  const [picked, setPicked] = useState<IsoDate>(today);
  const [editionMode, setEditionMode] = useState<EditionMode>('same');
  const otherEditions = editions.filter((e) => e.id !== lastEditionId);
  const [otherId, setOtherId] = useState<string | null>(otherEditions[0]?.id ?? null);
  const create = useCreateRecord();

  const editionId = type === 'movie' ? null : editionMode === 'same' ? lastEditionId : otherId;
  const canSave = !(type === 'book' && editionMode === 'other' && !otherId);

  const save = () => {
    create.mutate(
      { workId: work.id, editionId, status, date: resolveDate(choice, picked, today) },
      {
        onSuccess: () => router.back(),
        onError: (e) => showSaveError(e, { retry: save }),
      },
    );
  };

  return (
    <SheetBody caption={`${REWATCH_LABEL[type]} · ${round}회차 추가`} title={work.title}>
      <View style={[styles.summary, { backgroundColor: colors.surface }]}>
        {records.map((r) => {
          const date = currentStatusDate(r);
          const parts = [
            `${r.round}회차`,
            statusLabel(type, r.status),
            date ? formatDotDate(date) : null,
            r.rating !== null ? `★ ${formatRating(r.rating)}` : null,
          ].filter(Boolean);
          return (
            <Text key={r.id} variant="caption">
              {parts.join(' · ')}
            </Text>
          );
        })}
        <Text variant="caption" color="textSecondary">
          기존 회차 기록은 그대로 남아요.
        </Text>
      </View>

      {type === 'book' ? (
        <EditionPicker
          mode={editionMode}
          onMode={setEditionMode}
          others={otherEditions}
          otherId={otherId}
          onOther={setOtherId}
        />
      ) : null}

      <StatusOptions
        type={type}
        statuses={['in_progress', 'done']}
        value={status}
        onChange={setStatus}
      />
      <DateSection
        type={type}
        status={status}
        choice={choice}
        onChoice={setChoice}
        picked={picked}
        onPick={setPicked}
        today={today}
      />
      <Button
        label={`${round}회차 추가`}
        onPress={save}
        loading={create.isPending}
        disabled={!canSave}
        fullWidth
      />
    </SheetBody>
  );
}

const styles = StyleSheet.create({
  summary: { padding: spacing.md, borderRadius: radius.card, gap: spacing.xs },
});
