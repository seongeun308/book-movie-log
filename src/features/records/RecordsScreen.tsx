import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { WorkListScreen } from '@/features/list/WorkListScreen';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

type Mode = 'calendar' | 'list';

const MODES = [
  { value: 'calendar', label: '캘린더' },
  { value: 'list', label: '리스트' },
] as const;

/** 기록 탭 — 캘린더(07, M6) ⇄ 리스트(08) */
export function RecordsScreen() {
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>('calendar');
  const head = (
    <>
      <Text variant="title">기록</Text>
      <Segmented options={MODES} value={mode} onChange={setMode} />
    </>
  );

  if (mode === 'list') {
    // 리스트는 1,000건 넘게 스크롤하므로 FlashList 하나가 화면 전체를 맡고, 제목·전환은 그 머리로
    return (
      <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
        <WorkListScreen header={<View style={styles.head}>{head}</View>} />
      </SafeAreaView>
    );
  }
  return (
    <Screen scroll>
      {head}
      <Placeholder title="캘린더 (주 · 월 · 년) + 기간 목록" milestone="M6" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs },
});
