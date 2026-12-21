import { Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type HostInstance,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { useTilt } from '@/components/motion/useTilt';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { exportFileName, exportPixelSize, fitPreview } from '@/domain/exportCard';
import type { QuoteItem } from '@/domain/quote';
import type { ReviewItem } from '@/domain/review';
import { Alert } from '@/lib/alert';
import { captureCard, copyImage, saveImage } from '@/lib/captureImage';
import { today } from '@/lib/date';
import type { WebPressState } from '@/lib/responsive';
import { useOnceNotice } from '@/queries/notices';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useWorkQuotes, useWorkReviews } from '@/queries/reviews';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, radius, spacing } from '@/theme/tokens';

import { ExportCard } from './ExportCard';
import { CopyrightNotice, ExportOptions } from './ExportOptions';
import { useExportModel, type ExportParams } from './useExportModel';

/** 모달 폭 (SCREENS W19) — 좁은 창에서는 미리보기 · 옵션을 위아래로 */
export const EXPORT_MODAL_WIDTH = 880;
const PREVIEW_BOX = { width: 400, height: 520 };
const NARROW = 760;

/**
 * W19 이미지로 내보내기 (웹 모달) — 왼쪽 미리보기, 오른쪽 옵션 → 클립보드에 복사 · PNG 저장.
 * 미리보기 카드를 그대로 1080px 로 찍음(html-to-image, 글자는 벡터라 키워도 선명).
 */
export function ExportModal() {
  const params = useLocalSearchParams<ExportParams>();
  const detail = useWorkDetail(params.workId);
  const reviews = useWorkReviews(params.workId);
  const quotes = useWorkQuotes(params.workId);

  if (detail.isPending || reviews.isPending || quotes.isPending) {
    return (
      <Shell>
        <ActivityIndicator style={styles.message} />
      </Shell>
    );
  }
  if (!detail.data || !reviews.data || !quotes.data) {
    return (
      <Shell>
        <Text color="textSecondary" style={styles.message}>
          {(detail.error ?? reviews.error ?? quotes.error)?.message ?? '불러오지 못했어요.'}
        </Text>
      </Shell>
    );
  }
  return (
    <ExportBody data={detail.data} reviews={reviews.data} quotes={quotes.data} params={params} />
  );
}

function ExportBody({
  data,
  reviews,
  quotes,
  params,
}: {
  data: WorkDetail;
  reviews: ReviewItem[];
  quotes: QuoteItem[];
  params: ExportParams;
}) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const m = useExportModel(data, reviews, quotes, params);
  const notice = useOnceNotice('export-copyright');
  const target = useRef<HostInstance>(null);
  const [busy, setBusy] = useState<'copy' | 'save' | null>(null);
  const [copied, setCopied] = useState(false);
  const tilt = useTilt();

  if (!m.content || !m.kind) {
    return (
      <Shell caption={data.work.title}>
        <Text color="textSecondary" style={styles.message}>
          내보낼 기록이 아직 없어요.
        </Text>
      </Shell>
    );
  }

  const narrow = window.width < NARROW;
  // 창이 낮으면 미리보기도 낮춰 모달 안에서 한눈에 (머리·버튼 줄·여백 ≈ 240px)
  const box = narrow
    ? { width: Math.min(PREVIEW_BOX.width, window.width - spacing.xl * 4), height: 420 }
    : {
        width: PREVIEW_BOX.width,
        height: Math.max(320, Math.min(PREVIEW_BOX.height, window.height - 240)),
      };
  const preview = fitPreview(m.ratio, box.width, box.height);
  const pixels = exportPixelSize(m.ratio);

  const copy = async () => {
    if (busy) return;
    setBusy('copy');
    try {
      // Safari: 누른 이벤트 안에서 클립보드 쓰기를 시작해야 해서 찍기 Promise 를 그대로 넘김
      const ok = await copyImage(captureCard(target, pixels));
      if (!ok) {
        Alert.alert('클립보드에 복사할 수 없어요', '이 브라우저에서는 PNG 저장을 써 주세요.');
        return;
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      Alert.alert('복사하지 못했어요', '잠시 후 다시 시도하거나 PNG 저장을 써 주세요.');
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (busy) return;
    setBusy('save');
    try {
      await saveImage(await captureCard(target, pixels), exportFileName(m.kind!, today()));
    } catch {
      Alert.alert('이미지를 만들지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Shell
      caption={data.work.title}
      footer={
        <>
          <Text variant="caption" color="textSecondary" style={styles.flex}>
            {pixels.width} × {pixels.height} PNG
          </Text>
          <Button
            label={copied ? '복사했어요' : '클립보드에 복사'}
            variant="secondary"
            loading={busy === 'copy'}
            disabled={!!busy}
            onPress={copy}
          />
          <Button label="PNG 저장" loading={busy === 'save'} disabled={!!busy} onPress={save} />
        </>
      }>
      <View style={[styles.columns, !narrow && styles.columnsWide]}>
        {/* 마우스가 미리보기 영역 위에 있으면 카드가 아주 살짝 기움. 찍는 건 카드 자신이라 PNG 엔 영향 없음 */}
        <View
          {...tilt.handlers}
          style={[
            styles.previewBox,
            {
              width: narrow ? '100%' : box.width,
              height: box.height,
              backgroundColor: colors.surface,
            },
          ]}>
          <Animated.View style={[styles.shadow, tilt.style]}>
            <ExportCard
              ref={target}
              content={m.content}
              background={m.background}
              ratio={m.ratio}
              width={preview.width}
              watermark={m.watermark}
            />
          </Animated.View>
        </View>
        <View style={styles.options}>
          {notice.visible ? <CopyrightNotice onDismiss={notice.dismiss} /> : null}
          <ExportOptions model={m} />
        </View>
      </View>
    </Shell>
  );
}

/** 모달 안쪽 틀 — 머리(작품 · 제목 + 닫기) · 스크롤 본문 · 아래 버튼 줄 */
function Shell({
  caption,
  footer,
  children,
}: {
  caption?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: colors.card }]}>
      <Stack.Screen options={{ title: '이미지로 내보내기' }} />
      <View style={[styles.head, { borderBottomColor: colors.border }]}>
        <View style={styles.flex}>
          {caption ? (
            <Text variant="caption" color="textSecondary" numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
          <Text variant="heading">이미지로 내보내기</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="닫기"
          onPress={closeModal}
          style={({ hovered }: WebPressState) => [
            styles.close,
            { backgroundColor: hovered ? colors.surface : 'transparent' },
          ]}>
          <SymbolView name="xmark" tintColor={colors.textSecondary} size={18} />
        </Pressable>
      </View>
      <ScrollView style={styles.body} contentContainerStyle={styles.content}>
        {children}
      </ScrollView>
      {footer ? (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>{footer}</View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { maxHeight: '100%', flexShrink: 1 },
  flex: { flex: 1 },
  message: { textAlign: 'center', marginVertical: spacing.xxl },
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
  content: { padding: spacing.xl },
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
  previewBox: { borderRadius: radius.card, alignItems: 'center', justifyContent: 'center' },
  shadow: { boxShadow: '0 6px 20px rgba(0,0,0,0.18)' },
  options: { flex: 1, minWidth: 0, gap: spacing.lg },
});
