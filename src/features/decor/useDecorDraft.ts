import { useMemo, useState } from 'react';

import {
  decorChanged,
  type DecorTab,
  type LibraryDecor,
  type ShelfDecor,
  type WallDecor,
} from '@/domain/decor';
import { showSaveError } from '@/lib/saveError';
import { useLibraryDecorState, useUpdateSettings } from '@/queries/settings';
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
  const update = useUpdateSettings();
  const list = useWorkList();
  const samples = useMemo(() => previewSamples(list.data ?? []), [list.data]);

  const draft: LibraryDecor = {
    wall: { ...saved.wall, ...edits.wall },
    shelf: { ...saved.shelf, ...edits.shelf },
  };
  const setWall = (patch: Partial<WallDecor>) =>
    setEdits((e) => ({ ...e, wall: { ...e.wall, ...patch } }));
  const setShelf = (patch: Partial<ShelfDecor>) =>
    setEdits((e) => ({ ...e, shelf: { ...e.shelf, ...patch } }));

  const changed = decorChanged(draft, saved);
  const apply = () => {
    if (!ready) return;
    // 닫힌 뒤에도 실패를 알리도록 mutate 콜백 대신 promise (화면이 사라지면 콜백은 불리지 않음)
    const save = (libraryDecor: LibraryDecor) =>
      update
        .mutateAsync({ libraryDecor })
        .catch((e: unknown) => showSaveError(e, { retry: () => void save(libraryDecor) }));
    if (changed) void save(draft);
    onClose();
  };

  return { tab, setTab, draft, setWall, setShelf, changed, ready, apply, samples };
}
