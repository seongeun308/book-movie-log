import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { Button } from '@/components/Button';
import { MenuButton } from '@/components/MenuButton';
import { QuoteCard } from '@/components/QuoteCard';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import {
  EMPTY_QUOTE_DRAFT,
  quoteLocation,
  QUOTE_THEME_LABEL,
  QUOTE_THEMES,
  validateQuote,
  type QuoteDraft,
  type QuoteItem,
} from '@/domain/quote';
import { latestRound } from '@/domain/status';
import { showSaveError } from '@/lib/saveError';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useDeleteQuote, useSaveQuote, useWorkQuotes } from '@/queries/reviews';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';
import { Alert } from '@/lib/alert';

export type QuoteEditorParams = { workId: string; recordId?: string; quoteId?: string };

/**
 * 13 문장 카드 — MVP 는 직접 입력만 (OCR 은 P1).
 * 책: 페이지 / 영화: 장면 시간 · 인물. 메모, 카드 스타일 5가지. 위에 실시간 미리보기.
 */
export function QuoteEditorScreen() {
  const { workId, recordId, quoteId } = useLocalSearchParams<QuoteEditorParams>();
  const { colors } = useTheme();
  const detail = useWorkDetail(workId);
  const quotes = useWorkQuotes(workId);

  if (detail.isPending || quotes.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.card }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  const quote = quoteId ? quotes.data?.find((q) => q.id === quoteId) : undefined;
  if (!detail.data || (quoteId && !quote)) {
    return (
      <View style={[styles.center, { backgroundColor: colors.card }]}>
        <Stack.Screen options={{ title: '문장 카드' }} />
        <Text color="textSecondary">
          {detail.error?.message ?? quotes.error?.message ?? '카드를 찾을 수 없어요.'}
        </Text>
        <Button label="닫기" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }
  const defaultRecord =
    detail.data.records.find((r) => r.id === recordId) ?? latestRound(detail.data.records);
  return (
    <Editor
      detail={detail.data}
      quote={quote}
      initialRecordId={quote ? quote.recordId : (defaultRecord?.id ?? null)}
    />
  );
}

function Editor({
  detail,
  quote,
  initialRecordId,
}: {
  detail: WorkDetail;
  quote: QuoteItem | undefined;
  initialRecordId: string | null;
}) {
  const { colors } = useTheme();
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
    recordId !== initialRecordId ||
    (Object.keys(initial) as (keyof QuoteDraft)[]).some((k) => initial[k] !== draft[k]);
  const update = (patch: Partial<QuoteDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const round = records.find((r) => r.id === recordId)?.round ?? null;
  const noun = type === 'movie' ? '대사' : '문장';

  const submit = (): void => {
    const result = validateQuote(type, draft);
    if (!result.ok) {
      Alert.alert('저장할 수 없어요', result.error);
      return;
    }
    save.mutate(
      { quoteId: quote?.id, recordId, fields: result.value },
      {
        onSuccess: () => router.back(),
        onError: (e) => showSaveError(e, { retry: submit }),
      },
    );
  };

  const cancel = () => {
    if (!dirty) {
      router.back();
      return;
    }
    Alert.alert('작성한 내용을 버릴까요?', undefined, [
      { text: '계속 쓰기', style: 'cancel' },
      { text: '버리기', style: 'destructive', onPress: () => router.back() },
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
            onSuccess: () => router.back(),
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

  return (
    <>
      <Stack.Screen
        options={{
          title: isNew ? `${noun} 남기기` : `${noun} 고치기`,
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
                hitSlop={8}
                onPress={submit}
                style={styles.headerButton}>
                <Text variant="bodyMedium" style={{ fontFamily: fonts.sansBold }}>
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
        <QuoteCard
          text={draft.text.trim() || `${type === 'movie' ? '대사가' : '문장이'} 여기에 보여요`}
          theme={draft.theme}
          memo={draft.memo.trim() || null}
          footer={previewFooter}
        />

        <View style={styles.block}>
          <View style={styles.row}>
            <Text variant="bodyMedium" style={styles.flex}>
              {noun}
              <Text variant="bodyMedium" color="danger">
                {' '}
                *
              </Text>
            </Text>
            {records.length > 1 ? (
              <MenuButton
                title="회차"
                label={round ? `${round}회차` : '회차 없음'}
                value={recordId}
                onChange={setRecordId}
                options={records.map((r) => ({ value: r.id, label: `${r.round}회차` }))}
              />
            ) : round ? (
              <Text variant="caption" color="textSecondary">
                {round}회차
              </Text>
            ) : null}
          </View>
          <Field
            accessibilityLabel={noun}
            value={draft.text}
            onChangeText={(text) => update({ text })}
            placeholder={
              type === 'movie' ? '마음에 남은 대사를 적어 보세요' : '마음에 남은 문장을 적어 보세요'
            }
            multiline
            textAlignVertical="top"
            style={styles.textInput}
          />
        </View>

        {type === 'book' ? (
          <View style={styles.block}>
            <Text variant="bodyMedium">페이지</Text>
            <Field
              accessibilityLabel="페이지"
              value={draft.page}
              onChangeText={(page) => update({ page: page.replace(/\D/g, '') })}
              placeholder="예: 123"
              keyboardType="number-pad"
              style={styles.short}
            />
          </View>
        ) : (
          <View style={[styles.row, styles.top]}>
            <View style={[styles.block, styles.flex]}>
              <Text variant="bodyMedium">장면 시간</Text>
              <Field
                accessibilityLabel="장면 시간"
                accessibilityHint="시:분:초나 분:초로 적어요"
                value={draft.timecode}
                onChangeText={(timecode) => update({ timecode: timecode.replace(/[^\d:]/g, '') })}
                placeholder="1:23:45"
                keyboardType="numbers-and-punctuation"
              />
            </View>
            <View style={[styles.block, styles.flex]}>
              <Text variant="bodyMedium">인물</Text>
              <Field
                accessibilityLabel="인물"
                value={draft.character}
                onChangeText={(character) => update({ character })}
                placeholder="누가 말했나요"
              />
            </View>
          </View>
        )}

        <View style={styles.block}>
          <Text variant="bodyMedium">메모</Text>
          <Field
            accessibilityLabel="메모"
            value={draft.memo}
            onChangeText={(memo) => update({ memo })}
            placeholder="왜 남겼는지 짧게 (선택)"
            multiline
          />
        </View>

        <View style={styles.block}>
          <Text variant="bodyMedium">카드 스타일</Text>
          <View style={styles.themes}>
            {QUOTE_THEMES.map((t) => {
              const c = quoteThemeColors[t];
              const selected = draft.theme === t;
              return (
                <Pressable
                  key={t}
                  accessibilityRole="radio"
                  accessibilityLabel={QUOTE_THEME_LABEL[t]}
                  accessibilityState={{ selected }}
                  onPress={() => update({ theme: t })}
                  style={styles.theme}>
                  <View
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: c.background,
                        borderColor: selected ? colors.text : colors.borderStrong,
                        borderWidth: selected ? 2 : StyleSheet.hairlineWidth * 2,
                      },
                    ]}>
                    {selected ? <SymbolView name="checkmark" tintColor={c.text} size={14} /> : null}
                  </View>
                  <Text variant="small" color={selected ? 'text' : 'textSecondary'}>
                    {QUOTE_THEME_LABEL[t]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {quote ? (
          <Button
            label="카드 삭제"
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

function Field({ style, ...rest }: TextInputProps) {
  const { colors } = useTheme();
  return (
    <TextInput
      placeholderTextColor={colors.textDisabled}
      style={[styles.input, { color: colors.text, borderColor: colors.borderStrong }, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  block: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  top: { alignItems: 'flex-start' },
  flex: { flex: 1 },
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
  textInput: { minHeight: 140, fontFamily: fonts.serif, fontSize: 17, lineHeight: 28 },
  short: { width: 140 },
  themes: { flexDirection: 'row', justifyContent: 'space-between' },
  theme: { alignItems: 'center', gap: spacing.xs, minWidth: hitSize },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteButton: { alignSelf: 'center' },
  headerButton: {
    minWidth: hitSize,
    height: hitSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
