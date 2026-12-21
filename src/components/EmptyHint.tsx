import { StyleSheet, View } from 'react-native';

import { spacing } from '@/theme/tokens';

import { Button } from './Button';
import { Text } from './Text';

type Props = {
  /** 왜 비었는지 한 줄 */
  text: string;
  /** 다음에 할 일 — 동사로 ("작품 찾기", "문장 남기기") */
  action: string;
  onAction: () => void;
};

/** 섹션 안의 작은 빈 상태 — 안내 한 줄과 다음 행동 버튼 하나. 화면 전체 빈 상태(23~25)보다 가볍게 */
export function EmptyHint({ text, action, onAction }: Props) {
  return (
    <View style={styles.wrap}>
      <Text variant="caption" color="textSecondary">
        {text}
      </Text>
      <Button label={action} variant="secondary" onPress={onAction} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-start', gap: spacing.md },
});
