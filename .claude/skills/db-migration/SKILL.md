---
name: db-migration
description: Supabase 스키마·트리거·뷰·제약을 바꿀 때. 마이그레이션 파일 작성, domain 규칙과 맞추기, pgTAP 테스트, 원격 적용 전 읽기 전용 점검, 사용자에게 push 요청까지.
---

# DB 마이그레이션 흐름

## 원칙 (꼭 지킴)
- `npx supabase db push --remote` 와 Edge Function 배포는 **사용자가 직접** 한다. 나는 명령만 안내.
- 원격 조회는 항상 `npx supabase db query --remote --read-only "..."`.
- `.env` 값은 출력하지 않는다(존재만 확인). service_role/secret 키를 `.env`에 넣지 않는다. CLI 토큰을 키체인에서 꺼내지 않는다.

## 순서
1. **규칙을 domain에 먼저**: 판단 로직은 `src/domain/*.ts`(순수 TS) + Vitest. DB에도 같은 규칙을 트리거·체크·뷰로 둔다 — 한쪽을 바꾸면 다른 쪽도(CLAUDE.md).
2. **마이그레이션 파일**: `supabase/migrations/<YYYYMMDDHHMMSS>_<이름>.sql`. 타임스탬프는 기존 마지막 파일보다 뒤로(`ls supabase/migrations | tail -3`).
   - 기존 함수·트리거 패턴을 따라 쓴다(`security definer` 여부, `set search_path`, `before insert or update of <cols>`).
   - 제약 추가 전, 원격 기존 행이 위반하지 않는지 읽기 전용으로 센다. 위반 행이 있으면 사용자에게 먼저 알린다.
   - RLS·GRANT: 새 테이블/뷰는 RLS와 API 역할 GRANT를 빠뜨리지 않는다(M2 때 GRANT 누락 이력).
3. **pgTAP**: `supabase/tests/<주제>.test.sql`, `plan(N)` 개수 맞추기. 실행은 Docker 필요: `npx supabase start` 후 `npx supabase test db`. Docker가 없으면 "미실행"이라고 보고.
4. **타입**: 스키마가 바뀌면 `npm run db:types`(로컬 DB 필요). 못 돌리면 `src/lib/database.types.ts`를 손으로 맞추고 그렇다고 보고.
5. **앱 쪽 저장 코드 점검**: repository의 insert/update가 새·바뀐 컬럼을 다 보내는지 확인(수정 시 컬럼 누락 버그 이력: quote_cards record_id).
6. **검증**: `npm test`, `npm run typecheck`, `npm run lint`.
7. **사용자에게 안내**: 새 파일명과 함께
   ```bash
   npx supabase db push --remote
   ```
8. 사용자가 push했다고 하면 읽기 전용으로 적용 확인 — 한 문장으로 모아서:
   ```sql
   select string_agg(x, ', ') from (
     select 'check:'||conname x from pg_constraint where conrelid='public.<t>'::regclass and contype='c'
     union all select 'trigger:'||tgname from pg_trigger where tgrelid='public.<t>'::regclass and not tgisinternal
     union all select 'index:'||indexname from pg_indexes where tablename='<t>'
   ) s
   ```
   그다음 앱에서 해당 저장 흐름을 실제로 돌려 본다(`sim-test` 스킬).
