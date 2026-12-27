// 18 설정 → 계정 삭제 — 호출한 사용자 본인의 auth 사용자와 데이터를 지움.
// - 본인 확인: handleWithUser() 가 요청의 JWT 로 auth.getUser() → 그 사용자 id 만 삭제 (다른 id 는 받지 않음)
// - 데이터: auth.users 를 지우면 profiles·records·reviews·quote_cards·user_cover_overrides·goals·favorites·
//   직접 등록 works/editions 가 on delete cascade 로 함께 지워짐 (supabase/tests/account_delete.test.sql)
// - Storage(covers/{user_id}/…)는 cascade 대상이 아니라 먼저 지움
// - service role 키는 Supabase 가 Edge Function 런타임에 넣어 주는 SUPABASE_SERVICE_ROLE_KEY 만 사용
// - 지우기 전에 로그인 연동 해지 (unlink.ts — 실패해도 삭제는 진행, 정책 · 근거는 그 파일 머리말):
//   Apple: 앱(iOS)이 Apple 재인증으로 받은 authorizationCode 로 토큰 교환 → revoke (심사 지침 5.1.1(v))
//   카카오: 서비스 앱 어드민 키로 연결 끊기 · Google: 해지 의무 없음, 서버에 Google 토큰이 없어 하지 않음
import { adminClient } from '../_shared/clients.ts';
import { handleWithUser, HttpError, json, readBody } from '../_shared/http.ts';
import {
  AppleMismatchError,
  appleConfig,
  KAKAO_ADMIN_KEY_NAME,
  providerUserId,
  revokeApple,
  safely,
  unlinkKakao,
  type UnlinkResult,
} from './unlink.ts';

type Body = { confirm?: boolean; appleAuthorizationCode?: string };

const BUCKET = 'covers';
const PAGE = 100;

Deno.serve(
  handleWithUser(async (req, user) => {
    const { confirm, appleAuthorizationCode } = await readBody<Body>(req);
    // 실수로 부르는 일을 막는 안전장치 — 앱의 확인 단계를 거친 요청만
    if (confirm !== true) throw new HttpError(400, 'bad_request', '확인이 필요해요.');

    // 본인 확인은 handleWithUser() 가 요청 JWT 로 끝냄 — 그 사용자 id 만 지움
    const userId = user.id;
    const admin = adminClient();

    const code = typeof appleAuthorizationCode === 'string' ? appleAuthorizationCode : undefined;
    const unlink = await unlinkProviders(user.identities, code);

    await removeUserFiles(admin, userId);

    // shouldSoftDelete=false: 행을 실제로 지워 cascade 가 일어나게
    const { error } = await admin.auth.admin.deleteUser(userId, false);
    if (error) {
      console.error('deleteUser', error);
      throw new HttpError(500, 'internal', '계정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    return json({ deleted: true, unlink });
  }),
);

/** 연결된 소셜 로그인만 해지. 결과는 응답에 담아 둠(앱은 쓰지 않음 — 확인용) */
async function unlinkProviders(
  identities: Parameters<typeof providerUserId>[0],
  appleCode: string | undefined,
): Promise<Record<string, UnlinkResult>> {
  const env = (name: string) => Deno.env.get(name);
  const out: Record<string, UnlinkResult> = {};

  const appleSub = providerUserId(identities, 'apple');
  if (appleSub) {
    const config = appleConfig(env);
    try {
      out.apple = await safely('apple', async () => {
        if (!config) return 'skipped_no_secret';
        if (!appleCode) return 'skipped_no_code';
        return revokeApple(appleCode, appleSub, config);
      });
    } catch (e) {
      if (e instanceof AppleMismatchError) {
        throw new HttpError(
          400,
          'apple_mismatch',
          '이 계정에 연결된 Apple ID 로 다시 확인해 주세요.',
        );
      }
      throw e;
    }
  }

  const kakaoId = providerUserId(identities, 'kakao');
  if (kakaoId) {
    const adminKey = env(KAKAO_ADMIN_KEY_NAME);
    out.kakao = await safely('kakao', async () => {
      if (!adminKey) return 'skipped_no_secret';
      return unlinkKakao(kakaoId, adminKey);
    });
  }
  return out;
}

/** covers/{userId}/ 아래 사진을 모두 지움 (앱은 한 단계 폴더에만 올림) */
async function removeUserFiles(admin: ReturnType<typeof adminClient>, userId: string) {
  const storage = admin.storage.from(BUCKET);
  for (;;) {
    const { data, error } = await storage.list(userId, { limit: PAGE });
    if (error) {
      console.error('storage list', error);
      throw new HttpError(500, 'internal', '사진을 지우지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    const paths = (data ?? []).filter((o) => o.id).map((o) => `${userId}/${o.name}`);
    if (!paths.length) return;
    const removed = await storage.remove(paths);
    if (removed.error) {
      console.error('storage remove', removed.error);
      throw new HttpError(500, 'internal', '사진을 지우지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    if (paths.length < PAGE) return;
  }
}
