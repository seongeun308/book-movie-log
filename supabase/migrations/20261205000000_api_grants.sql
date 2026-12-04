-- Data API 권한 — 이 프로젝트는 새 테이블을 API 역할에 자동 공개하지 않음(auto expose 꺼짐)
-- → 테이블별로 명시적으로 GRANT. 행 단위 제한은 RLS 정책이 그대로 맡음.
-- anon(로그인 전)에는 아무 권한도 주지 않음 — 로그인 필수 앱 (PLANNING §12 #7)

-- Edge Function(service role): 공유 캐시 쓰기 (import-work)
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;

grant usage on schema public to authenticated;

-- 공통 장르: 읽기만
grant select on public.common_genres, public.genre_mappings to authenticated;

-- 공유 캐시: 읽기 + 직접 등록(source='manual')만 쓰기 (RLS 가 manual·본인만 허용)
grant select, insert, update on public.works, public.editions to authenticated;

-- 사용자 데이터: 삭제는 소프트 삭제(update)라 delete 권한은 주지 않음
grant select, insert, update on
  public.profiles,
  public.records,
  public.reviews,
  public.quote_cards,
  public.user_cover_overrides,
  public.goals
to authenticated;

-- 뷰 (security_invoker — 호출자의 테이블 권한·RLS 가 적용됨)
grant select on public.v_calendar_entries, public.v_work_summary to authenticated;
