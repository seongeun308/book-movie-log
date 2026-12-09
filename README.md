# Book Movie Log

보고 읽은 것을 **기록하고**, 내 서재처럼 **전시하고**, 취향을 **돌아보는** 영화·책 통합 기록 앱.

기존 기록 앱은 대부분 영화나 책 중 하나에 치우쳐 있고, 모은 기록을 "보는 즐거움"이 약합니다.
이 앱은 영화와 책을 한곳에서 기록하고, 포스터 벽·책장처럼 시각적인 컬렉션으로 보여 주는 것을 목표로 합니다.

> 1인 개발 · iOS 우선 (같은 코드로 웹·Android 빌드 유지) · MVP와 정식 출시 기능 대부분 구현, 스토어 출시 준비 중

## 주요 기능

| 구분      | 기능                                                                                                             |
| --------- | ---------------------------------------------------------------------------------------------------------------- |
| 검색·등록 | 영화·책 통합 검색(제목 · 감독 · 출연진 · 저자), 입력하는 대로 미리보기, ISBN 바코드, 직접 등록, 책 판본 묶기     |
| 기록      | 예정 / 진행 중 / 완료 상태와 날짜, 재관람·재독(회차), 관람 방식 · 태그, 읽은 쪽 진행률                           |
| 리뷰·문장 | 0.5 단위 별점, 한 줄 기록, 감상평, 스포일러 표시, 문장 카드 (책 페이지를 찍어 글자 인식)                         |
| 작품·인물 | 작품 정보 카드, 책 목차 · 같은 저자의 다른 책 · 영화 원작 책, 감독·배우·저자 상세                                |
| 돌아보기  | 주·월·년 캘린더, 필터·정렬 리스트, 통계 그래프, 올해 목표, 연말 리캡, 읽는 중인 책 리마인드                      |
| 전시      | 포스터 벽(액자·조명), 표지 대표색과 판형으로 만든 책등 책장, 쌓아보기, 살롱 배치 · 벽지 · 소품 꾸미기, 책등 사진 |
| 내보내기  | 문장 카드 · 기록 카드 · 리뷰 이미지 공유, 데이터 백업(JSON · CSV)                                                |
| 공통      | 오프라인 기록과 동기화, 라이트 / 다크 모드, 소셜 로그인(Apple · Google · 카카오), 계정 삭제, 웹 전용 레이아웃    |

## 기술 스택

| 영역                | 사용 기술                                                                                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 앱                  | Expo SDK 58, Expo Router, React Native 0.88, React 19, TypeScript (strict), React Compiler                                                                         |
| 서버 상태 · 로컬 DB | TanStack Query v5, expo-sqlite (오프라인 쓰기 큐 · 동기화)                                                                                                         |
| 백엔드              | Supabase — Postgres, Auth, Edge Functions(Deno), Row Level Security, pg_cron                                                                                       |
| 기기 기능           | expo-camera (바코드), iOS Vision · ML Kit 글자 인식(로컬 네이티브 모듈), react-native-view-shot                                                                    |
| 검증·날짜           | zod, dayjs                                                                                                                                                         |
| 테스트              | Vitest (도메인 규칙), pgTAP (DB 규칙·RLS), Maestro (핵심 흐름 E2E)                                                                                                 |
| 품질                | ESLint (expo 설정 + 계층 규칙), Prettier                                                                                                                           |
| 외부 데이터         | TMDB · KOBIS (영화), 카카오 책 검색 · 국립중앙도서관 (도서 · 저자 전거), 위키데이터 · 위키백과 (인물 보강), Google Cloud Vision (웹 OCR) — 모두 Edge Function 경유 |

## 아키텍처

```mermaid
flowchart LR
  subgraph App[Expo 앱]
    R[app/ 라우트] --> F[features/ 화면]
    F --> C[components/ 공용 UI]
    F --> Q[queries/ TanStack Query 훅]
    Q --> Repo[repositories/ 데이터 접근]
    Repo --> L[(SQLite<br/>쓰기 큐)]
    F -.규칙 판단.-> D[domain/ 순수 TS 규칙]
  end
  Repo --> DB[(Supabase Postgres<br/>RLS · 트리거 · 뷰 · RPC)]
  L -. 동기화 .-> DB
  App --> EF[Edge Functions<br/>외부 API 프록시 · 캐시]
  EF --> API[TMDB · KOBIS · 카카오 · 국립중앙도서관 …]
```

**설계 원칙**

- **화면은 데이터 저장소를 모름** — 화면 → `queries/` → `repositories/` → Supabase 한 방향으로만 흐릅니다. 화면·컴포넌트에서 Supabase를 직접 import 하면 ESLint 에러가 납니다.
- **오프라인 우선 기록** — 클라이언트 UUID v7, 모든 행의 `updated_at`, 소프트 삭제(`deleted_at`)를 처음부터 지켰습니다. 덕분에 `repositories/` 아래에 SQLite 쓰기 큐를 붙여, 화면 코드를 거의 바꾸지 않고 오프라인 기록과 "최근 수정 우선" 병합을 넣었습니다.
- **규칙은 두 곳에서 같은 결과로** — 상태 전이·캘린더·평점 규칙은 `domain/`(순수 TypeScript, 단위 테스트)에서 판단하고, DB에도 같은 규칙을 제약·트리거·뷰로 한 번 더 둡니다. Edge Function이 쓰는 규칙은 `npm run sync:edge`로 같은 소스를 복사해 씁니다.
- **API 키는 앱에 두지 않음** — 외부 API 호출은 모두 Edge Function을 거치고, 키는 Supabase secrets에만 둡니다. 외부 데이터는 각 서비스 약관에 맞춰 캐시합니다(TMDB 6개월 갱신, 카카오 결과는 영구 저장하지 않음).

## 도메인 규칙

기록 앱에서 가장 헷갈리기 쉬운 부분을 규칙으로 고정하고 테스트로 지킵니다 ([src/domain/](src/domain/)).

**상태와 날짜**

```
[예정] ──▶ [진행 중] ──▶ [완료]
  └──────────────────────▲      영화는 대부분 예정 → 완료로 바로 감
```

- 상태마다 날짜를 따로 보관합니다 (`planned_date`, `started_date`, `finished_date`). 상태를 바꿔도 이전 날짜는 지우지 않습니다.
- 캘린더에는 **현재 상태의 날짜만** 표시합니다. 3/1에 읽기 시작해 3/10에 다 읽으면 캘린더에는 3/10 "읽음"만 남습니다.
- 날짜는 `YYYY-MM-DD` 문자열(`date` 타입)로 저장해 시간대 때문에 하루가 밀리는 문제를 막습니다.

**회차 (재관람·재독)**

- 한 작품에 회차가 여러 개 달리고, 회차마다 상태·날짜·평점·리뷰를 따로 가집니다. 상태가 바뀐다고 회차가 늘지는 않습니다.
- 작품의 대표 평점은 **가장 최근 회차의 평점**입니다. 상세 화면에는 "전체 평균 ★4.0 · 3회"를 함께 보여 줍니다.

**리뷰**

- 완료한 회차에만 쓸 수 있습니다. 완료를 진행 중으로 되돌리면 리뷰를 지우지 않고 숨기고, 다시 완료하면 복원합니다 (DB 트리거로도 보장).

**책 판본**

- 리커버·양장·번역본은 ISBN별 판본(Edition)으로 저장하고, 회차마다 어떤 판본으로 읽었는지 기록합니다.
- 검색 결과 제목에서 `"데미안 (100쇄 기념 리커버)"` → 제목 `데미안` + 판본 `100쇄 기념 리커버`처럼 판본 표시를 떼어 내고, 정규화한 제목 + 저자로 같은 작품을 추정해 묶습니다. 자동으로 합치지는 않고 사용자가 고르게 합니다.

## 데이터베이스

[supabase/migrations/](supabase/migrations/) · 테스트 [supabase/tests/](supabase/tests/)

- **공유 캐시와 사용자 데이터 분리** — 작품(`works`)·판본(`editions`)·인물은 외부 API 정보를 모든 사용자가 함께 쓰는 캐시이고, 쓰기는 Edge Function(service role)만 할 수 있습니다. 기록·리뷰·문장 카드는 RLS로 본인 데이터만 접근합니다. 사용자가 직접 등록한 작품은 만든 사람에게만 보입니다.
- **뷰와 RPC** — `v_calendar_entries`(캘린더 노출 규칙), `v_work_summary`(사용자별 작품 1행), 통계 집계, 검색 결과에 내 기록 붙이기(`search_recorded_works`). 뷰와 기록 조회 RPC는 `security_invoker`로 호출자의 RLS가 그대로 적용됩니다.
- **제약** — 평점은 `0.5 ~ 5.0`, 0.5 단위만 허용. 한 줄 기록 100자. 사용자·작품·회차 조합은 유일.
- **주기 작업(pg_cron)** — 외부 API 캐시 갱신(`refresh-works`), 탈퇴 계정 데이터 보존 기간 정리.

## 성능: 검색 응답 시간

검색 한 번은 Edge Function 하나가 외부 API 네 곳(TMDB 영화 · TMDB 인물 · KOBIS · 카카오)을 동시에 부르고, 결과에 내 기록을 붙여 돌려줍니다. 앱(iOS 네트워크 로그)과 서버(구간별 `Server-Timing` 로그)를 요청 단위로 맞대어 병목을 찾고 줄였습니다.

| 지표 (dev, iOS 시뮬레이터) | 이전    | 이후    | 한 일                                                                     |
| -------------------------- | ------- | ------- | ------------------------------------------------------------------------- |
| 첫 검색 (앱 기준)          | 3,836ms | 1,299ms | 검색 화면이 열릴 때 함수를 미리 깨워 콜드 스타트를 타이핑 뒤로 숨김       |
| 서버 밖 시간 (중간값)      | 228ms   | 107ms   | 로그인 확인을 Auth 서버 왕복(`getUser`) 대신 공개키 검증(`getClaims`)으로 |

그 전에 범위별 요청을 한 번으로 합치고, 입력 디바운스 · 한글 조합 대기 · 인물 검색 1.5초 제한 · 결과 10분 캐시를 넣었습니다.

## 디자인 시스템

[src/theme/tokens.ts](src/theme/tokens.ts)

- 영화는 슬레이트, 책은 샌드 색으로 앱 전체(캘린더·배지·통계)에서 일관되게 구분합니다.
- 라이트·다크 토큰 모두 **WCAG 대비비를 계산해** 정했습니다. 본문 4.5:1 이상, 별점·장르 점·상태를 전하는 선 같은 그래픽 요소는 3:1 이상을 기준으로 삼았습니다.
- 영화·책 색은 색상뿐 아니라 **밝기 차이**로도 구분되게 해서 색약 사용자도 알아볼 수 있게 했습니다.
- 영화·책 공통 장르 12개에 고정 색을 두고, 다크 배경에서 묻히는 장르만 다크용 색을 따로 씁니다.
- 글꼴: Noto Sans KR (UI), Noto Serif KR (문장 카드).

## 폴더 구조

```
src/
├─ app/            Expo Router 라우트 (진입점만)
├─ features/       화면 조립 (search, work, record, library, stats, export …)
├─ components/     공용 UI (Button, Chip, Segmented, StatusBadge, RatingStars, Cover …)
├─ domain/         순수 TS 도메인 규칙 + 단위 테스트
├─ queries/        TanStack Query 훅 · 쿼리 키
├─ repositories/   데이터 접근 계층 (Supabase · SQLite 동기화)
├─ theme/          디자인 토큰 · 테마
└─ lib/            Supabase 클라이언트, UUID, 날짜 유틸
modules/           로컬 네이티브 모듈 (글자 인식)
supabase/
├─ migrations/     스키마 · RLS · 트리거 · 뷰 · RPC · cron
├─ functions/      Edge Functions (search, import-work, person, author, ocr, refresh-works, delete-account …)
├─ seed.sql        공통 장르 · 장르 매핑
├─ tests/          pgTAP 테스트
└─ ENVIRONMENTS.md local · dev · prod 환경 안내
scripts/           실행 대상 고르기(env-run), 원격 Supabase 명령(sb), Edge용 domain 복사
.maestro/          E2E 흐름
```

## 실행하기

Supabase 환경은 **local**(Docker) · **dev**(원격 개발용) · **prod**(운영) 세 개로 나뉩니다. 개발 빌드는 실행 명령으로 local 또는 dev를 고르고, prod에는 붙지 않습니다. 자세한 내용은 [supabase/ENVIRONMENTS.md](supabase/ENVIRONMENTS.md).

```bash
npm install
cp .env.example .env                  # 공통 값 (Google 클라이언트 ID)
cp .env.localdb.example .env.localdb  # 로컬 Supabase 주소 · 키
cp .env.dev.example .env.dev          # 원격 dev 프로젝트 주소 · 키 · 테스트 계정
```

```bash
npm run start:local    # 로컬 Supabase 로 Metro 시작
npm run start:dev      # 원격 dev 프로젝트로 Metro 시작
npm run web:dev        # 웹으로 빠르게 확인
npm run ios:dev        # iOS 개발 빌드를 새로 만들 때 (네이티브 모듈 추가 시)
```

Expo가 자동으로 읽는 `.env.local` 등에 Supabase 값이 있으면 실행 대상을 덮어쓰므로, 실행 스크립트가 시작 전에 막습니다.

로컬 Supabase (Docker 필요):

```bash
npx supabase start
npx supabase db reset     # 마이그레이션 + 시드
npx supabase test db      # pgTAP 테스트
```

원격 프로젝트 명령은 대상이 이름에 드러나는 래퍼로만 실행합니다 (dev 먼저, 확인 후 prod).

```bash
npm run sb:dev -- db push
npm run sb:dev -- functions deploy --use-api
npm run sb:prod -- db push
```

비밀값은 명령줄에 쓰지 않고 `secrets set --env-file <파일>`로 넘깁니다.

## 테스트와 검사

```bash
npm test                  # 도메인 규칙 단위 테스트 (Vitest, 705개)
npm run typecheck
npm run lint
npx supabase test db      # DB 규칙 · RLS (pgTAP)
maestro test .maestro     # 핵심 흐름 E2E (iOS 시뮬레이터)
```

## 진행 상황

**MVP (M0~M8)**

- [x] M0 기반 — 디자인 토큰, 공용 컴포넌트, 탭 구조, 도메인 규칙, DB 스키마
- [x] M1 인증 — Google · 카카오 로그인, 라우트 가드, 온보딩 (Apple 로그인은 코드만 준비, 유료 개발자 계정 등록 후 활성화)
- [x] M2 검색 · 등록 — 외부 API 프록시, 판본 묶기, 상태·날짜 시트, 직접 등록
- [x] M3 작품 상세 · 회차
- [x] M4 리뷰 · 문장 카드
- [x] M5 리스트 · 필터
- [x] M6 캘린더 (월 · 주 · 년)
- [x] M7 홈 · 기본 통계 · 서재
- [x] M8 MY · 설정 · 계정 삭제 · 저장 실패 알림 — TestFlight 배포는 남음

**정식 출시 (Phase 2)**

- [x] 오프라인 · 동기화
- [x] 웹 레이아웃 (W1~W21)
- [x] 서재 — 포스터 벽, 책등 책장, 쌓아보기, 꾸미기
- [x] 통계 확장
- [x] OCR · 바코드 · 진행률
- [x] 이미지 내보내기
- [x] 목표 · 태그 · 관람 방식 · 백업
- [x] 이용약관 · 개인정보 처리방침, 개발 · 운영 환경 분리
- [ ] TestFlight · App Store 출시
- [ ] Android 검증 · Play 스토어 출시

**이후** — 홈 화면 위젯. (연말 리캡 · 살롱 배치 · 책등 사진은 먼저 구현)

## 데이터 출처

영화 정보와 포스터는 [TMDB](https://www.themoviedb.org/) API를 사용합니다.
This product uses the TMDB API but is not endorsed or certified by TMDB.

국내 영화 정보는 영화진흥위원회 [KOBIS](https://www.kobis.or.kr/) 오픈 API, 도서 정보는 [카카오 책 검색](https://developers.kakao.com/)과 [국립중앙도서관](https://www.nl.go.kr/) API를 사용합니다.
