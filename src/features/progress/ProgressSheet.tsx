import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/Button';
import { closeModal } from '@/components/ModalFrame';
import { Text } from '@/components/Text';
import { ModalLayout } from '@/features/record/ModalLayout';
import { SheetBody } from '@/features/record/StatusSheet';
import { spacing } from '@/theme/tokens';

import { ProgressFields } from './ProgressFields';
import { useProgressForm } from './useProgressForm';

type Params = { workId: string; recordId: string };

/** 02 진행률 탭 · 04 내 기록 → 현재 페이지 입력 (iOS 시트) */
export function ProgressSheet() {
  const { workId, recordId } = useLocalSearchParams<Params>();
  const form = useProgressForm(workId, recordId);
  if (!form.loaded) return null;
  return (
    <SheetBody caption="지금 읽고 있는 쪽" title={form.title}>
      {form.missing ? (
        <Text color="textSecondary">회차를 찾을 수 없어요.</Text>
      ) : (
        <ProgressFields form={form} onSubmit={form.save} />
      )}
      <View style={styles.actions}>
        {form.fill ? (
          <Button label="끝까지 읽었어요" variant="secondary" onPress={form.fill} fullWidth />
        ) : null}
        <Button label="저장" onPress={form.save} disabled={!form.valid} fullWidth />
        <Button label="취소" variant="ghost" onPress={closeModal} fullWidth />
      </View>
    </SheetBody>
  );
}

/** 웹 W1 · W3 → 현재 페이지 입력 (가운데 모달) */
export function ProgressModal() {
  const { workId, recordId } = useLocalSearchParams<Params>();
  const form = useProgressForm(workId, recordId);
  if (!form.loaded) return null;
  return (
    <ModalLayout
      caption="지금 읽고 있는 쪽"
      title={form.title}
      footer={
        <>
          {form.fill ? (
            <Button label="끝까지 읽었어요" variant="ghost" onPress={form.fill} />
          ) : null}
          <View style={styles.flex} />
          <Button label="취소" variant="ghost" onPress={closeModal} />
          <Button label="저장" onPress={form.save} disabled={!form.valid} />
        </>
      }>
      {form.missing ? (
        <Text color="textSecondary">회차를 찾을 수 없어요.</Text>
      ) : (
        <ProgressFields form={form} onSubmit={form.save} />
      )}
    </ModalLayout>
  );
}

const styles = StyleSheet.create({
  actions: { gap: spacing.sm },
  flex: { flex: 1 },
});
