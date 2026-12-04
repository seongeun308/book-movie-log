import { useState } from 'react';

import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';

type Period = 'week' | 'month' | 'year' | 'all';

/** 09 통계 — MVP는 완료 수만(M7) */
export function StatsScreen() {
  const [period, setPeriod] = useState<Period>('month');
  return (
    <Screen scroll>
      <Text variant="title">통계</Text>
      <Segmented
        options={[
          { value: 'week', label: '주' },
          { value: 'month', label: '월' },
          { value: 'year', label: '년' },
          { value: 'all', label: '전체' },
        ]}
        value={period}
        onChange={setPeriod}
      />
      <Placeholder title="기간별 완료 수 · 이전 기간 대비" milestone="M7" />
    </Screen>
  );
}
