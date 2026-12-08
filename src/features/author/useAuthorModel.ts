import { useLocalSearchParams } from 'expo-router';

import { authorMine, parseAuthorRoute } from '@/domain/author';
import { groupSearchItems, representative } from '@/domain/search';
import { useAddFromSearch } from '@/features/search/useAddFromSearch';
import { useAuthor, useMyBookWorks, type PersonWork } from '@/queries/people';

/**
 * 28 · W21 2차 책 저자 상세 — 앱·웹이 같이 쓰는 상태.
 * 저자·저서(+내 상태)는 author 함수, MY 는 내 책 기록에서 계산 (domain/author authorMine).
 */
export function useAuthorModel() {
  const { id, name, from } = useLocalSearchParams<{ id: string; name?: string; from?: string }>();
  const ref = parseAuthorRoute(id, name);
  const author = useAuthor(ref);
  const myWorks = useMyBookWorks();
  const add = useAddFromSearch({ detailFrom: from === 'search' ? 'search' : null });

  const data = author.data;
  // 같은 책의 판본은 하나로 (이름 기반은 카카오 판본이 그대로 와서) — 대표는 기록한 판본 → 기본판
  const books = data
    ? groupSearchItems(data.books).map((g) => ({
        item: representative(g) as PersonWork,
        editions: g.items.length,
      }))
    : [];

  const mine =
    data && myWorks.data && ref
      ? authorMine(
          myWorks.data,
          ref.kac ? { kac: ref.kac, name: data.author.name } : ref,
          new Set(data.books.map((b) => b.sourceId)),
        )
      : null;

  return {
    ref,
    from: from ?? null,
    query: author,
    data,
    books,
    mine,
    mineLoading: myWorks.isPending,
    add,
  };
}

export type AuthorModel = ReturnType<typeof useAuthorModel>;
