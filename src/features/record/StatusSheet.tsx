import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { defaultDateChoice, resolveDate, type DateChoice } from '@/domain/detail';
import {
  canWriteReview,
  otherStatusDates,
  REWATCH_LABEL,
  reviewVisibilityChange,
  statusLabel,
  transitionTitle,
} from '@/domain/status';
import { RECORD_STATUSES, type IsoDate, type RecordStatus, type WorkType } from '@/domain/types';
import { today as getToday } from '@/lib/date';
import { showSaveError } from '@/lib/saveError';
import { useChangeStatus, useWorkDetail, type RoundRecord } from '@/queries/records';
import { useSettings } from '@/queries/settings';
import { useCreateRecord } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

import { DateSection } from './DateSection';
import { RecordMetaFields, useRecordMetaDraft } from './RecordMetaFields';
import { StatusOptions } from './StatusOptions';

export type StatusSheetParams = {
  workId: string;
  editionId?: string;
  type: WorkType;
  title: string;
  /**
   * create: 처음 기록 · newRound: 검색에서 다시 보기/읽기 (예정 없음)
   * change: 상세에서 선택한 회차의 상태 바꾸기 (recordId 필요)
   */
  mode: 'create' | 'newRound' | 'change';
  recordId?: string;
  /** 처음부터 고른 채로 열 상태 (change: 08 리스트 밀기 → 상태 빠른 변경 · create: W10 카드 버튼) */
  status?: RecordStatus;
};

/**
 * 05 상태·날짜 시트.
 * 새 기록: 날짜 기본 오늘, 상태 기본 영화 "봄" · 책 "읽는 중" (영화는 대부분 본 뒤에 기록 — PLANNING §2.1)
 * 상태 변경: 같은 회차 안에서만. 이전 상태 날짜는 남고 고른 상태 날짜만 바뀜 (§2.3)
 */
export function StatusSheet() {
  const params = useLocalSearchParams<StatusSheetParams>();
  const detail = useWorkDetail(params.mode === 'change' ? params.workId : undefined);

  if (params.mode === 'change') {
    const record = detail.data?.records.find((r) => r.id === params.recordId);
    if (!record) return null;
    return <ChangeStatusForm params={params} record={record} />;
  }
  return <NewRecordForm params={params} />;
}

function NewRecordForm({ params }: { params: StatusSheetParams }) {
  const type: WorkType = params.type === 'movie' ? 'movie' : 'book';
  const newRound = params.mode === 'newRound';
  const statuses = newRound ? RECORD_STATUSES.filter((s) => s !== 'planned') : RECORD_STATUSES;

  const today = getToday();
  const { defaultDate } = useSettings();
  const [status, setStatus] = useState<RecordStatus>(() =>
    initialNewStatus(type, statuses, params.status),
  );
  const [choice, setChoice] = useState<DateChoice>(defaultDate);
  const [picked, setPicked] = useState<IsoDate>(today);
  const create = useCreateRecord();
  const meta = useRecordMetaDraft(type, params.workId);

  const save = (thenReview: boolean) => {
    create.mutate(
      {
        workId: params.workId,
        editionId: params.editionId || null,
        status,
        date: resolveDate(choice, picked, today),
        medium: meta.value.medium,
        tags: meta.value.tags,
      },
      {
        onSuccess: ({ id }) => (thenReview ? openReviewEditor(id, params.workId) : router.back()),
        onError: (e) => showSaveError(e, { retry: () => save(thenReview) }),
      },
    );
  };

  return (
    <SheetBody
      caption={
        newRound
          ? `${REWATCH_LABEL[type]} · 새 회차`
          : type === 'movie'
            ? '영화 기록하기'
            : '책 기록하기'
      }
      title={params.title}>
      <StatusOptions type={type} statuses={statuses} value={status} onChange={setStatus} />
      <DateSection
        type={type}
        status={status}
        choice={choice}
        onChoice={setChoice}
        picked={picked}
        onPick={setPicked}
        today={today}
      />
      <RecordMetaFields type={type} value={meta.value} onChange={meta.setValue} />
      <SaveButtons
        done={canWriteReview(status)}
        loading={create.isPending}
        onSave={() => save(false)}
        onSaveAndReview={() => save(true)}
      />
    </SheetBody>
  );
}

/**
 * 새 기록의 처음 상태 — 영화 "봄" · 책 "읽는 중" (PLANNING §2.1).
 * 웹 검색 카드(W10)에서 고른 상태로 열 때는 그 상태 (고를 수 있는 상태일 때만)
 */
export function initialNewStatus(
  type: WorkType,
  statuses: readonly RecordStatus[],
  preset: RecordStatus | undefined,
): RecordStatus {
  if (preset && statuses.includes(preset)) return preset;
  return type === 'movie' ? 'done' : 'in_progress';
}

function ChangeStatusForm({ params, record }: { params: StatusSheetParams; record: RoundRecord }) {
  const type: WorkType = params.type === 'movie' ? 'movie' : 'book';
  const today = getToday();
  const preset =
    params.status && RECORD_STATUSES.includes(params.status) ? params.status : record.status;
  const { defaultDate } = useSettings();
  const [status, setStatusState] = useState<RecordStatus>(preset);
  const initial = defaultDateChoice(record, preset, today, defaultDate);
  const [choice, setChoice] = useState<DateChoice>(initial.choice);
  const [picked, setPicked] = useState<IsoDate>(initial.date);
  const change = useChangeStatus(params.workId);
  const meta = useRecordMetaDraft(type, params.workId, record);

  const setStatus = (s: RecordStatus) => {
    setStatusState(s);
    const d = defaultDateChoice(record, s, today, defaultDate);
    setChoice(d.choice);
    setPicked(d.date);
  };

  const marks = otherStatusDates(record, status).map((m) => ({
    date: m.date,
    label: statusLabel(type, m.status),
  }));
  const notes = [
    status !== record.status
      ? '이전 상태 날짜는 기록에 남고, 캘린더에는 현재 상태 날짜만 보여요.'
      : null,
    reviewVisibilityChange(record.status, status) === 'hide'
      ? '이 회차의 리뷰는 숨겨지고, 다시 완료하면 돌아와요.'
      : null,
  ].filter(Boolean);

  const save = () => {
    const input = { recordId: record.id, status, date: resolveDate(choice, picked, today) };
    // 시트가 닫힌 뒤 실패해도 전역 알림(27)에서 같은 내용으로 다시 시도.
    // mutate 의 콜백은 화면이 닫히면 불리지 않으므로 mutateAsync 의 거부로 받음
    const submit = () => {
      change.mutateAsync(input).catch((e: unknown) => showSaveError(e, { retry: submit }));
    };
    submit();
    meta.submit();
    // 상세 캐시는 바로 바뀌므로(낙관적 갱신) 기다리지 않고 닫음
    router.back();
  };

  // 리뷰는 서버에서 완료 회차인지 확인하므로, 상태 저장이 끝난 뒤 리뷰 작성으로
  const saveAndReview = () => {
    meta.submit();
    change.mutate(
      { recordId: record.id, status, date: resolveDate(choice, picked, today) },
      {
        onSuccess: () => openReviewEditor(record.id, params.workId),
        onError: (e) => showSaveError(e, { retry: saveAndReview }),
      },
    );
  };

  return (
    <SheetBody
      caption={transitionTitle(type, record.round, record.status, status)}
      title={params.title}>
      <StatusOptions type={type} statuses={RECORD_STATUSES} value={status} onChange={setStatus} />
      <DateSection
        type={type}
        status={status}
        choice={choice}
        onChoice={setChoice}
        picked={picked}
        onPick={setPicked}
        today={today}
        marks={marks}
        note={notes.join('\n') || null}
      />
      <RecordMetaFields type={type} value={meta.value} onChange={meta.setValue} />
      <SaveButtons
        done={canWriteReview(status)}
        loading={change.isPending}
        onSave={save}
        onSaveAndReview={saveAndReview}
      />
    </SheetBody>
  );
}

/** 시트를 06 리뷰 작성으로 바꿔 끼움 — 리뷰를 저장하면 시트를 열었던 화면으로 돌아감 */
function openReviewEditor(recordId: string, workId: string) {
  router.replace({ pathname: '/review/[recordId]', params: { recordId, workId } });
}

/** 완료를 고르면 기본 버튼이 "저장하고 리뷰 쓰기" (05) */
function SaveButtons({
  done,
  loading,
  onSave,
  onSaveAndReview,
}: {
  done: boolean;
  loading: boolean;
  onSave: () => void;
  onSaveAndReview: () => void;
}) {
  if (!done) return <Button label="저장" onPress={onSave} loading={loading} fullWidth />;
  return (
    <View style={styles.buttons}>
      <Button label="저장하고 리뷰 쓰기" onPress={onSaveAndReview} loading={loading} fullWidth />
      <Button label="저장만 하기" variant="ghost" onPress={onSave} disabled={loading} fullWidth />
    </View>
  );
}

export function SheetBody({
  caption,
  title,
  children,
}: {
  caption: string;
  title: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <ScrollView
      contentContainerStyle={styles.content}
      style={{ backgroundColor: colors.card }}
      keyboardShouldPersistTaps="handled">
      <View style={styles.head}>
        <Text variant="caption" color="textSecondary">
          {caption}
        </Text>
        <Text variant="heading" numberOfLines={2}>
          {title}
        </Text>
      </View>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.xl, paddingTop: spacing.xxl, gap: spacing.xl },
  head: { gap: spacing.xs },
  buttons: { gap: spacing.xs },
});
