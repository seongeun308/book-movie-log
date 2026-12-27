@AGENTS.md

## 이 프로젝트

영화·책 통합 기록 앱 (Expo SDK 58 + Supabase). 기획·화면·구현 계획은 `docs/`:
(`docs/`는 이 저장소에 포함되지 않는 별도 비공개 저장소. 없으면 `git clone git@github.com:seongeun308/book-movie-log-docs.git docs`)
- `docs/PLANNING.md` — 기획·용어·규칙 (§2 상태·날짜·회차 규칙, §12 결정 사항)
- `docs/SCREENS.md` — 화면 번호(01~27, W1~W20)와 디자인 토큰
- `docs/IMPLEMENTATION.md` — 아키텍처·DB 스키마·마일스톤(M0~M8)

### 구조 규칙
- `src/app/` 라우트는 진입점만. 화면 조립은 `src/features/`, 공용 UI는 `src/components/`
- 규칙 판단은 `src/domain/`(순수 TS, Vitest). DB에도 같은 규칙을 트리거·뷰로 둠 — 한쪽을 바꾸면 다른 쪽도
- 화면 → `src/queries/` 훅 → `src/repositories/` → Supabase. 화면에서 Supabase 직접 import 금지(ESLint)
- 날짜는 `YYYY-MM-DD` 문자열(`date` 타입). id는 클라이언트 UUID v7(`src/lib/id.ts`), 삭제는 `deleted_at`

### 커밋 · PR
- `CONTRIBUTING.md` — 커밋 단위 · 메시지 형식, PR 단위(문서는 그 변경과 같은 PR) · 본문 템플릿(모든 PR 에 "범위 밖" 절) · 머지 방식

### 확인 명령
- `npm test` (domain) · `npm run typecheck` · `npm run lint`
- DB: `npx supabase start` 후 `npx supabase test db` (Docker 필요)
