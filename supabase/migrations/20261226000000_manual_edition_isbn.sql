-- 직접 등록한 판본(source 'manual')에는 ISBN 을 넣지 못함
-- isbn13 은 전체에서 하나(unique)라, 직접 등록한 판본이 ISBN 을 가지면 그 자리를 차지함:
--   import-work 가 service role 로 ISBN 을 찾을 때 만든 사람에게만 보이는 판본을 집어
--   다른 사용자가 엉뚱하거나 보이지 않는 작품에 연결되고, 그 판본의 cover_url 을 서버가 받아 오게 됨.
-- 앱의 직접 등록(repositories/works.ts createManualWork)은 ISBN 을 보내지 않음 — API 를 직접 부르는 경우를 막음.

alter table public.editions
  add constraint editions_manual_no_isbn check (source <> 'manual' or isbn13 is null);
