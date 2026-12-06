import { useMutation, useQuery } from '@tanstack/react-query';

import { deleteAccount, fetchProfile, updateNickname } from '@/repositories/profile';

import { queryClient } from './client';
import { queryKeys } from './keys';

export type { Profile } from '@/repositories/profile';

/** 17 MY 프로필 (닉네임·가입 시각) */
export function useProfile() {
  return useQuery({ queryKey: queryKeys.profile, queryFn: fetchProfile, staleTime: 5 * 60_000 });
}

export function useUpdateNickname() {
  return useMutation({
    mutationFn: (nickname: string | null) => updateNickname(nickname),
    onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.profile, exact: true }),
  });
}

/** 18 계정 삭제 — 성공하면 세션이 사라져 라우트 가드가 로그인 화면으로 보냄 (캐시는 SessionProvider 가 비움) */
export function useDeleteAccount() {
  return useMutation({ mutationFn: deleteAccount });
}
