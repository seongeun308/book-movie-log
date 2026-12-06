import { Stack } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import type { RecordStatus } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';
import { WorkListView } from '@/features/list/WorkListView';

import { makeSampleWorkList } from './sampleWorkList';

/**
 * 개발용 — 08 리스트를 가짜 1,000건으로 띄워 스크롤·필터 체감 속도 확인 (bookmovielog://dev/list-sample).
 * 서버를 쓰지 않으므로 검색은 제목·감독/작가만, 상태 빠른 변경은 이 화면 안에서만 바뀜.
 */
export function ListSampleScreen() {
  const [items, setItems] = useState(() => makeSampleWorkList(1000));
  const [text, setText] = useState('');

  const onOpen = useCallback(
    (item: WorkListItem) => Alert.alert(item.title, '샘플 작품이라 상세 화면이 없어요.'),
    [],
  );
  const onQuickStatus = useCallback(
    (item: WorkListItem, status: RecordStatus) =>
      setItems((xs) => xs.map((x) => (x.workId === item.workId ? { ...x, status } : x))),
    [],
  );

  return (
    <>
      <Stack.Screen options={{ title: '리스트 샘플 1,000건' }} />
      <WorkListView
        items={items}
        loading={false}
        error={null}
        onRetry={() => {}}
        search={{ text, onChangeText: setText, matches: null, searching: false }}
        onOpen={onOpen}
        onQuickStatus={onQuickStatus}
      />
    </>
  );
}
