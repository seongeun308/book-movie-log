import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { StatusBadge } from '@/components/StatusBadge';
import { Text } from '@/components/Text';
import { resolveDate, roundPeriod, type DateChoice } from '@/domain/detail';
import { formatRating } from '@/domain/rating';
import {
  latestRound,
  NEW_ROUND_DEFAULT_STATUS,
  nextRoundNumber,
  REWATCH_LABEL,
} from '@/domain/status';
import type { IsoDate, RecordStatus } from '@/domain/types';
import { today as getToday } from '@/lib/date';
import { showSaveError } from '@/lib/saveError';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useSettings } from '@/queries/settings';
import { useCreateRecord } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { DateSection } from './DateSection';
import { EditionPicker, type EditionMode } from './EditionPicker';
import { ModalLayout, ModalSection } from './ModalLayout';
import type { NewRoundSheetParams } from './NewRoundSheet';
import { StatusOptions } from './StatusOptions';

/**
 * W12 새 회차 (웹 모달) — 05-1 과 같은 규칙: 상태는 진행 중(기본)·완료, 예정 없음.
 * 지난 회차 목록(기간 · 평점) → 판본(책) → 상태 → 날짜(기본 오늘) → 안내 → "N회차 시작"
 */
export function NewRoundModal() {
  const { workId } = useLocalSearchParams<NewRoundSheetParams>();
  const detail = useWorkDetail(workId);
  if (!detail.data) return null;
  return <Form detail={detail.data} />;
}

function Form({ detail }: { detail: WorkDetail }) {
  const { colors } = useTheme();
  const { work, editions, records } = detail;
  const type = work.type;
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

  const save = () =>
    create.mutate(
      { workId: work.id, editionId, status, date: resolveDate(choice, picked, today) },
      {
        // 상세는 최신 회차를 고른 채로 다시 그려짐
        onSuccess: () => closeModal(),
        onError: (e) => showSaveError(e, { retry: save }),
      },
    );

  const sorted = [...records].sort((a, b) => a.round - b.round);

  return (
    <ModalLayout
      caption={`${REWATCH_LABEL[type]} · 새 회차`}
      title={work.title}
      footer={
        <>
          <View style={styles.flex} />
          <Button label="취소" variant="ghost" onPress={closeModal} />
          <Button
            label={`${round}회차 시작`}
            onPress={save}
            loading={create.isPending}
            disabled={!canSave}
          />
        </>
      }>
      {sorted.length ? (
        <ModalSection title="지난 회차">
          <View style={[styles.rounds, { borderColor: colors.border }]}>
            {sorted.map((r, i) => (
              <View
                key={r.id}
                style={[
                  styles.roundRow,
                  i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
                ]}>
                <Text variant="bodyMedium" style={styles.roundNo}>
                  {r.round}회차
                </Text>
                {/* 배지는 alignSelf flex-start 라 감싸서 줄 가운데에 */}
                <View>
                  <StatusBadge type={type} status={r.status} />
                </View>
                <Text variant="caption" color="textSecondary" style={styles.flex}>
                  {roundPeriod(r) ?? '날짜 없음'}
                </Text>
                <Text variant="caption" color={r.rating !== null ? 'text' : 'textSecondary'}>
                  {r.rating !== null ? `★ ${formatRating(r.rating)}` : '평점 없음'}
                </Text>
              </View>
            ))}
          </View>
        </ModalSection>
      ) : null}

      {type === 'book' ? (
        <EditionPicker
          mode={editionMode}
          onMode={setEditionMode}
          others={otherEditions}
          otherId={otherId}
          onOther={setOtherId}
        />
      ) : null}

      <ModalSection title={`${round}회차 상태`}>
        <StatusOptions
          type={type}
          statuses={['in_progress', 'done']}
          value={status}
          onChange={setStatus}
        />
      </ModalSection>
      <DateSection
        type={type}
        status={status}
        choice={choice}
        onChoice={setChoice}
        picked={picked}
        onPick={setPicked}
        today={today}
      />

      <View style={[styles.notice, { backgroundColor: colors.surface }]}>
        <Text variant="caption" color="textSecondary">
          지난 회차 기록(상태 · 날짜 · 평점 · 리뷰 · 문장)은 그대로 남아요. {round}회차는 처음부터
          새로 기록돼요.
        </Text>
      </View>
    </ModalLayout>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  rounds: { borderWidth: 1, borderRadius: radius.button },
  roundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  roundNo: { width: 52 },
  notice: { padding: spacing.md, borderRadius: radius.button },
});
