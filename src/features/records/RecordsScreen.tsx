import { useState } from 'react';

import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';

type Mode = 'calendar' | 'list';

/** 기록 탭 — 캘린더(07, M6) ⇄ 리스트(08, M5) */
export function RecordsScreen() {
  const [mode, setMode] = useState<Mode>('calendar');
  return (
    <Screen scroll>
      <Text variant="title">기록</Text>
      <Segmented
        options={[
          { value: 'calendar', label: '캘린더' },
          { value: 'list', label: '리스트' },
        ]}
        value={mode}
        onChange={setMode}
      />
      {mode === 'calendar' ? (
        <Placeholder title="캘린더 (주 · 월 · 년) + 기간 목록" milestone="M6" />
      ) : (
        <Placeholder title="리스트 · 필터 · 정렬" milestone="M5" />
      )}
    </Screen>
  );
}
