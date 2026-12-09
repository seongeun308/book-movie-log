# Supabase 환경 — local · dev · prod

|           | local                           | dev                                               | prod                               |
| --------- | ------------------------------- | ------------------------------------------------- | ---------------------------------- |
| 어디      | Docker (`npx supabase start`)   | 원격 무료 프로젝트 (서울)                         | 원격 무료 프로젝트 (서울)          |
| ref       | —                               | `supabase/projects.json` 의 `dev`                 | `supabase/projects.json` 의 `prod` |
| 붙는 앱   | 개발 빌드                       | 개발 빌드 · EAS `development` · `preview`         | EAS `production` 만                |
| 데이터    | 시드 샘플 (`npm run db:sample`) | 테스트 데이터 — 지워도 됨                         | 실제 사용자                        |
| 로그인    | 샘플 계정 버튼                  | 테스트 계정 버튼 (`.env.dev`), 소셜은 필요할 때만 | 카카오 · Google (· Apple)          |
| cron      | 안 돎                           | 돎 (Vault 값 넣으면)                              | 돎                                 |
| DB 테스트 | `npx supabase test db`          | —                                                 | —                                  |

앱이 어느 환경에 붙었는지는 `EXPO_PUBLIC_SUPABASE_URL` 과 `projects.json` 으로 판단한다 (`src/domain/supabaseTarget.ts`).
개발 빌드가 prod 나 모르는 주소에 붙으면 시작할 때 경고가 뜨고, 개발용 로그인 버튼은 숨는다.

## 앱 쪽 설정

- 개발 빌드: 실행 명령으로 대상을 고른다. Expo 의 자동 `.env` 로딩은 끄고 정한 파일만 읽는다 (`scripts/env-run.mjs`).

  | 명령                                              | 읽는 파일               | 붙는 곳       |
  | ------------------------------------------------- | ----------------------- | ------------- |
  | `npm run start:local` · `ios:local` · `web:local` | `.env` + `.env.localdb` | 로컬 Supabase |
  | `npm run start:dev` · `ios:dev` · `web:dev`       | `.env` + `.env.dev`     | 원격 dev      |
  - `.env` 는 공통 값(Google 클라이언트 ID 등)만. Supabase 주소 · 키가 있으면 실행이 거부된다.
  - `.env.dev` 가 prod 주소면, `.env.localdb` 가 로컬 주소가 아니면 실행이 거부된다.
  - prod 주소 · 키는 개발 PC 파일에 두지 않는다. 예시는 `.env*.example`.
  - 워크트리에 파일이 없으면 메인 체크아웃의 파일을 쓴다.
  - Expo 는 개발 모드에서 `.env` · `.env.development` · `.env.local` · `.env.development.local` 을 **실행 중에 다시 읽어** 고른 대상을 덮어쓴다. 그래서 이 파일들에 Supabase · 개발 로그인 값이 있으면 실행이 거부된다.

- EAS 빌드: 프로필별 EAS environment 변수 (`eas.json` 의 `environment`)
  - `development` · `preview` → dev 프로젝트 URL · anon 키
  - `production` → prod 프로젝트 URL · anon 키
  - 넣는 법: `npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_SUPABASE_URL --value ... --visibility plaintext`

## 원격 명령 — 늘 환경을 명시

`supabase link` 에 기대지 않고 `npm run sb:dev` / `npm run sb:prod` 를 쓴다 (`scripts/sb.mjs` 가 `--remote=<ref>` 를 붙임).

```bash
npm run sb:dev -- db push
npm run sb:dev -- functions deploy --use-api
npm run sb:dev -- secrets set --env-file supabase/functions/.env  # 비밀값은 늘 파일로 (명령줄에 쓰면 화면에 찍힘)
npm run sb:prod -- db push
```

### 배포 순서

1. PR 머지
2. **dev** 에 `db push` → 함수 배포 → 시뮬레이터(테스트 계정)로 확인
3. 문제없으면 **prod** 에 같은 순서로

## dev 프로젝트 처음 만들 때 (한 번)

1. 대시보드에서 새 프로젝트 (Region: Seoul) → ref 를 `supabase/projects.json` 의 `dev` 에 넣고 커밋
2. `npm run sb:dev -- db push` — 모든 마이그레이션
3. `npm run sb:dev -- functions deploy --use-api` — 모든 함수 (`refresh-works` 는 `config.jsonc` 에서 JWT 검증 끔)
4. Edge Function 비밀값: `npm run sb:dev -- secrets set --env-file <파일>` — 이름은 prod 와 같게
   (TMDB · 카카오 · KOBIS · 국립중앙도서관 키, `CRON_SECRET`, `KAKAO_ADMIN_KEY`; Apple 은 보류)
5. cron 용 Vault 값 2개 — dev 대시보드 SQL Editor 에서
   `refresh_works_url` (= `https://<dev-ref>.supabase.co/functions/v1/refresh-works`), `refresh_works_cron_secret` (= 4의 `CRON_SECRET`)
6. Authentication → Add user 로 테스트 계정 → `.env.dev` 의 `EXPO_PUBLIC_DEV_LOGIN_EMAIL` · `EXPO_PUBLIC_DEV_LOGIN_PASSWORD`
7. `.env.dev.example` 을 `.env.dev` 로 복사해 dev 주소 · 키를 채우고 `npm run start:dev`

참고: 무료 프로젝트는 7일 동안 요청이 없으면 일시 정지된다 — 대시보드에서 다시 켠다.
나중에 Pro 로 올리면 dev 를 같은 프로젝트의 영구 브랜치(Branching)로 옮길 수 있다 — 앱 쪽은 URL · 키만 바뀜.
