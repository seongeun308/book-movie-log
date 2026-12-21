---
name: commit-check
description: 이 저장소에서 커밋하기 전 점검과 커밋 메시지 형식. 사용자가 "커밋해줘"라고 하거나 마일스톤 작업을 마무리할 때. 푸시는 사용자 승인 후에만.
---

# 커밋 전 점검과 커밋

규칙 전체(커밋 단위 · type · PR 단위 · 본문 템플릿)는 저장소 루트 `CONTRIBUTING.md`. 여기는 실행 순서만.

## 1. 점검
```bash
npm test && npm run typecheck && npm run lint
```
실패하면 커밋하지 않고 고친다. 실패를 그대로 남겨야 하면 사용자에게 출력과 함께 알린다.

## 2. 넣으면 안 되는 것 확인
```bash
git status --short
git add -A && git diff --cached --name-only | grep -iE '(^|/)\.env|secret|credential|^docs/|settings\.local' 
```
- 걸리는 파일이 있으면 스테이징에서 빼고 사용자에게 알린다.
- `docs/`는 별도 비공개 저장소 — 커밋 금지. 공개 저장소에 개인 gmail 금지.
- git 이메일이 noreply인지: `git config user.email` 이 `...@users.noreply.github.com` 이어야 한다.
- 다른 세션이 같은 폴더에서 작업 중이면 `git add -A` 대신 내 파일만 경로로 add.

## 3. 메시지 형식
제목과 본문 사이에 **빈 줄**(빠뜨려서 amend한 이력 있음). heredoc으로:
```bash
git commit -F - <<'EOF'
feat(m5): 08 리스트, 16 필터 시트

- 변경 요약 한 줄씩 (한국어)
- 마이그레이션: <파일 요지> / pgTAP <테스트>

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
EOF
```
- type · scope 는 `CONTRIBUTING.md` §2 표. 범위는 기존 로그(`git log --oneline -10`)도 참고.
- 기능 때문에 바뀐 문서(README · 처리방침 등)는 같은 PR 안의 별도 `docs` 커밋으로.
- 커밋 후 `git log -1 --format='%h%n%s%n---%n%b' | head -5` 로 제목/본문이 나뉘었는지 확인.

## 4. 푸시
- 사용자가 승인했을 때만 `git push origin main`. 하위 세션은 푸시하지 않는다.
- 새 마이그레이션이 있으면 푸시와 별개로 `npx supabase db push --remote`를 사용자가 해야 한다고 알린다.
