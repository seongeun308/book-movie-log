import { useMutation, useQuery } from '@tanstack/react-query';

import { AuthCancelledError, reauthenticateApple } from '@/repositories/auth';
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
  return useMutation({
    mutationFn: async ({ appleReauth }: { appleReauth: boolean }) => {
      let appleAuthorizationCode: string | null = null;
      if (appleReauth) {
        try {
          appleAuthorizationCode = await reauthenticateApple();
        } catch (e) {
          // 사용자가 닫으면 삭제하지 않음. 그 밖의 실패는 해지만 건너뛰고 삭제는 진행 (unlink.ts 정책)
          if (e instanceof AuthCancelledError) throw e;
        }
      }
      await deleteAccount({ appleAuthorizationCode });
    },
  });
}
