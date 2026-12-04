import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const url = Deno.env.get('SUPABASE_URL')!;

/** 호출한 사용자 권한(RLS)으로 읽는 클라이언트 — 사용자 기록 조회용 */
export function userClient(req: Request): SupabaseClient {
  return createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** service role — 공유 캐시(works·editions) 쓰기 전용. 사용자 데이터에는 쓰지 않음 */
export function adminClient(): SupabaseClient {
  return createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
