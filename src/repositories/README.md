# repositories/

데이터 접근 계층 (IMPLEMENTATION §0-A, §2.3).

- 화면 → `queries/` 훅 → **여기** → Supabase. 화면·컴포넌트는 Supabase를 직접 import 하지 않음 (ESLint로 막음).
- 각 저장소는 인터페이스(`types.ts`)와 Supabase 구현을 나눠 둔다. Phase 2에 expo-sqlite 로컬 구현으로 바꿔 끼울 때 화면 코드는 그대로.
- 쓰기는 `newId()`(UUID v7)로 만든 id로 insert, 삭제는 `deleted_at` 소프트 삭제.
