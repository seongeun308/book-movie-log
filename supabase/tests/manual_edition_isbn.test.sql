-- pgTAP: `npx supabase test db`
-- 직접 등록한 판본에는 ISBN 을 넣지 못함 (공유 캐시의 ISBN 자리를 차지하지 못하게)
begin;
select plan(5);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'a@test.dev');

insert into works (id, type, source, source_id, title) values
  ('aaaaaaaa-0000-0000-0000-000000000001', 'book', 'kakao', '9780000000011', '공유 책');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$insert into editions (id, work_id, source, publisher, created_by) values
    ('eeeeeeee-0000-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-000000000001', 'manual', '출판사',
     '11111111-1111-1111-1111-111111111111')$$,
  'ISBN 없는 직접 등록은 됨');

select throws_ok(
  $$insert into editions (work_id, source, isbn13, created_by) values
    ('aaaaaaaa-0000-0000-0000-000000000001', 'manual', '9780000000011',
     '11111111-1111-1111-1111-111111111111')$$,
  '23514', null, '직접 등록에 ISBN 을 넣으면 거절');

select throws_ok(
  $$update editions set isbn13 = '9780000000011' where id = 'eeeeeeee-0000-0000-0000-000000000001'$$,
  '23514', null, '나중에 ISBN 을 붙이는 것도 거절');

reset role;

select lives_ok(
  $$insert into editions (work_id, source, source_id, isbn13) values
    ('aaaaaaaa-0000-0000-0000-000000000001', 'kakao', '9780000000011', '9780000000011')$$,
  '검색으로 가져온 판본은 ISBN 을 가짐');

select is(
  (select source from editions where isbn13 = '9780000000011'), 'kakao',
  'ISBN 으로 찾으면 공유 판본만 나옴');

select * from finish();
rollback;
