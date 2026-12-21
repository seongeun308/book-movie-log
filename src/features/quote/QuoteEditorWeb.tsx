import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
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
import { Chip } from '@/components/Chip';
import { Cover } from '@/components/Cover';
import { closeModal } from '@/components/ModalFrame';
import { QuoteCard } from '@/components/QuoteCard';
import { SearchField } from '@/components/SearchField';
import { Segmented } from '@/components/Segmented';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { QUOTE_THEME_LABEL, QUOTE_THEMES, type QuoteItem } from '@/domain/quote';
import { matchesQuery } from '@/domain/review';
import type { SearchScope } from '@/domain/search';
import { latestRound } from '@/domain/status';
import { SCOPE_OPTIONS } from '@/features/review/scopeOptions';
import { useIsWideWeb, type WebPressState } from '@/lib/responsive';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useWorkQuotes } from '@/queries/reviews';
import { useWorkList } from '@/queries/workList';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

import type { QuoteEditorParams } from './QuoteEditorScreen';
import { useQuoteEditor } from './useQuoteEditor';

const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/**
 * 웹 문장 남기기(직접 입력) — 가운데 모달. 규칙·저장은 13 과 같음(useQuoteEditor).
 * 작품 없이 열면(W15 "문장 남기기") 먼저 내 작품에서 고름. 사진·글자 인식(W18)은 quote/scan — QuoteScanWeb.
 */
export function QuoteEditorModal() {
  const { workId, recordId, quoteId } = useLocalSearchParams<QuoteEditorParams>();
  if (!workId) return <WorkPicker />;
  return <QuoteEditorLoader workId={workId} recordId={recordId} quoteId={quoteId} />;
}

function QuoteEditorLoader({
  workId,
  recordId,
  quoteId,
}: {
  workId: string;
  recordId?: string;
  quoteId?: string;
}) {
  const detail = useWorkDetail(workId);
  const quotes = useWorkQuotes(workId);
  if (detail.isPending || quotes.isPending) {
    return (
      <Shell title="문장 카드">
        <ActivityIndicator style={styles.loading} />
      </Shell>
    );
  }
  const quote = quoteId ? quotes.data?.find((q) => q.id === quoteId) : undefined;
  if (!detail.data || (quoteId && !quote)) {
    return (
      <Shell title="문장 카드">
        <Text color="textSecondary" style={styles.message}>
          {detail.error?.message ?? quotes.error?.message ?? '카드를 찾을 수 없어요.'}
        </Text>
      </Shell>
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
  const wide = useIsWideWeb();
  const { work, records } = detail;
  const ed = useQuoteEditor({ detail, quote, initialRecordId, onClose: closeModal });
  const { draft, update, type, noun } = ed;

  // ⌘/Ctrl + Enter 로 저장 (캡처 단계 — 입력 칸 안에서도)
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
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const sorted = [...records].sort((a, b) => a.round - b.round);

  const form = (
    <View style={styles.form}>
      <Field title={noun} required>
        <Input
          accessibilityLabel={noun}
          value={draft.text}
          onChangeText={(text) => update({ text })}
          placeholder={`마음에 남은 ${type === 'movie' ? '대사를' : '문장을'} 적어 보세요`}
          multiline
          textAlignVertical="top"
          style={styles.textInput}
        />
      </Field>

      {sorted.length > 1 ? (
        <Field title="회차">
          <View style={styles.chips}>
            {sorted.map((r) => (
              <Chip
                key={r.id}
                label={`${r.round}회차`}
                selected={r.id === ed.recordId}
                onPress={() => ed.setRecordId(r.id)}
              />
            ))}
          </View>
        </Field>
      ) : null}

      {type === 'book' ? (
        <Field title="페이지">
          <Input
            accessibilityLabel="페이지"
            value={draft.page}
            onChangeText={(page) => update({ page: page.replace(/\D/g, '') })}
            placeholder="예: 123"
            inputMode="numeric"
            style={styles.short}
          />
        </Field>
      ) : (
        <View style={styles.row}>
          <Field title="장면 시간" flex>
            <Input
              accessibilityLabel="장면 시간"
              value={draft.timecode}
              onChangeText={(timecode) => update({ timecode: timecode.replace(/[^\d:]/g, '') })}
              placeholder="1:23:45"
            />
          </Field>
          <Field title="인물" flex>
            <Input
              accessibilityLabel="인물"
              value={draft.character}
              onChangeText={(character) => update({ character })}
              placeholder="누가 말했나요"
            />
          </Field>
        </View>
      )}

      <Field title="메모">
        <Input
          accessibilityLabel="메모"
          value={draft.memo}
          onChangeText={(memo) => update({ memo })}
          placeholder="왜 남겼는지 짧게 (선택)"
          multiline
          style={styles.memo}
        />
      </Field>

      <Field title="카드 스타일">
        <View accessibilityRole="radiogroup" style={styles.themes}>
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
                style={({ hovered }: WebPressState) => [
                  styles.theme,
                  { opacity: hovered && !selected ? 0.8 : 1 },
                ]}>
                <View
                  style={[
                    styles.swatch,
                    {
                      backgroundColor: c.background,
                      borderColor: selected ? colors.text : colors.borderStrong,
                      borderWidth: selected ? 2 : 1,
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
      </Field>
    </View>
  );

  const preview = (
    <View style={[styles.preview, wide && styles.previewWide]}>
      <Text variant="caption" color="textSecondary">
        미리보기
      </Text>
      <QuoteCard
        text={draft.text.trim() || `${type === 'movie' ? '대사가' : '문장이'} 여기에 보여요`}
        theme={draft.theme}
        memo={draft.memo.trim() || null}
        footer={ed.previewFooter}
      />
    </View>
  );

  return (
    <Shell
      title={ed.isNew ? `${noun} 남기기` : `${noun} 고치기`}
      caption={`${work.title}${ed.round ? ` · ${ed.round}회차` : ''}`}
      cover={
        <Cover
          uri={work.coverUrl}
          title={work.title}
          type={work.type}
          width={40}
          fallbackColor={work.palette?.[0]}
        />
      }
      onClose={ed.cancel}
      footer={
        <>
          {quote ? (
            <Button
              label="카드 삭제"
              variant="ghost"
              onPress={ed.confirmDelete}
              loading={ed.remove.isPending}
            />
          ) : null}
          {quote && !ed.dirty ? (
            <Button
              label="이미지로 저장"
              variant="ghost"
              onPress={() => {
                // 모달 위에 모달을 겹치지 않고 바꿔 띄움
                router.replace({
                  pathname: '/export',
                  params: { workId: quote.workId, kind: 'quote', quoteId: quote.id },
                });
              }}
            />
          ) : null}
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            {isMac ? '⌘' : 'Ctrl'} + Enter 로 저장
          </Text>
          <Button label="취소" variant="ghost" onPress={ed.cancel} />
          <Button
            label={ed.isNew ? '문장 카드 저장' : '저장'}
            onPress={ed.submit}
            loading={ed.save.isPending}
          />
        </>
      }>
      <View style={[styles.columns, wide && styles.columnsWide]}>
        {form}
        {preview}
      </View>
    </Shell>
  );
}

/** 모달 안쪽 틀 — 머리(표지·작품·제목 + 닫기) · 스크롤 본문 · 아래 버튼 줄 */
function Shell({
  title,
  caption,
  cover,
  onClose = closeModal,
  footer,
  children,
}: {
  title: string;
  caption?: string;
  cover?: ReactNode;
  onClose?: () => void;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      <Stack.Screen options={{ title }} />
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        {cover}
        <View style={styles.flex}>
          {caption ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
          <Text variant="heading">{title}</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={onClose}
          style={({ hovered }: WebPressState) => [
            styles.close,
            { backgroundColor: hovered ? colors.surface : 'transparent' },
          ]}>
          <SymbolView name="xmark" tintColor={colors.textSecondary} size={18} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
      ) : null}
    </View>
  );
}

/** 작품 없이 열었을 때 — 내 작품에서 고르기 (제목 검색 · 전체/영화/책) */
function WorkPicker() {
  const { colors } = useTheme();
  const list = useWorkList();
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const items = (list.data ?? [])
    .filter(
      (w) =>
        (scope === 'all' || w.type === scope) &&
        matchesQuery([w.title, w.originalTitle, ...w.creators], query),
    )
    .sort((a, b) => ((a.statusDate ?? '') < (b.statusDate ?? '') ? 1 : -1))
    .slice(0, 50);

  return (
    <Shell title="어느 작품의 문장인가요?" caption="문장 남기기">
      <View style={styles.pickerTools}>
        <SearchField value={query} onChangeText={setQuery} placeholder="내 작품 제목 검색" />
        <View style={styles.scope}>
          <Segmented options={SCOPE_OPTIONS} value={scope} onChange={setScope} />
        </View>
      </View>
      {list.isPending ? (
        <ActivityIndicator style={styles.loading} />
      ) : items.length ? (
        <View style={styles.pickerList}>
          {items.map((w) => (
            <Pressable
              key={w.workId}
              accessibilityRole="button"
              onPress={() => router.setParams({ workId: w.workId, recordId: w.latestRecordId })}
              style={({ hovered }: WebPressState) => [
                styles.pickerRow,
                { backgroundColor: hovered ? colors.surface : 'transparent' },
              ]}>
              <Cover
                uri={w.coverUrl}
                cacheKey={w.coverCacheKey}
                title={w.title}
                type={w.type}
                width={36}
                fallbackColor={w.palette?.[0]}
              />
              <View style={styles.flex}>
                <Text variant="bodyMedium" numberOfLines={1}>
                  {w.title}
                </Text>
                <Text variant="small" color="textSecondary" numberOfLines={1}>
                  {w.type === 'movie' ? '영화' : '책'}
                  {w.creators.length ? ` · ${w.creators.join(', ')}` : ''}
                  {w.quoteCount ? ` · 카드 ${w.quoteCount}장` : ''}
                </Text>
              </View>
              <SymbolView name="chevron.right" tintColor={colors.textSecondary} size={12} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Text color="textSecondary" style={styles.message}>
          {query.trim()
            ? '찾는 작품이 없어요. 먼저 기록을 추가해 주세요.'
            : '아직 기록한 작품이 없어요.'}
        </Text>
      )}
    </Shell>
  );
}

function Field({
  title,
  required,
  flex,
  children,
}: {
  title: string;
  required?: boolean;
  flex?: boolean;
  children: ReactNode;
}) {
  return (
    <View style={[styles.field, flex && styles.flex]}>
      <Text variant="bodyMedium">
        {title}
        {required ? (
          <Text variant="bodyMedium" color="danger">
            {' '}
            *
          </Text>
        ) : null}
      </Text>
      {children}
    </View>
  );
}

function Input({ style, ...rest }: TextInputProps) {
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
  root: { maxHeight: '100%', flexShrink: 1 },
  flex: { flex: 1 },
  loading: { marginVertical: spacing.xxl },
  message: { textAlign: 'center', marginVertical: spacing.xl },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  close: {
    width: hitSize - 8,
    height: hitSize - 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flexShrink: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  columns: { gap: spacing.xl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  form: { flex: 1, minWidth: 0, gap: spacing.lg },
  preview: { gap: spacing.sm },
  previewWide: { width: 300 },
  field: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontFamily: fonts.sans,
    fontSize: 16,
    lineHeight: 22,
  },
  textInput: { minHeight: 160, fontFamily: fonts.serif, fontSize: 18, lineHeight: 30 },
  memo: { minHeight: 64 },
  short: { width: 160 },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  theme: { alignItems: 'center', gap: spacing.xs, minWidth: hitSize },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerTools: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, alignItems: 'center' },
  scope: { width: 200 },
  pickerList: { gap: spacing.xxs },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    borderRadius: radius.button,
  },
});
