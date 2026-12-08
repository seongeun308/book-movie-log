import { useQuery } from '@tanstack/react-query';

import { isPersonId } from '@/domain/workInfo';
import { fetchAuthor, fetchMyWorks, fetchPerson } from '@/repositories/people';

import { queryKeys } from './keys';

export type { AuthorResponse } from '@/domain/author';
export type { MineWork, PersonResponse, PersonWork } from '@/domain/person';

/** 28 · W21 영화 인물 상세 (서버 캐시 7일 — 화면에서는 10분 동안 다시 묻지 않음) */
export function usePerson(tmdbId: number | null) {
  return useQuery({
    queryKey: queryKeys.person(tmdbId ?? 0),
    queryFn: () => fetchPerson(tmdbId!),
    enabled: isPersonId(tmdbId),
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

/** 인물 상세 MY 계산용 — 내가 기록한 영화 전부 (records.all 아래라 기록이 바뀌면 새로 받음) */
export function useMyMovieWorks() {
  return useQuery({
    queryKey: queryKeys.records.myMovies,
    queryFn: () => fetchMyWorks('movie'),
    staleTime: 30_000,
  });
}

/** 28 · W21 2차 책 저자 상세 — 전거번호(KAC…)가 있으면 전거로, 없으면 이름으로 */
export function useAuthor(ref: { kac: string | null; name: string | null } | null) {
  return useQuery({
    queryKey: queryKeys.author(ref?.kac ?? `name:${ref?.name ?? ''}`, ref?.name ?? null),
    queryFn: () => fetchAuthor(ref!),
    enabled: !!ref && !!(ref.kac || ref.name),
    staleTime: 10 * 60_000,
    retry: 1,
  });
}

/** 저자 상세 MY 계산용 — 내가 기록한 책 전부 (영화 원작 책 카드의 상태 배지도) */
export function useMyBookWorks(enabled = true) {
  return useQuery({
    queryKey: queryKeys.records.myBooks,
    queryFn: () => fetchMyWorks('book'),
    staleTime: 30_000,
    enabled,
  });
}
