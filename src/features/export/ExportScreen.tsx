import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  PixelRatio,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type HostInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { exportFileName, exportPixelSize, fitPreview } from '@/domain/exportCard';
import { Alert } from '@/lib/alert';
import { captureCard, saveImage, shareImage } from '@/lib/captureImage';
import { today } from '@/lib/date';
import { useOnceNotice } from '@/queries/notices';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useWorkQuotes, useWorkReviews } from '@/queries/reviews';
import type { QuoteItem } from '@/domain/quote';
import type { ReviewItem } from '@/domain/review';
import { useTheme } from '@/theme/ThemeProvider';
import { hitSize, spacing } from '@/theme/tokens';

import { ExportCard } from './ExportCard';
import { CopyrightNotice, ExportOptions } from './ExportOptions';
import { useExportModel, type ExportParams } from './useExportModel';

/**
 * 14 내보내기 (iOS · Android) — 위 미리보기 · 아래 옵션 · 하단 "사진에 저장 / 공유".
 * 공유 시트에서 인스타그램 스토리 · 메시지 등으로 바로 보냄.
 */
export function ExportScreen() {
  const params = useLocalSearchParams<ExportParams>();
  const { colors } = useTheme();
  const detail = useWorkDetail(params.workId);
  const reviews = useWorkReviews(params.workId);
  const quotes = useWorkQuotes(params.workId);

  const header = (
    <Stack.Screen
      options={{
        title: '이미지로 내보내기',
        headerLeft: () => (
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.back()}
            style={styles.headerButton}>
            <Text variant="bodyMedium">닫기</Text>
          </Pressable>
        ),
      }}
    />
  );

  if (detail.isPending || reviews.isPending || quotes.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {header}
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  if (!detail.data || !reviews.data || !quotes.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        {header}
        <Text color="textSecondary">
          {(detail.error ?? reviews.error ?? quotes.error)?.message ?? '불러오지 못했어요.'}
        </Text>
        <Button
          label="다시 시도"
          variant="secondary"
          onPress={() => {
            void detail.refetch();
            void reviews.refetch();
            void quotes.refetch();
          }}
        />
      </View>
    );
  }
  return (
    <>
      {header}
      <ExportNative
        data={detail.data}
        reviews={reviews.data}
        quotes={quotes.data}
        params={params}
      />
    </>
  );
}

function ExportNative({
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
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const m = useExportModel(data, reviews, quotes, params);
  const notice = useOnceNotice('export-copyright');
  const captureTarget = useRef<HostInstance>(null);
  const [busy, setBusy] = useState<'save' | 'share' | null>(null);

  if (!m.content || !m.kind) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text color="textSecondary">내보낼 기록이 아직 없어요.</Text>
      </View>
    );
  }

  const preview = fitPreview(m.ratio, window.width - spacing.lg * 2, window.height * 0.46);
  const pixels = exportPixelSize(m.ratio);
  const card = {
    content: m.content,
    background: m.background,
    ratio: m.ratio,
    watermark: m.watermark,
  };

  const run = async (action: 'save' | 'share') => {
    if (busy) return;
    setBusy(action);
    try {
      const image = await captureCard(captureTarget, pixels);
      if (action === 'share') {
        await shareImage(image);
        return;
      }
      const saved = await saveImage(image, exportFileName(m.kind!, today()));
      if (saved) Alert.alert('사진에 저장했어요');
      else
        Alert.alert(
          '사진에 저장하지 못했어요',
          Platform.OS === 'android'
            ? '설정 > 앱 > Book Movie Log > 권한에서 사진·저장공간을 허용해 주세요.'
            : '설정 > 개인정보 보호 > 사진에서 사진 추가를 허용해 주세요.',
        );
    } catch {
      Alert.alert('이미지를 만들지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: colors.background }]}>
      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
        <View style={[styles.preview, { height: preview.height }]}>
          <View style={styles.shadow}>
            <ExportCard {...card} width={preview.width} />
          </View>
        </View>
        {notice.visible ? <CopyrightNotice onDismiss={notice.dismiss} /> : null}
        <ExportOptions model={m} />
      </ScrollView>

      <View
        style={[
          styles.bar,
          {
            paddingBottom: Math.max(insets.bottom, spacing.md),
            borderTopColor: colors.border,
            backgroundColor: colors.background,
          },
        ]}>
        <Button
          label="사진에 저장"
          variant="secondary"
          loading={busy === 'save'}
          disabled={!!busy}
          onPress={() => run('save')}
          style={styles.flex}
        />
        <Button
          label="공유"
          loading={busy === 'share'}
          disabled={!!busy}
          onPress={() => run('share')}
          style={styles.flex}
        />
      </View>

      {/* 저장용 — 화면 밖에 1080px(= 1080 / 화면 배율 포인트)로 그려 두고 이것을 찍음 */}
      <View pointerEvents="none" style={styles.offscreen} accessibilityElementsHidden>
        <ExportCard {...card} ref={captureTarget} width={pixels.width / PixelRatio.get()} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  content: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  preview: { alignItems: 'center', justifyContent: 'center' },
  shadow: {
    borderRadius: 4,
    overflow: 'hidden',
    boxShadow: '0 6px 20px rgba(0,0,0,0.18)',
  },
  bar: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
  headerButton: {
    minWidth: hitSize,
    height: hitSize,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
