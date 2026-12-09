---
name: sim-test
description: 이 앱(dev.bookmovielog.app)을 iOS 시뮬레이터에서 직접 띄워 화면·흐름을 확인할 때. 딥링크 이동, 재실행, 한글 입력, 탭 씹힘·dev 오버레이 회피 요령.
---

# 시뮬레이터에서 앱 확인

`mcp__Claude_Code_iOS_Simulator__control` 로 확인한다. 사용자가 보고 싶어 하면 먼저 `attach`.

## 앱 띄우기
- dev 빌드는 이미 설치돼 있다(번들 `dev.bookmovielog.app`). Metro가 떠 있으면 JS 수정은 핫리로드로 바로 반영.
- **새 라우트 파일**(`src/app/**`)을 추가했거나 라우트가 안 열리면 재실행:
  `xcrun simctl terminate booted dev.bookmovielog.app && xcrun simctl launch booted dev.bookmovielog.app`
- Metro 는 대상을 골라 띄운다: `npm run start:local` (로컬 Supabase · 샘플 계정) 또는 `npm run start:dev` (원격 dev · 테스트 계정). `npx expo start` 를 바로 쓰지 않는다 — 대상 파일을 안 읽음 (supabase/ENVIRONMENTS.md).
- 네이티브 모듈을 추가했을 때만 다시 빌드: `npm run ios:local -- --device "<시뮬레이터 이름>"` (또는 `ios:dev`, 오래 걸리니 백그라운드로, `LANG=en_US.UTF-8`).

## 화면 이동은 딥링크가 빠르다
`open_url` 로 `bookmovielog://<경로>` — 예: `reviews`, `quotes`, `work/<workId>`, `work/<workId>/reviews`, `work/<workId>/quotes`.
작품 id가 필요하면 원격 DB를 **읽기 전용**으로 조회: `npx supabase db query --remote --read-only "<select ...>"`
(여러 문장을 넣으면 마지막 결과만 나오니 한 문장씩, 또는 `string_agg`로 한 줄에 모은다.)

## 좌표
- 스크린샷 픽셀 ÷ 약 2.947 = 탭 좌표(point, 402×874). 스크린샷은 `scale` 0.2~0.3이면 충분.

## 자주 걸리는 것
- **탭이 반응 없음**: 전환·스크롤 관성 중 탭은 씹힌다. 스크린샷을 한 번 더 찍어 늦게 반응했는지 보고, 아니면 다시 탭.
- **오른쪽 아래 톱니(Expo dev Tools)** 오버레이가 그 부근 탭을 가린다. 앱 버그 아님 — 스크롤해서 대상을 옮긴 뒤 탭.
- **한글 입력**: `text` 주입이 안 된다(붙여넣기 차단). 텍스트 칸을 탭해 한글 키보드를 띄우고 자모 키를 하나씩 탭한다.
  키보드가 올라온 상태의 대략 위치(point): ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ 줄 y≈611, ㅁㄴㅇㄹㅎㅗㅓㅏㅣ 줄 y≈664, ㅋㅌㅊㅍㅠㅜㅡ 줄 y≈719 (매번 스크린샷으로 확인).
  숫자 칸(키패드)에서는 숫자·`:` 키를 그대로 탭.
- 영문은 키보드 영문 전환 후 탭. 테스트 문구는 짧게(예: "무덤").

## 확인할 때
- 저장 흐름은 화면만 보지 말고 필요하면 원격 DB를 `--read-only`로 조회해 실제 값이 바뀌었는지 본다(예: 수정 시 빠진 컬럼 버그).
- 테스트로 만든 데이터는 앱의 삭제 흐름으로 지워도 되지만, 사용자가 원래 가진 데이터는 건드리지 않는다.
- 계정 생성·비밀번호 입력은 하지 않는다.
- 보고에는 확인한 것 / 못 한 것을 나눠 적는다.
