-- EMTforge 3.7 : 공개 전 보안 보강 (schema.sql, league.sql, league_v3.sql 을 먼저 실행한 프로젝트에서 한 번 실행. 여러 번 실행해도 안전하다)
--  1. Google 로 만든 계정만 저장과 리그를 쓴다. 다른 방법으로 계정을 대량으로 만들어도 아무것도 쓰지 못한다
--  2. 리그 점수는 하루에 좋은 순서로 사건 10개까지만 세고, 한 시간에 보낼 수 있는 횟수를 막는다
--  3. 욕설·사칭 닉네임 거절, 신고(3명이 신고하면 이름과 사진 가림), 끊은 친구의 재추가 막기, 친구 코드 새로 만들기, 운영자 차단
-- 되돌리기는 파일 끝에 있다.
begin;

-- 로그인했고 Google 로 만든 계정인가. 로그인 방법을 늘리면 여기도 함께 고친다
create or replace function public.is_member() returns boolean
  language sql stable set search_path = '' as $$
  select auth.uid() is not null and coalesce(auth.jwt() -> 'app_metadata' ->> 'provider' = 'google', false);
$$;

/* ---- 저장과 동의 ---- */
drop policy if exists "own saves" on public.user_saves;
create policy "own saves" on public.user_saves for all to authenticated
  using ((select auth.uid()) = user_id and (select public.is_member()))
  with check ((select auth.uid()) = user_id and (select public.is_member()));
drop policy if exists "own consents" on public.user_consents;
create policy "own consents" on public.user_consents for all to authenticated
  using ((select auth.uid()) = user_id and (select public.is_member()))
  with check ((select auth.uid()) = user_id and (select public.is_member()));
-- 동의 버전은 날짜만 받고, 동의 시각은 서버 시계로만 적는다
alter table public.user_consents drop constraint if exists user_consents_policy_date;
alter table public.user_consents add constraint user_consents_policy_date check (policy ~ '^20[2-4][0-9]-[01][0-9]-[0-3][0-9]$');
revoke insert on public.user_consents from authenticated;
grant insert (user_id, policy) on public.user_consents to authenticated;

/* ---- 새 표. 아무도 직접 읽거나 쓰지 못한다 ---- */
alter table public.league_players add column if not exists hid boolean not null default false;
create table if not exists public.league_bans (
  user_id uuid primary key references auth.users (id) on delete cascade,
  why text not null default '',
  at timestamptz not null default now()
);
create table if not exists public.league_blocks (
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now(),
  primary key (a, b)
);
create index if not exists league_blocks_b on public.league_blocks (b);
create table if not exists public.league_reports (
  reporter uuid not null references auth.users (id) on delete cascade,
  target uuid not null references public.league_players (user_id) on delete cascade,
  nick text not null,
  at timestamptz not null default now(),
  primary key (reporter, target)
);
create index if not exists league_reports_target on public.league_reports (target);
create table if not exists public.league_hits (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  since timestamptz not null default now(),
  n integer not null default 1,
  primary key (user_id, kind)
);
alter table public.league_bans enable row level security;
alter table public.league_blocks enable row level security;
alter table public.league_reports enable row level security;
alter table public.league_hits enable row level security;
revoke all on public.league_bans, public.league_blocks, public.league_reports, public.league_hits from public, anon, authenticated;

/* ---- 안에서만 쓰는 함수 ---- */
-- 정해진 시간 안에 정해진 횟수를 넘으면 거절한다
create or replace function public.league_rate(p_kind text, p_max integer, p_per interval) returns void
  language plpgsql security definer set search_path = '' as $$
declare c integer;
begin
  insert into public.league_hits as h (user_id, kind) values (auth.uid(), p_kind)
    on conflict (user_id, kind) do update set
      n = case when h.since < now() - p_per then 1 else h.n + 1 end,
      since = case when h.since < now() - p_per then now() else h.since end
    returning h.n into c;
  if c > p_max then raise exception 'too fast'; end if;
end;
$$;

-- 욕설과 운영자 사칭을 거른다. 띄어쓰기, 숫자, 기호를 끼워 넣은 것도 본다
create or replace function public.league_nick_ok(p text) returns boolean
  language sql immutable set search_path = '' as $$
  select k !~ '(운영자|운영진|관리자|개발자|admin|emtforge|시발|씨발|씨팔|ㅅㅂ|ㅆㅂ|병신|ㅂㅅ|ㅄ|개새|새끼|좆|존나|지랄|염병|니애미|느금마|창녀|창놈|걸레년|미친년|미친놈|섹스|자위|강간|야동|fuck|shit|bitch|nigger|nigga|faggot|porn|hitler)'
    and k !~ '^(보지|자지|sex|nazi|일베)$'
  from (select regexp_replace(lower(coalesce(p, '')), '[^a-z가-힣ㄱ-ㅎㅏ-ㅣ]', '', 'g') as k) x;
$$;

-- 같은 조 사람을 가리키는 값. 계정 번호를 드러내지 않고 주마다 바뀐다
create or replace function public.league_key(p_id uuid, p_week date) returns text
  language sql immutable set search_path = '' as $$
  select substr(encode(sha256(convert_to(p_id::text || ':' || p_week::text, 'UTF8')), 'hex'), 1, 20);
$$;

create or replace function public.league_newcode() returns text
  language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + (get_byte(b.r, k) % 32), 1), '')
    from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as r) b, generate_series(8, 15) k;
$$;

-- 끝난 주를 정산한다. 새 주에 처음 들어온 요청이 한 번만 처리한다
create or replace function public.league_settle(p_now timestamptz) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  w date;
  cur date := public.league_week(p_now);
begin
  if not exists (select 1 from public.league_entries e where e.week < cur and e.rank is null) then
    return;
  end if;
  perform pg_advisory_xact_lock(740119);
  for w in select distinct e.week from public.league_entries e where e.week < cur and e.rank is null order by 1 loop
    with r as (
      select e.user_id, e.tier, e.points,
        row_number() over (partition by e.tier, e.grp order by e.points desc, e.reached_at, e.user_id) as rk,
        count(*) over (partition by e.tier, e.grp) as n
      from public.league_entries e where e.week = w
    ), m as (
      select r.user_id, r.rk, r.n,
        case
          when r.n = 1 then case when r.points >= 300 and r.tier < 5 then 1 else 0 end
          when r.rk <= public.league_cut(r.n::integer) then case when r.tier < 5 then 1 else 0 end
          when r.rk > r.n - public.league_cut(r.n::integer) then case when r.tier > 0 then -1 else 0 end
          else 0
        end as mv
      from r
    )
    update public.league_entries e set rank = m.rk, size = m.n, move = m.mv
      from m where e.week = w and e.user_id = m.user_id;
    update public.league_players p set tier = least(5, greatest(0, p.tier + e.move))
      from public.league_entries e where e.week = w and e.user_id = p.user_id and e.move <> 0;
    insert into public.league_weeks (week) values (w) on conflict (week) do nothing;
  end loop;
  delete from public.league_scores s where s.day < cur - 7;
  delete from public.league_entries e where e.week < cur - 56;
  delete from public.league_reports r where r.at < p_now - interval '30 days';
  delete from public.league_hits h where h.since < p_now - interval '2 days';
end;
$$;

/* ---- 이용자가 부르는 함수 ---- */
create or replace function public.league_join(p_nick text, p_face integer, p_photo text default null) returns text
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  n text := btrim(regexp_replace(regexp_replace(coalesce(p_nick, ''), '[\u0300-\u036f\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u115f\u1160\u3164\uffa0]+', '', 'g'), '[[:cntrl:][:space:]]+', ' ', 'g'));
  c text;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  if exists (select 1 from public.league_bans b where b.user_id = me) then raise exception 'blocked'; end if;
  if char_length(n) not between 1 and 12 then raise exception 'bad nickname'; end if;
  if not public.league_nick_ok(n) then raise exception 'bad word'; end if;
  perform public.league_rate('join', 40, interval '1 hour');
  -- 가려진 이름은 닉네임을 바꿔야 풀린다. 사진을 바꾸는 것만으로는 풀리지 않는다
  if exists (select 1 from public.league_players p where p.user_id = me and p.hid and p.nick <> n) then
    delete from public.league_reports r where r.target = me;
    update public.league_players p set hid = false where p.user_id = me;
  end if;
  update public.league_players p set nick = n, face = p_face, photo = p_photo where p.user_id = me returning p.code into c;
  if found then return c; end if;
  for i in 1..5 loop
    c := public.league_newcode();
    begin
      insert into public.league_players (user_id, nick, face, photo, code) values (me, n, p_face, p_photo, c);
      return c;
    exception when unique_violation then
      select p.code into c from public.league_players p where p.user_id = me;
      if found then return c; end if;
    end;
  end loop;
  raise exception 'try again';
end;
$$;

-- 점수 올리기. 같은 사건은 하루에 가장 높은 점수 하나, 하루에 좋은 순서로 사건 10개까지 센다
create or replace function public.league_score(p_case text, p_score integer, p_diff text default 'normal') returns integer
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  at_ timestamptz := now();
  w date := public.league_week(now());
  d date := (now() at time zone 'Asia/Seoul')::date;
  pt integer;
  old integer;
  gain integer;
  low public.league_scores;
  t smallint;
  g integer;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  if p_case is null or p_case !~ '^(EF-(0[1-9]|1[0-9]|2[0-9]|3[0-2])|PT-(ankle|lbp|cauda|impinge|frozen|acl|koa|pfps|neck|stroke|copd|cardiac|fall|sci|cp))$'
    or p_score is null or p_score not between 0 and 100 or p_diff is null or p_diff not in ('easy', 'normal', 'hard') then
    raise exception 'bad score';
  end if;
  perform public.league_rate('score', 40, interval '1 hour');
  perform public.league_settle(at_);
  select p.tier into t from public.league_players p where p.user_id = me for update;
  if not found then return 0; end if;
  pt := case when p_case like 'EF-%' then round(p_score * case p_diff when 'hard' then 1.5 when 'normal' then 1.2 else 1 end)::integer else p_score end;
  if pt < 1 then return 0; end if;
  select s.pts into old from public.league_scores s where s.user_id = me and s.day = d and s.case_id = p_case;
  if old is null and (select count(*) from public.league_scores s where s.user_id = me and s.day = d) >= 10 then
    -- 10개가 찼으면 가장 낮은 점수와 바꾼다
    select * into low from public.league_scores s where s.user_id = me and s.day = d order by s.pts, s.case_id limit 1;
    if pt <= low.pts then return 0; end if;
    delete from public.league_scores s where s.user_id = me and s.day = d and s.case_id = low.case_id;
    old := low.pts;
  end if;
  gain := pt - coalesce(old, 0);
  if gain <= 0 then return 0; end if;
  insert into public.league_scores (user_id, day, case_id, pts) values (me, d, p_case, pt)
    on conflict (user_id, day, case_id) do update set pts = excluded.pts;
  update public.league_entries e set points = e.points + gain, reached_at = at_ where e.week = w and e.user_id = me;
  if not found then
    perform pg_advisory_xact_lock(740120 + t);
    select e.grp into g from public.league_entries e where e.week = w and e.tier = t group by e.grp having count(*) < 30 order by e.grp limit 1;
    if g is null then
      select coalesce(max(e.grp), 0) + 1 into g from public.league_entries e where e.week = w and e.tier = t;
    end if;
    insert into public.league_entries (week, user_id, tier, grp, points, reached_at) values (w, me, t, g, gain, at_);
  end if;
  return gain;
end;
$$;

-- 화면에 필요한 것만 돌려준다. 모르는 사람에게는 닉네임, 캐릭터, 점수만 보인다
create or replace function public.league_board() returns jsonb
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  w date := public.league_week(now());
  p public.league_players;
  e public.league_entries;
  rows_ jsonb := '[]';
  pals jsonb;
  last_ jsonb;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  if exists (select 1 from public.league_bans b where b.user_id = me) then return jsonb_build_object('joined', false, 'blocked', true); end if;
  perform public.league_settle(now());
  select * into p from public.league_players x where x.user_id = me;
  if not found then return jsonb_build_object('joined', false); end if;
  select * into e from public.league_entries x where x.week = w and x.user_id = me;
  if found then
    select jsonb_agg(jsonb_build_object('nick', case when q.hid and x.user_id <> me then '가려진 이름' else q.nick end, 'face', q.face, 'pts', x.points, 'me', x.user_id = me, 'k', public.league_key(x.user_id, w)) order by x.points desc, x.reached_at, x.user_id)
      into rows_ from public.league_entries x join public.league_players q on q.user_id = x.user_id
      where x.week = w and x.tier = e.tier and x.grp = e.grp;
  end if;
  select jsonb_agg(jsonb_build_object('id', z.id, 'nick', z.nick, 'face', z.face, 'photo', z.photo, 'tier', z.tier, 'pts', z.pts, 'me', z.id is null) order by z.pts desc, z.reached_at nulls last, z.nick)
    into pals from (
      select f.id, case when q.hid then '가려진 이름' else q.nick end as nick, q.face, case when q.hid then null else q.photo end as photo, q.tier, coalesce(x.points, 0) as pts, x.reached_at
        from public.league_friends f join public.league_players q on q.user_id = case when f.a = me then f.b else f.a end
        left join public.league_entries x on x.week = w and x.user_id = q.user_id
        where f.a = me or f.b = me
      union all
      select null, p.nick, p.face, null, p.tier, coalesce(e.points, 0), e.reached_at
    ) z;
  select jsonb_build_object('week', x.week, 'rank', x.rank, 'size', x.size, 'move', x.move, 'tier', x.tier, 'pts', x.points)
    into last_ from public.league_entries x where x.user_id = me and x.week < w order by x.week desc limit 1;
  return jsonb_build_object('joined', true, 'week', w, 'ends', (w + 7)::timestamp at time zone 'Asia/Seoul', 'now', now(), 'code', p.code, 'nick', p.nick, 'hid', p.hid,
    'tier', p.tier, 'pts', coalesce(e.points, 0), 'rows', rows_, 'cut', public.league_cut(jsonb_array_length(rows_)), 'friends', pals, 'last', last_);
end;
$$;

-- 친구 코드를 아는 사람끼리 바로 친구가 된다. 나를 끊은 사람은 없는 코드로 보인다
create or replace function public.friend_add(p_code text) returns text
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  you uuid;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('friend', 40, interval '1 hour');
  if not exists (select 1 from public.league_players p where p.user_id = me) then return 'join'; end if;
  select p.user_id into you from public.league_players p where p.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if you is null then return 'none'; end if;
  if you = me then return 'self'; end if;
  if exists (select 1 from public.league_blocks k where k.a = you and k.b = me) then return 'none'; end if;
  if (select count(*) from public.league_friends f where f.a = me or f.b = me) >= 200
    or (select count(*) from public.league_friends f where f.a = you or f.b = you) >= 200 then return 'full'; end if;
  delete from public.league_blocks k where k.a = me and k.b = you;
  insert into public.league_friends (a, b) values (least(me, you), greatest(me, you)) on conflict (a, b) do nothing;
  return case when found then 'ok' else 'already' end;
end;
$$;

-- 친구를 끊으면 상대가 옛 코드로 다시 들어오지 못한다. 내가 상대 코드를 넣으면 다시 친구가 된다
create or replace function public.friend_remove(p_id uuid) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  x public.league_friends;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  delete from public.league_friends f where f.id = p_id and me in (f.a, f.b) returning * into x;
  if x.id is not null then
    insert into public.league_blocks (a, b) values (me, case when x.a = me then x.b else x.a end) on conflict (a, b) do nothing;
  end if;
end;
$$;

-- 친구 코드가 퍼졌을 때 새로 만든다. 지금 친구는 그대로다
create or replace function public.league_recode() returns text
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  c text;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('code', 5, interval '1 day');
  for i in 1..5 loop
    begin
      update public.league_players p set code = public.league_newcode() where p.user_id = me returning p.code into c;
      return c;
    exception when unique_violation then null;
    end;
  end loop;
  raise exception 'try again';
end;
$$;

-- 이번 주 같은 조 사람이나 친구의 이름과 사진을 신고한다. 서로 다른 3명이 신고하면 바꿀 때까지 가린다
create or replace function public.league_report(p_who text) returns void
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  w date := public.league_week(now());
  you uuid;
begin
  if not public.is_member() then raise exception 'not signed in'; end if;
  perform public.league_rate('report', 10, interval '1 day');
  select x.user_id into you from public.league_entries m join public.league_entries x on x.week = m.week and x.tier = m.tier and x.grp = m.grp
    where m.week = w and m.user_id = me and public.league_key(x.user_id, w) = p_who limit 1;
  if you is null then
    select case when f.a = me then f.b else f.a end into you from public.league_friends f where f.id::text = p_who and me in (f.a, f.b);
  end if;
  if you is null or you = me then return; end if;
  insert into public.league_reports (reporter, target, nick) select me, you, p.nick from public.league_players p where p.user_id = you
    on conflict (reporter, target) do nothing;
  if (select count(*) from public.league_reports r where r.target = you) >= 3 then
    update public.league_players p set hid = true where p.user_id = you;
  end if;
end;
$$;

-- 운영자 전용. SQL Editor 에서만 실행한다 : select public.league_ban('친구코드8자리', '이유');
create or replace function public.league_ban(p_code text, p_why text default '') returns text
  language plpgsql security definer set search_path = '' as $$
declare u uuid; n text;
begin
  select p.user_id, p.nick into u, n from public.league_players p where p.code = upper(p_code);
  if u is null then return '없는 코드'; end if;
  insert into public.league_bans (user_id, why) values (u, coalesce(p_why, '')) on conflict (user_id) do update set why = excluded.why, at = now();
  delete from public.league_players p where p.user_id = u;
  return n || ' 차단함';
end;
$$;

-- 새 함수는 기본으로 누구나 부를 수 있으므로 모두 거둔 뒤 필요한 것만 준다
revoke all on function public.is_member(), public.league_rate(text, integer, interval), public.league_nick_ok(text), public.league_key(uuid, date), public.league_newcode(), public.league_settle(timestamptz),
  public.league_join(text, integer, text), public.league_score(text, integer, text), public.league_board(), public.friend_add(text), public.friend_remove(uuid), public.league_recode(), public.league_report(text), public.league_ban(text, text) from public, anon, authenticated;
grant execute on function public.is_member(), public.league_join(text, integer, text), public.league_score(text, integer, text), public.league_board(), public.friend_add(text), public.friend_remove(uuid), public.league_recode(), public.league_report(text) to authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then revoke all on function public.league_ban(text, text) from service_role; end if; end $$;
-- 앞으로 만드는 함수도 처음에는 아무도 부르지 못하게 한다
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;

commit;

-- 되돌리기 (게임도 3.6 으로 되돌린 뒤 실행한다. 저장 기록과 리그 점수는 남는다)
-- 1) schema.sql 의 policy 두 개, league.sql 의 league_settle, league_join, league_board, friend_add, friend_remove, league_v3.sql 의 league_score 를 다시 실행한다
-- 2) drop function public.league_report(text), public.league_recode(), public.league_ban(text, text), public.league_rate(text, integer, interval), public.league_nick_ok(text), public.league_key(uuid, date), public.league_newcode(), public.is_member();
-- 3) drop table public.league_hits, public.league_reports, public.league_blocks, public.league_bans; alter table public.league_players drop column hid;
-- 4) alter table public.user_consents drop constraint user_consents_policy_date; grant insert on public.user_consents to authenticated;
