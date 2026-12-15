-- 푸시 알림: 보낼 알림을 줄 세워 두고, 1분마다 서버 함수(push)가 꺼내 보낸다.
create extension if not exists pg_net;
create extension if not exists pg_cron;

create table public.push_queue (
  id bigserial primary key,
  staff_id uuid not null references public.profiles (id) on delete cascade,
  title text not null, body text not null default '', url text not null default '/',
  created_at timestamptz not null default now(), sent_at timestamptz
);
alter table public.push_queue enable row level security; -- 앱에서는 직접 못 본다 (서버 함수만)
revoke all on public.push_queue from anon, authenticated;

-- 같은 휴대폰에 다른 사람이 로그인하면 알림 주소를 새 사람으로 옮긴다
create function public.save_push(endpoint text, p256dh text, auth text) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_active() then raise exception 'not_active'; end if;
  delete from push_subscriptions where push_subscriptions.endpoint = save_push.endpoint;
  insert into push_subscriptions (staff_id, endpoint, p256dh, auth) values (auth.uid(), save_push.endpoint, save_push.p256dh, save_push.auth);
end $$;
revoke execute on function public.save_push(text, text, text) from public, anon;
grant execute on function public.save_push(text, text, text) to authenticated;

-- 알림 받을 사람: 점장들 (점장이 아직 없으면 관리자)
create function public.notify_managers(t text, b text, u text) returns void language sql security definer set search_path = public as $$
  insert into push_queue (staff_id, title, body, url)
  select id, t, b, u from profiles where status = 'active' and (role = 'manager' or (is_admin and not exists (select 1 from profiles where status = 'active' and role = 'manager')));
$$;
revoke execute on function public.notify_managers(text, text, text) from public, anon, authenticated;

create function public.on_profile_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    -- 점장 가입 신청은 관리자에게, 그 밖의 가입 신청은 점장에게
    perform notify_managers('가입 신청', new.name || '님이 가입을 신청했어요. 승인해 주세요.', '/m/staff');
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'active' then
    insert into push_queue (staff_id, title, body, url) values (new.id, '가입 승인', '승인됐어요. 이제 앱을 쓸 수 있어요.', '/');
  end if;
  return new;
end $$;
create trigger profile_push after insert or update of status on public.profiles for each row execute function public.on_profile_push();

create function public.on_request_push() returns trigger language plpgsql security definer set search_path = public as $$
declare n text := (select name from profiles where id = new.staff_id);
begin
  if tg_op = 'INSERT' then
    perform notify_managers(new.type || ' 요청', n || ' · ' || to_char(new.date, 'MM.DD') || coalesce(nullif(' · ' || new.memo, ' · '), ''), '/m/schedule?tab=req');
  elsif old.status = '대기' and new.status <> '대기' then
    insert into push_queue (staff_id, title, body, url) values (new.staff_id, new.type || ' 요청 ' || new.status, to_char(new.date, 'MM.DD') || ' 요청이 ' || new.status || '됐어요.', '/s/schedule');
  end if;
  return new;
end $$;
create trigger request_push after insert or update of status on public.requests for each row execute function public.on_request_push();

create function public.on_notice_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.important then
    insert into push_queue (staff_id, title, body, url)
    select id, '중요 공지', new.title, '/s' from profiles where status = 'active' and not is_admin and id <> new.author;
  end if;
  return new;
end $$;
create trigger notice_push after insert on public.notices for each row execute function public.on_notice_push();

-- 관리자: 시험 알림 보내기 (본인에게)
create function public.test_push() returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_active() then raise exception 'not_active'; end if;
  insert into push_queue (staff_id, title, body, url) values (auth.uid(), '레이어스 크루', '알림이 잘 와요 👍', '/');
end $$;
revoke execute on function public.test_push() from public, anon;
grant execute on function public.test_push() to authenticated;

-- 서버 함수가 꺼내 갈 알림 (출퇴근 깜빡함 + 줄 선 알림). 점장에게 갈 것은 여기서 점장들로 펼친다.
create function public.take_pushes() returns table (staff_id uuid, title text, body text, url text)
language plpgsql security definer set search_path = public as $$
begin
  return query
    with r as (select * from due_reminders())
    select r.staff_id, '레이어스 크루'::text, r.message, '/s'::text from r where r.kind not like 'manager_%'
    union all
    select mg.id, '출퇴근 확인'::text, r.message, '/m/schedule?tab=att'::text from r
    join profiles mg on mg.status = 'active' and (mg.role = 'manager' or (mg.is_admin and not exists (select 1 from profiles x where x.status = 'active' and x.role = 'manager')))
    where r.kind like 'manager_%';
  return query
    with q as (update push_queue set sent_at = now() where sent_at is null and created_at > now() - interval '1 hour' returning push_queue.staff_id, push_queue.title, push_queue.body, push_queue.url)
    select q.staff_id, q.title, q.body, q.url from q;
  delete from push_queue where created_at < now() - interval '7 days';
end $$;
revoke execute on function public.take_pushes() from public, anon, authenticated;
grant execute on function public.take_pushes() to service_role;
grant select, delete on public.push_subscriptions to service_role;
