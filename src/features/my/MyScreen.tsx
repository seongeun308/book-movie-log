import { Link } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/Button';
import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { useTheme, type ThemePreference } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

/** 17 MY — 테마 전환은 18 설정 항목을 미리 노출 (M0 다크 토큰 확인용) */
export function MyScreen() {
  const { preference, setPreference } = useTheme();
  return (
    <Screen scroll>
      <Text variant="title">MY</Text>
      <Placeholder title="프로필 · 누적 기록 수" milestone="M8" />
      <View style={{ gap: spacing.sm }}>
        <Text variant="heading">테마</Text>
        <Segmented<ThemePreference>
          options={[
            { value: 'system', label: '시스템' },
            { value: 'light', label: '라이트' },
            { value: 'dark', label: '다크' },
          ]}
          value={preference}
          onChange={setPreference}
        />
      </View>
      {__DEV__ ? (
        <Link href="/dev/components" asChild>
          <Button label="컴포넌트 · 토큰 보기 (개발용)" variant="secondary" />
        </Link>
      ) : null}
    </Screen>
  );
}
