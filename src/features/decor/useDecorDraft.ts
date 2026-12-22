import { useEffect, useMemo, useRef, useState } from 'react';

import {
  decorChanged,
  droppedPhotos,
  DEFAULT_PHOTO_POS,
  DEFAULT_SHELF_DECOR,
  DEFAULT_WALL_DECOR,
  type DecorTab,
  type LibraryDecor,
  type PhotoPos,
  type ShelfDecor,
  type WallDecor,
} from '@/domain/decor';
import { pickCoverPhoto, type PickedPhoto } from '@/features/work/coverActions';
import { Alert } from '@/lib/alert';
import { showSaveError } from '@/lib/saveError';
import { useLibraryDecorState, useUpdateSettings } from '@/queries/settings';
import { isLocalPhoto, removeWallPhotos, saveWallPhoto } from '@/queries/wallPhoto';
import { useWorkList } from '@/queries/workList';

import { previewSamples } from './samples';

type Edits = { wall: Partial<WallDecor>; shelf: Partial<ShelfDecor> };

/**
 * 21 서재 꾸미기 — 저장된 값 위에 고친 항목만 덮은 값(draft), 미리보기 표본, "적용"(저장 후 닫기).
 * 고친 항목만 들고 있어서 설정을 늦게 받아도 안 고친 항목은 저장된 값 그대로.
 * 설정을 받기 전에는 저장하지 않음(ready) — 다른 탭 값을 기본값으로 덮지 않게.
 * 저장은 화면에 먼저 반영(useUpdateSettings 낙관적 갱신)하므로 닫고 나면 서재가 바로 바뀜.
 */
export function useDecorDraft(initialTab: DecorTab, onClose: () => void) {
  const { decor: saved, ready } = useLibraryDecorState();
  const [edits, setEdits] = useState<Edits>({ wall: {}, shelf: {} });
  const [tab, setTab] = useState<DecorTab>(initialTab);
  /** 막 고른 사진 — 미리보기는 기기 안 주소로, 올리는 것은 "적용"할 때(취소하면 아무것도 안 올라감) */
  const [picked, setPicked] = useState<PickedPhoto[]>([]);
  /** 사진 자리를 맞추는 중 — 미리보기 대신 사진만 크게 */
  const [adjusting, setAdjusting] = useState(false);
  const [uploading, setUploading] = useState(false);
  // 올리는 동안 창을 닫으면(Esc 등) 저장하지 않고 올린 사진도 지움
  const open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);
  const update = useUpdateSettings();
  const list = useWorkList();
  const samples = useMemo(() => previewSamples(list.data ?? []), [list.data]);

  const draft: LibraryDecor = {
    wall: { ...saved.wall, ...edits.wall },
    shelf: { ...saved.shelf, ...edits.shelf },
  };
  // 무엇이든 고르면 결과가 보이게 자리 맞추기는 끝냄
  const setWall = (patch: Partial<WallDecor>) => {
    setAdjusting(false);
    setEdits((e) => ({ ...e, wall: { ...e.wall, ...patch } }));
  };
  const setShelf = (patch: Partial<ShelfDecor>) => {
    setAdjusting(false);
    setEdits((e) => ({ ...e, shelf: { ...e.shelf, ...patch } }));
  };
  const changeTab = (next: DecorTab) => {
    setAdjusting(false);
    setTab(next);
  };
  /** 끄는 동안 여러 번 불려도 놓치지 않게 바로 앞 값에서 이어 계산 */
  const adjustPhoto = (change: (pos: PhotoPos) => PhotoPos) =>
    setEdits((e) =>
      tab === 'wall'
        ? { ...e, wall: { ...e.wall, photoPos: change(e.wall.photoPos ?? saved.wall.photoPos) } }
        : {
            ...e,
            shelf: { ...e.shelf, photoPos: change(e.shelf.photoPos ?? saved.shelf.photoPos) },
          },
    );

  const changed = decorChanged(draft, saved);

  const setPhoto = (target: DecorTab, photo: string) =>
    target === 'wall'
      ? setWall({ wallpaper: 'photo', photo, photoPos: DEFAULT_PHOTO_POS })
      : setShelf({ wallpaper: 'photo', photo, photoPos: DEFAULT_PHOTO_POS });
  const pickPhoto = async (target: DecorTab) => {
    try {
      const photo = await pickCoverPhoto('library');
      if (!photo) return;
      setPicked((list) => [...list, photo]);
      setPhoto(target, photo.uri);
      // 고르면 바로 자리 맞추기로
      setAdjusting(true);
    } catch {
      Alert.alert('앨범을 열 수 없어요', '잠시 후 다시 시도해 주세요.');
    }
  };
  /** 사진 지우기 — 기본 벽지로. 파일은 "적용"한 뒤 지움 */
  const clearPhoto = (target: DecorTab) =>
    target === 'wall'
      ? setWall({
          wallpaper: DEFAULT_WALL_DECOR.wallpaper,
          photo: null,
          photoPos: DEFAULT_PHOTO_POS,
        })
      : setShelf({
          wallpaper: DEFAULT_SHELF_DECOR.wallpaper,
          photo: null,
          photoPos: DEFAULT_PHOTO_POS,
        });

  const apply = async () => {
    if (!ready || uploading) return;
    // 닫힌 뒤에도 실패를 알리도록 mutate 콜백 대신 promise (화면이 사라지면 콜백은 불리지 않음)
    const save = (libraryDecor: LibraryDecor) =>
      update
        .mutateAsync({ libraryDecor })
        .then(() => removeWallPhotos(droppedPhotos(saved, libraryDecor)))
        .catch((e: unknown) => showSaveError(e, { retry: () => void save(libraryDecor) }));
    let next = draft;
    if (isLocalPhoto(draft.wall.photo) || isLocalPhoto(draft.shelf.photo)) {
      setUploading(true);
      const result = await uploadPicked(draft, saved, picked);
      if (!open.current) {
        void removeWallPhotos(result.uploaded);
        return;
      }
      setUploading(false);
      if ('error' in result) {
        void removeWallPhotos(result.uploaded);
        showSaveError(result.error, { what: '사진을 올리지' });
        return;
      }
      next = result.decor;
    }
    if (decorChanged(next, saved)) void save(next);
    onClose();
  };

  return {
    tab,
    setTab: changeTab,
    draft,
    setWall,
    setShelf,
    pickPhoto,
    clearPhoto,
    adjusting,
    setAdjusting,
    adjustPhoto,
    uploading,
    changed,
    ready,
    apply,
    samples,
  };
}

type UploadResult = { uploaded: string[] } & ({ decor: LibraryDecor } | { error: unknown });

/** 고른 사진을 올려 경로로 바꾼 값 — 골랐다가 다른 벽지로 바꾼 사진은 올리지 않고 저장된 사진으로 되돌림 */
async function uploadPicked(
  draft: LibraryDecor,
  saved: LibraryDecor,
  picked: readonly PickedPhoto[],
): Promise<UploadResult> {
  const uploaded: string[] = [];
  const settle = async (part: WallDecor | ShelfDecor, before: WallDecor | ShelfDecor) => {
    const { photo: chosen, photoPos } = part;
    if (!isLocalPhoto(chosen)) return { photo: chosen, photoPos };
    const photo = picked.find((p) => p.uri === chosen);
    if (part.wallpaper !== 'photo' || !photo) {
      return { photo: before.photo, photoPos: before.photoPos };
    }
    const path = await saveWallPhoto(photo);
    uploaded.push(path);
    return { photo: path, photoPos };
  };
  try {
    const wall = await settle(draft.wall, saved.wall);
    const shelf = await settle(draft.shelf, saved.shelf);
    return {
      uploaded,
      decor: { wall: { ...draft.wall, ...wall }, shelf: { ...draft.shelf, ...shelf } },
    };
  } catch (error) {
    return { uploaded, error };
  }
}
