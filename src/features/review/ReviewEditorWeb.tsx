import { router, Stack } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type ViewStyle } from 'react-native';

import { Toggle } from '@/components/Toggle';
import { BodyText } from '@/components/BodyText';
import { Button } from '@/components/Button';
import { Cover } from '@/components/Cover';
import { PageContainer } from '@/components/PageContainer';
import { RatingStars } from '@/components/RatingStars';
import { StatusBadge } from '@/components/StatusBadge';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { roundPeriod } from '@/domain/detail';
import { formatRating } from '@/domain/rating';
import { ONE_LINER_MAX, ratingNote, type ReviewItem } from '@/domain/review';
import { canWriteReview, statusLabel } from '@/domain/status';
import type { WebPressState } from '@/lib/responsive';
import type { RoundRecord, WorkDetail } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { useReviewEditor } from './useReviewEditor';

const PANEL_WIDTH = 280;
/** 감상평 한 줄 40자 안팎 (SCREENS W13) — 18px 명조 기준 */
const WRITING_MAX_WIDTH = 760;

const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const SAVE_KEY_HINT = isMac ? '⌘ + Enter' : 'Ctrl + Enter';

/** "오후 3:42" */
function timeLabel(d: Date): string {
  return d.toLocaleTimeString('ko-KR', { hour: 'numeric', minute: '2-digit' });
}

/**
 * W13 리뷰 작성 (웹 ≥768px) — 규칙·저장은 06 과 같음(useReviewEditor), 배치만 다름.
 * 위: "‹ 작품으로 돌아가기" + 자동 저장 표시(상단 메뉴 대신) · 왼쪽 따라오는 패널(표지·제목·회차·기간·평점)
 * · 오른쪽 한 줄 기록 + 넓은 감상평(명조) + 스포일러 · 아래 고정 바(⌘/Ctrl+Enter 안내 · 취소 · 리뷰 저장)
 */
export function ReviewEditorWeb({
  detail,
  record,
  review,
  hasOtherReviews,
}: {
  detail: WorkDetail;
  record: RoundRecord;
  review: ReviewItem | undefined;
  hasOtherReviews: boolean;
}) {
  const { colors } = useTheme();
  const { work, records } = detail;
  const backToWork = () =>
    router.canGoBack()
      ? router.back()
      : // 새로고침 등으로 뒤로 갈 곳이 없으면 쓰던 회차를 고른 상세로
        router.replace({ pathname: '/work/[id]', params: { id: work.id, recordId: record.id } });
  const ed = useReviewEditor({ work, record, review, onClose: backToWork });
  const { draft, update } = ed;
  const doneLabel = statusLabel(work.type, 'done');

  // ⌘/Ctrl + Enter 로 저장 — 최신 submit 을 부르도록 ref 로
  const submitRef = useRef(ed.submit);
  useEffect(() => {
    submitRef.current = ed.submit;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        submitRef.current();
      }
    };
    // 캡처 단계 — react-native-web TextInput 이 keydown 전파를 막아서 입력 칸 안에서도 받으려면 필요
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const autosave = !ed.allowed
    ? null
    : ed.dirty
      ? ed.draftSavedAt
        ? `자동 저장됨 · ${timeLabel(ed.draftSavedAt)}`
        : '자동 저장 중…'
      : ed.isNew
        ? '쓰는 동안 이 브라우저에 자동 저장돼요'
        : '고친 내용은 자동 저장돼요';

  const rounds = [...records].sort((a, b) => a.round - b.round);
  const selectRound = (r: RoundRecord) => {
    if (r.id !== record.id) router.setParams({ recordId: r.id });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          headerShown: false,
          title: `${ed.isNew ? '리뷰 쓰기' : '리뷰 고치기'} · ${work.title}`,
        }}
      />
      <View style={[styles.top, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <PageContainer style={styles.topInner}>
          <Pressable
            accessibilityRole="link"
            onPress={ed.cancel}
            style={({ hovered }: WebPressState) => [styles.back, { opacity: hovered ? 0.65 : 1 }]}>
            <SymbolView name="chevron.left" tintColor={colors.text} size={14} />
            <Text variant="bodyMedium">작품으로 돌아가기</Text>
          </Pressable>
          <View style={styles.flex} />
          {autosave ? (
            <View style={styles.autosave} aria-live="polite">
              {ed.dirty && ed.draftSavedAt ? (
                <SymbolView name="checkmark" tintColor={colors.textSecondary} size={12} />
              ) : null}
              <Text variant="caption" color="textSecondary">
                {autosave}
              </Text>
            </View>
          ) : null}
        </PageContainer>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageContainer style={styles.columns}>
          {/* 왼쪽 — 스크롤해도 따라오는 패널 */}
          <View
            style={[
              styles.panel,
              styles.sticky,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}>
            <View style={styles.workRow}>
              <Cover
                uri={work.coverUrl}
                title={work.title}
                type={work.type}
                width={72}
                fallbackColor={work.palette?.[0]}
              />
              <View style={[styles.gapXs, styles.flex]}>
                <Text
                  variant="caption"
                  style={{ color: work.type === 'movie' ? colors.movie : colors.bookText }}>
                  {work.type === 'movie' ? '영화' : '책'}
                </Text>
                <Text variant="heading" numberOfLines={3}>
                  {work.title}
                </Text>
              </View>
            </View>

            <PanelBlock title="회차">
              {ed.isNew ? (
                <View style={styles.gapXs}>
                  {rounds.map((r) => {
                    const selected = r.id === record.id;
                    const writable = canWriteReview(r.status);
                    return (
                      <Pressable
                        key={r.id}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: !writable }}
                        disabled={!writable}
                        onPress={() => selectRound(r)}
                        style={({ hovered }: WebPressState) => [
                          styles.round,
                          {
                            borderColor: selected ? colors.text : colors.border,
                            borderWidth: selected ? 2 : 1,
                            backgroundColor: hovered && writable ? colors.surface : 'transparent',
                            opacity: writable || selected ? 1 : 0.55,
                          },
                        ]}>
                        <Text variant="bodyMedium" style={styles.flex}>
                          {r.round}회차
                        </Text>
                        <StatusBadge type={work.type} status={r.status} />
                      </Pressable>
                    );
                  })}
                  {rounds.some((r) => !canWriteReview(r.status)) ? (
                    <Text variant="small" color="textSecondary">
                      {doneLabel} 상태인 회차에만 리뷰를 쓸 수 있어요.
                    </Text>
                  ) : null}
                </View>
              ) : (
                <Text variant="bodyMedium">
                  {record.round}회차 · {statusLabel(work.type, record.status)}
                </Text>
              )}
            </PanelBlock>

            <PanelBlock title="기간">
              <Text variant="body">{roundPeriod(record) ?? '날짜 없음'}</Text>
            </PanelBlock>

            <PanelBlock
              title={`${record.round}회차 평점`}
              right={
                draft.rating !== null ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="평점 지우기"
                    hitSlop={8}
                    disabled={!ed.allowed}
                    onPress={() => update({ rating: null })}>
                    <Text variant="caption" color="textSecondary" style={styles.underline}>
                      지우기
                    </Text>
                  </Pressable>
                ) : null
              }>
              <View style={styles.ratingRow}>
                <RatingStars
                  value={draft.rating}
                  onChange={ed.allowed ? (rating) => update({ rating }) : undefined}
                  size={28}
                />
                <Text variant="bodyMedium">
                  {draft.rating !== null ? formatRating(draft.rating) : ''}
                </Text>
              </View>
              <Text variant="small" color="textSecondary">
                {ratingNote(work.type, record.round, hasOtherReviews)} 별 왼쪽 절반 = 0.5점
              </Text>
            </PanelBlock>
          </View>

          {/* 오른쪽 — 쓰는 곳 */}
          <View style={styles.writing}>
            <View style={styles.gapXs}>
              <Text variant="title">{ed.isNew ? '리뷰 쓰기' : '리뷰 고치기'}</Text>
              <Text color="textSecondary">한 줄 기록이나 감상평 중 하나만 써도 저장돼요.</Text>
            </View>

            {!ed.allowed ? (
              <Notice>
                리뷰는 {doneLabel} 상태인 회차에만 쓸 수 있어요. 왼쪽에서 {doneLabel} 회차를
                고르거나, 작품 상세에서 상태를 먼저 바꿔 주세요.
              </Notice>
            ) : null}
            {ed.restored ? (
              <Notice action={{ label: '처음 내용으로', onPress: ed.discardRestored }}>
                임시 저장해 둔 내용을 불러왔어요.
              </Notice>
            ) : null}

            <View style={styles.block}>
              <View style={styles.row}>
                <Text variant="bodyMedium" style={styles.flex}>
                  한 줄 기록
                </Text>
                <Text
                  variant="caption"
                  color={ed.over ? 'danger' : 'textSecondary'}
                  accessibilityLabel={`${ed.count}자, 최대 ${ONE_LINER_MAX}자`}>
                  {ed.count}/{ONE_LINER_MAX}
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
                editable={ed.allowed}
                style={[
                  styles.input,
                  styles.oneLiner,
                  {
                    color: colors.text,
                    backgroundColor: colors.card,
                    borderColor: ed.over ? colors.danger : colors.borderStrong,
                  },
                ]}
              />
            </View>

            <View style={styles.block}>
              <View style={styles.row}>
                <Text variant="bodyMedium" style={styles.flex}>
                  감상평
                </Text>
                <Text variant="small" color="textSecondary">
                  글자를 고르고 B 를 누르면 굵게
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="고른 글자 굵게"
                  disabled={!ed.allowed}
                  onPress={ed.bold}
                  style={({ hovered }: WebPressState) => [
                    styles.toolButton,
                    {
                      borderColor: colors.border,
                      backgroundColor: hovered ? colors.surface : colors.card,
                    },
                  ]}>
                  <Text variant="bodyMedium" style={{ fontFamily: fonts.sansBold }}>
                    B
                  </Text>
                </Pressable>
              </View>
              <TextInput
                accessibilityLabel="감상평"
                value={draft.body}
                onChangeText={(body) => update({ body })}
                onSelectionChange={(e) => ed.onBodySelectionChange(e.nativeEvent.selection)}
                selection={ed.forcedSelection}
                placeholder="자유롭게 적어 보세요. 줄바꿈은 그대로 남아요."
                placeholderTextColor={colors.textDisabled}
                multiline
                editable={ed.allowed}
                textAlignVertical="top"
                style={[
                  styles.input,
                  styles.body,
                  {
                    color: colors.text,
                    backgroundColor: colors.card,
                    borderColor: colors.borderStrong,
                  },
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

            <View
              style={[
                styles.switchRow,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}>
              <View style={styles.flex}>
                <Text variant="bodyMedium">스포일러가 있어요</Text>
                <Text variant="caption" color="textSecondary">
                  모아보기에서 가려 두고, 누르면 펼쳐져요.
                </Text>
              </View>
              <Toggle
                accessibilityLabel="스포일러 포함"
                value={draft.hasSpoiler}
                onValueChange={(hasSpoiler) => update({ hasSpoiler })}
                disabled={!ed.allowed}
              />
            </View>

            {review ? (
              <View>
                <Button
                  label="리뷰 삭제"
                  variant="ghost"
                  onPress={ed.confirmDelete}
                  loading={ed.remove.isPending}
                  style={styles.delete}
                />
              </View>
            ) : null}
          </View>
        </PageContainer>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <PageContainer style={styles.barInner}>
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            {ed.allowed ? `${SAVE_KEY_HINT} 로 저장` : ''}
          </Text>
          <Button label="취소" variant="ghost" onPress={ed.cancel} />
          <Button
            label="리뷰 저장"
            onPress={ed.submit}
            disabled={!ed.allowed}
            loading={ed.save.isPending}
          />
        </PageContainer>
      </View>
    </View>
  );
}

function PanelBlock({
  title,
  right,
  children,
}: {
  title: string;
  right?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.panelBlock, { borderTopColor: colors.border }]}>
      <View style={styles.row}>
        <Text variant="caption" color="textSecondary" style={styles.flex}>
          {title}
        </Text>
        {right}
      </View>
      {children}
    </View>
  );
}

function Notice({
  children,
  action,
}: {
  children: ReactNode;
  action?: { label: string; onPress: () => void };
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.notice, { backgroundColor: colors.surface }]}>
      <Text variant="caption" style={styles.flex}>
        {children}
      </Text>
      {action ? (
        <Pressable accessibilityRole="button" hitSlop={8} onPress={action.onPress}>
          <Text variant="caption" color="textSecondary" style={styles.underline}>
            {action.label}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  gapXs: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  underline: { textDecorationLine: 'underline' },
  top: { borderBottomWidth: StyleSheet.hairlineWidth },
  topInner: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: spacing.md },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  autosave: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  scroll: { paddingVertical: spacing.xxl },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xxl },
  panel: {
    width: PANEL_WIDTH,
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1,
    gap: spacing.md,
  },
  // 웹 CSS sticky — 스크롤 영역(ScrollView) 안에서 위에 붙어 따라옴
  sticky: { position: 'sticky' as 'relative', top: spacing.xl } as ViewStyle,
  panelBlock: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  round: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
  workRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.md },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  writing: { flex: 1, minWidth: 0, maxWidth: WRITING_MAX_WIDTH, gap: spacing.xl },
  block: { gap: spacing.sm },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.button,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.lg,
  },
  oneLiner: { height: 48, fontFamily: fonts.sans, fontSize: 16 },
  body: {
    minHeight: 420,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    fontFamily: fonts.serif,
    fontSize: 18,
    lineHeight: 32,
  },
  toolButton: {
    width: 40,
    height: 36,
    borderRadius: radius.button,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  preview: { padding: spacing.md, borderRadius: radius.button, gap: spacing.xs },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
  },
  delete: { alignSelf: 'flex-start' },
  bar: { borderTopWidth: StyleSheet.hairlineWidth },
  barInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
});
