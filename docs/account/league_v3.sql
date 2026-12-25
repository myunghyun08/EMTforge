-- EMTforge 3.0 : 새 사건 EF-16 ~ EF-32 을 리그 점수에 넣는다
-- 표와 권한은 그대로 두고 league_score 함수의 사건 번호 범위만 넓힌다. league.sql 을 먼저 실행한 프로젝트에서 한 번 실행한다.
-- 되돌리기 : league.sql 에 있는 league_score 함수를 다시 실행한다.
begin;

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
  if p_case is null or p_case !~ '^(EF-(0[1-9]|1[0-9]|2[0-9]|3[0-2])|PT-(ankle|lbp|cauda|impinge|frozen|acl|koa|pfps|neck|stroke|copd|cardiac|fall|sci|cp))$'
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

revoke all on function public.league_score(text, integer, text) from public, anon;
grant execute on function public.league_score(text, integer, text) to authenticated;

commit;
