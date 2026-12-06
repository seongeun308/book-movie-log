---
name: milestone-session
description: 마스터 세션이 마일스톤(M5~M8 등)을 하위 세션에 맡기고 검토할 때. 하위 세션 브리프 틀, 순서 규칙, 끝난 뒤 검토 체크리스트.
---

# 마일스톤 하위 세션 운영 (마스터용)

## 순서
- 마일스톤은 서로 의존하고 같은 파일(`src/app/_layout.tsx`, 탭, `src/queries/keys.ts`)을 건드리므로 **한 번에 하나**.
- 같은 폴더를 공유(`use_worktree: false`)하고 하위 세션이 로컬 커밋까지 한다. 끝나면 마스터가 검토 → 사용자에게 보고 → 다음 마일스톤 시작.
- 범위·완료 기준은 `docs/IMPLEMENTATION.md` §4 의 해당 마일스톤을 그대로 옮긴다(화면 번호는 `docs/SCREENS.md`).

## 브리프 틀 (start_session, context "fresh", wake_when_done true)
**prompt**
- 마일스톤 이름·화면 번호, IMPLEMENTATION.md의 항목 목록과 완료 기준
- 먼저 읽을 것: `CLAUDE.md`, `AGENTS.md`, docs 해당 절, 비슷한 기존 화면·쿼리·리포지토리 파일
- 규칙은 `src/domain/` + Vitest, DB를 바꾸면 `db-migration` 스킬, 화면 확인은 `sim-test` 스킬, 커밋은 `commit-check` 스킬
- 완료 보고 항목: 화면·파일, 새 마이그레이션 파일명, 테스트 결과, 시뮬레이터 확인/미확인, 남은 문제

**background** (하위 세션은 이 대화를 모른다)
- 앱 한 줄 설명, 완료된 마일스톤과 최근 커밋
- 제약: push 금지, `db push --remote`·Edge Function 배포 금지(사용자), 원격 조회는 `--read-only`, `.env` 값 출력 금지, secret 키·키체인 토큰 금지, 계정 생성·비밀번호 입력 금지, `docs/` 커밋 금지

## 끝난 뒤 검토 (보고를 그대로 믿지 않는다)
1. `git log --oneline <시작 커밋>..HEAD`, `git diff --stat <시작 커밋>..HEAD`, `git status --short`(커밋 안 된 것)
2. `npm test && npm run typecheck && npm run lint` 직접 실행
3. diff 훑기: 화면에서 Supabase 직접 import 없음, 라우트는 진입점만, 새 마이그레이션의 RLS·GRANT, repository insert/update 컬럼 누락, `docs/`·비밀값 미포함
4. 완료 기준을 시뮬레이터에서 짧게 직접 확인(`sim-test`)
5. 사용자에게: 한 일, 검토 결과(문제는 고쳤는지/하위 세션에 돌려보냈는지), push할 마이그레이션 명령, 그리고 푸시 여부 질문
6. 고칠 게 있으면 같은 하위 세션에 SendMessage로 돌려보낸다(새 세션 X). 끝나면 다음 마일스톤 세션 시작.
