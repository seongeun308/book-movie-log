# repositories/

데이터 접근 계층 (IMPLEMENTATION §0-A, §2.3).

- 화면 → `queries/` 훅 → **여기** → 로컬 DB / Supabase. 화면·컴포넌트는 Supabase를 직접 import 하지 않음 (ESLint로 막음).
- 쓰기는 `newId()`(UUID v7)로 만든 id로 insert, 삭제는 `deleted_at` 소프트 삭제.

## 오프라인 · 동기화 (Phase 2 ①, `local/`)

- **기기(iOS · Android)**: 기록 · 리뷰 · 문장 · 목표 · 찜은 expo-sqlite 로컬 DB(`local/db.ts`)에 바로 쓰고 쓰기 큐(outbox)에 쌓음.
  리스트 · 캘린더 · 상세 · 리뷰 · 문장 · 목표 · 찜 · 설정 읽기도 로컬 DB. 각 함수는 `LOCAL_DB_ENABLED` 로 분기하고
  아래 기존 Supabase 코드는 웹에서 그대로 씀.
- **웹**: `local/db.web.ts` (`LOCAL_DB_ENABLED = false`) — 지금처럼 Supabase 직결.
- **동기화**(`local/sync.ts`): 큐를 순서대로 올림(최근 수정 우선 — `update … where updated_at <= 수정 시각`) →
  `server_updated_at` 커서로 증분 받기(2분 겹침), 작품 · 판본은 `sync_pull_works` · `sync_pull_editions` RPC.
  규칙(오류 분류 · 재시도 간격 · 커서 · v_work_summary/v_calendar_entries 로컬 계산)은 `domain/sync.ts` + Vitest,
  서버 쪽은 `20261214000000_offline_sync.sql`(`set_sync_times` 트리거) + pgTAP.
- **온라인 전용**: 검색 · 작품 등록(Edge Function), 표지 바꾸기(Storage), 통계 그래프 RPC, 내 기록 내용 검색,
  백업 내보내기, 설정 · 닉네임 바꾸기, 계정 삭제. 오프라인이면 `ApiError('network')`.
- 회차 번호가 다른 기기와 겹치면 올릴 때 다음 번호로 다시 매기고, 같은 해·종류 목표와 같은 작품의 찜은 서버 행에 합침.
  나중에 더해진 테이블(`ADDED_TABLES` — 찜)은 서버에 없으면 건너뛰고, 기기가 처음 받을 때는 커서와 상관없이 전부 받음.
  서버 규칙이 거절한 변경은 버리고 서버 값으로 되돌림(27 알림).
- **계정 · 로그아웃**: 로컬 DB 파일은 계정마다 따로(`local-<userId>.db`). 다른 계정으로 로그인해도 이전 계정의
  올리지 못한 변경은 지우지 않고, 그 계정으로 다시 로그인하면 이어서 올라감. 로그아웃 때만 그 계정 파일을 지움 —
  남은 변경이 있으면 먼저 올려 보고, 그래도 남으면 확인(`signOutConfirm` · `canDiscardLocal`)을 받은 뒤에만.
