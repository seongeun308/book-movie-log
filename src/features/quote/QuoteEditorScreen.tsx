import { router, Stack, useLocalSearchParams } from 'expo-router';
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
import { KeyboardAvoidAndroid } from '@/components/KeyboardAvoidAndroid';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { QUOTE_THEME_LABEL, QUOTE_THEMES, type QuoteItem } from '@/domain/quote';
import { latestRound } from '@/domain/status';
import { openExport } from '@/features/export/openExport';
import { useAndroidBack } from '@/lib/useAndroidBack';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useWorkQuotes } from '@/queries/reviews';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

import { useQuoteEditor } from './useQuoteEditor';

export type QuoteEditorParams = { workId: string; recordId?: string; quoteId?: string };

/**
 * 13 문장 카드 직접 입력 · 고치기 (사진에서 고르기는 quote/scan — QuoteScanScreen).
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
  const { records } = detail;
  const {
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
  } = useQuoteEditor({ detail, quote, initialRecordId, onClose: () => router.back() });
  useAndroidBack(dirty, cancel);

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
      <KeyboardAvoidAndroid>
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
                type === 'movie'
                  ? '마음에 남은 대사를 적어 보세요'
                  : '마음에 남은 문장을 적어 보세요'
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
                      {selected ? (
                        <SymbolView name="checkmark" tintColor={c.text} size={14} />
                      ) : null}
                    </View>
                    <Text variant="small" color={selected ? 'text' : 'textSecondary'}>
                      {QUOTE_THEME_LABEL[t]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {quote && !dirty ? (
            <Button
              label="이미지로 내보내기"
              variant="secondary"
              onPress={() => openExport(quote.workId, 'quote', { quoteId: quote.id })}
            />
          ) : null}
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
      </KeyboardAvoidAndroid>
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
    borderRadius: radius.pill,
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
