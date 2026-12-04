import { useState } from 'react';

import { Placeholder } from '@/components/Placeholder';
import { Screen } from '@/components/Screen';
import { Segmented } from '@/components/Segmented';
import { Text } from '@/components/Text';
import type { WorkType } from '@/domain/types';

/** 서재 탭 — MVP는 단순 그리드(M7), 포스터 벽·책장은 Phase 2 */
export function LibraryScreen() {
  const [type, setType] = useState<WorkType>('movie');
  return (
    <Screen scroll>
      <Text variant="title">서재</Text>
      <Segmented
        options={[
          { value: 'movie', label: '영화' },
          { value: 'book', label: '책' },
        ]}
        value={type}
        onChange={setType}
      />
      <Placeholder title={type === 'movie' ? '포스터 그리드' : '표지 그리드'} milestone="M7" />
    </Screen>
  );
}
