import { useQuery } from '@tanstack/react-query';

import { isPersonId } from '@/domain/workInfo';
import { fetchMyMovieWorks, fetchPerson } from '@/repositories/people';

import { queryKeys } from './keys';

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
    queryFn: fetchMyMovieWorks,
    staleTime: 30_000,
  });
}
