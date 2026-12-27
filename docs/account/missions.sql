-- =====================================================================
-- 이용자 임무 : 퍼블리시, 목록, 공유 코드, 좋아요, 신고, 만든 사람 차단
-- schema.sql, league.sql, league_v3.sql, league_v4.sql 다음에 실행한다. 다시 실행해도 된다
-- 원칙 : 표는 아무도 직접 읽거나 쓰지 못한다. 아래 함수로만 다룬다. 계정 번호는 밖으로 나가지 않는다
--        자료는 코드로 실행되지 않는다. 앱이 불러올 때 한 번 더 고치고 자른다(app/tool/custom.js 의 umFix)
-- =====================================================================
begin;

create table if not exists public.missions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z2-9]{8}$'),
  author uuid not null references auth.users (id) on delete cascade,
  nick text not null check (char_length(nick) between 1 and 12),
  title text not null check (char_length(title) between 4 and 24),
  cat text not null check (cat in ('심정지','심혈관','호흡곤란','알레르기','의식변화','외상','기도','환경','중독','감염','내과','소아')),
  lv text not null check (lv in ('기본','중급','고급')),
  doc jsonb not null check (jsonb_typeof(doc) = 'object' and pg_column_size(doc) <= 60000),
  shown boolean not null default true,          -- false 이면 목록에 없고 코드로만 열린다
  hid boolean not null default false,           -- 신고가 모이거나 운영자가 가린 임무
  cleared boolean not null default false,       -- 운영자가 확인하고 되살린 임무. 신고만으로 다시 가려지지 않는다
  ver integer not null default 1,
  plays integer not null default 0,
  passes integer not null default 0,
  likes integer not null default 0,
  made_at timestamptz not null default now(),
  at timestamptz not null default now()
);
create index if not exists missions_new on public.missions (at desc) where shown and not hid;
create index if not exists missions_author on public.missions (author);

create table if not exists public.mission_plays (
  mission uuid not null references public.missions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  best integer not null check (best between 0 and 100),
  at timestamptz not null default now(),
  primary key (mission, user_id)
);
create table if not exists public.mission_likes (
  mission uuid not null references public.missions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (mission, user_id)
);
create table if not exists public.mission_reports (
  mission uuid not null references public.missions (id) on delete cascade,
  reporter uuid not null references auth.users (id) on delete cascade,
  why text not null check (why in ('med','bad','real','copy','etc')),
  note text not null default '' check (char_length(note) <= 200),
  at timestamptz not null default now(),
  primary key (mission, reporter)
);
create table if not exists public.mission_mutes (    -- 이 사람이 만든 임무를 보지 않기
  user_id uuid not null references auth.users (id) on delete cascade,
  author uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (user_id, author)
);
create index if not exists mission_plays_user on public.mission_plays (user_id);
create index if not exists mission_likes_user on public.mission_likes (user_id);
create index if not exists mission_reports_user on public.mission_reports (reporter);
create index if not exists mission_mutes_author on public.mission_mutes (author);

alter table public.missions enable row level security;
alter table public.mission_plays enable row level security;
alter table public.mission_likes enable row level security;
alter table public.mission_reports enable row level security;
alter table public.mission_mutes enable row level security;
revoke all on public.missions, public.mission_plays, public.mission_likes, public.mission_reports, public.mission_mutes from public, anon, authenticated;

-- 자료 안의 모든 글자를 본다. 욕설, 전화번호, 주민등록번호, 메일, 인터넷 주소, 꺾쇠가 있으면 이유를 돌려준다
create or replace function public.mission_text(p jsonb) returns text
  language sql immutable set search_path = '' as $$
  with t as (select x #>> '{}' as s from jsonb_path_query(p, 'strict $.** ? (@.type() == "string")') x)
  select case
    when exists (select 1 from t where char_length(s) > 400) then 'long'
    when exists (select 1 from t where s ~ '[<>&`]') then 'mark'
    when exists (select 1 from t where regexp_replace(lower(s), '[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]', '', 'g') ~ '(시발|씨발|씨팔|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|개새끼|좆|존나|지랄|니애미|느금마|창녀|미친년|미친놈|섹스|강간|야동|fuck|shit|bitch|nigger|porn)') then 'word'
    when exists (select 1 from t where s ~ '01[016789][ .-]?[0-9]{3,4}[ .-]?[0-9]{4}' or s ~ '[0-9]{6} ?- ?[1-4][0-9]{6}' or s ~ '[A-Za-z0-9_.+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}') then 'person'
    when exists (select 1 from t where s ~* '(https?:|www\.|\.(com|net|kr)\M)') then 'link'
  end;
$$;

-- 화면에 넘기는 한 줄. 계정 번호 대신 내 것인지만 알린다
create or replace function public.mission_row(m public.missions, me uuid) returns jsonb
  language sql stable set search_path = '' as $$
  select jsonb_build_object('code', m.code, 'nick', m.nick, 'title', m.title, 'cat', m.cat, 'lv', m.lv, 'plays', m.plays, 'passes', m.passes, 'likes', m.likes, 'at', m.at, 'ver', m.ver,
    'shown', m.shown, 'mine', m.author = me, 'hid', m.hid and m.author = me,
    'pic', left(coalesce(m.doc #>> '{pts,0,pic}', ''), 8), 'bg', left(coalesce(m.doc #>> '{site,bg}', ''), 6), 'place', left(coalesce(m.doc #>> '{info,place}', ''), 24), 'dispatch', left(coalesce(m.doc #>> '{info,dispatch}', ''), 140),
    'liked', exists (select 1 from public.mission_likes l where l.mission = m.id and l.user_id = me),
    'best', (select p.best from public.mission_plays p where p.mission = m.id and p.user_id = me));
$$;

create or replace function public.mission_publish(p_doc jsonb, p_nick text, p_shown boolean default true, p_code text default null) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r public.missions;
  bad text;
  nk text := btrim(normalize(coalesce(p_nick, ''), nfc));
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  if exists (select 1 from public.league_bans b where b.user_id = me) then raise exception 'blocked'; end if;
  perform public.league_rate('mission_pub', 20, interval '1 day');
  if p_doc is null or jsonb_typeof(p_doc) <> 'object' or octet_length(p_doc::text) > 60000 then raise exception 'bad doc'; end if;
  if (p_doc ->> 'v') is distinct from '1' or jsonb_typeof(p_doc -> 'pts') is distinct from 'array' or jsonb_typeof(p_doc -> 'hosp') is distinct from 'array' or jsonb_typeof(p_doc -> 'info') is distinct from 'object' then raise exception 'bad doc'; end if;
  if char_length(nk) not between 1 and 12 or nk ~ '[<>&`]' or not public.league_nick_ok(nk) then raise exception 'bad nick'; end if;
  bad := public.mission_text(p_doc);
  if bad is not null then raise exception 'bad text %', bad; end if;
  if p_code is null then
    perform pg_advisory_xact_lock(hashtextextended('mission:' || me::text, 0));
    if (select count(*) from public.missions m where m.author = me) >= 50 then raise exception 'too many'; end if;
    insert into public.missions (code, author, nick, title, cat, lv, doc, shown)
      values (public.league_newcode(), me, nk, btrim(p_doc #>> '{info,title}'), p_doc #>> '{info,cat}', p_doc #>> '{info,lv}', p_doc, coalesce(p_shown, true)) returning * into r;
  else
    update public.missions m set doc = p_doc, nick = nk, title = btrim(p_doc #>> '{info,title}'), cat = p_doc #>> '{info,cat}', lv = p_doc #>> '{info,lv}', shown = coalesce(p_shown, true), ver = m.ver + 1, at = now(), cleared = false
      where m.code = p_code and m.author = me returning * into r;
    if r.id is null then raise exception 'none'; end if;
  end if;
  return public.mission_row(r, me);
end;
$$;

create or replace function public.mission_list(p_sort text default 'hot', p_cat text default null, p_find text default null, p_from integer default 0) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.mission_row(x.m, auth.uid()) order by x.n), '[]'::jsonb) from (
    select m, row_number() over (order by
        case when p_sort = 'new' then extract(epoch from m.at) end desc nulls last,
        case when p_sort = 'like' then m.likes end desc nulls last,
        case when p_sort not in ('new', 'like') then (m.likes * 3 + m.plays + 1) / power(extract(epoch from now() - m.made_at) / 86400 + 2, 1.3) end desc nulls last, m.at desc, m.id) as n
      from public.missions m
      where m.shown and not m.hid and (p_cat is null or m.cat = p_cat)
        and (coalesce(btrim(p_find), '') = '' or strpos(lower(m.title), lower(left(btrim(p_find), 24))) > 0 or strpos(lower(m.nick), lower(left(btrim(p_find), 24))) > 0)
        and not exists (select 1 from public.mission_mutes u where u.user_id = auth.uid() and u.author = m.author)
        and not exists (select 1 from public.league_bans b where b.user_id = m.author)
  ) x where x.n > greatest(0, least(coalesce(p_from, 0), 2000)) and x.n <= greatest(0, least(coalesce(p_from, 0), 2000)) + 20;
$$;

create or replace function public.mission_mine() returns jsonb
  language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(public.mission_row(m, auth.uid()) order by m.at desc), '[]'::jsonb) from public.missions m where m.author = auth.uid();
$$;

-- 코드로 열기. 가려진 임무와 차단된 사람의 임무는 만든 사람에게만 보인다
create or replace function public.mission_get(p_code text) returns jsonb
  language sql stable security definer set search_path = '' as $$
  select public.mission_row(m, auth.uid()) || jsonb_build_object('doc', m.doc) from public.missions m
    where m.code = upper(regexp_replace(left(coalesce(p_code, ''), 20), '[^A-Za-z0-9]', '', 'g'))
      and (m.author = auth.uid() or not m.hid and not exists (select 1 from public.league_bans b where b.user_id = m.author));
$$;

create or replace function public.mission_done(p_code text, p_score integer) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r public.missions;
  old integer;
  s integer := least(greatest(coalesce(p_score, 0), 0), 100);
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('mission_done', 200, interval '1 day');
  select * into r from public.missions m where m.code = p_code and not m.hid for update;
  if r.id is null then raise exception 'none'; end if;
  if r.author = me then return public.mission_row(r, me); end if;        -- 내 임무를 내가 하는 것은 세지 않는다
  select p.best into old from public.mission_plays p where p.mission = r.id and p.user_id = me;
  insert into public.mission_plays as p (mission, user_id, best) values (r.id, me, s) on conflict (mission, user_id) do update set best = greatest(p.best, excluded.best), at = now();
  update public.missions m set plays = m.plays + (old is null)::integer, passes = m.passes + (s >= 60 and coalesce(old, 0) < 60)::integer where m.id = r.id returning * into r;
  return public.mission_row(r, me);
end;
$$;

create or replace function public.mission_like(p_code text, p_on boolean) returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r public.missions;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('mission_like', 200, interval '1 day');
  select * into r from public.missions m where m.code = p_code and not m.hid for update;
  if r.id is null or r.author = me then raise exception 'none'; end if;
  if p_on then insert into public.mission_likes (mission, user_id) values (r.id, me) on conflict do nothing; else delete from public.mission_likes l where l.mission = r.id and l.user_id = me; end if;
  update public.missions m set likes = (select count(*) from public.mission_likes l where l.mission = r.id) where m.id = r.id returning * into r;
  return public.mission_row(r, me);
end;
$$;

-- 서로 다른 세 사람이 신고하면 운영자가 볼 때까지 가린다
create or replace function public.mission_report(p_code text, p_why text, p_note text default '') returns void
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  r public.missions;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('mission_report', 10, interval '1 day');
  select * into r from public.missions m where m.code = p_code for update;
  if r.id is null or r.author = me then return; end if;
  insert into public.mission_reports (mission, reporter, why, note) values (r.id, me, case when p_why in ('med','bad','real','copy') then p_why else 'etc' end, left(coalesce(p_note, ''), 200)) on conflict do nothing;
  if not r.cleared and (select count(*) from public.mission_reports x where x.mission = r.id) >= 3 then update public.missions m set hid = true where m.id = r.id; end if;
end;
$$;

create or replace function public.mission_mute(p_code text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  you uuid;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('mission_mute', 50, interval '1 day');
  select m.author into you from public.missions m where m.code = p_code;
  if you is null or you = me then return; end if;
  insert into public.mission_mutes (user_id, author) values (me, you) on conflict do nothing;
end;
$$;
create or replace function public.mission_unmute_all() returns void
  language sql security definer set search_path = '' as $$ delete from public.mission_mutes u where u.user_id = auth.uid(); $$;

create or replace function public.mission_remove(p_code text) returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  delete from public.missions m where m.code = p_code and m.author = auth.uid();
end;
$$;

-- 운영자용. SQL 편집기에서만 부른다 : select * from public.mission_queue;   select public.mission_judge('코드', true);
create or replace view public.mission_queue with (security_invoker = true) as
  select m.code, m.title, m.nick, m.hid, count(r.*) as reports, string_agg(distinct r.why, ',') as why, string_agg(nullif(r.note, ''), ' / ') as notes, max(r.at) as last
    from public.missions m join public.mission_reports r on r.mission = m.id group by m.id order by max(r.at) desc;
create or replace function public.mission_judge(p_code text, p_hide boolean) returns void
  language sql security definer set search_path = '' as $$ update public.missions m set hid = p_hide, cleared = not p_hide where m.code = p_code; $$;

revoke all on public.mission_queue from public, anon, authenticated;
revoke all on function public.mission_text(jsonb), public.mission_row(public.missions, uuid), public.mission_publish(jsonb, text, boolean, text), public.mission_list(text, text, text, integer), public.mission_mine(), public.mission_get(text), public.mission_done(text, integer), public.mission_like(text, boolean), public.mission_report(text, text, text), public.mission_mute(text), public.mission_unmute_all(), public.mission_remove(text), public.mission_judge(text, boolean) from public, anon, authenticated;
grant execute on function public.mission_list(text, text, text, integer), public.mission_get(text) to anon, authenticated;      -- 링크를 받은 사람은 로그인하지 않아도 볼 수 있다
grant execute on function public.mission_publish(jsonb, text, boolean, text), public.mission_mine(), public.mission_done(text, integer), public.mission_like(text, boolean), public.mission_report(text, text, text), public.mission_mute(text), public.mission_unmute_all(), public.mission_remove(text) to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then revoke all on function public.mission_judge(text, boolean) from service_role; end if; end $$;

commit;

-- 되돌리기 : 이용자가 만든 임무가 모두 지워진다. 먼저 missions 표를 내려받아 둔다
-- drop view public.mission_queue; drop function public.mission_publish(jsonb, text, boolean, text), public.mission_list(text, text, text, integer), public.mission_mine(), public.mission_get(text), public.mission_done(text, integer), public.mission_like(text, boolean), public.mission_report(text, text, text), public.mission_mute(text), public.mission_unmute_all(), public.mission_remove(text), public.mission_judge(text, boolean), public.mission_row(public.missions, uuid), public.mission_text(jsonb);
-- drop table public.mission_mutes, public.mission_reports, public.mission_likes, public.mission_plays, public.missions;
