import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { latestRound } from '@/domain/status';
import { useAndroidBack } from '@/lib/useAndroidBack';
import { ocrAvailability } from '@/queries/ocr';
import { useWorkDetail, type WorkDetail } from '@/queries/records';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, hitSize, radius, spacing } from '@/theme/tokens';

import { OcrLineSelector } from './OcrLineSelector';
import { useQuoteEditor } from './useQuoteEditor';
import {
  goManualQuote,
  SCAN_STEPS,
  useQuoteScan,
  type QuoteScan,
  type ScanStep,
} from './useQuoteScan';

type Params = { workId: string; recordId?: string };

/**
 * 13 문장 발췌 (iOS) — 촬영(수평 가이드 · 앨범) → 인식된 줄을 끌어 고르기 → 아래 시트에서 다듬고 저장.
 * 글자 인식은 기기 안 Vision · ML Kit(로컬 모듈 text-recognition) — 사진은 기기 밖으로 나가지 않음.
 * 우측 상단 "직접 입력"은 언제든 13 직접 입력(quote/new)으로.
 */
export function QuoteScanScreen() {
  const { workId, recordId } = useLocalSearchParams<Params>();
  const { colors } = useTheme();
  const detail = useWorkDetail(workId);

  if (detail.isPending) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  if (!detail.data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text color="textSecondary">{detail.error?.message ?? '작품을 찾을 수 없어요.'}</Text>
        <Button label="닫기" variant="secondary" onPress={() => router.back()} />
      </View>
    );
  }
  const initialRecordId =
    detail.data.records.find((r) => r.id === recordId)?.id ??
    latestRound(detail.data.records)?.id ??
    null;
  if (ocrAvailability() === 'unsupported') {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Stack.Screen options={{ title: '문장 발췌' }} />
        <Text variant="heading">이 기기에서는 글자 인식을 쓸 수 없어요</Text>
        <Text color="textSecondary" style={styles.centerText}>
          문장을 직접 적어 남길 수 있어요.
        </Text>
        <Button label="직접 입력" onPress={() => goManualQuote(workId, initialRecordId)} />
        <Button label="닫기" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }
  return <Scanner detail={detail.data} initialRecordId={initialRecordId} />;
}

function Scanner({
  detail,
  initialRecordId,
}: {
  detail: WorkDetail;
  initialRecordId: string | null;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const scan = useQuoteScan({
    onSelect: (text, page) =>
      ed.update({ text, ...(page !== null && !ed.draft.page ? { page: String(page) } : {}) }),
  });
  const ed = useQuoteEditor({
    detail,
    quote: undefined,
    initialRecordId,
    onClose: () => router.back(),
    dirtyFromStart: !!scan.photo,
  });
  // iOS 는 gestureEnabled: false — Android 뒤로 가기도 취소(확인)로
  useAndroidBack(true, ed.cancel);
  const workId = detail.work.id;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen
        options={{
          title: '문장 발췌',
          gestureEnabled: false,
          headerLeft: () => <HeaderButton label="취소" onPress={ed.cancel} />,
          headerRight: () => (
            <HeaderButton label="직접 입력" onPress={() => goManualQuote(workId, ed.recordId)} />
          ),
        }}
      />
      <StepBar step={scan.step} />
      {scan.step === 'capture' ? (
        <Capture scan={scan} bottom={insets.bottom} />
      ) : (
        <KeyboardAvoidingView behavior="padding" style={styles.flex} keyboardVerticalOffset={100}>
          <View style={[styles.photoArea, { backgroundColor: colors.surface }]}>
            {scan.photo && scan.size ? (
              <OcrLineSelector
                uri={scan.photo.uri}
                width={scan.size.width}
                height={scan.size.height}
                lines={scan.lines}
                range={scan.range}
                onRangeChange={scan.select}
              />
            ) : null}
            {scan.recognizing ? (
              <View style={styles.reading}>
                <ActivityIndicator color="#FFFFFF" />
                <Text variant="caption" style={styles.white}>
                  글자를 읽는 중…
                </Text>
              </View>
            ) : null}
          </View>
          <View
            style={[
              styles.panel,
              { backgroundColor: colors.card, paddingBottom: insets.bottom + spacing.md },
            ]}>
            <Panel scan={scan} ed={ed} onManual={() => goManualQuote(workId, ed.recordId)} />
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

type Editor = ReturnType<typeof useQuoteEditor>;

/** 아래 시트 — 상태에 따라 안내 / 다듬기 칸 */
function Panel({ scan, ed, onManual }: { scan: QuoteScan; ed: Editor; onManual: () => void }) {
  const { colors } = useTheme();
  if (scan.recognizing) {
    return (
      <Text variant="caption" color="textSecondary">
        사진에서 글자를 찾고 있어요.
      </Text>
    );
  }
  if (scan.error || (scan.recognized && !scan.lines.length)) {
    return (
      <View style={styles.panelBody}>
        <Text variant="bodyMedium">
          {scan.error?.message ?? '사진에서 글자를 찾지 못했어요. 밝은 곳에서 다시 찍어 보세요.'}
        </Text>
        <View style={styles.row}>
          <Button label="다시 찍기" variant="secondary" onPress={scan.reset} style={styles.flex} />
          <Button label="직접 입력" onPress={onManual} style={styles.flex} />
        </View>
      </View>
    );
  }
  if (!scan.range) {
    return (
      <View style={styles.panelBody}>
        <View style={styles.row}>
          <SymbolView name="hand.draw" tintColor={colors.textSecondary} size={18} />
          <Text variant="bodyMedium" style={styles.flex}>
            남기고 싶은 줄을 손가락으로 끌어 고르세요
          </Text>
        </View>
        <Text variant="caption" color="textSecondary">
          {scan.lines.length}줄을 찾았어요{scan.page !== null ? ` · ${scan.page}쪽` : ''}. 한 줄만
          고르려면 탭해요.
        </Text>
        <Button label="다시 찍기" variant="ghost" onPress={scan.reset} />
      </View>
    );
  }
  return (
    <View style={styles.panelBody}>
      <Field
        accessibilityLabel="고른 문장"
        value={ed.draft.text}
        onChangeText={(text) => ed.update({ text })}
        multiline
        textAlignVertical="top"
        style={styles.textInput}
      />
      <View style={styles.row}>
        <Text variant="caption" color="textSecondary">
          쪽
        </Text>
        <Field
          accessibilityLabel="페이지"
          value={ed.draft.page}
          onChangeText={(page) => ed.update({ page: page.replace(/\D/g, '') })}
          placeholder="123"
          keyboardType="number-pad"
          style={styles.pageInput}
        />
        <Field
          accessibilityLabel="메모"
          value={ed.draft.memo}
          onChangeText={(memo) => ed.update({ memo })}
          placeholder="메모 (선택)"
          style={styles.flex}
        />
      </View>
      <Button label="문장 카드로 저장" onPress={ed.submit} loading={ed.save.isPending} fullWidth />
    </View>
  );
}

/** 촬영 — 수평 가이드 · 셔터 · 앨범. 카메라가 없으면(시뮬레이터 · 권한 거부) 앨범만 */
function Capture({ scan, bottom }: { scan: QuoteScan; bottom: number }) {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  const shoot = async () => {
    if (!camera.current || busy) return;
    setBusy(true);
    try {
      const pic = await camera.current.takePictureAsync({ quality: 0.9 });
      if (pic) scan.start({ uri: pic.uri, width: pic.width, height: pic.height });
    } catch {
      // 시뮬레이터 등 카메라가 없으면 앨범으로
    } finally {
      setBusy(false);
    }
  };

  const granted = !!permission?.granted;
  return (
    <View style={styles.camera}>
      {granted ? (
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          onCameraReady={() => setReady(true)}
        />
      ) : null}
      {granted ? (
        <View style={styles.guide} pointerEvents="none">
          {[0.25, 0.5, 0.75].map((p) => (
            <View
              key={p}
              style={[styles.guideLine, { top: `${p * 100}%` }, p === 0.5 && styles.guideCenter]}
            />
          ))}
          <View style={styles.tip}>
            <Text variant="caption" style={styles.white}>
              글줄을 가로선에 맞추고, 그림자가 지지 않게 찍어 주세요
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.center}>
          <Text variant="heading" style={styles.white}>
            페이지를 찍거나 앨범에서 골라요
          </Text>
          {permission && !permission.granted ? (
            permission.canAskAgain ? (
              <Button label="카메라 허용" onPress={requestPermission} />
            ) : (
              <Button
                label="설정에서 카메라 허용"
                variant="secondary"
                onPress={() => Linking.openSettings()}
              />
            )
          ) : null}
        </View>
      )}
      <View style={[styles.controls, { paddingBottom: bottom + spacing.lg }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="앨범에서 불러오기"
          onPress={scan.pickFromLibrary}
          style={styles.side}>
          <SymbolView name="photo.on.rectangle" tintColor="#FFFFFF" size={26} />
          <Text variant="small" style={styles.white}>
            앨범
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="찍기"
          disabled={!granted || !ready || busy}
          onPress={shoot}
          style={[styles.shutter, (!granted || !ready) && styles.disabled]}>
          <View style={styles.shutterInner} />
        </Pressable>
        <View style={styles.side} />
      </View>
    </View>
  );
}

function StepBar({ step }: { step: ScanStep }) {
  const { colors } = useTheme();
  const current = SCAN_STEPS.findIndex((s) => s.key === step);
  return (
    <View style={[styles.steps, { borderBottomColor: colors.border }]}>
      {SCAN_STEPS.map((s, i) => (
        <View key={s.key} style={styles.stepItem}>
          {i > 0 ? (
            <SymbolView name="chevron.right" tintColor={colors.textDisabled} size={10} />
          ) : null}
          <Text
            variant="caption"
            color={i === current ? 'text' : i < current ? 'textSecondary' : 'textDisabled'}
            style={i === current ? styles.stepCurrent : undefined}>
            {i < current ? `${s.label} ✓` : s.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={styles.headerButton}>
      <Text variant="bodyMedium">{label}</Text>
    </Pressable>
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
  root: { flex: 1 },
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
  },
  centerText: { textAlign: 'center' },
  white: { color: '#FFFFFF' },
  steps: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepCurrent: { fontFamily: fonts.sansBold },
  camera: { flex: 1, backgroundColor: '#000000' },
  guide: { ...StyleSheet.absoluteFill },
  guideLine: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  guideCenter: { height: 1.5, backgroundColor: 'rgba(255, 214, 10, 0.9)' },
  tip: {
    position: 'absolute',
    top: spacing.lg,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  controls: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: spacing.lg,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  side: { width: 64, alignItems: 'center', gap: 2 },
  shutter: {
    width: 72,
    height: 72,
    borderRadius: radius.pill,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: { width: 56, height: 56, borderRadius: radius.pill, backgroundColor: '#FFFFFF' },
  disabled: { opacity: 0.4 },
  photoArea: { flex: 1 },
  reading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  panel: {
    padding: spacing.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    marginTop: -radius.sheet,
  },
  panelBody: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  input: {
    minHeight: hitSize,
    borderWidth: StyleSheet.hairlineWidth * 2,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: fonts.sans,
    fontSize: 16,
  },
  textInput: {
    maxHeight: 140,
    minHeight: 88,
    fontFamily: fonts.serif,
    fontSize: 16,
    lineHeight: 26,
  },
  pageInput: { width: 76, textAlign: 'center' },
  headerButton: {
    minWidth: hitSize,
    height: hitSize,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
