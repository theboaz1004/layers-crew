-- 레이어스 크루: 직원 관리 데이터베이스
-- 원칙: 직원은 자기 기록만, 점장은 전부. 급여는 점장만(설정으로 본인 공개 가능).
--       출퇴근 시각은 서버 시계로 찍고, 위치는 "매장/매장 밖/확인 안 됨"과 거리만 남긴다 (좌표는 저장하지 않음).

create extension if not exists pgcrypto;

-- ───────── 설정 (한 줄) ─────────
create table public.settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default '레이어스',
  address text not null default '',
  lat double precision, lng double precision,
  radius int not null default 100 check (radius between 20 and 1000),
  loc_check boolean not null default true,
  remind_in int[] not null default '{-5,0,5}',
  remind_out int[] not null default '{0,5}',
  escalate boolean not null default true,
  show_hours boolean not null default true,
  show_pay boolean not null default false,
  ai_ideas boolean not null default false,
  labor_target numeric(4,3) not null default 0.300,
  min_staff int[] not null default '{3,3,3,3,3,4,4}',   -- 월~일
  join_code text not null default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  setup_done boolean not null default false
);
insert into public.settings default values;

-- ───────── 사람 ─────────
create type public.staff_role as enum ('manager', 'full', 'part');
create type public.staff_status as enum ('pending', 'active', 'retired');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 20),
  phone text not null unique,
  role public.staff_role not null default 'part',
  status public.staff_status not null default 'pending',
  is_admin boolean not null default false,
  color text not null default '#3f6fd1',
  applied_at timestamptz not null default now(),
  joined_at date, retired_at date,
  health_cert date, contract_end date, probation_end date,
  consent_privacy_at timestamptz not null,
  consent_location_at timestamptz not null,
  must_change_pw boolean not null default false
);
-- 급여는 따로 둔다 (직원에게 기본 비공개)
create table public.staff_pay (
  staff_id uuid primary key references public.profiles (id) on delete cascade,
  wage int not null check (wage > 0)          -- 아르바이트: 시급, 정규·점장: 월급
);

-- ───────── 권한 도우미 ─────────
create function public.is_active() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'active' from profiles where id = auth.uid()), false) $$;
create function public.is_manager() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and (role = 'manager' or is_admin)) $$;
create function public.local_now() returns timestamp language sql stable as $$ select now() at time zone 'Asia/Seoul' $$;

-- 동료에게는 이름·색·역할만 보인다 (전화번호·서류는 본인과 점장만)
create view public.crew with (security_barrier) as
  select id, name, color, role, status, joined_at from public.profiles where public.is_active() and status <> 'pending';

-- ───────── 근무 ─────────
create table public.shift_types (id uuid primary key default gen_random_uuid(), name text not null, start_time time not null, end_time time not null, brk int not null default 30, sort int not null default 0);
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles (id) on delete cascade,
  date date not null, start_time time not null, end_time time not null,
  brk int not null default 30 check (brk >= 0), position text not null default '홀',
  unique (staff_id, date), check (end_time > start_time)
);
create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.profiles (id) on delete cascade,
  date date not null,
  in_at timestamptz, in_loc text check (in_loc in ('store', 'outside', 'unknown')), in_dist int,
  out_at timestamptz, out_loc text check (out_loc in ('store', 'outside', 'unknown')), out_dist int,
  unique (staff_id, date)
);
create table public.attendance_edits (
  id uuid primary key default gen_random_uuid(),
  attendance_id uuid not null references public.attendance (id) on delete cascade,
  edited_by uuid not null references public.profiles (id), edited_at timestamptz not null default now(),
  reason text not null check (char_length(reason) > 0),
  before_in timestamptz, before_out timestamptz, after_in timestamptz, after_out timestamptz
);
create table public.reminders (
  id bigserial primary key, staff_id uuid not null references public.profiles (id) on delete cascade,
  date date not null, kind text not null check (kind in ('in', 'out', 'manager_in', 'manager_out')), offset_min int not null,
  sent_at timestamptz not null default now(), unique (staff_id, date, kind, offset_min)
);
create table public.requests (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  type text not null check (type in ('휴무', '개인일정')), date date not null, memo text not null default '',
  status text not null default '대기' check (status in ('대기', '승인', '반려')),
  decided_by uuid references public.profiles (id), decided_at timestamptz, created_at timestamptz not null default now()
);

-- ───────── 매장 운영 ─────────
create table public.checklist_templates (id text primary key, name text not null, when_text text not null default '', sort int not null default 0);
create table public.checklist_items (id uuid primary key default gen_random_uuid(), template_id text not null references public.checklist_templates (id) on delete cascade, text text not null, photo boolean not null default false, sort int not null default 0, active boolean not null default true);
create table public.checklist_done (
  item_id uuid not null references public.checklist_items (id) on delete cascade, date date not null,
  done_by uuid not null default auth.uid() references public.profiles (id), done_at timestamptz not null default now(), photo_path text,
  primary key (item_id, date)
);
create table public.notes (id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references public.profiles (id) on delete cascade, body text not null check (char_length(body) between 1 and 1000), created_at timestamptz not null default now());
create table public.note_reads (note_id uuid references public.notes (id) on delete cascade, staff_id uuid default auth.uid() references public.profiles (id) on delete cascade, read_at timestamptz not null default now(), primary key (note_id, staff_id));
create table public.notices (id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references public.profiles (id), title text not null, body text not null default '', important boolean not null default false, created_at timestamptz not null default now());
create table public.notice_reads (notice_id uuid references public.notices (id) on delete cascade, staff_id uuid default auth.uid() references public.profiles (id) on delete cascade, read_at timestamptz not null default now(), primary key (notice_id, staff_id));

create table public.recipes (id uuid primary key default gen_random_uuid(), name text not null, category text not null default '기타', yield text not null default '', ingredients jsonb not null default '[]', steps jsonb not null default '[]', tip text, photo_path text, created_at timestamptz not null default now());
create table public.guides (id uuid primary key default gen_random_uuid(), title text not null, steps jsonb not null default '[]', sort int not null default 0);
create table public.vendors (id uuid primary key default gen_random_uuid(), name text not null, phone text not null default '', items text not null default '', delivery_days text not null default '');
create table public.training_stages (id uuid primary key default gen_random_uuid(), grp text not null, name text not null, sort int not null default 0);
create table public.training_progress (staff_id uuid references public.profiles (id) on delete cascade, stage_id uuid references public.training_stages (id) on delete cascade, passed_at date not null default (public.local_now())::date, passed_by uuid default auth.uid() references public.profiles (id), primary key (staff_id, stage_id));
create table public.sales_daily (date date primary key, amount bigint not null check (amount >= 0), entered_by uuid default auth.uid() references public.profiles (id), updated_at timestamptz not null default now());

-- ───────── 메뉴개발 ─────────
create table public.ideas (id uuid primary key default gen_random_uuid(), author uuid not null default auth.uid() references public.profiles (id) on delete cascade, kind text not null check (kind in ('메뉴', '운영')), title text not null, body text not null default '', adopted boolean not null default false, created_at timestamptz not null default now());
create table public.idea_likes (idea_id uuid references public.ideas (id) on delete cascade, staff_id uuid default auth.uid() references public.profiles (id) on delete cascade, primary key (idea_id, staff_id));
create table public.news_items (id uuid primary key default gen_random_uuid(), source text not null, url text not null unique, title text not null, summary text not null default '', published_at timestamptz not null default now());
create table public.ai_ideas (date date primary key, title text not null, body text not null, uses jsonb not null default '[]');

-- ───────── 알림 ─────────
create table public.push_subscriptions (id uuid primary key default gen_random_uuid(), staff_id uuid not null default auth.uid() references public.profiles (id) on delete cascade, endpoint text not null unique, p256dh text not null, auth text not null, created_at timestamptz not null default now());

-- ═════════ 행 단위 권한 ═════════
do $$ declare t text; begin
  foreach t in array array['settings','profiles','staff_pay','shift_types','shifts','attendance','attendance_edits','reminders','requests','checklist_templates','checklist_items','checklist_done','notes','note_reads','notices','notice_reads','recipes','guides','vendors','training_stages','training_progress','sales_daily','ideas','idea_likes','news_items','ai_ideas','push_subscriptions']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

create policy settings_read on public.settings for select to authenticated using (public.is_active());
create policy settings_write on public.settings for update to authenticated using (public.is_manager()) with check (public.is_manager());

create policy profiles_self on public.profiles for select to authenticated using (id = auth.uid() or public.is_manager());
create policy profiles_mgr on public.profiles for update to authenticated using (public.is_manager()) with check (public.is_manager());

create policy pay_read on public.staff_pay for select to authenticated using (public.is_manager() or (staff_id = auth.uid() and public.is_active() and (select show_pay from public.settings)));
create policy pay_write on public.staff_pay for all to authenticated using (public.is_manager()) with check (public.is_manager());

-- 누구나(재직자) 보는 것, 점장만 고치는 것
do $$ declare t text; begin
  foreach t in array array['shift_types','shifts','checklist_templates','checklist_items','recipes','guides','vendors','training_stages']
  loop
    execute format('create policy %I on public.%I for select to authenticated using (public.is_active())', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_manager()) with check (public.is_manager())', t || '_write', t);
  end loop;
end $$;

create policy att_read on public.attendance for select to authenticated using ((staff_id = auth.uid() and public.is_active()) or public.is_manager());
create policy att_edit_read on public.attendance_edits for select to authenticated using (public.is_manager() or exists (select 1 from public.attendance a where a.id = attendance_id and a.staff_id = auth.uid()));
create policy rem_read on public.reminders for select to authenticated using (public.is_manager() or staff_id = auth.uid());

create policy req_read on public.requests for select to authenticated using ((staff_id = auth.uid() and public.is_active()) or public.is_manager());
create policy req_insert on public.requests for insert to authenticated with check (staff_id = auth.uid() and public.is_active() and status = '대기' and date >= (public.local_now())::date);

create policy done_read on public.checklist_done for select to authenticated using (public.is_active());
create policy done_insert on public.checklist_done for insert to authenticated with check (done_by = auth.uid() and public.is_active() and date = (public.local_now())::date);
create policy done_delete on public.checklist_done for delete to authenticated using ((done_by = auth.uid() and date = (public.local_now())::date) or public.is_manager());

create policy notes_read on public.notes for select to authenticated using (public.is_active());
create policy notes_insert on public.notes for insert to authenticated with check (author = auth.uid() and public.is_active());
create policy notes_delete on public.notes for delete to authenticated using (author = auth.uid() or public.is_manager());
create policy nreads_read on public.note_reads for select to authenticated using (public.is_active());
create policy nreads_insert on public.note_reads for insert to authenticated with check (staff_id = auth.uid() and public.is_active());

create policy notices_read on public.notices for select to authenticated using (public.is_active());
create policy notices_write on public.notices for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy noreads_read on public.notice_reads for select to authenticated using (staff_id = auth.uid() or public.is_manager());
create policy noreads_insert on public.notice_reads for insert to authenticated with check (staff_id = auth.uid() and public.is_active());

create policy tp_read on public.training_progress for select to authenticated using ((staff_id = auth.uid() and public.is_active()) or public.is_manager());
create policy tp_write on public.training_progress for all to authenticated using (public.is_manager()) with check (public.is_manager());

create policy sales_mgr on public.sales_daily for all to authenticated using (public.is_manager()) with check (public.is_manager());

create policy ideas_read on public.ideas for select to authenticated using (public.is_active());
create policy ideas_insert on public.ideas for insert to authenticated with check (author = auth.uid() and public.is_active() and adopted = false);
create policy ideas_update on public.ideas for update to authenticated using (public.is_manager()) with check (public.is_manager());
create policy ideas_delete on public.ideas for delete to authenticated using (author = auth.uid() or public.is_manager());
create policy likes_read on public.idea_likes for select to authenticated using (public.is_active());
create policy likes_mine on public.idea_likes for insert to authenticated with check (staff_id = auth.uid() and public.is_active());
create policy likes_del on public.idea_likes for delete to authenticated using (staff_id = auth.uid());

create policy news_read on public.news_items for select to authenticated using (public.is_active());
create policy ai_read on public.ai_ideas for select to authenticated using (public.is_active() and (select ai_ideas from public.settings));

create policy push_mine on public.push_subscriptions for all to authenticated using (staff_id = auth.uid()) with check (staff_id = auth.uid());

grant select on public.crew to authenticated;

-- ═════════ 가입 ═════════
-- 가입 화면(로그인 전)에서 링크가 유효한지만 확인한다
create function public.join_info(code text) returns text language sql stable security definer set search_path = public as $$
  select store_name from settings where join_code = upper(trim(code)) $$;
grant execute on function public.join_info(text) to anon, authenticated;

-- 가입하면 승인 대기 상태로 직원 정보가 만들어진다. 가입 링크와 필수 동의가 없으면 가입이 거절된다.
-- 맨 처음 가입하는 사람은 관리자(시스템을 만든 사람)로 바로 활성화된다.
create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); first boolean; palette text[] := array['#1f3d2e','#d0843a','#3f6fd1','#8e59b8','#c24b4b','#2b8c95','#a7792b','#5b6b3a'];
begin
  first := not exists (select 1 from profiles);
  if not first and upper(coalesce(m->>'join_code', '')) <> (select join_code from settings) then raise exception 'invalid_join_code'; end if;
  if coalesce((m->>'consent_privacy')::boolean, false) is false or coalesce((m->>'consent_location')::boolean, false) is false then raise exception 'consent_required'; end if;
  insert into profiles (id, name, phone, status, role, is_admin, joined_at, color, consent_privacy_at, consent_location_at)
  values (new.id, trim(m->>'name'), regexp_replace(m->>'phone', '\D', '', 'g'),
          (case when first then 'active' else 'pending' end)::staff_status, (case when first then 'manager' else 'part' end)::staff_role, first,
          case when first then (local_now())::date end,
          palette[1 + (select count(*) from profiles) % array_length(palette, 1)], now(), now());
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create function public.approve_staff(staff uuid, new_role public.staff_role, wage int) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if new_role = 'manager' and not exists (select 1 from profiles where id = auth.uid() and is_admin) then raise exception 'only_admin_can_make_manager'; end if;
  update profiles set status = 'active', role = new_role, joined_at = (local_now())::date where id = staff and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
  insert into staff_pay (staff_id, wage) values (staff, wage) on conflict (staff_id) do update set wage = excluded.wage;
end $$;

create function public.reject_staff(staff uuid) returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if not exists (select 1 from profiles where id = staff and status = 'pending') then raise exception 'not_pending'; end if;
  delete from auth.users where id = staff;
end $$;

-- 퇴사: 바로 로그인 불가, 앞으로의 근무 삭제. 근무 기록은 3년 보관(삭제하지 않음).
create function public.retire_staff(staff uuid) returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if staff = auth.uid() then raise exception 'cannot_retire_self'; end if;
  update profiles set status = 'retired', retired_at = (local_now())::date where id = staff and status = 'active';
  if not found then raise exception 'not_active'; end if;
  delete from shifts where staff_id = staff and date > (local_now())::date;
  delete from push_subscriptions where staff_id = staff;
  update auth.users set banned_until = 'infinity' where id = staff;
end $$;

-- 비밀번호 초기화: 임시 번호를 돌려주고, 다음 로그인 때 새 비밀번호를 정하게 한다
create function public.reset_staff_password(staff uuid) returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare pw text := lpad((floor(random() * 1000000))::int::text, 6, '0');
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  update auth.users set encrypted_password = crypt(pw, gen_salt('bf')) where id = staff;
  update profiles set must_change_pw = true where id = staff;
  return pw;
end $$;
create function public.password_changed() returns void language sql security definer set search_path = public as $$
  update profiles set must_change_pw = false where id = auth.uid() $$;

-- ═════════ 출퇴근 ═════════
create function public.dist_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))) $$;

-- 시각은 서버 시계로 찍는다. 좌표는 거리 계산에만 쓰고 저장하지 않는다.
create function public.punch(kind text, lat double precision default null, lng double precision default null, accuracy double precision default null)
returns table (at timestamptz, loc text, dist int) language plpgsql security definer set search_path = public as $$
declare st settings; d date := (local_now())::date; l text := 'unknown'; m int; a attendance;
begin
  if not is_active() then raise exception 'not_active'; end if;
  if kind not in ('in', 'out') then raise exception 'bad_kind'; end if;
  select * into st from settings;
  if st.loc_check and lat is not null and lng is not null and st.lat is not null then
    m := round(dist_m(lat, lng, st.lat, st.lng));
    l := case when m <= st.radius + least(coalesce(accuracy, 0), 80) then 'store' else 'outside' end;
  elsif not st.loc_check then m := null;
  end if;
  select * into a from attendance where staff_id = auth.uid() and date = d;
  if kind = 'in' then
    if a.in_at is not null then raise exception 'already_in'; end if;
    insert into attendance (staff_id, date, in_at, in_loc, in_dist) values (auth.uid(), d, now(), l, m)
      on conflict (staff_id, date) do update set in_at = excluded.in_at, in_loc = excluded.in_loc, in_dist = excluded.in_dist;
  else
    if a.in_at is null then raise exception 'not_in'; end if;
    if a.out_at is not null then raise exception 'already_out'; end if;
    update attendance set out_at = now(), out_loc = l, out_dist = m where id = a.id;
  end if;
  return query select now(), l, m;
end $$;

-- 점장이 기록을 고칠 때는 사유와 원래 값을 함께 남긴다
create function public.edit_attendance(staff uuid, day date, new_in timestamptz, new_out timestamptz, reason text) returns void language plpgsql security definer set search_path = public as $$
declare a attendance;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if coalesce(trim(reason), '') = '' then raise exception 'reason_required'; end if;
  if new_in is not null and new_out is not null and new_out <= new_in then raise exception 'out_before_in'; end if;
  insert into attendance (staff_id, date) values (staff, day) on conflict (staff_id, date) do nothing;
  select * into a from attendance where staff_id = staff and date = day;
  insert into attendance_edits (attendance_id, edited_by, reason, before_in, before_out, after_in, after_out) values (a.id, auth.uid(), reason, a.in_at, a.out_at, new_in, new_out);
  update attendance set in_at = new_in, out_at = new_out,
    in_loc = case when new_in is distinct from a.in_at then 'unknown' else in_loc end,
    out_loc = case when new_out is distinct from a.out_at then 'unknown' else out_loc end where id = a.id;
end $$;

create function public.decide_request(req uuid, decision text) returns void language plpgsql security definer set search_path = public as $$
declare r requests;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if decision not in ('승인', '반려') then raise exception 'bad_decision'; end if;
  update requests set status = decision, decided_by = auth.uid(), decided_at = now() where id = req and status = '대기' returning * into r;
  if r.id is null then raise exception 'not_pending'; end if;
  if decision = '승인' and r.type = '휴무' then delete from shifts where staff_id = r.staff_id and date = r.date; end if;
end $$;

create function public.copy_week(from_monday date, to_monday date) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  insert into shifts (staff_id, date, start_time, end_time, brk, position)
    select s.staff_id, s.date + (to_monday - from_monday), s.start_time, s.end_time, s.brk, s.position
    from shifts s join profiles p on p.id = s.staff_id and p.status = 'active'
    where s.date between from_monday and from_monday + 6
  on conflict (staff_id, date) do nothing;
  get diagnostics n = row_count; return n;
end $$;

create function public.toggle_like(idea uuid) returns boolean language plpgsql security definer set search_path = public as $$
begin
  if not is_active() then raise exception 'not_active'; end if;
  delete from idea_likes where idea_id = idea and staff_id = auth.uid();
  if found then return false; end if;
  insert into idea_likes (idea_id, staff_id) values (idea, auth.uid()); return true;
end $$;

-- ═════════ 깜빡함 알림 (서버가 1분마다 부름) ═════════
-- 보낼 알림을 골라 기록하고 돌려준다. 같은 알림은 두 번 보내지 않는다.
create function public.due_reminders() returns table (staff_id uuid, kind text, offset_min int, message text) language plpgsql security definer set search_path = public as $$
declare st settings; n timestamp := local_now(); d date := (local_now())::date; mm int := extract(hour from local_now()) * 60 + extract(minute from local_now());
begin
  select * into st from settings;
  return query
  with cand as (
    select s.staff_id, 'in'::text kind, o off_min, p.name,
      format('%s 출근 %s · 아직 출근을 안 눌렀어요', to_char(s.start_time, 'HH24:MI'), case when o < 0 then (-o)::text || '분 전' when o = 0 then '시간이에요' else o::text || '분 지났어요' end) msg
    from shifts s join profiles p on p.id = s.staff_id and p.status = 'active' cross join unnest(st.remind_in) o
    left join attendance a on a.staff_id = s.staff_id and a.date = s.date
    where s.date = d and a.in_at is null and mm >= extract(hour from s.start_time) * 60 + extract(minute from s.start_time) + o
      and mm < extract(hour from s.start_time) * 60 + extract(minute from s.start_time) + o + 10
    union all
    select s.staff_id, 'out', o, p.name,
      format('%s 퇴근 %s · 퇴근을 눌러 주세요', to_char(s.end_time, 'HH24:MI'), case when o = 0 then '시간이에요' else o::text || '분 지났어요' end)
    from shifts s join profiles p on p.id = s.staff_id and p.status = 'active' cross join unnest(st.remind_out) o
    join attendance a on a.staff_id = s.staff_id and a.date = s.date
    where s.date = d and a.in_at is not null and a.out_at is null and mm >= extract(hour from s.end_time) * 60 + extract(minute from s.end_time) + o
      and mm < extract(hour from s.end_time) * 60 + extract(minute from s.end_time) + o + 10
  ), staff_rows as (
    insert into reminders (staff_id, date, kind, offset_min) select c.staff_id, d, c.kind, c.off_min from cand c
    on conflict do nothing returning reminders.staff_id, reminders.kind, reminders.offset_min
  ), last_rows as (   -- 마지막 알림까지 보냈는데도 안 누르면 점장에게
    select r.staff_id, r.kind from staff_rows r
    where st.escalate and r.offset_min = (select max(x) from unnest(case when r.kind = 'in' then st.remind_in else st.remind_out end) x)
  ), mgr_rows as (
    insert into reminders (staff_id, date, kind, offset_min) select l.staff_id, d, 'manager_' || l.kind, 0 from last_rows l
    on conflict do nothing returning reminders.staff_id, reminders.kind
  )
  select r.staff_id, r.kind, r.offset_min, c.msg from staff_rows r join cand c on c.staff_id = r.staff_id and c.kind = r.kind and c.off_min = r.offset_min
  union all
  select m.staff_id, m.kind, 0, format('%s님이 %s을 아직 안 눌렀어요', p.name, case when m.kind = 'manager_in' then '출근' else '퇴근' end)
  from mgr_rows m join profiles p on p.id = m.staff_id;
end $$;
revoke execute on function public.due_reminders() from public, anon, authenticated;

-- 함수 권한: 로그인한 사람만 (내부에서 다시 권한을 확인함)
revoke execute on function public.approve_staff(uuid, public.staff_role, int), public.reject_staff(uuid), public.retire_staff(uuid), public.reset_staff_password(uuid),
  public.punch(text, double precision, double precision, double precision), public.edit_attendance(uuid, date, timestamptz, timestamptz, text), public.decide_request(uuid, text),
  public.copy_week(date, date), public.toggle_like(uuid), public.password_changed() from public, anon;

-- ═════════ 권한 부여 (Supabase의 "새 표 자동 공개"를 꺼 둔 경우에도 동작하도록 직접 준다) ═════════
-- 표에 들어갈 수 있는지는 여기서, 어떤 행을 보는지는 위의 행 단위 권한이 정한다. 로그인 전(anon)에는 가입 링크 확인만 된다.
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.is_active(), public.is_manager(), public.local_now(),
  public.dist_m(double precision, double precision, double precision, double precision),
  public.approve_staff(uuid, public.staff_role, int), public.reject_staff(uuid), public.retire_staff(uuid), public.reset_staff_password(uuid),
  public.password_changed(), public.punch(text, double precision, double precision, double precision),
  public.edit_attendance(uuid, date, timestamptz, timestamptz, text), public.decide_request(uuid, text), public.copy_week(date, date), public.toggle_like(uuid)
  to authenticated;
grant execute on function public.due_reminders() to service_role;
