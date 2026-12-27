import { useRef, useState } from 'react';

import { isFavorite, knownWork } from '@/domain/favorite';
import type { SearchItem } from '@/domain/search';
import { showSaveError } from '@/lib/saveError';
import { importInputOf, useImportWork } from '@/queries/works';

import { useToggleFavorite } from './useToggleFavorite';

/** 검색 결과의 하트 — 공유 캐시에 아직 없는 작품은 저장(import-work)한 뒤 찜 */
export function useSearchFavorites() {
  const { ready, favorites, set } = useToggleFavorite();
  const { mutateAsync: importWork } = useImportWork();
  // 저장 중인 결과 — 화면 표시는 state, 연속 누름 막기는 다음 그림을 기다리지 않는 ref
  const running = useRef(new Set<string>());
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());

  const known = (item: SearchItem) => knownWork(item, favorites);

  const toggle = async (item: SearchItem): Promise<void> => {
    if (!ready || running.current.has(item.key)) return;
    const work = known(item);
    const preview = {
      type: item.type,
      title: item.title,
      creators: item.creators,
      coverUrl: item.coverUrl,
      source: item.source,
      sourceId: item.sourceId,
      groupKey: item.groupKey,
      isbns: item.isbn13 ? [item.isbn13] : [],
    };
    if (work) {
      set({
        ...work,
        favorite: !isFavorite(work.workId, favorites),
        preview: { ...preview, editionId: work.editionId },
      });
      return;
    }
    running.current.add(item.key);
    setSaving(new Set(running.current));
    try {
      const { workId, editionId } = await importWork(importInputOf(item));
      set({ workId, editionId, favorite: true, preview: { ...preview, editionId } });
    } catch (e) {
      showSaveError(e, { retry: () => void toggle(item), what: '찜' });
    } finally {
      running.current.delete(item.key);
      setSaving(new Set(running.current));
    }
  };

  return {
    ready,
    isFavorite: (item: SearchItem) => isFavorite(known(item)?.workId, favorites),
    isSaving: (item: SearchItem) => saving.has(item.key),
    toggle: (item: SearchItem) => void toggle(item),
  };
}
