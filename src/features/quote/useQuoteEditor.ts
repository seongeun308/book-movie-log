import { useState } from 'react';

import {
  EMPTY_QUOTE_DRAFT,
  quoteLocation,
  validateQuote,
  type QuoteDraft,
  type QuoteItem,
} from '@/domain/quote';
import { Alert } from '@/lib/alert';
import { showSaveError } from '@/lib/saveError';
import type { WorkDetail } from '@/queries/records';
import { useDeleteQuote, useSaveQuote } from '@/queries/reviews';

/**
 * 13 문장 카드 직접 입력 공용 로직 — 초안 · 회차 · 저장 · 취소 · 삭제 · 미리보기 아래 줄.
 * 화면(13 모바일 / 웹 모달)은 배치만 맡음. onClose: 저장·버리기 뒤 닫는 방법
 */
export function useQuoteEditor({
  detail,
  quote,
  initialRecordId,
  onClose,
  dirtyFromStart = false,
}: {
  detail: WorkDetail;
  quote: QuoteItem | undefined;
  initialRecordId: string | null;
  onClose: () => void;
  /** 13 · W18 사진에서 고른 경우 — 아직 글자를 안 고쳤어도 닫을 때 버릴지 물음 */
  dirtyFromStart?: boolean;
}) {
  const { work, records } = detail;
  const type = work.type;
  const [initial] = useState<QuoteDraft>(() =>
    quote
      ? {
          text: quote.text,
          page: quote.page?.toString() ?? '',
          timecode: quote.timecode ?? '',
          character: quote.character ?? '',
          memo: quote.memo ?? '',
          theme: quote.theme,
        }
      : EMPTY_QUOTE_DRAFT,
  );
  const [draft, setDraft] = useState<QuoteDraft>(initial);
  const [recordId, setRecordId] = useState<string | null>(initialRecordId);
  const save = useSaveQuote(work.id);
  const remove = useDeleteQuote();
  const isNew = !quote;
  const dirty =
    dirtyFromStart ||
    recordId !== initialRecordId ||
    (Object.keys(initial) as (keyof QuoteDraft)[]).some((k) => initial[k] !== draft[k]);
  const update = (patch: Partial<QuoteDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const round = records.find((r) => r.id === recordId)?.round ?? null;
  const noun = type === 'movie' ? '대사' : '문장';

  const submit = (): void => {
    if (save.isPending) return;
    const result = validateQuote(type, draft);
    if (!result.ok) {
      Alert.alert('저장할 수 없어요', result.error);
      return;
    }
    save.mutate(
      { quoteId: quote?.id, recordId, fields: result.value },
      {
        onSuccess: () => onClose(),
        onError: (e) => showSaveError(e, { retry: submit }),
      },
    );
  };

  const cancel = () => {
    if (!dirty) {
      onClose();
      return;
    }
    Alert.alert('작성한 내용을 버릴까요?', undefined, [
      { text: '계속 쓰기', style: 'cancel' },
      { text: '버리기', style: 'destructive', onPress: () => onClose() },
    ]);
  };

  const confirmDelete = () => {
    if (!quote) return;
    Alert.alert('이 카드를 삭제할까요?', undefined, [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () =>
          remove.mutate(quote.id, {
            onSuccess: () => onClose(),
            onError: (e) => Alert.alert('삭제하지 못했어요', e.message),
          }),
      },
    ]);
  };

  const previewFooter = [
    quoteLocation(type, {
      page: /^\d+$/.test(draft.page.trim()) ? Number(draft.page.trim()) : null,
      timecode: draft.timecode.trim() || null,
      character: draft.character.trim() || null,
    }),
    work.title,
  ]
    .filter(Boolean)
    .join(' · ');

  return {
    type,
    draft,
    update,
    recordId,
    setRecordId,
    round,
    noun,
    isNew,
    dirty,
    save,
    remove,
    submit,
    cancel,
    confirmDelete,
    previewFooter,
  };
}
