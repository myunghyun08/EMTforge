-- EMTforge 주간 리그와 친구 (schema.sql 을 먼저 실행한 프로젝트에서 한 번 실행)
-- 표는 아무도 직접 읽거나 쓰지 못한다. 로그인한 이용자는 아래 함수로만 접근한다.
-- 한 주는 한국 시간 월요일 0시에 시작한다. 여러 번 실행해도 안전하다.

create table if not exists public.league_players (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nick text not null check (char_length(nick) between 1 and 12),
  face smallint not null default 0 check (face between 0 and 5),
  photo text check (octet_length(photo) <= 40000 and photo ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),
  tier smallint not null default 0 check (tier between 0 and 5),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$'),
  joined_at timestamptz not null default now()
);

create table if not exists public.league_weeks (
  week date primary key,
  settled_at timestamptz not null default now()
);

create table if not exists public.league_entries (
  week date not null,
  user_id uuid not null references public.league_players (user_id) on delete cascade,
  tier smallint not null,
  grp integer not null,
  points integer not null default 0 check (points >= 0),
  reached_at timestamptz not null default now(),
  rank integer,
  size integer,
  move smallint,
  primary key (week, user_id)
);
create index if not exists league_entries_group on public.league_entries (week, tier, grp);
create index if not exists league_entries_user on public.league_entries (user_id);

create table if not exists public.league_scores (
  user_id uuid not null references public.league_players (user_id) on delete cascade,
  day date not null,
  case_id text not null,
  pts smallint not null check (pts between 1 and 150),
  primary key (user_id, day, case_id)
);

create table if not exists public.league_friends (
  id uuid not null unique default gen_random_uuid(),
  a uuid not null references public.league_players (user_id) on delete cascade,
  b uuid not null references public.league_players (user_id) on delete cascade,
  made_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
create index if not exists league_friends_b on public.league_friends (b);

alter table public.league_players enable row level security;
alter table public.league_weeks enable row level security;
alter table public.league_entries enable row level security;
alter table public.league_scores enable row level security;
alter table public.league_friends enable row level security;
revoke all on public.league_players, public.league_weeks, public.league_entries, public.league_scores, public.league_friends from public, anon, authenticated;

-- 이번 주 월요일 (한국 시간)
create or replace function public.league_week(p_at timestamptz) returns date
  language sql immutable set search_path = '' as $$
  select date_trunc('week', p_at at time zone 'Asia/Seoul')::date;
$$;

-- 승급·강등 인원. 조의 30%, 둘 이상이면 적어도 한 명. 혼자면 순위 대신 300점을 본다
create or replace function public.league_cut(p_size integer) returns integer
  language sql immutable set search_path = '' as $$
  select case when p_size < 2 then 0 else greatest(1, round(p_size * 0.3)::integer) end;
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
end;
$$;

-- 참가하거나 닉네임·캐릭터·사진을 바꾼다
create or replace function public.league_join(p_nick text, p_face integer, p_photo text default null) returns text
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  n text := btrim(regexp_replace(coalesce(p_nick, ''), '[[:cntrl:][:space:]]+', ' ', 'g'));
  c text;
  abc constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if me is null then raise exception 'not signed in'; end if;
  if char_length(n) not between 1 and 12 then raise exception 'bad nickname'; end if;
  update public.league_players p set nick = n, face = p_face, photo = p_photo where p.user_id = me returning p.code into c;
  if found then return c; end if;
  for i in 1..5 loop
    select string_agg(substr(abc, 1 + (get_byte(b.r, k) % 32), 1), '') into c
      from (select decode(replace(gen_random_uuid()::text, '-', ''), 'hex') as r) b, generate_series(8, 15) k;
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

-- 나가면 점수, 순위, 친구 관계가 모두 지워진다
create or replace function public.league_leave() returns void
  language sql security definer set search_path = '' as $$
  delete from public.league_players p where p.user_id = auth.uid();
$$;

-- 점수 올리기. 같은 사건은 하루에 가장 높은 점수 하나만 센다. 반환값은 이번에 더해진 점수다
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
  t smallint;
  g integer;
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_case is null or p_case !~ '^(EF-(0[1-9]|1[0-5])|PT-(ankle|lbp|cauda|impinge|frozen|acl|koa|pfps|neck|stroke|copd|cardiac|fall|sci|cp))$'
    or p_score is null or p_score not between 0 and 100 or p_diff is null or p_diff not in ('easy', 'normal', 'hard') then
    raise exception 'bad score';
  end if;
  perform public.league_settle(at_);
  select p.tier into t from public.league_players p where p.user_id = me for update;
  if not found then return 0; end if;
  pt := case when p_case like 'EF-%' then round(p_score * case p_diff when 'hard' then 1.5 when 'normal' then 1.2 else 1 end)::integer else p_score end;
  if pt < 1 then return 0; end if;
  select s.pts into old from public.league_scores s where s.user_id = me and s.day = d and s.case_id = p_case;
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
  if me is null then raise exception 'not signed in'; end if;
  perform public.league_settle(now());
  select * into p from public.league_players x where x.user_id = me;
  if not found then return jsonb_build_object('joined', false); end if;
  select * into e from public.league_entries x where x.week = w and x.user_id = me;
  if found then
    select jsonb_agg(jsonb_build_object('nick', q.nick, 'face', q.face, 'pts', x.points, 'me', x.user_id = me) order by x.points desc, x.reached_at, x.user_id)
      into rows_ from public.league_entries x join public.league_players q on q.user_id = x.user_id
      where x.week = w and x.tier = e.tier and x.grp = e.grp;
  end if;
  select jsonb_agg(jsonb_build_object('id', z.id, 'nick', z.nick, 'face', z.face, 'photo', z.photo, 'tier', z.tier, 'pts', z.pts, 'me', z.id is null) order by z.pts desc, z.reached_at nulls last, z.nick)
    into pals from (
      select f.id, q.nick, q.face, q.photo, q.tier, coalesce(x.points, 0) as pts, x.reached_at
        from public.league_friends f join public.league_players q on q.user_id = case when f.a = me then f.b else f.a end
        left join public.league_entries x on x.week = w and x.user_id = q.user_id
        where f.a = me or f.b = me
      union all
      select null, p.nick, p.face, null, p.tier, coalesce(e.points, 0), e.reached_at
    ) z;
  select jsonb_build_object('week', x.week, 'rank', x.rank, 'size', x.size, 'move', x.move, 'tier', x.tier, 'pts', x.points)
    into last_ from public.league_entries x where x.user_id = me and x.week < w order by x.week desc limit 1;
  return jsonb_build_object('joined', true, 'week', w, 'ends', (w + 7)::timestamp at time zone 'Asia/Seoul', 'now', now(), 'code', p.code, 'nick', p.nick,
    'tier', p.tier, 'pts', coalesce(e.points, 0), 'rows', rows_, 'cut', public.league_cut(jsonb_array_length(rows_)), 'friends', pals, 'last', last_);
end;
$$;

-- 친구 코드를 아는 사람끼리 바로 친구가 된다
create or replace function public.friend_add(p_code text) returns text
  language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  you uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from public.league_players p where p.user_id = me) then return 'join'; end if;
  select p.user_id into you from public.league_players p where p.code = upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  if you is null then return 'none'; end if;
  if you = me then return 'self'; end if;
  if (select count(*) from public.league_friends f where f.a in (me, you) or f.b in (me, you)) >= 200 then return 'full'; end if;
  insert into public.league_friends (a, b) values (least(me, you), greatest(me, you)) on conflict (a, b) do nothing;
  return case when found then 'ok' else 'already' end;
end;
$$;

create or replace function public.friend_remove(p_id uuid) returns void
  language sql security definer set search_path = '' as $$
  delete from public.league_friends f where f.id = p_id and auth.uid() in (f.a, f.b);
$$;

revoke all on function public.league_week(timestamptz), public.league_cut(integer), public.league_settle(timestamptz), public.league_join(text, integer, text), public.league_leave(), public.league_score(text, integer, text), public.league_board(), public.friend_add(text), public.friend_remove(uuid) from public, anon, authenticated;
grant execute on function public.league_join(text, integer, text), public.league_leave(), public.league_score(text, integer, text), public.league_board(), public.friend_add(text), public.friend_remove(uuid) to authenticated;

-- 되돌리기 (리그 기록이 모두 사라진다. 계정과 훈련 기록은 남는다)
-- drop function public.friend_remove(uuid), public.friend_add(text), public.league_board(), public.league_score(text, integer, text), public.league_leave(), public.league_join(text, integer, text), public.league_settle(timestamptz), public.league_cut(integer), public.league_week(timestamptz);
-- drop table public.league_friends, public.league_scores, public.league_entries, public.league_weeks, public.league_players;
