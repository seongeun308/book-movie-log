-- 03 검색 · 28 인물 · W21 저자 — 검색 결과에 붙일 "내 기록"을 DB 왕복 한 번으로 (_shared/records.ts attachRecords).
-- 예전에는 editions · works 4번(병렬) + v_work_summary 1번으로 두 번 오갔음.
-- 판본 ISBN · 묶기 키(같은 작품의 다른 판본) · TMDB · KOBIS id 로 작품을 찾고, 그중 내가 기록한 작품의 최신 회차 요약만 돌려줌.
-- security invoker: 호출자 RLS 그대로(본인 기록만, 남의 직접 등록 작품은 안 보임). auth.uid() 로 한 번 더 좁힘.
create or replace function public.search_recorded_works(
  p_isbns text[],
  p_group_keys text[],
  p_tmdb_ids text[],
  p_kobis_ids text[]
)
returns table (
  match_kind text,       -- 'isbn' | 'group' | 'tmdb' | 'kobis'
  match_key text,        -- ISBN13 · 묶기 키 · 원본 id
  work_id uuid,
  status text,
  latest_round int,
  edition_id uuid
)
language sql
stable
security invoker
set search_path = ''
as $$
  with matches as (
    select 'isbn'::text as match_kind, e.isbn13 as match_key, e.work_id
    from public.editions e
    where e.isbn13 = any(p_isbns)
    union all
    -- 직접 등록 작품에는 판본을 붙일 수 없음 (canAttachEdition) — 다른 판본 표시에서 뺌
    select 'group', w.normalized_key, w.id
    from public.works w
    where w.type = 'book' and w.created_by is null and w.normalized_key = any(p_group_keys)
    union all
    select 'tmdb', w.source_id, w.id
    from public.works w
    where w.source = 'tmdb' and w.source_id = any(p_tmdb_ids)
    union all
    select 'kobis', w.source_id, w.id
    from public.works w
    where w.source = 'kobis' and w.source_id = any(p_kobis_ids)
  )
  select m.match_kind, m.match_key, m.work_id, s.status, s.latest_round, s.edition_id
  from matches m
  join public.v_work_summary s on s.work_id = m.work_id and s.user_id = (select auth.uid());
$$;

revoke execute on function public.search_recorded_works(text[], text[], text[], text[]) from public, anon;
grant execute on function public.search_recorded_works(text[], text[], text[], text[]) to authenticated;
