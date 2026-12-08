import { useRef, useState } from 'react';
import { PixelRatio, StyleSheet, useWindowDimensions, View, type HostInstance } from 'react-native';

import { Button } from '@/components/Button';
import { Text } from '@/components/Text';
import { recapFileName, type YearRecap } from '@/domain/recap';
import { Alert } from '@/lib/alert';
import { captureCard, copyImage, saveImage, shareImage } from '@/lib/captureImage';
import { isWeb } from '@/lib/responsive';
import { spacing } from '@/theme/tokens';

import { RECAP_CARD_PIXELS, RecapCard } from './RecapCard';

/**
 * 리캡 마지막 장 — 공유 이미지 미리보기 + 저장 · 공유 (14 내보내기와 같은 캡처 도구).
 * 앱: 화면 밖에 실제 크기로 한 장 더 그려서 찍음 → 사진에 저장 / 공유 시트.
 * 웹: 미리보기를 1080px 로 키워 찍음 → PNG 저장 / 클립보드 복사.
 */
export function RecapShare({
  recap,
  watermark,
  today,
}: {
  recap: YearRecap;
  watermark: boolean;
  today: string;
}) {
  const { width: windowWidth } = useWindowDimensions();
  const preview = useRef<HostInstance>(null);
  const full = useRef<HostInstance>(null);
  const [busy, setBusy] = useState<'save' | 'share' | 'copy' | null>(null);
  const [copied, setCopied] = useState(false);
  const previewWidth = Math.min(isWeb ? 360 : windowWidth - spacing.lg * 2 - spacing.xl * 2, 360);
  const target = isWeb ? preview : full;

  const run = async (kind: 'save' | 'share', fn: () => Promise<boolean | void>) => {
    if (busy) return;
    setBusy(kind);
    try {
      await fn();
    } catch {
      Alert.alert('이미지를 만들지 못했어요', '잠시 후 다시 시도해 주세요.');
    } finally {
      setBusy(null);
    }
  };

  const save = () =>
    run('save', async () => {
      const ok = await saveImage(
        await captureCard(target, RECAP_CARD_PIXELS),
        recapFileName(recap.year, today),
      );
      if (!isWeb) {
        if (ok) Alert.alert('사진에 저장했어요');
        else Alert.alert('사진 앱 접근이 꺼져 있어요', '설정에서 사진 추가를 허용해 주세요.');
      }
    });

  const share = () =>
    run('share', async () => shareImage(await captureCard(target, RECAP_CARD_PIXELS)));

  const copy = async () => {
    if (busy) return;
    setBusy('copy');
    try {
      // Safari: 누른 이벤트 안에서 클립보드 쓰기를 시작해야 해서 찍기 Promise 를 그대로 넘김
      const ok = await copyImage(captureCard(target, RECAP_CARD_PIXELS));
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

  return (
    <View style={styles.root}>
      <View style={styles.preview}>
        <RecapCard ref={preview} recap={recap} width={previewWidth} watermark={watermark} />
      </View>
      <Text variant="caption" color="textSecondary" style={styles.center}>
        포스터 · 표지 대신 대표색으로 만들어요. 워터마크는 설정에서 바꿔요.
      </Text>
      <View style={styles.buttons}>
        {isWeb ? (
          <>
            <Button
              label={copied ? '복사했어요' : '클립보드에 복사'}
              variant="secondary"
              loading={busy === 'copy'}
              disabled={!!busy}
              onPress={copy}
            />
            <Button label="PNG 저장" loading={busy === 'save'} disabled={!!busy} onPress={save} />
          </>
        ) : (
          <>
            <Button
              label="사진에 저장"
              variant="secondary"
              loading={busy === 'save'}
              disabled={!!busy}
              onPress={save}
              style={styles.flex}
            />
            <Button
              label="공유"
              loading={busy === 'share'}
              disabled={!!busy}
              onPress={share}
              style={styles.flex}
            />
          </>
        )}
      </View>
      {isWeb ? null : (
        <View pointerEvents="none" style={styles.offscreen} accessibilityElementsHidden>
          <RecapCard
            ref={full}
            recap={recap}
            width={RECAP_CARD_PIXELS.width / PixelRatio.get()}
            watermark={watermark}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  preview: { alignItems: 'center' },
  center: { textAlign: 'center' },
  buttons: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  flex: { flex: 1 },
  offscreen: { position: 'absolute', left: -10000, top: 0 },
});
