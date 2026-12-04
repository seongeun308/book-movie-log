import { View } from 'react-native';

import { AddButton } from '@/components/AddButton';
import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';

/** 02 홈 — M7에서 채움 */
export function HomeScreen() {
  return (
    <View style={{ flex: 1 }}>
      <Screen scroll>
        <Text variant="title">홈</Text>
        <Placeholder title="지금 읽는 중 · 보는 중" milestone="M7" />
        <Placeholder title="이번 달 기록" milestone="M7" />
        <Placeholder title="오늘의 문장" milestone="M7" />
        <Placeholder title="최근 리뷰" milestone="M7" />
      </Screen>
      <AddButton />
    </View>
  );
}
