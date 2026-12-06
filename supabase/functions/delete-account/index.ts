// 18 설정 → 계정 삭제 — 호출한 사용자 본인의 auth 사용자와 데이터를 지움.
// - 본인 확인: 요청의 JWT 로 auth.getUser() → 그 사용자 id 만 삭제 (다른 id 는 받지 않음)
// - 데이터: auth.users 를 지우면 profiles·records·reviews·quote_cards·user_cover_overrides·goals·
//   직접 등록 works/editions 가 on delete cascade 로 함께 지워짐 (supabase/tests/account_delete.test.sql)
// - Storage(covers/{user_id}/…)는 cascade 대상이 아니라 먼저 지움
// - service role 키는 Supabase 가 Edge Function 런타임에 넣어 주는 SUPABASE_SERVICE_ROLE_KEY 만 사용
// TODO(Apple 로그인을 켤 때): Apple 토큰 해지(revoke)까지 — IMPLEMENTATION §9
import { adminClient, userClient } from '../_shared/clients.ts';
import { handle, HttpError, json, readBody } from '../_shared/http.ts';

type Body = { confirm?: boolean };

const BUCKET = 'covers';
const PAGE = 100;

Deno.serve(
  handle(async (req) => {
    const { confirm } = await readBody<Body>(req);
    // 실수로 부르는 일을 막는 안전장치 — 앱의 확인 단계를 거친 요청만
    if (confirm !== true) throw new HttpError(400, 'bad_request', '확인이 필요해요.');

    const { data: auth, error: authError } = await userClient(req).auth.getUser();
    if (authError || !auth.user) {
      throw new HttpError(401, 'unauthorized', '다시 로그인한 뒤 시도해 주세요.');
    }
    const userId = auth.user.id;
    const admin = adminClient();

    await removeUserFiles(admin, userId);

    // shouldSoftDelete=false: 행을 실제로 지워 cascade 가 일어나게
    const { error } = await admin.auth.admin.deleteUser(userId, false);
    if (error) {
      console.error('deleteUser', error);
      throw new HttpError(500, 'internal', '계정을 삭제하지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    return json({ deleted: true });
  }),
);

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
