import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';

import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { PageContainer } from '@/components/PageContainer';
import { QuoteCard } from '@/components/QuoteCard';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { QUOTE_THEME_LABEL, QUOTE_THEMES } from '@/domain/quote';
import { latestRound } from '@/domain/status';
import { useIsWideWeb, type WebPressState } from '@/lib/responsive';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { quoteThemeColors } from '@/theme/quoteThemes';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, radius, spacing } from '@/theme/tokens';

import { OcrLineSelector } from './OcrLineSelector';
import { useQuoteEditor } from './useQuoteEditor';
import { goManualQuote, SCAN_STEPS, useQuoteScan, type ScanStep } from './useQuoteScan';

type Params = { workId: string; recordId?: string };

const isMac =
  typeof navigator !== 'undefined' &&
  /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** 사진 칸 높이 — 화면에 맞춰 끌 수 있게 고정 */
const PHOTO_HEIGHT = 560;

/**
 * W18 문장 남기기 (사진) — 사진 올리기 → 문장 고르기 → 다듬고 저장.
 * 글자 인식은 브라우저 안(PaddleOCR, repositories/ocr.web.ts) — 사진은 밖으로 나가지 않음.
 * 브라우저가 지원하지 않으면 안내와 함께 "직접 입력"으로.
 */
export function QuoteScanWeb() {
  const { workId, recordId } = useLocalSearchParams<Params>();
  const { colors } = useTheme();
  const detail = useWorkDetail(workId);
  if (!detail.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {detail.isPending ? (
          <ActivityIndicator color={colors.textSecondary} />
        ) : (
          <Text color="textSecondary">{detail.error?.message ?? '작품을 찾을 수 없어요.'}</Text>
        )}
      </View>
    );
  }
  const initialRecordId =
    detail.data.records.find((r) => r.id === recordId)?.id ??
    latestRound(detail.data.records)?.id ??
    null;
  return <Page detail={detail.data} initialRecordId={initialRecordId} />;
}

function Page({ detail, initialRecordId }: { detail: WorkDetail; initialRecordId: string | null }) {
  const { colors } = useTheme();
  const wide = useIsWideWeb();
  const { work, records } = detail;
  const back = () => (router.canGoBack() ? router.back() : router.replace(`/work/${work.id}`));
  const scan = useQuoteScan({
    onSelect: (text, page) =>
      ed.update({ text, ...(page !== null && !ed.draft.page ? { page: String(page) } : {}) }),
  });
  const ed = useQuoteEditor({
    detail,
    quote: undefined,
    initialRecordId,
    onClose: back,
    dirtyFromStart: !!scan.photo,
  });
  const { draft, update } = ed;
  const manual = () => goManualQuote(work.id, ed.recordId);

  // ⌘/Ctrl + Enter 로 저장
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

  const left = (
    <View style={[styles.left, wide && styles.leftWide]}>
      <View
        style={[
          styles.photo,
          { backgroundColor: colors.surface, borderColor: colors.border },
          !scan.photo && styles.dashed,
        ]}>
        {scan.photo && scan.size ? (
          <OcrLineSelector
            uri={scan.photo.uri}
            width={scan.size.width}
            height={scan.size.height}
            lines={scan.lines}
            range={scan.range}
            onRangeChange={scan.select}
          />
        ) : (
          <Pressable
            accessibilityRole="button"
            onPress={scan.pickFromLibrary}
            style={({ hovered }: WebPressState) => [
              styles.upload,
              { opacity: hovered ? 0.75 : 1 },
            ]}>
            <SymbolView name="photo.on.rectangle" tintColor={colors.textSecondary} size={36} />
            <Text variant="heading">책 페이지 사진 올리기</Text>
            <Text variant="caption" color="textSecondary" style={styles.centerText}>
              글줄이 가로로 반듯하고 그림자가 없을수록 잘 읽어요.{'\n'}사진은 이 브라우저 안에서만
              읽고 어디에도 보내지 않아요.
            </Text>
          </Pressable>
        )}
        {scan.recognizing ? (
          <View style={styles.reading}>
            <ActivityIndicator color="#FFFFFF" />
            <Text variant="caption" style={styles.white}>
              글자를 읽는 중…
            </Text>
            <Text variant="small" style={styles.white}>
              처음 한 번은 인식 모델을 받느라 조금 더 걸려요
            </Text>
          </View>
        ) : null}
      </View>

      {scan.error || (scan.recognized && !scan.lines.length) ? (
        <View style={[styles.notice, { backgroundColor: colors.surface }]}>
          <SymbolView
            name="exclamationmark.circle.fill"
            tintColor={colors.textSecondary}
            size={16}
          />
          <Text variant="caption" style={styles.flex}>
            {scan.error?.message ?? '사진에서 글자를 찾지 못했어요. 다른 사진을 올려 보세요.'}
          </Text>
        </View>
      ) : scan.recognized ? (
        <Text variant="caption" color="textSecondary">
          {scan.range
            ? '다른 줄을 끌면 고른 문장이 바뀌어요.'
            : `${scan.lines.length}줄을 찾았어요${scan.page !== null ? ` · ${scan.page}쪽` : ''}. 남기고 싶은 줄을 끌어서 고르세요 (한 줄은 클릭).`}
        </Text>
      ) : null}

      <View style={styles.row}>
        {scan.photo ? (
          <Button label="다른 사진" variant="secondary" onPress={scan.pickFromLibrary} />
        ) : null}
        <Button
          label="직접 입력"
          variant={scan.unavailable ? 'primary' : 'ghost'}
          onPress={manual}
        />
      </View>
    </View>
  );

  const right = (
    <View style={styles.right}>
      <Block title="고른 문장" required>
        <Input
          accessibilityLabel="고른 문장"
          value={draft.text}
          onChangeText={(text) => update({ text })}
          placeholder={
            scan.photo ? '사진에서 줄을 고르면 여기에 담겨요' : '사진을 올리고 줄을 골라요'
          }
          multiline
          textAlignVertical="top"
          style={styles.textInput}
        />
        <Text variant="small" color="textSecondary">
          인식이 틀린 글자는 여기서 바로 고쳐요.
        </Text>
      </Block>

      {sorted.length > 1 ? (
        <Block title="회차">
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
        </Block>
      ) : null}

      <View style={styles.row}>
        <Block title="쪽">
          <Input
            accessibilityLabel="페이지"
            value={draft.page}
            onChangeText={(page) => update({ page: page.replace(/\D/g, '') })}
            placeholder="123"
            inputMode="numeric"
            style={styles.page}
          />
        </Block>
        <Block title="메모" flex>
          <Input
            accessibilityLabel="메모"
            value={draft.memo}
            onChangeText={(memo) => update({ memo })}
            placeholder="왜 남겼는지 짧게 (선택)"
          />
        </Block>
      </View>

      <Block title="카드 색">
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
                style={styles.theme}>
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
      </Block>

      <Block title="미리보기">
        <QuoteCard
          text={draft.text.trim() || '문장이 여기에 보여요'}
          theme={draft.theme}
          memo={draft.memo.trim() || null}
          footer={ed.previewFooter}
        />
      </Block>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false, title: `문장 남기기 · ${work.title}` }} />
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
          <Steps step={scan.step} />
        </PageContainer>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <PageContainer style={[styles.columns, wide && styles.columnsWide]}>
          {left}
          {right}
        </PageContainer>
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <PageContainer style={styles.barInner}>
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            {work.title}
            {ed.round ? ` · ${ed.round}회차` : ''} · {isMac ? '⌘' : 'Ctrl'} + Enter 로 저장
          </Text>
          <Button label="취소" variant="ghost" onPress={ed.cancel} />
          <Button label="문장 카드 저장" onPress={ed.submit} loading={ed.save.isPending} />
        </PageContainer>
      </View>
    </View>
  );
}

function Steps({ step }: { step: ScanStep }) {
  const { colors } = useTheme();
  const current = SCAN_STEPS.findIndex((s) => s.key === step);
  // W18 이름: 사진 올리기 · 문장 고르기 · 다듬고 저장
  const labels = ['사진 올리기', '문장 고르기', '다듬고 저장'];
  return (
    <View style={styles.steps} accessibilityRole="list">
      {SCAN_STEPS.map((s, i) => (
        <View key={s.key} style={styles.step}>
          <View
            style={[
              styles.stepDot,
              {
                backgroundColor: i <= current ? colors.text : 'transparent',
                borderColor: i <= current ? colors.text : colors.borderStrong,
              },
            ]}>
            {i < current ? (
              <SymbolView name="checkmark" tintColor={colors.card} size={10} />
            ) : (
              <Text
                variant="small"
                style={{ color: i === current ? colors.card : colors.textSecondary }}>
                {i + 1}
              </Text>
            )}
          </View>
          <Text
            variant="caption"
            color={i === current ? 'text' : 'textSecondary'}
            style={i === current ? styles.bold : undefined}>
            {labels[i]}
          </Text>
        </View>
      ))}
    </View>
  );
}

function Block({
  title,
  required,
  flex,
  children,
}: {
  title: string;
  required?: boolean;
  flex?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.block, flex && styles.flex]}>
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
  root: { flex: 1 },
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  white: { color: '#FFFFFF' },
  bold: { fontFamily: fonts.sansBold },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  top: { borderBottomWidth: StyleSheet.hairlineWidth },
  topInner: { flexDirection: 'row', alignItems: 'center', minHeight: 56, gap: spacing.md },
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  steps: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stepDot: {
    width: 20,
    height: 20,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: { paddingVertical: spacing.xxl },
  columns: { gap: spacing.xxl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  left: { gap: spacing.md },
  leftWide: {
    flex: 1.2,
    minWidth: 0,
    position: 'sticky' as 'relative',
    top: spacing.xl,
  } as ViewStyle,
  right: { flex: 1, minWidth: 0, gap: spacing.xl },
  photo: {
    height: PHOTO_HEIGHT,
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: 'hidden',
  },
  dashed: { borderStyle: 'dashed', borderWidth: 2 },
  upload: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  reading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.button,
  },
  block: { gap: spacing.sm },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontFamily: fonts.sans,
    fontSize: 15,
  },
  textInput: { minHeight: 160, fontFamily: fonts.serif, fontSize: 17, lineHeight: 28 },
  page: { width: 96, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  themes: { flexDirection: 'row', gap: spacing.lg },
  theme: { alignItems: 'center', gap: spacing.xs },
  swatch: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { borderTopWidth: StyleSheet.hairlineWidth },
  barInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
  },
});
