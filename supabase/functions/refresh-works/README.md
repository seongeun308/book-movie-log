# refresh-works — 외부 API 캐시 주기 갱신

pg_cron 이 하루 1번(03:30 KST) 부르는 서버 전용 함수. 정책은 `src/domain/cacheRefresh.ts`, 스케줄은
`supabase/migrations/20261220000000_cache_refresh.sql`.

| 종류 | 대상 | 주기 | 한 번 상한 | 근거 |
|---|---|---|---|---|
| tmdb_work | TMDB 영화 작품 | 150일 | 40 | TMDB API Terms 1.C — 6개월보다 오래 캐시 금지 |
| tmdb_person | TMDB 인물(people) | 150일 | 40 | 같음 |
| kakao_edition | 카카오 값뿐인 판본 → 국중도로 채워 보고 없으면 카카오로 | 30일 | 60 | 카카오 운영정책 5조 20호 — 최신으로 유지하지 않는 캐시 금지 |
| kakao_book | 카카오 책 작품의 소개 | 30일 | 60 | 같음 |
| (based_on) | 영화 원작 책(카카오 결과) 30일 넘으면 비움 | 30일 | 전부 | 같음 · 외부 호출 없음 |

실패하면 `cache_refresh` 에 실패 횟수 · 시도 시각을 남기고 1 · 2 · 4 · 8 · 16일 뒤 다시.
원본에서 사라진 것(TMDB 404 · 카카오에 없음)은 지우지 않고 `source_missing` 으로 표시, 90일 뒤 다시 확인.
사라진 TMDB 영화는 받은 지 6개월이 지나면 포스터 · 대표색 · 소개 · 출연진 · TMDB 장르를 비우고(`purged_at`)
제목 · 원제 · 개봉일 · 러닝타임 · 국가 · 감독은 남김. 사라진 TMDB 인물은 `people` 행을 지움 (근거: `src/domain/cacheRefresh.ts`).

## 인증

사용자 JWT 를 받지 않음(`verify_jwt = false`). 요청 헤더 `x-cron-secret` 이 Edge Function secret
`CRON_SECRET` 과 같을 때만 실행(상수 시간 비교). 비밀값이 없거나 32자보다 짧으면 항상 401.

## 원격에 켜기 (직접)

1. 비밀값 만들기 — 터미널에서만 보고 대화창 · 저장소에 붙이지 않음

   ```bash
   openssl rand -hex 32
   ```

2. 마이그레이션 적용

   ```bash
   npx supabase db push --remote
   ```

3. 함수 배포 (JWT 검사 끔)

   ```bash
   npx supabase functions deploy refresh-works --no-verify-jwt
   ```

4. Edge Function secret 등록 (`<값>` 은 1에서 만든 값)

   ```bash
   npx supabase secrets set CRON_SECRET=<값>
   ```

5. 대시보드 SQL Editor 에서 Vault 에 같은 값 저장 (`<ref>` 는 프로젝트 ref)

   ```sql
   select vault.create_secret('https://<ref>.supabase.co/functions/v1/refresh-works', 'refresh_works_url');
   select vault.create_secret('<값>', 'refresh_works_cron_secret');
   ```

   바꿀 때는 `select vault.update_secret((select id from vault.secrets where name = 'refresh_works_cron_secret'), '<새 값>');`
   후 4를 새 값으로 다시.

6. 바로 한 번 돌려 보기 (선택) — SQL Editor

   ```sql
   select public.invoke_refresh_works();
   -- 몇 초 뒤 결과
   select status_code, content from net._http_response order by created desc limit 1;
   ```

## 상태 보기

```sql
-- 다음 실행 · 최근 실행
select * from cron.job where jobname = 'refresh-works';
select status, return_message, start_time from cron.job_run_details
 where jobid = (select jobid from cron.job where jobname = 'refresh-works') order by start_time desc limit 5;
-- 갱신하지 못한 것
select kind, count(*), sum((source_missing)::int) as missing, max(failures) from public.cache_refresh group by kind;
```
