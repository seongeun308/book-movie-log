import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { SymbolView } from '@/components/Symbol';
import { Text } from '@/components/Text';
import { BARCODE_REJECT_MESSAGE, barcodeRejectReason, isbnFromBarcode } from '@/domain/barcode';
import { isWeb } from '@/lib/responsive';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, spacing } from '@/theme/tokens';

/** 같은 잘못된 바코드 안내를 너무 자주 바꾸지 않게 */
const REJECT_HOLD_MS = 2500;

/**
 * 03 검색 → 바코드로 찾기. 책 뒷면 ISBN(EAN-13)을 읽으면 검색으로 돌아가 그 판본을 바로 찾음
 * (search 가 ISBN 이면 카카오를 ISBN 으로 조회 → 기존 등록 흐름 import-work).
 */
export function BarcodeScanScreen() {
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [notice, setNotice] = useState<string | null>(null);
  const done = useRef(false);
  const lastReject = useRef<{ data: string; at: number } | null>(null);

  const onScanned = (result: BarcodeScanningResult) => {
    if (done.current) return;
    const isbn = isbnFromBarcode(result);
    if (isbn) {
      done.current = true;
      router.dismissTo({ pathname: '/search', params: { isbn } });
      return;
    }
    const now = Date.now();
    const prev = lastReject.current;
    if (prev && prev.data === result.data && now - prev.at < REJECT_HOLD_MS) return;
    lastReject.current = { data: result.data, at: now };
    setNotice(BARCODE_REJECT_MESSAGE[barcodeRejectReason(result)]);
  };

  const header = (
    <Stack.Screen
      options={{
        title: '바코드로 찾기',
        headerLeft: () => (
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.back()}>
            <Text variant="bodyMedium">닫기</Text>
          </Pressable>
        ),
      }}
    />
  );

  if (isWeb) {
    return (
      <Centered>
        {header}
        <Text color="textSecondary" style={styles.centerText}>
          바코드 스캔은 앱에서 쓸 수 있어요.{'\n'}검색창에 ISBN(978…)을 적어도 바로 찾아요.
        </Text>
        <Button label="검색으로" variant="secondary" onPress={() => router.back()} />
      </Centered>
    );
  }
  if (!permission) return <Centered>{header}</Centered>;
  if (!permission.granted) {
    return (
      <Centered>
        {header}
        <Text variant="heading">카메라를 쓸 수 있게 해 주세요</Text>
        <Text color="textSecondary" style={styles.centerText}>
          책 뒷면 바코드를 읽으려면 카메라 접근이 필요해요.
        </Text>
        {permission.canAskAgain ? (
          <Button label="카메라 허용" onPress={requestPermission} />
        ) : (
          <Button label="설정 열기" onPress={() => Linking.openSettings()} />
        )}
        <Button label="검색으로" variant="ghost" onPress={() => router.back()} />
      </Centered>
    );
  }

  return (
    <View style={styles.root}>
      {header}
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
        onBarcodeScanned={onScanned}
      />
      <View style={styles.overlay} pointerEvents="box-none">
        <View style={[styles.frame, { borderColor: '#FFFFFF' }]} />
        <View style={[styles.bubble, { marginBottom: insets.bottom + spacing.xl }]}>
          <SymbolView name="barcode.viewfinder" tintColor="#FFFFFF" size={18} />
          <Text variant="caption" style={styles.bubbleText}>
            {notice ?? '책 뒷면의 ISBN 바코드를 네모 안에 맞춰 주세요.'}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={[styles.typeInstead, { bottom: insets.bottom + spacing.xl + 64 }]}>
          <Text variant="caption" style={styles.bubbleText}>
            ISBN을 직접 적을게요
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return <View style={[styles.center, { backgroundColor: colors.background }]}>{children}</View>;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  frame: { width: '78%', aspectRatio: 2.2, borderWidth: 2, borderRadius: radius.card },
  bubble: {
    position: 'absolute',
    bottom: 0,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  bubbleText: { color: '#FFFFFF', flexShrink: 1 },
  typeInstead: { position: 'absolute', padding: spacing.sm },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xxl,
  },
  centerText: { textAlign: 'center' },
});
