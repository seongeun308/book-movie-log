-- 보안 점검 후속 (2026-12-06) — 심층 방어. 앱 동작·RLS 정책은 그대로.

-- 1) API 역할 테이블 권한을 api_grants.sql 이 준 것만 남김
--    원격은 auto expose 가 꺼져 있어도 TRUNCATE·REFERENCES·TRIGGER·MAINTAIN 이 기본으로 들어와 있었고,
--    로컬 스택은 anon 에 읽기·쓰기 전부, authenticated 에 DELETE 까지 있었음 → 환경 설정에 기대지 않고 여기서 고정.
--    TRUNCATE 는 RLS 를 거치지 않으므로 API 역할에 둘 이유가 없음.
--    anon 은 아무 권한 없음(로그인 필수 앱, PLANNING §12 #7), authenticated 는 select/insert/update 만(삭제는 소프트 삭제).
revoke all on all tables in schema public from anon;
revoke delete, truncate, references, trigger, maintain on all tables in schema public from authenticated;

-- 앞으로 만드는 테이블도 같은 권한이 따라오지 않게 (새 테이블은 api_grants.sql 처럼 명시적으로 GRANT)
alter default privileges for role postgres in schema public
  revoke all on tables from anon;
alter default privileges for role postgres in schema public
  revoke delete, truncate, references, trigger, maintain on tables from authenticated;

-- 2) 트리거 함수 search_path 고정 (advisor 0011). 본문은 이미 public. 을 붙여 씀
alter function public.set_updated_at() set search_path = '';
alter function public.check_review_record() set search_path = '';
alter function public.sync_review_visibility() set search_path = '';
alter function public.check_quote_record() set search_path = '';

-- 3) handle_new_user(security definer) 는 auth.users 트리거로만 실행 — API 역할 실행 권한 회수 (advisor 0028·0029)
--    트리거 실행에는 EXECUTE 권한이 필요 없음
revoke execute on function public.handle_new_user() from public, anon, authenticated;
