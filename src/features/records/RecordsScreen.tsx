import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import { CalendarScreen, type ListPreset } from '@/features/calendar/CalendarScreen';
import type { WorkListInitial } from '@/features/list/WorkListView';
import { WorkListScreen } from '@/features/list/WorkListScreen';
import { useTheme } from '@/theme/ThemeProvider';
import { spacing } from '@/theme/tokens';

type Mode = 'calendar' | 'list';

const MODES = [
  { value: 'calendar', label: '캘린더' },
  { value: 'list', label: '리스트' },
] as const;

/** 연간 "기록 전체 보기" 조건 → 08 리스트 처음 상태 (정렬은 리스트에서) */
function toListInitial(p: ListPreset): WorkListInitial {
  return { tabs: { scope: p.scope }, filter: { from: p.from, to: p.to } };
}

/** 기록 탭 — 캘린더(07 · 07-1 · 07-2) ⇄ 리스트(08) */
export function RecordsScreen() {
  const { colors } = useTheme();
  const [mode, setMode] = useState<Mode>('calendar');
  // 연간에서 넘어올 때마다 리스트를 새 조건으로 다시 엶 (key)
  const [listPreset, setListPreset] = useState<{ key: number; initial?: WorkListInitial }>({
    key: 0,
  });
  const changeMode = (m: Mode) => {
    // 탭으로 리스트에 가면 조건 없이
    if (m === 'list') setListPreset((p) => ({ key: p.key + 1 }));
    setMode(m);
  };
  const head = (
    <>
      <Text variant="title">기록</Text>
      <Segmented options={MODES} value={mode} onChange={changeMode} />
    </>
  );

  if (mode === 'list') {
    // 리스트는 1,000건 넘게 스크롤하므로 FlashList 하나가 화면 전체를 맡고, 제목·전환은 그 머리로
    return (
      <SafeAreaView edges={['top']} style={[styles.root, { backgroundColor: colors.background }]}>
        <WorkListScreen
          key={listPreset.key}
          initial={listPreset.initial}
          header={<View style={styles.head}>{head}</View>}
        />
      </SafeAreaView>
    );
  }
  return (
    <Screen scroll>
      {head}
      <CalendarScreen
        onOpenList={(preset) => {
          setListPreset((p) => ({ key: p.key + 1, initial: toListInitial(preset) }));
          setMode('list');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { gap: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs },
});
