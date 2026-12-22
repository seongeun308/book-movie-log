import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { wallPhoto } from '@/domain/decor';
import { spacing } from '@/theme/tokens';

import { DecorPreview } from './DecorParts';
import { PhotoAdjust } from './PhotoAdjust';
import type { useDecorDraft } from './useDecorDraft';

/** 꾸미기 화면 위쪽 — 미리보기. 내 사진 벽지면 "위치 맞추기"로 사진 자리 맞추기와 오감 */
export function DecorStage({
  draft: m,
  width,
}: {
  draft: ReturnType<typeof useDecorDraft>;
  width: number;
}) {
  const photo = wallPhoto(m.draft[m.tab]);
  if (photo && m.adjusting) {
    return (
      <PhotoAdjust
        photo={photo}
        pos={m.draft[m.tab].photoPos}
        width={width}
        onChange={m.adjustPhoto}
        onDone={() => m.setAdjusting(false)}
      />
    );
  }
  return (
    <View>
      <DecorPreview tab={m.tab} decor={m.draft} samples={m.samples} width={width} />
      {photo ? (
        <Button
          label="위치 맞추기"
          variant="secondary"
          onPress={() => m.setAdjusting(true)}
          style={styles.adjust}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  adjust: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
  },
});
