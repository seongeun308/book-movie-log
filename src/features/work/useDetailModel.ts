import { router } from 'expo-router';
import { useState } from 'react';

import { coverTarget, findOverride, resolveCover } from '@/domain/cover';
import { countryName, editionLine } from '@/domain/detail';
import { latestRound } from '@/domain/status';
import { Alert } from '@/lib/alert';
import { isWeb } from '@/lib/responsive';
import { showSaveError } from '@/lib/saveError';
import { useResetCover, useSetCoverPhoto } from '@/queries/covers';
import { useDeleteRecord, type WorkDetail } from '@/queries/records';

import { pickCoverPhoto, showActions } from './coverActions';

/**
 * 04 작품 상세 · W3 웹 상세가 같이 쓰는 상태와 동작 —
 * 회차 선택(기본 최신), 표지(오버라이드 → 판본 → 작품), 메타 줄, 회차 삭제, 표지 바꾸기.
 */
export function useDetailModel(data: WorkDetail, initialRecordId?: string) {
  const { work, editions, records } = data;
  const latest = latestRound(records);
  // 고른 회차는 그때의 최신 회차와 함께 기억 — 새 회차가 생기거나 최신 회차가 지워지면 최신으로 (05-1)
  // 주소에 회차가 있으면(웹 W13 에서 새로고침 뒤 돌아올 때) 그 회차로 시작
  const [pick, setPick] = useState<{ id: string; latestId: string | undefined } | null>(() =>
    initialRecordId ? { id: initialRecordId, latestId: latest?.id } : null,
  );
  const selected =
    (pick?.latestId === latest?.id && records.find((r) => r.id === pick?.id)) || latest;
  const setSelectedId = (id: string) => setPick({ id, latestId: latest?.id });
  const remove = useDeleteRecord(work.id);
  const setPhoto = useSetCoverPhoto(work.id);
  const resetCover = useResetCover(work.id);

  const edition = editions.find((e) => e.id === selected?.editionId) ?? null;
  const target = coverTarget(work.type, work.id, edition?.id);
  const cover = resolveCover(findOverride(data.covers, target), edition?.coverUrl, work.coverUrl);
  const coverBusy = setPhoto.isPending || resetCover.isPending;
  const year = (edition?.publishedDate ?? work.releaseDate)?.slice(0, 4);
  const directors = work.creators.filter((c) => c.role === 'director').map((c) => c.name);
  const authors = work.creators.filter((c) => c.role === 'author').map((c) => c.name);
  const translator =
    edition?.translator ??
    (work.creators
      .filter((c) => c.role === 'translator')
      .map((c) => c.name)
      .join(', ') ||
      null);
  const people =
    work.type === 'movie'
      ? directors.length
        ? `감독 ${directors.join(', ')}`
        : null
      : [authors.join(', ') || null, translator ? `${translator} 옮김` : null]
          .filter(Boolean)
          .join(' · ') || null;
  const facts = (
    work.type === 'movie'
      ? [year, work.runtime ? `${work.runtime}분` : null, countryName(work.country)]
      : [edition?.publisher, year, edition?.pageCount ? `${edition.pageCount}쪽` : null]
  ).filter(Boolean) as string[];
  const editionsText = editionLine(records, editions);

  const confirmDelete = () => {
    if (!selected) return;
    const last = records.length === 1;
    Alert.alert(
      `${selected.round}회차 기록을 삭제할까요?`,
      last
        ? '이 작품의 마지막 기록이라 목록·서재·캘린더에서 사라져요.'
        : '이 회차의 상태·날짜·평점이 사라져요. 다른 회차 기록은 그대로 남아요.',
      [
        { text: '취소', style: 'cancel' },
        {
          text: '삭제',
          style: 'destructive',
          onPress: () =>
            remove.mutate(selected.id, {
              onSuccess: () => {
                if (!last) return;
                if (router.canGoBack()) router.back();
                else router.replace('/');
              },
              onError: (e) => Alert.alert('삭제하지 못했어요', e.message),
            }),
        },
      ],
    );
  };

  const changePhoto = async (source: 'camera' | 'library') => {
    try {
      const photo = await pickCoverPhoto(source);
      if (!photo) return;
      const upload = () =>
        setPhoto.mutate(
          { target, ...photo },
          { onError: (e) => showSaveError(e, { retry: upload, what: '표지를 바꾸지' }) },
        );
      upload();
    } catch {
      Alert.alert(
        source === 'camera' ? '카메라를 열 수 없어요' : '앨범을 열 수 없어요',
        '잠시 후 다시 시도해 주세요.',
      );
    }
  };
  const restoreCover = (): void =>
    resetCover.mutate(target, {
      onError: (e) => showSaveError(e, { retry: restoreCover, what: '되돌리지' }),
    });

  /** 표지 바꾸기 — 책: 사진(웹은 파일 올리기) / 영화: TMDB 포스터 목록 */
  const openCoverMenu = () => {
    if (coverBusy) return;
    if (work.type === 'movie') {
      router.push({ pathname: '/sheets/poster', params: { workId: work.id } });
      return;
    }
    showActions('표지 바꾸기', [
      ...(isWeb
        ? [{ label: '사진 파일 올리기', onPress: () => changePhoto('library') }]
        : [
            { label: '사진 찍기', onPress: () => changePhoto('camera') },
            { label: '앨범에서 고르기', onPress: () => changePhoto('library') },
          ]),
      ...(cover.overridden
        ? [{ label: '원래 표지로 되돌리기', destructive: true, onPress: restoreCover }]
        : []),
    ]);
  };

  return {
    selected,
    setSelectedId,
    edition,
    cover,
    coverBusy,
    people,
    facts,
    editionsText,
    confirmDelete,
    openCoverMenu,
  };
}
