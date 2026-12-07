import { router } from 'expo-router';

import type { ExportKind } from '@/domain/exportCard';

/** 14 · W19 내보내기 열기 — 그 항목(문장 카드 · 리뷰 · 회차)부터 보여 줌 */
export function openExport(
  workId: string,
  kind: ExportKind,
  ids: { quoteId?: string; reviewId?: string; recordId?: string } = {},
) {
  router.push({ pathname: '/export', params: { workId, kind, ...ids } });
}
