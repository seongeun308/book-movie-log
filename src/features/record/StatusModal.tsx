import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { MiniCalendar } from '@/components/MiniCalendar';
import { closeModal } from '@/components/ModalFrame';
import { RatingStars } from '@/components/RatingStars';
import { Text } from '@/components/Text';
import { defaultDateChoice, formatDotDate, resolveDate, type DateChoice } from '@/domain/detail';
import { formatRating } from '@/domain/rating';
import {
  canWriteReview,
  DATE_FIELD,
  datesInOrder,
  editableOtherStatuses,
  otherStatusDates,
  recordEditPatch,
  REWATCH_LABEL,
  reviewVisibilityChange,
  statusLabel,
  transitionTitle,
} from '@/domain/status';
import { RECORD_STATUSES, type IsoDate, type RecordStatus, type WorkType } from '@/domain/types';
import { today as getToday } from '@/lib/date';
import { showSaveError } from '@/lib/saveError';
import { useEditRecord, useWorkDetail, type RoundRecord } from '@/queries/records';
import { useSettings } from '@/queries/settings';
import { useCreateRecord } from '@/queries/works';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

import { DateSection } from './DateSection';
import { RecordMetaFields, useRecordMetaDraft } from './RecordMetaFields';
import { ModalLayout, ModalSection, TextLink } from './ModalLayout';
import { StatusOptions } from './StatusOptions';
import { initialNewStatus, type StatusSheetParams } from './StatusSheet';

/**
 * W11 상태 · 날짜 변경 (웹 520px 모달). 규칙은 05 와 같고 배치만 다름 (IMPLEMENTATION §1 #1):
 * 상태 3단 → 고른 상태 날짜 + 이전 상태 날짜 고치기 → (완료일 때만) 회차 평점 → 안내 → 다시 읽기 · 취소 · 저장.
 * 파라미터는 05 시트(StatusSheetParams)와 같아서 iOS 와 같은 곳에서 같은 주소로 열림.
 */
export function StatusModal() {
  const params = useLocalSearchParams<StatusSheetParams>();
  const detail = useWorkDetail(params.mode === 'change' ? params.workId : undefined);

  if (params.mode === 'change') {
    const record = detail.data?.records.find((r) => r.id === params.recordId);
    if (!record) return null;
    return <EditForm params={params} record={record} />;
  }
  return <CreateForm params={params} />;
}

function workType(params: StatusSheetParams): WorkType {
  return params.type === 'movie' ? 'movie' : 'book';
}

/** 처음 기록 · 검색에서 다른 판본으로 다시 읽기 — 회차 하나를 새로 만듦 */
function CreateForm({ params }: { params: StatusSheetParams }) {
  const type = workType(params);
  const newRound = params.mode === 'newRound';
  const statuses = newRound ? RECORD_STATUSES.filter((s) => s !== 'planned') : RECORD_STATUSES;
  const today = getToday();
  const { defaultDate } = useSettings();
  const [status, setStatus] = useState<RecordStatus>(() =>
    initialNewStatus(type, statuses, params.status),
  );
  const [choice, setChoice] = useState<DateChoice>(defaultDate);
  const [picked, setPicked] = useState<IsoDate>(today);
  const [rating, setRating] = useState<number | null>(null);
  const create = useCreateRecord();
  const meta = useRecordMetaDraft(type, params.workId);

  const save = (thenReview: boolean) => {
    create.mutate(
      {
        workId: params.workId,
        editionId: params.editionId || null,
        status,
        date: resolveDate(choice, picked, today),
        rating,
        medium: meta.value.medium,
        tags: meta.value.tags,
      },
      {
        // 저장하면 작품 상세(W3)로 — 리뷰를 쓰면 리뷰 작성으로
        onSuccess: ({ id }) =>
          thenReview
            ? openReviewEditor(id, params.workId)
            : router.replace({ pathname: '/work/[id]', params: { id: params.workId } }),
        onError: (e) => showSaveError(e, { retry: () => save(thenReview) }),
      },
    );
  };

  return (
    <ModalLayout
      caption={
        newRound
          ? `${REWATCH_LABEL[type]} · 새 회차`
          : type === 'movie'
            ? '영화 기록하기'
            : '책 기록하기'
      }
      title={params.title}
      footer={
        <Footer
          done={canWriteReview(status)}
          loading={create.isPending}
          onSave={() => save(false)}
          onSaveAndReview={() => save(true)}
        />
      }>
      <ModalSection title="상태">
        <StatusOptions type={type} statuses={statuses} value={status} onChange={setStatus} />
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
      {status === 'done' ? <RatingSection value={rating} onChange={setRating} /> : null}
      <RecordMetaFields type={type} value={meta.value} onChange={meta.setValue} />
    </ModalLayout>
  );
}

/** 상세에서 고른 회차 고치기 — 같은 회차 안에서만 (§2.3) */
function EditForm({ params, record }: { params: StatusSheetParams; record: RoundRecord }) {
  const { colors } = useTheme();
  const type = workType(params);
  const today = getToday();
  const { defaultDate } = useSettings();
  const preset =
    params.status && RECORD_STATUSES.includes(params.status) ? params.status : record.status;
  const [status, setStatusState] = useState<RecordStatus>(preset);
  const initial = defaultDateChoice(record, preset, today, defaultDate);
  const [choice, setChoice] = useState<DateChoice>(initial.choice);
  const [picked, setPicked] = useState<IsoDate>(initial.date);
  // 고친 다른 상태 날짜 (넣은 것만 바뀜)
  const [others, setOthers] = useState<Partial<Record<RecordStatus, IsoDate | null>>>({});
  const [editing, setEditing] = useState<RecordStatus | null>(null);
  const [rating, setRating] = useState<number | null>(record.rating);
  const edit = useEditRecord(params.workId);
  const meta = useRecordMetaDraft(type, params.workId, record);

  const setStatus = (s: RecordStatus) => {
    setStatusState(s);
    const d = defaultDateChoice(record, s, today, defaultDate);
    setChoice(d.choice);
    setPicked(d.date);
    setEditing(null);
  };

  const date = resolveDate(choice, picked, today);
  const patch = recordEditPatch(record, {
    status,
    date,
    otherDates: others,
    rating: status === 'done' ? rating : undefined,
  });
  const otherList = editableOtherStatuses(record, status);
  const marks = otherStatusDates(patch, status).map((m) => ({
    date: m.date,
    label: statusLabel(type, m.status),
  }));
  const notes = [
    reviewVisibilityChange(record.status, status) === 'hide'
      ? '이 회차의 리뷰는 숨겨지고, 다시 완료하면 돌아와요.'
      : null,
    datesInOrder(patch)
      ? null
      : '날짜 순서가 예정 → 시작 → 완료와 달라요. 그대로 저장할 수 있어요.',
  ].filter(Boolean);

  const save = () => {
    const input = { recordId: record.id, patch };
    // 낙관적 갱신이라 바로 닫고, 실패하면 전역 알림(27)에서 다시 시도
    const submit = () => {
      edit.mutateAsync(input).catch((e: unknown) => showSaveError(e, { retry: submit }));
    };
    submit();
    meta.submit();
    closeModal();
  };
  const saveAndReview = () => {
    meta.submit();
    edit.mutate(
      { recordId: record.id, patch },
      {
        onSuccess: () => openReviewEditor(record.id, params.workId),
        onError: (e) => showSaveError(e, { retry: saveAndReview }),
      },
    );
  };
  const newRound = () =>
    router.replace({ pathname: '/sheets/new-round', params: { workId: params.workId } });

  return (
    <ModalLayout
      caption={transitionTitle(type, record.round, record.status, status)}
      title={params.title}
      footer={
        <Footer
          done={canWriteReview(status)}
          loading={edit.isPending}
          onSave={save}
          onSaveAndReview={saveAndReview}
          left={<TextLink label={REWATCH_LABEL[type]} onPress={newRound} />}
        />
      }>
      <ModalSection title="상태">
        <StatusOptions type={type} statuses={RECORD_STATUSES} value={status} onChange={setStatus} />
      </ModalSection>
      <DateSection
        type={type}
        status={status}
        choice={choice}
        onChoice={setChoice}
        picked={picked}
        onPick={setPicked}
        today={today}
        marks={marks}
      />

      {otherList.length ? (
        <ModalSection title="이전 상태 날짜 고치기">
          <View style={[styles.box, { borderColor: colors.border }]}>
            {otherList.map((s, i) => {
              const value = patch[DATE_FIELD[s]];
              const open = editing === s;
              return (
                <View
                  key={s}
                  style={[
                    styles.otherRow,
                    i > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderColor: colors.border,
                    },
                  ]}>
                  <View style={styles.otherHead}>
                    <Text variant="caption" style={styles.otherLabel}>
                      {statusLabel(type, s)}
                    </Text>
                    <Text
                      variant="caption"
                      color={value ? 'text' : 'textSecondary'}
                      style={styles.flex}>
                      {value ? formatDotDate(value) : '날짜 없음'}
                    </Text>
                    <TextLink
                      label={open ? '닫기' : value ? '바꾸기' : '날짜 넣기'}
                      onPress={() => setEditing(open ? null : s)}
                    />
                    {value ? (
                      <TextLink
                        label="지우기"
                        onPress={() => {
                          setOthers((o) => ({ ...o, [s]: null }));
                          if (open) setEditing(null);
                        }}
                      />
                    ) : null}
                  </View>
                  {open ? (
                    <MiniCalendar
                      value={value ?? today}
                      onChange={(d) => setOthers((o) => ({ ...o, [s]: d }))}
                      today={today}
                      marks={date ? [{ date, label: statusLabel(type, status) }] : []}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        </ModalSection>
      ) : null}

      {status === 'done' ? <RatingSection value={rating} onChange={setRating} /> : null}

      <RecordMetaFields type={type} value={meta.value} onChange={meta.setValue} />

      <View style={[styles.notice, { backgroundColor: colors.surface }]}>
        <Text variant="caption" color="textSecondary">
          상태는 이 회차({record.round}회차) 안에서만 바뀌어요. 이전 상태 날짜는 기록에 남고,
          캘린더에는 현재 상태 날짜만 보여요. 처음부터 다시{' '}
          {type === 'movie' ? '보려면' : '읽으려면'} &quot;{REWATCH_LABEL[type]}&quot;로 새 회차를
          만들어 주세요.
        </Text>
        {notes.map((n) => (
          <Text key={n} variant="caption" color="text">
            {n}
          </Text>
        ))}
      </View>
    </ModalLayout>
  );
}

/** 회차 평점 — 별 왼쪽 절반 = 0.5점 (완료일 때만) */
function RatingSection({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <ModalSection
      title="이 회차 평점"
      right={
        value !== null ? (
          <View style={styles.ratingRight}>
            <Text variant="bodyMedium">★ {formatRating(value)}</Text>
            <TextLink label="지우기" onPress={() => onChange(null)} />
          </View>
        ) : (
          <Text variant="caption" color="textSecondary">
            별 왼쪽 절반을 누르면 0.5점
          </Text>
        )
      }>
      <RatingStars value={value} onChange={onChange} size={32} />
    </ModalSection>
  );
}

/** 06 리뷰 작성으로 바꿔 끼움 */
function openReviewEditor(recordId: string, workId: string) {
  router.replace({ pathname: '/review/[recordId]', params: { recordId, workId } });
}

/** 아래 버튼 줄 — 왼쪽 링크 · 취소 · 저장 (완료면 "저장하고 리뷰 쓰기"가 기본 버튼, 05) */
function Footer({
  done,
  loading,
  onSave,
  onSaveAndReview,
  left,
}: {
  done: boolean;
  loading: boolean;
  onSave: () => void;
  onSaveAndReview: () => void;
  left?: React.ReactNode;
}) {
  return (
    <>
      <View style={styles.flex}>{left}</View>
      <Button label="취소" variant="ghost" onPress={closeModal} />
      {done ? (
        <>
          <Button label="저장" variant="secondary" onPress={onSave} disabled={loading} />
          <Button label="저장하고 리뷰 쓰기" onPress={onSaveAndReview} loading={loading} />
        </>
      ) : (
        <Button label="저장" onPress={onSave} loading={loading} />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  box: { borderWidth: 1, borderRadius: radius.button },
  otherRow: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm },
  otherHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 32 },
  otherLabel: { width: 64 },
  ratingRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  notice: { padding: spacing.md, borderRadius: radius.button, gap: spacing.xs },
});
