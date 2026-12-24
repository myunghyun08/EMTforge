-- EMTforge 공개 사이트 계정 저장소 (Supabase SQL Editor 에서 한 번 실행)
-- 각 사용자는 자기 행만 읽고 쓸 수 있다. 여러 번 실행해도 안전하다.

create table if not exists public.user_saves (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('profile', 'run')),
  json text not null default '' check (octet_length(json) <= 500000),
  at bigint not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

create table if not exists public.user_consents (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  policy text not null check (length(policy) <= 20),
  agreed_at timestamptz not null default now(),
  primary key (user_id, policy)
);

alter table public.user_saves enable row level security;
alter table public.user_consents enable row level security;

revoke all on public.user_saves, public.user_consents from anon, authenticated;
grant select, insert, update, delete on public.user_saves to authenticated;
grant select, insert on public.user_consents to authenticated;
grant update (user_id, policy) on public.user_consents to authenticated;

drop policy if exists "own saves" on public.user_saves;
create policy "own saves" on public.user_saves for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own consents" on public.user_consents;
create policy "own consents" on public.user_consents for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 탈퇴: 본인 계정만 지운다. 저장 기록과 동의 기록은 함께 지워진다.
create or replace function public.delete_my_account() returns void
  language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- 되돌리기 (저장된 계정 기록이 모두 사라진다)
-- drop function public.delete_my_account();
-- drop table public.user_consents, public.user_saves;
