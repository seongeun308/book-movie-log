import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { ModalFrame } from '@/components/ModalFrame.web';
import { Text } from '@/components/Text';
import { spacing } from '@/theme/tokens';

/** 컴포넌트 갤러리 — 웹 가운데 모달 등장 (배경 페이드 · 카드 떠오름) */
export function ModalDemo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button label="모달 열기" variant="secondary" onPress={() => setOpen(true)} />
      {open ? (
        <ModalFrame label="모달 예시" width={420} onClose={() => setOpen(false)}>
          <View style={styles.body}>
            <Text variant="heading">상태 바꾸기</Text>
            <Text color="textSecondary">헤어질 결심 · 2022 · 박찬욱</Text>
            <Button label="닫기" onPress={() => setOpen(false)} />
          </View>
        </ModalFrame>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  body: { padding: spacing.xl, gap: spacing.md },
});
