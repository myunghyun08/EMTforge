-- 이용자 임무 서버 시험. 로컬 Postgres 에서만 실행한다 : psql -v doc="$(cat doc.json)" -f missions_test.sql
\set ON_ERROR_STOP 1
create table res(n text, ok boolean); grant all on res to public; create table d(j jsonb); insert into d values (:'doc'::jsonb); grant select on d to public;
create function u(i int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid $$;
create function as_(i int) returns void language sql as $$ select set_config('request.jwt.claim.sub', case when i = 0 then '' else u(i)::text end, false) $$;
create function hits(q text, want text) returns void language plpgsql as $$ begin execute q; insert into res values(q, want='ok'); exception when others then insert into res values(q||' => '||sqlerrm, sqlerrm like '%'||want||'%'); end $$;
create function doc(p text[], v text) returns jsonb language sql stable as $$ select jsonb_set(j, p, to_jsonb(v)) from d $$; create function docs() returns jsonb language sql stable as $$ select j from d $$;
grant execute on function u(int), as_(int), hits(text,text), doc(text[],text), docs() to public; insert into auth.users select u(i) from generate_series(1,40) i;
\o /dev/null
set role authenticated; select as_(1);
select public.mission_publish(docs(), '명랑한구급대원') ->> 'code' as c \gset
insert into res select '코드 8자리', :'c' ~ '^[A-Z2-9]{8}$';
insert into res select '목록에 보임', jsonb_array_length(public.mission_list()) = 1; insert into res select '내 것 표시', (public.mission_list() -> 0 ->> 'mine')::boolean;
insert into res select '계정 번호가 새지 않음', public.mission_list()::text || public.mission_get(:'c')::text || public.mission_mine()::text !~ '0000-0000';
-- 직접 만지기
select hits(q, 'permission denied') from unnest(array['select * from public.missions','insert into public.missions(title) values (''x'')','update public.missions set likes=999','delete from public.missions','select * from public.mission_plays','select * from public.mission_reports','select * from public.mission_mutes','select * from public.mission_queue','select public.mission_judge(''x'',true)','select public.mission_text(''{}'')','select public.mission_row(null,null)']) q;
-- 넣을 수 없는 자료
select as_(2);
select hits($$select public.mission_publish(doc('{info,title}','씨 발 임무다'),'둘')$$,'bad text word'); select hits($$select public.mission_publish(doc('{pts,0,hist,sx}','연락은 010-1234-5678 로'),'둘')$$,'bad text person'); select hits($$select public.mission_publish(doc('{pts,0,hist,pmh}','900101-1234567'),'둘')$$,'bad text person');
select hits($$select public.mission_publish(doc('{info,teach}','자세한 것은 https://x.y'),'둘')$$,'bad text link'); select hits($$select public.mission_publish(doc('{info,place}','<script>alert(1)</script>'),'둘')$$,'bad text mark'); select hits($$select public.mission_publish(doc('{info,goal}',repeat('가',500)),'둘')$$,'bad text long');
select hits($$select public.mission_publish(doc('{info,title}','짧'),'둘')$$,'missions_title_check'); select hits($$select public.mission_publish(doc('{info,cat}','아무거나'),'둘')$$,'missions_cat_check'); select hits($$select public.mission_publish('[]','둘')$$,'bad doc'); select hits($$select public.mission_publish(null,'둘')$$,'bad doc'); select hits($$select public.mission_publish(jsonb_build_object('v',1,'x',repeat('a',70000)),'둘')$$,'bad doc');
select as_(3); select hits($$select public.mission_publish(docs(),'운영자')$$,'bad nick'); select hits($$select public.mission_publish(docs(),'<b>')$$,'bad nick'); select hits($$select public.mission_publish(docs(),'')$$,'bad nick');
-- 남의 임무
select hits(format('select public.mission_publish(docs(),''셋'',true,%L)', :'c'),'none'); select public.mission_remove(:'c'); insert into res select '남의 임무는 못 지움', public.mission_get(:'c') is not null;
-- 플레이와 좋아요
select public.mission_done(:'c', 40); select public.mission_done(:'c', 80); select public.mission_done(:'c', 90); select public.mission_done(:'c', 99999); insert into res select '한 사람은 한 번만 셈', (x->>'plays')::int = 1 and (x->>'passes')::int = 1 and (x->>'best')::int = 100 from public.mission_get(:'c') x;
select public.mission_like(:'c', true); select public.mission_like(:'c', true); insert into res select '좋아요는 한 번', (public.mission_get(:'c')->>'likes')::int = 1; select public.mission_like(:'c', false); insert into res select '좋아요 취소', (public.mission_get(:'c')->>'likes')::int = 0;
select as_(1); select public.mission_done(:'c', 100); insert into res select '내 플레이는 안 셈', (public.mission_get(:'c')->>'plays')::int = 1; select hits(format('select public.mission_like(%L,true)', :'c'),'none');
select public.mission_publish(doc('{info,title}','고친 이름이에요'),'명랑한구급대원',true,:'c'); insert into res select '고치면 코드는 그대로, 판이 올라감', x->>'title'='고친 이름이에요' and (x->>'ver')::int=2 from public.mission_get(:'c') x;
-- 링크로만, 찾기, 만든 사람 보지 않기
select as_(4); select public.mission_publish(doc('{info,title}','친구만 보는 임무'),'넷',false)->>'code' as s \gset
select as_(5); insert into res select '링크 전용은 목록에 없음', public.mission_list('new')::text not like '%친구만%'; insert into res select '링크 전용도 코드로 열림', public.mission_get(lower(:'s')) is not null; insert into res select '찾기', jsonb_array_length(public.mission_list('hot',null,'고친'))=1 and jsonb_array_length(public.mission_list('hot',null,'%'))=0 and jsonb_array_length(public.mission_list('hot','외상'))=0;
select public.mission_mute(:'c'); insert into res select '보지 않기', jsonb_array_length(public.mission_list())=0; select as_(6); insert into res select '다른 사람에게는 보임', jsonb_array_length(public.mission_list())=1; select as_(5); select public.mission_unmute_all(); insert into res select '보지 않기 풀기', jsonb_array_length(public.mission_list())=1;
-- 신고
select as_(1); select public.mission_report(:'c','bad'); select as_(5); select public.mission_report(:'c','med','용량이 이상해요'), public.mission_report(:'c','bad'), public.mission_report(:'c','아무거나'); select as_(6); select public.mission_report(:'c','bad'); insert into res select '두 명까지는 보임', jsonb_array_length(public.mission_list())=1;
select as_(7); select public.mission_report(:'c','real'); insert into res select '세 명이면 가림', jsonb_array_length(public.mission_list())=0 and public.mission_get(:'c') is null; select hits(format('select public.mission_done(%L,90)', :'c'),'none'); select as_(1); insert into res select '만든 사람은 가려진 것을 앎', (public.mission_mine()->0->>'hid')::boolean;
select public.mission_publish(docs(),'명랑한구급대원',true,:'c'); select as_(6); insert into res select '고쳐 올려도 가림은 유지', public.mission_get(:'c') is null;
reset role; insert into res select '운영자 목록', (select reports=3 and hid from public.mission_queue); select public.mission_judge(:'c', false); set role authenticated; select as_(8); select public.mission_report(:'c','bad'); insert into res select '운영자가 살린 임무는 신고로 안 가려짐', public.mission_get(:'c') is not null;
-- 로그인하지 않은 사람, 다른 로그인
set role anon; select as_(0); insert into res select '로그인 없이 보기', jsonb_array_length(public.mission_list())=1 and public.mission_get(:'c') is not null; select hits(q,'permission denied') from unnest(array['select public.mission_publish(docs(),''x'')','select public.mission_done(''x'',1)','select public.mission_like(''x'',true)','select public.mission_report(''x'',''bad'')','select public.mission_mine()','select * from public.missions','select public.mission_judge(''x'',true)']) q;
set role authenticated; select as_(9), set_config('request.jwt.prov','email',false); select hits($$select public.mission_publish(docs(),'봇')$$,'not signed in'); select hits(format('select public.mission_report(%L,''bad'')', :'c'),'not signed in'); select set_config('request.jwt.prov','google',false);
-- 도배
select as_(10); select hits($$select public.mission_publish(docs(),'열')$$,'ok') from generate_series(1,20); select hits($$select public.mission_publish(docs(),'열')$$,'too fast'); insert into res select '한 번에 20개', jsonb_array_length(public.mission_list('new'))=20 and jsonb_array_length(public.mission_list('new',null,null,20))=1; select hits($$select public.mission_list('x',null,null,-5), public.mission_list(null,null,null,2147483647)$$,'ok');
-- 차단된 사람, 탈퇴
reset role; insert into public.league_bans(user_id) values (u(10)); set role authenticated; select hits($$select public.mission_publish(docs(),'열')$$,'blocked'); select as_(11); insert into res select '차단된 사람의 임무가 사라짐', jsonb_array_length(public.mission_list('new'))=1;
select as_(4); select public.mission_remove(:'s'); insert into res select '내 임무 지우기', public.mission_get(:'s') is null; select as_(1); select public.delete_my_account(); reset role; insert into res select '탈퇴하면 임무도 지워짐', not exists(select 1 from public.missions where author=u(1)) and not exists(select 1 from public.mission_reports);
\o
select n from res where ok is not true; select count(*) filter(where ok) ok, count(*) filter(where ok is not true) bad from res;
