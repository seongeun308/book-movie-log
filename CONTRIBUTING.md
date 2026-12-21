# 커밋 · PR 규칙

이 저장소에서 커밋하고 PR 을 만들 때의 기준. 사람이든 Claude 든 같은 규칙을 따른다.

## 1. 한 줄 요약

- **커밋**: 되돌리기(`git revert`)와 `git bisect` 가 되는 가장 작은 논리적 변경. 무엇을 · 왜 바꿨는지 남긴다.
- **PR**: 리뷰어가 한 번에 맥락을 이해하고, 그것만으로 빌드 · 테스트 · 배포할 수 있는 완성된 변경. `1 주제 = 1 PR = N 커밋`.

## 2. 커밋

### 단위

- **하나의 책임**: 커밋 하나에 논리적 변경 하나. 설명에 "그리고"가 들어가면 나눌 대상.
- **동작하는 상태**: 커밋마다 `npm test && npm run typecheck && npm run lint` 가 통과하는 상태를 유지한다.
- **관심사 분리**: 포맷팅 · 무관한 리팩터링 · 설정 변경은 기능 커밋과 섞지 않는다.
- **규칙은 양쪽 함께**: `src/domain/` 규칙과 같은 규칙을 가진 DB 마이그레이션(트리거 · 뷰 · 함수)은 한 커밋에 넣는다.
  둘 중 하나만 바뀐 커밋은 "동작하는 상태"가 아니다.

### 메시지 (Conventional Commits)

```
<type>(<scope>): <subject>

[body]

Co-Authored-By: ...   ← Claude 가 만든 커밋만
```

| type       | 쓰는 때                                |
| ---------- | -------------------------------------- |
| `feat`     | 새 기능                                |
| `fix`      | 버그 수정                              |
| `perf`     | 동작은 같고 더 빠르게                  |
| `refactor` | 동작 변경 없는 구조 개선               |
| `test`     | 테스트만 추가 · 수정                   |
| `docs`     | 문서 (README, CONTRIBUTING, 주석 위주) |
| `chore`    | 의존성 · 설정 · 스크립트               |
| `ci`       | GitHub Actions                         |

- **scope**: 기능 · 계층 이름. 지금 쓰는 것 — `search` · `work` · `record` · `quote` · `person` · `library` · `stats` · `settings` · `account` · `auth` · `legal` · `cache` · `sync` · `env` · `scripts` · `domain` · `readme` · `android`
- **subject**: 한국어, 무엇을 바꿨는지 한 줄 (대략 50자 안팎), 마침표 없음. 길어지면 `—` 뒤에 핵심만 덧붙인다.
- **body**: 코드만 봐서는 모르는 이유(Why) · 트레이드오프 · 마이그레이션 파일명 · pgTAP 테스트를 `- ` 목록으로.
  제목과 본문 사이에는 **빈 줄**.

좋은 예

```
feat(quote): 웹 글자 인식을 브라우저 안 PaddleOCR 로
fix(env): Expo 가 개발 중 .env.local 을 다시 읽어 대상을 덮어쓰던 문제
refactor(domain): posterWall ↔ wallLayout 순환 참조 끊기
```

나쁜 예

```
fix: 수정                                  ← 무엇을 · 왜 가 없음
feat: 검색 개선 및 리팩터링, 포맷 정리     ← 여러 책임이 섞임
```

## 3. PR

### 단위와 크기

- **기본 단위**: 이슈 하나, 또는 큰 기능(마일스톤 · Phase 항목) 안의 수직 슬라이스 하나.
- **문서는 그 변경과 같은 PR 에**: 기능 때문에 README · 처리방침 · `supabase/ENVIRONMENTS.md` 가 바뀌면 같은 PR 의 별도 커밋으로 넣는다.
  문서만 따로 PR 로 두면 머지 순서에 따라 문서가 코드보다 앞서거나 뒤처진다.
  문서 전체를 다시 쓰는 일처럼 그 자체가 주제인 것만 따로 PR.
- **권장 크기**: 추가 + 삭제 200~400줄. 자동 생성 파일(`database.types.ts`, `_shared/domain` 복사본) · 마이그레이션 · 모델 같은 바이너리는 세지 않는다.
- **400줄을 넘으면 나누기**:
  1. 사전 작업을 먼저: 공통 유틸 · 리팩터링 · 순수 추가(additive) 마이그레이션은 별도 PR 로 먼저 머지
  2. 단계별로 쌓기(Stacked PR): `① domain 규칙 + 마이그레이션 + 테스트` → `② repositories · queries` → `③ 화면`

### 이 저장소에서의 예외

- **원격 DB 적용은 머지와 따로**: `db push` 는 머지 뒤 사용자가 `npm run sb:dev` → `npm run sb:prod` 순서로 한다.
  그래서 마이그레이션이 있는 PR 은 본문의 "머지 후" 절에 적용 명령과 순서를 적는다.
- **지우는 마이그레이션(drop)** 은 그걸 쓰던 코드를 걷어내는 PR 과 같이 둔다. 앱이 먼저 배포된 뒤 원격에 적용하는 순서를 본문에 적는다.
- **Edge Function 배포 · 시크릿 변경**도 사용자가 머지 뒤에 한다. 필요한 명령을 "머지 후" 절에 적는다.

### 제목

커밋과 같은 `<type>(<scope>): <요약>` 형식. squash 머지하면 그대로 `main` 의 커밋 제목이 된다.

### 본문 템플릿

```markdown
## 요약

- 무엇을, 왜 바꿨는지 2~3줄

## 관련

- Closes #123 (이슈가 있을 때) · 이어지는 PR · 마일스톤

## 주요 변경

- 핵심 로직 · 모듈 위주

## 확인

- [ ] `npm test` · `npm run typecheck` · `npm run lint`
- [ ] `npx supabase test db` (DB 를 바꿨을 때)
- [ ] 시뮬레이터 / 웹 미리보기 (화면을 바꿨을 때) — 확인한 것 · 못 한 것
- [ ] 처리방침 · README · ENVIRONMENTS.md 반영 (해당 시)

## 머지 후 (해당 시)

- 마이그레이션: `npm run sb:dev` → `npm run sb:prod`
- Edge Function 배포 · 삭제, 시크릿 등록 · 해제

## 리뷰어 참고

- 특히 봐 줬으면 하는 곳, 의도한 트레이드오프
```

PR 본문에는 비밀값 · 프로젝트 키 · 개인 이메일을 적지 않는다.

## 4. 브랜치와 머지

- **브랜치 이름**: `<type>/<이슈 번호>-<짧은-kebab>` (예: `feat/42-web-ocr-paddle`). 이슈가 없으면 번호는 뺀다.
  Claude 세션이 만든 브랜치는 `claude/<짧은-kebab>` 도 허용.
- **Draft PR**: 방향 · 설계 합의가 먼저 필요하면 Draft 로 열어 범위를 고정한다.
- **머지 방식**:
  - **Squash and merge (기본)**: 리뷰 반영 · 자잘한 수정 커밋을 PR 하나의 커밋으로 합쳐 `main` 에 넣는다.
  - **Rebase and merge**: PR 안의 커밋이 하나하나 의미 있고 정돈돼 있을 때만 (예: 코드 커밋 + 문서 커밋을 나눠 두고 싶을 때).
  - `main` 에 머지 커밋은 만들지 않는다.
- **푸시 · 머지는 사람이**: Claude 는 사용자 승인 없이 푸시하지 않고, PR 을 머지하지 않는다.
