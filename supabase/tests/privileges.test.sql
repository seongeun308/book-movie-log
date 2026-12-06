-- pgTAP: `npx supabase test db`
-- API 역할 권한 — 보안 점검 후속 (20261209000000_harden_privileges.sql)
begin;
select plan(9);

-- 1) TRUNCATE 등은 API 역할 어디에도 없음 (public 의 모든 테이블·뷰)
select is(
  (select count(*)::int
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   cross join (values ('anon'), ('authenticated')) r(role)
   where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
     and (has_table_privilege(r.role, c.oid, 'TRUNCATE')
       or has_table_privilege(r.role, c.oid, 'REFERENCES')
       or has_table_privilege(r.role, c.oid, 'TRIGGER')
       or has_table_privilege(r.role, c.oid, 'MAINTAIN'))),
  0,
  'anon·authenticated 에 TRUNCATE·REFERENCES·TRIGGER·MAINTAIN 없음'
);

-- 2) anon 은 테이블을 읽거나 쓸 수 없음 (로그인 필수 앱)
select is(
  (select count(*)::int
   from pg_class c join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relkind in ('r', 'v', 'm')
     and (has_table_privilege('anon', c.oid, 'SELECT')
       or has_table_privilege('anon', c.oid, 'INSERT')
       or has_table_privilege('anon', c.oid, 'UPDATE')
       or has_table_privilege('anon', c.oid, 'DELETE'))),
  0,
  'anon 은 public 테이블 권한 없음'
);

-- 3) 앱이 쓰는 권한은 그대로
select ok(has_table_privilege('authenticated', 'public.records', 'SELECT, INSERT, UPDATE'), 'authenticated 는 records 읽기·쓰기 그대로');
select ok(not has_table_privilege('authenticated', 'public.records', 'DELETE'), 'records 는 소프트 삭제 — DELETE 없음');

-- 4) 새로 만드는 테이블에도 TRUNCATE 가 따라오지 않음 (기본 권한)
create table public._priv_probe (id int);
select ok(not has_table_privilege('authenticated', 'public._priv_probe', 'TRUNCATE'), '새 테이블에도 authenticated TRUNCATE 없음');
select ok(not has_table_privilege('anon', 'public._priv_probe', 'SELECT, INSERT, UPDATE, DELETE, TRUNCATE'), '새 테이블에도 anon 권한 없음');

-- 5) security definer 트리거 함수는 API 로 실행 불가
select ok(not has_function_privilege('anon', 'public.handle_new_user()', 'execute'), 'anon 은 handle_new_user 실행 불가');
select ok(not has_function_privilege('authenticated', 'public.handle_new_user()', 'execute'), 'authenticated 는 handle_new_user 실행 불가');

-- 6) 트리거 함수 search_path 고정
select is(
  (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public'
     and p.proname in ('set_updated_at', 'check_review_record', 'sync_review_visibility', 'check_quote_record')
     and 'search_path=""' = any(p.proconfig)),
  4,
  '트리거 함수 4개 search_path 고정'
);

select * from finish();
rollback;
