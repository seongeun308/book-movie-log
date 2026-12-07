import { useState } from 'react';

import { closeModal } from '@/components/ModalFrame';
import { parseCurrentPage, readingProgress } from '@/domain/progress';
import { showSaveError } from '@/lib/saveError';
import { useSetCurrentPage, useWorkDetail } from '@/queries/records';

/** 현재 페이지 입력 상태 — 회차의 판본 쪽수로 검사 · 미리보기 (비우면 지우기) */
export function useProgressForm(workId: string, recordId: string) {
  const detail = useWorkDetail(workId);
  const record = detail.data?.records.find((r) => r.id === recordId);
  const edition = detail.data?.editions.find((e) => e.id === record?.editionId);
  const pageCount = edition?.pageCount ?? null;
  const [text, setText] = useState<string | null>(null);
  const setPage = useSetCurrentPage(workId);

  const value = text ?? record?.currentPage?.toString() ?? '';
  const parsed = parseCurrentPage(value, pageCount);
  const preview = parsed.ok ? readingProgress(parsed.value, pageCount) : null;

  const save = () => {
    if (!parsed.ok || !record) return;
    const page = parsed.value;
    // 낙관적 갱신이라 바로 닫고, 실패하면 전역 알림(27)에서 다시 시도
    if (page !== record.currentPage) {
      const submit = () => {
        setPage
          .mutateAsync({ recordId, page })
          .catch((e: unknown) => showSaveError(e, { retry: submit }));
      };
      submit();
    }
    closeModal();
  };

  return {
    loaded: !!detail.data,
    missing: !!detail.data && !record,
    title: detail.data?.work.title ?? '',
    value,
    change: (v: string) => setText(v.replace(/[^\d]/g, '')),
    error: parsed.ok ? null : parsed.error,
    pageCount,
    preview,
    valid: parsed.ok && !!record,
    save,
    /** 다 읽은 쪽까지 — 쪽수를 알 때만 */
    fill: pageCount ? () => setText(String(pageCount)) : null,
  };
}

export type ProgressForm = ReturnType<typeof useProgressForm>;
