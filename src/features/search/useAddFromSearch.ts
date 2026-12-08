import { router } from 'expo-router';

import type { SearchItem } from '@/domain/search';
import { REWATCH_LABEL } from '@/domain/status';
import type { RecordStatus } from '@/domain/types';
import { Alert } from '@/lib/alert';
import { ApiError, useImportWork } from '@/queries/works';

export const goManual = () => router.push('/manual-add');

type Mode = 'create' | 'newRound';

/**
 * 검색 결과 → 공유 캐시 저장(import-work) → 05 상태 시트(웹은 W11 모달).
 * 03 검색과 W10 검색 결과, 28 · W21 인물 상세의 작품 목록이 같이 씀.
 * detailFrom: 상세를 열 때 넘길 from — 검색 시트 위(기본 'search')면 상세에 닫기 버튼, 일반 화면이면 null(뒤로 버튼)
 */
export function useAddFromSearch({ detailFrom = 'search' }: { detailFrom?: string | null } = {}) {
  const importWork = useImportWork();
  const importing = importWork.isPending ? importWork.variables : null;

  const openSheet = (
    item: SearchItem,
    workId: string,
    editionId: string | null,
    mode: Mode,
    status?: RecordStatus,
  ) =>
    router.push({
      pathname: '/sheets/status',
      params: {
        workId,
        editionId: editionId ?? '',
        type: item.type,
        title: item.title,
        mode,
        ...(status ? { status } : {}),
      },
    });

  /** 공유 캐시 저장(import-work) 뒤 next — 실패하면 직접 등록 안내 */
  const importThen = (
    item: SearchItem,
    attachToWorkId: string | undefined,
    next: (workId: string, editionId: string | null) => void,
  ) =>
    importWork.mutate(
      item.type === 'movie'
        ? {
            type: 'movie',
            source: item.source === 'kobis' ? 'kobis' : 'tmdb',
            sourceId: item.sourceId,
          }
        : { type: 'book', isbn13: item.isbn13 ?? item.sourceId, attachToWorkId },
      {
        onSuccess: ({ workId, editionId }) => next(workId, editionId),
        onError: (e) =>
          Alert.alert(
            item.type === 'movie' ? '영화 정보를 불러오지 못했어요' : '책 정보를 불러오지 못했어요',
            e instanceof ApiError ? e.message : '잠시 후 다시 시도해 주세요.',
            [
              { text: '직접 등록하기', onPress: goManual },
              { text: '확인', style: 'cancel' },
            ],
          ),
      },
    );

  const register = (item: SearchItem, mode: Mode, attachToWorkId?: string, status?: RecordStatus) =>
    importThen(item, attachToWorkId, (workId, editionId) =>
      openSheet(item, workId, editionId, mode, status),
    );

  /**
   * 결과를 눌러 작품 상세로 — 기록한 작품(다른 판본 포함)은 그 작품, 아니면 공유 캐시에 저장한 뒤 상세.
   * 기록 없는 작품 상세는 상태 버튼으로 기록을 시작 (W12)
   */
  const openDetail = (item: SearchItem) => {
    // from=search — 앱은 검색 시트 위에 상세가 한 겹 더 올라와 뒤로 버튼이 없으므로 닫기 버튼을 둠
    const open = (id: string) =>
      router.push({
        pathname: '/work/[id]',
        params: detailFrom ? { id, from: detailFrom } : { id },
      });
    const known = item.recorded?.workId ?? item.otherEdition?.workId;
    if (known) open(known);
    else importThen(item, undefined, open);
  };

  /** 다른 판본을 기록한 책 → "다른 판본으로 다시 읽기 / 별개의 책으로 추가" (SCREENS 03) */
  const askOtherEdition = (item: SearchItem, workId: string, status?: RecordStatus) =>
    Alert.alert('다른 판본을 기록한 책이에요', '같은 책을 다른 판본으로 다시 읽는 건가요?', [
      {
        text: '다른 판본으로 다시 읽기',
        // 새 회차에는 예정이 없음 → 예정을 골랐으면 기본 상태로
        onPress: () =>
          register(item, 'newRound', workId, status === 'planned' ? undefined : status),
      },
      { text: '별개의 책으로 추가', onPress: () => register(item, 'create', undefined, status) },
      { text: '취소', style: 'cancel' },
    ]);

  // 이미 기록한 작품 → 다시 보기/읽기 확인, 다른 판본 → 두 갈래 선택 (SCREENS 03)
  const choose = (item: SearchItem) => {
    const again = REWATCH_LABEL[item.type];
    if (item.recorded) {
      const workId = item.recorded.workId;
      Alert.alert('이미 기록한 작품이에요', `${again}로 새 회차를 추가할까요?`, [
        { text: `${again}로 추가`, onPress: () => register(item, 'newRound') },
        { text: '기록 보기', onPress: () => router.push(`/work/${workId}`) },
        { text: '취소', style: 'cancel' },
      ]);
    } else if (item.otherEdition) askOtherEdition(item, item.otherEdition.workId);
    else register(item, 'create');
  };

  /** W10 카드의 상태 버튼 — 고른 상태로 W11 모달을 엶 */
  const startWith = (item: SearchItem, status: RecordStatus) => {
    if (item.otherEdition && !item.recorded)
      askOtherEdition(item, item.otherEdition.workId, status);
    else register(item, 'create', undefined, status);
  };

  return {
    choose,
    startWith,
    openDetail,
    pending: importWork.isPending,
    /** 지금 저장 중인 결과의 sourceId (책은 ISBN) */
    importingId: importing ? ('isbn13' in importing ? importing.isbn13 : importing.sourceId) : null,
  };
}
