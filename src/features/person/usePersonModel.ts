import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { departmentLabel, lifeLine, personMine, personTabs, type PersonTab } from '@/domain/person';
import { useAddFromSearch } from '@/features/search/useAddFromSearch';
import { useMyMovieWorks, usePerson } from '@/queries/people';

export const TAB_LABEL: Record<PersonTab, string> = { directing: '연출', acting: '출연' };

/**
 * 28 · W21 영화 인물 상세 — 앱·웹이 같이 쓰는 상태.
 * 인물·작품 목록(+내 상태)은 person 함수, MY 는 내 영화 기록에서 계산 (domain/person personMine).
 */
export function usePersonModel() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const tmdbId = /^\d+$/.test(id ?? '') ? Number(id) : null;
  const person = usePerson(tmdbId);
  const myWorks = useMyMovieWorks();
  // 검색 시트 위에서 열었으면 작품 상세도 같은 방식(닫기 버튼)으로
  const add = useAddFromSearch({ detailFrom: from === 'search' ? 'search' : null });
  const [picked, setPicked] = useState<PersonTab | null>(null);

  const data = person.data;
  const tabs = data
    ? personTabs(
        { directing: data.directing.length, acting: data.acting.length },
        data.person.knownFor,
      )
    : [];
  const tab = picked && tabs.includes(picked) ? picked : (tabs[0] ?? null);
  const works = data && tab ? data[tab] : [];

  const mine =
    data && myWorks.data
      ? personMine(
          myWorks.data,
          {
            tmdbId: data.person.tmdbId,
            name: data.person.name,
            originalName: data.person.originalName,
          },
          new Set([...data.directing, ...data.acting].map((w) => w.sourceId)),
        )
      : null;

  return {
    tmdbId,
    from: from ?? null,
    query: person,
    data,
    department: departmentLabel(data?.person.knownFor),
    life: data ? lifeLine(data.person) : null,
    tabs,
    tab,
    setTab: setPicked,
    works,
    mine,
    mineLoading: myWorks.isPending,
    add,
  };
}

export type PersonModel = ReturnType<typeof usePersonModel>;
