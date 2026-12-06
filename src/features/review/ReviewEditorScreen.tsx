import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';

import { BodyText } from '@/components/BodyText';
import { Button } from '@/components/Button';
import { RatingStars } from '@/components/RatingStars';
import { Text } from '@/components/Text';
import { formatRating } from '@/domain/rating';
import {
  charCount,
  ONE_LINER_MAX,
  ratingNote,
  reviewDraftError,
  sameDraft,
  toggleBold,
  type ReviewDraft,
  type ReviewItem,
} from '@/domain/review';
import { canWriteReview, statusLabel } from '@/domain/status';
import { showSaveError } from '@/lib/saveError';
import { useWorkDetail, type RoundRecord, type WorkInfo } from '@/queries/records';
import {
  clearReviewDraft,
  loadReviewDraft,
  reviewDraftKey,
  saveReviewDraft,
  useDeleteReview,
  useSaveReview,
  useWorkReviews,
} from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';
import { Alert } from '@/lib/alert';

export type ReviewEditorParams = { recordId: string; workId: string; reviewId?: string };

const AUTOSAVE_MS = 500;

/**
 * 06 리뷰 작성 — 회차 평점(기존 값 채움, 바꾸면 회차 평점이 바뀜), 한 줄 100자, 감상평(줄바꿈·굵게), 스포일러.
 * 작성 중에는 기기에 임시 저장 → 나갔다 와도 이어 씀.
 */
export function ReviewEditorScreen() {
  const { recordId, workId, reviewId } = useLocalSearchParams<ReviewEditorParams>();
  const { colors } = useTheme();
  const detail = useWorkDetail(workId);
  const reviews = useWorkReviews(workId);

  if (detail.isPending || reviews.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.card }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  const record = detail.data?.records.find((r) => r.id === recordId);
  const review = reviewId ? reviews.data?.find((r) => r.id === reviewId) : undefined;
  if (!detail.data || !record || (reviewId && !review)) {
    return (
      <View style={[styles.center, { backgroundColor: colors.card }]}>
        <Stack.Screen options={{ title: '리뷰' }} />
        <Text color="textSecondary">
          {detail.error?.message ?? reviews.error?.message ?? '기록을 찾을 수 없어요.'}
        </Text>
        <Button label="닫기" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }
  const others = (reviews.data ?? []).filter(
    (r) => r.recordId === record.id && r.id !== reviewId && !r.hidden,
  );
  return (
    <Editor
      work={detail.data.work}
      record={record}
      review={review}
      hasOtherReviews={others.length > 0}
    />
  );
}

function Editor({
  work,
  record,
  review,
  hasOtherReviews,
}: {
  work: WorkInfo;
  record: RoundRecord;
  review: ReviewItem | undefined;
  hasOtherReviews: boolean;
}) {
  const { colors } = useTheme();
  const [initial] = useState<ReviewDraft>(() => ({
    rating: record.rating,
    oneLiner: review?.oneLiner ?? '',
    body: review?.body ?? '',
    hasSpoiler: review?.hasSpoiler ?? false,
  }));
  const [draft, setDraft] = useState<ReviewDraft>(initial);
  const [restored, setRestored] = useState(false);
  const [loaded, setLoaded] = useState(false);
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
      if (sameDraft(draft, initial)) void clearReviewDraft(draftKey);
      else void saveReviewDraft(draftKey, draft);
    }, AUTOSAVE_MS);
    return () => clearTimeout(t);
  }, [draft, initial, draftKey, loaded]);

  const update = (patch: Partial<ReviewDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const submit = (): void => {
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
          router.back();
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
      router.back();
      return;
    }
    Alert.alert('작성 중인 리뷰가 있어요', '임시 저장해 두면 다음에 이어서 쓸 수 있어요.', [
      { text: '계속 쓰기', style: 'cancel' },
      {
        text: '버리기',
        style: 'destructive',
        onPress: async () => {
          await clearReviewDraft(draftKey);
          router.back();
        },
      },
      {
        text: '임시 저장하고 닫기',
        onPress: async () => {
          await saveReviewDraft(draftKey, draft);
          router.back();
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
              router.back();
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

  return (
    <>
      <Stack.Screen
        options={{
          title: isNew ? '리뷰 쓰기' : '리뷰 고치기',
          // 쓰던 내용이 있으면 끌어내려 닫지 않게 — 취소 버튼으로 임시 저장·버리기를 고름
          gestureEnabled: !dirty,
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={cancel}
              style={styles.headerButton}>
              <Text variant="bodyMedium">취소</Text>
            </Pressable>
          ),
          headerRight: () =>
            save.isPending ? (
              <ActivityIndicator color={colors.textSecondary} style={styles.headerButton} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !allowed }}
                disabled={!allowed}
                hitSlop={8}
                onPress={submit}
                style={styles.headerButton}>
                <Text
                  variant="bodyMedium"
                  style={{ fontFamily: fonts.sansBold, opacity: allowed ? 1 : 0.4 }}>
                  저장
                </Text>
              </Pressable>
            ),
        }}
      />
      <ScrollView
        style={{ backgroundColor: colors.card }}
        contentContainerStyle={styles.content}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Text variant="caption" color="textSecondary">
            {record.round}회차 · {statusLabel(work.type, record.status)}
          </Text>
          <Text variant="heading" numberOfLines={2}>
            {work.title}
          </Text>
        </View>

        {!allowed ? (
          <View style={[styles.notice, { backgroundColor: colors.surface }]}>
            <Text variant="caption">
              리뷰는 {statusLabel(work.type, 'done')} 상태인 회차에만 쓸 수 있어요. 상세 화면에서
              상태를 먼저 바꿔 주세요.
            </Text>
          </View>
        ) : null}

        {restored ? (
          <View style={[styles.notice, styles.row, { backgroundColor: colors.surface }]}>
            <Text variant="caption" style={styles.flex}>
              임시 저장해 둔 내용을 불러왔어요.
            </Text>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={discardRestored}>
              <Text variant="caption" color="textSecondary" style={styles.underline}>
                처음 내용으로
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.block}>
          <View style={styles.row}>
            <Text variant="bodyMedium" style={styles.flex}>
              {record.round}회차 평점
            </Text>
            {draft.rating !== null ? (
              <>
                <Text variant="bodyMedium">★ {formatRating(draft.rating)}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="평점 지우기"
                  hitSlop={8}
                  onPress={() => update({ rating: null })}>
                  <Text variant="caption" color="textSecondary">
                    지우기
                  </Text>
                </Pressable>
              </>
            ) : null}
          </View>
          <RatingStars value={draft.rating} onChange={(rating) => update({ rating })} size={34} />
          <Text variant="caption" color="textSecondary">
            {ratingNote(work.type, record.round, hasOtherReviews)}
          </Text>
        </View>

        <View style={styles.block}>
          <View style={styles.row}>
            <Text variant="bodyMedium" style={styles.flex}>
              한 줄 기록
            </Text>
            <Text
              variant="caption"
              color={over ? 'danger' : 'textSecondary'}
              accessibilityLabel={`${count}자, 최대 ${ONE_LINER_MAX}자`}>
              {count}/{ONE_LINER_MAX}
            </Text>
          </View>
          <TextInput
            accessibilityLabel="한 줄 기록"
            value={draft.oneLiner}
            onChangeText={(oneLiner) => update({ oneLiner: oneLiner.replace(/\n/g, ' ') })}
            placeholder={
              work.type === 'movie' ? '이 영화를 한 줄로 남긴다면' : '이 책을 한 줄로 남긴다면'
            }
            placeholderTextColor={colors.textDisabled}
            multiline
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            editable={allowed}
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: over ? colors.danger : colors.borderStrong,
              },
            ]}
          />
        </View>

        <View style={styles.block}>
          <View style={styles.row}>
            <Text variant="bodyMedium" style={styles.flex}>
              감상평
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="고른 글자 굵게"
              accessibilityHint="글자를 고른 뒤 누르면 굵게 바뀌고, 다시 누르면 풀려요"
              disabled={!allowed}
              onPress={bold}
              style={[styles.toolButton, { borderColor: colors.border }]}>
              <Text variant="bodyMedium" style={{ fontFamily: fonts.sansBold }}>
                B
              </Text>
            </Pressable>
          </View>
          <TextInput
            accessibilityLabel="감상평"
            value={draft.body}
            onChangeText={(body) => update({ body })}
            onSelectionChange={(e) => {
              selection.current = e.nativeEvent.selection;
              if (forcedSelection) setForcedSelection(undefined);
            }}
            selection={forcedSelection}
            placeholder="자유롭게 적어 보세요. 글자를 고르고 B 를 누르면 굵게 표시돼요."
            placeholderTextColor={colors.textDisabled}
            multiline
            editable={allowed}
            textAlignVertical="top"
            style={[
              styles.input,
              styles.bodyInput,
              { color: colors.text, borderColor: colors.borderStrong },
            ]}
          />
          {draft.body.includes('**') ? (
            <View style={[styles.preview, { backgroundColor: colors.surface }]}>
              <Text variant="small" color="textSecondary">
                미리보기
              </Text>
              <BodyText>{draft.body}</BodyText>
            </View>
          ) : null}
        </View>

        <View style={[styles.row, styles.switchRow]}>
          <View style={styles.flex}>
            <Text variant="bodyMedium">스포일러가 있어요</Text>
            <Text variant="caption" color="textSecondary">
              모아보기와 내보내기에서 가려 둬요.
            </Text>
          </View>
          <Switch
            accessibilityLabel="스포일러 포함"
            value={draft.hasSpoiler}
            onValueChange={(hasSpoiler) => update({ hasSpoiler })}
            disabled={!allowed}
          />
        </View>

        {review ? (
          <Button
            label="리뷰 삭제"
            variant="ghost"
            onPress={confirmDelete}
            loading={remove.isPending}
            style={styles.deleteButton}
          />
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  head: { gap: spacing.xs },
  block: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  notice: { padding: spacing.md, borderRadius: radius.button },
  underline: { textDecorationLine: 'underline' },
  input: {
    minHeight: 44,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingTop: 11,
    paddingBottom: 11,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
  },
  bodyInput: { minHeight: 200 },
  toolButton: {
    width: hitSize,
    height: 36,
    borderRadius: radius.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: { padding: spacing.md, borderRadius: radius.button, gap: spacing.xs },
  switchRow: { minHeight: hitSize },
  deleteButton: { alignSelf: 'center' },
  headerButton: {
    minWidth: hitSize,
    height: hitSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
