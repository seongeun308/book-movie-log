import { Platform, StyleSheet } from 'react-native';

import { Button } from '@/components/Button';
import { normalizeNickname } from '@/domain/my';
import { Alert } from '@/lib/alert';
import { showSaveError } from '@/lib/saveError';
import { useUpdateNickname } from '@/queries/profile';
import { spacing } from '@/theme/tokens';

/** 프로필 수정 = 닉네임 (iOS 입력 알림). Android·웹은 Phase 2 */
export function EditNicknameButton({ current }: { current: string | null }) {
  const update = useUpdateNickname();
  const save = (value: string | null) =>
    update.mutate(value, { onError: (e) => showSaveError(e, { retry: () => save(value) }) });

  const edit = () => {
    // Alert.prompt 는 iOS 와 웹(lib/alert.web)만 지원
    if (Platform.OS === 'android') {
      Alert.alert('프로필 수정', '준비 중이에요.');
      return;
    }
    Alert.prompt(
      '닉네임',
      '비워 두면 닉네임 없이 보여요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '저장',
          onPress: (text?: string) => {
            const result = normalizeNickname(text ?? '');
            if (!result.ok) Alert.alert('저장할 수 없어요', result.error);
            else if (result.value !== current) save(result.value);
          },
        },
      ],
      'plain-text',
      current ?? '',
    );
  };

  return (
    <Button
      label="프로필 수정"
      variant="secondary"
      loading={update.isPending}
      onPress={edit}
      style={styles.edit}
    />
  );
}

const styles = StyleSheet.create({
  edit: { paddingHorizontal: spacing.md },
});
