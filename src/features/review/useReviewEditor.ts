import { useEffect, useRef, useState } from 'react';

import {
  charCount,
  ONE_LINER_MAX,
  reviewDraftError,
  sameDraft,
  toggleBold,
  type ReviewDraft,
  type ReviewItem,
} from '@/domain/review';
import { canWriteReview } from '@/domain/status';
import { Alert } from '@/lib/alert';
import { showSaveError } from '@/lib/saveError';
import type { RoundRecord, WorkInfo } from '@/queries/records';
import {
  clearReviewDraft,
  loadReviewDraft,
  reviewDraftKey,
  saveReviewDraft,
  useDeleteReview,
  useSaveReview,
} from '@/queries/reviews';

const AUTOSAVE_MS = 500;

/**
 * 06 · W13 리뷰 작성 공용 로직 — 초안 상태, 기기 임시 저장(네이티브 AsyncStorage · 웹 localStorage),
 * 저장 · 취소 · 삭제 · 굵게. 화면(06 모바일 / W13 웹)은 배치만 맡음.
 * onClose: 저장·버리기 뒤 화면을 닫는 방법 (모바일은 router.back)
 */
export function useReviewEditor({
  work,
  record,
  review,
  onClose,
}: {
  work: WorkInfo;
  record: RoundRecord;
  review: ReviewItem | undefined;
  onClose: () => void;
}) {
  const [initial] = useState<ReviewDraft>(() => ({
    rating: record.rating,
    oneLiner: review?.oneLiner ?? '',
    body: review?.body ?? '',
    hasSpoiler: review?.hasSpoiler ?? false,
  }));
  const [draft, setDraft] = useState<ReviewDraft>(initial);
  const [restored, setRestored] = useState(false);
  const [loaded, setLoaded] = useState(false);
  /** 마지막으로 기기에 임시 저장한 시각 (웹 "자동 저장" 표시용) */
  const [draftSavedAt, setDraftSavedAt] = useState<Date | null>(null);
  const draftKey = reviewDraftKey(record.id, review?.id);
  const save = useSaveReview(work.id);
  const remove = useDeleteReview(work.id);

  const selection = useRef({ start: 0, end: 0 });
  const [forcedSelection, setForcedSelection] = useState<{ start: number; end: number }>();

  const isNew = !review;
  const allowed = !isNew || canWriteReview(record.status);
  const dirty = !sameDraft(draft, initial);
  const count = charCount(draft.oneLiner);
  const over = count > ONE_LINER_MAX;

  // 임시 저장 불러오기 (처음 한 번)
  useEffect(() => {
    let alive = true;
    loadReviewDraft(draftKey).then((saved) => {
      if (!alive) return;
      if (saved && !sameDraft(saved, initial)) {
        setDraft(saved);
        setRestored(true);
      }
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [draftKey, initial]);

  // 고칠 때마다 임시 저장 (처음 값과 같아지면 지움)
  useEffect(() => {
    if (!loaded) return;
    const t = setTimeout(() => {
      if (sameDraft(draft, initial)) {
        void clearReviewDraft(draftKey);
        setDraftSavedAt(null);
      } else {
        void saveReviewDraft(draftKey, draft).then(() => setDraftSavedAt(new Date()));
      }
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [draft, initial, draftKey, loaded]);

  const update = (patch: Partial<ReviewDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const submit = (): void => {
    if (save.isPending || !allowed) return;
    const error = reviewDraftError(draft);
    if (error) {
      Alert.alert('저장할 수 없어요', error);
      return;
    }
    save.mutate(
      {
        recordId: record.id,
        reviewId: review?.id,
        draft,
        ratingChanged: draft.rating !== record.rating,
      },
      {
        onSuccess: async () => {
          await clearReviewDraft(draftKey);
          onClose();
        },
        onError: (e) => {
          // 작성 중 내용은 자동 임시 저장되지만, 실패 직후의 마지막 입력까지 바로 남김
          void saveReviewDraft(draftKey, draft);
          showSaveError(e, { retry: submit, note: '작성한 내용은 기기에 임시 저장돼 있어요.' });
        },
      },
    );
  };

  const cancel = () => {
    if (!dirty) {
      void clearReviewDraft(draftKey);
      onClose();
      return;
    }
    Alert.alert('작성 중인 리뷰가 있어요', '임시 저장해 두면 다음에 이어서 쓸 수 있어요.', [
      { text: '계속 쓰기', style: 'cancel' },
      {
        text: '버리기',
        style: 'destructive',
        onPress: async () => {
          await clearReviewDraft(draftKey);
          onClose();
        },
      },
      {
        text: '임시 저장하고 닫기',
        onPress: async () => {
          await saveReviewDraft(draftKey, draft);
          onClose();
        },
      },
    ]);
  };

  const confirmDelete = () => {
    if (!review) return;
    Alert.alert('이 리뷰를 삭제할까요?', '회차 평점은 그대로 남아요.', [
      { text: '취소', style: 'cancel' },
      {
        text: '삭제',
        style: 'destructive',
        onPress: () =>
          remove.mutate(review.id, {
            onSuccess: async () => {
              await clearReviewDraft(draftKey);
              onClose();
            },
            onError: (e) => Alert.alert('삭제하지 못했어요', e.message),
          }),
      },
    ]);
  };

  const discardRestored = () => {
    setDraft(initial);
    setRestored(false);
    void clearReviewDraft(draftKey);
  };

  const bold = () => {
    const { start, end } = selection.current;
    const next = toggleBold(draft.body, start, end);
    update({ body: next.text });
    setForcedSelection({ start: next.start, end: next.end });
    selection.current = { start: next.start, end: next.end };
  };

  /** 감상평 입력 칸의 선택 영역 추적 (굵게 버튼용) */
  const onBodySelectionChange = (sel: { start: number; end: number }) => {
    selection.current = sel;
    if (forcedSelection) setForcedSelection(undefined);
  };

  return {
    draft,
    update,
    restored,
    discardRestored,
    draftSavedAt,
    isNew,
    allowed,
    dirty,
    count,
    over,
    save,
    remove,
    submit,
    cancel,
    confirmDelete,
    bold,
    forcedSelection,
    onBodySelectionChange,
  };
}
