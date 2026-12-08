import { router } from 'expo-router';
import { useCallback, useState, type ReactElement } from 'react';

import type { RecordStatus } from '@/domain/types';
import type { WorkListItem } from '@/domain/workList';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { offlineSupported, useSyncState } from '@/queries/sync';
import { useMyRecordSearch, useWorkList } from '@/queries/workList';

import { WorkListView, type WorkListInitial } from './WorkListView';

/** 08 리스트 — 내 기록 데이터 + 서버 검색(리뷰·문장)을 WorkListView 에 연결 */
export function WorkListScreen({
  header,
  initial,
}: {
  header?: ReactElement;
  initial?: WorkListInitial;
}) {
  const list = useWorkList();
  const [text, setText] = useState('');
  const debounced = useDebouncedValue(text.trim(), 300);
  const search = useMyRecordSearch(debounced);
  const sync = useSyncState();
  // 입력이 멈추고 그 검색어의 결과가 왔을 때만 씀 — 이전 검색어 결과가 섞이지 않게
  const fresh = !!text.trim() && debounced === text.trim() && !search.isPlaceholderData;

  const onOpen = useCallback((item: WorkListItem) => router.push(`/work/${item.workId}`), []);
  const onQuickStatus = useCallback(
    (item: WorkListItem, status: RecordStatus) =>
      router.push({
        pathname: '/sheets/status',
        params: {
          workId: item.workId,
          type: item.type,
          title: item.title,
          mode: 'change',
          recordId: item.latestRecordId,
          status,
        },
      }),
    [],
  );

  return (
    <WorkListView
      header={header}
      initial={initial}
      items={list.data}
      loading={list.isPending}
      error={list.error}
      onRetry={() => list.refetch()}
      search={{
        text,
        onChangeText: setText,
        matches: fresh ? (search.data ?? null) : null,
        searching: !!text.trim() && (debounced !== text.trim() || search.isFetching),
        contentOffline: offlineSupported && !sync.online,
      }}
      onOpen={onOpen}
      onQuickStatus={onQuickStatus}
      onAdd={() => router.push('/search')}
    />
  );
}
