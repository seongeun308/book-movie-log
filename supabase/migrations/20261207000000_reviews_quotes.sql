-- M4 리뷰 · 문장 카드 (PLANNING §4.8 · §4.9) — 앱 domain/review.ts · domain/quote.ts 와 같은 규칙

-- 문장 카드: 작성 회차는 본인 것이고 같은 작품이어야 함
create or replace function public.check_quote_record()
returns trigger
language plpgsql
as $$
declare
  rec public.records%rowtype;
begin
  if new.record_id is null then
    return new;
  end if;
  select * into rec from public.records where id = new.record_id;
  if not found or rec.user_id <> new.user_id or rec.work_id <> new.work_id then
    raise exception 'record not found' using errcode = 'foreign_key_violation';
  end if;
  return new;
end;
$$;

create trigger check_quote_record
  before insert or update of record_id, work_id, user_id on public.quote_cards
  for each row execute function public.check_quote_record();

-- 위치 정보 모양: 페이지 1 이상, 장면 시간 "1:23:45" / "23:45" (앱 formatTimecode), 스타일 테마 5가지
alter table public.quote_cards
  add constraint quote_cards_page_positive check (page is null or page >= 1),
  add constraint quote_cards_timecode_format
    check (timecode is null or timecode ~ '^([0-9]{1,3}:[0-5][0-9]|[0-9]{1,3}:[0-5][0-9]:[0-5][0-9])$'),
  add constraint quote_cards_style_theme
    check (style ->> 'theme' is null or style ->> 'theme' in ('paper', 'ivory', 'sage', 'slate', 'night'));

-- 리뷰: 한 줄 기록이나 감상평 중 하나는 있어야 함
alter table public.reviews
  add constraint reviews_has_text
    check (coalesce(btrim(one_liner), '') <> '' or coalesce(btrim(body), '') <> '');

-- 04 상세 · 04-2: 회차별 카드
create index quote_cards_record_idx on public.quote_cards (record_id) where deleted_at is null;
