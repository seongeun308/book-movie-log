import AsyncStorage from '@react-native-async-storage/async-storage';

import type { ReviewDraft } from '@/domain/review';

/**
 * 06 작성 중 임시 저장 — 기기에만 (AsyncStorage). 저장·삭제하면 지움.
 * 키: 새 리뷰는 회차 id, 고치는 중이면 리뷰 id
 */
const PREFIX = 'review-draft:';

export function reviewDraftKey(recordId: string, reviewId?: string): string {
  return reviewId ? `${PREFIX}review:${reviewId}` : `${PREFIX}record:${recordId}`;
}

export async function loadReviewDraft(key: string): Promise<ReviewDraft | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ReviewDraft>;
    return {
      rating: typeof v.rating === 'number' ? v.rating : null,
      oneLiner: typeof v.oneLiner === 'string' ? v.oneLiner : '',
      body: typeof v.body === 'string' ? v.body : '',
      hasSpoiler: v.hasSpoiler === true,
    };
  } catch {
    return null;
  }
}

export async function saveReviewDraft(key: string, draft: ReviewDraft): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // 임시 저장 실패는 조용히 넘김 (본 저장과 무관)
  }
}

export async function clearReviewDraft(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {
    // 무시
  }
}
