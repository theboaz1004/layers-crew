-- 1) 처음 설정을 한 번에 저장 (중간에 끊겨도 반쯤 저장되지 않게)
create or replace function public.finish_setup(types jsonb, tpls jsonb, guides jsonb, stages jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t jsonb; i int := 0; j int;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if (select setup_done from settings) then raise exception 'already_setup'; end if;
  delete from shift_types where true;
  insert into shift_types (name, start_time, end_time, brk, sort)
    select x->>'name', (x->>'start')::time, (x->>'end')::time, coalesce((x->>'brk')::int, 30), (n - 1)::int
    from jsonb_array_elements(types) with ordinality as e(x, n);
  delete from checklist_templates where true;
  for t in select * from jsonb_array_elements(tpls) loop
    insert into checklist_templates (id, name, when_text, sort) values (t->>'id', t->>'name', coalesce(t->>'when', ''), i);
    insert into checklist_items (template_id, text, photo, sort)
      select t->>'id', x->>'text', coalesce((x->>'photo')::boolean, false), (n - 1)::int
      from jsonb_array_elements(t->'items') with ordinality as e(x, n);
    i := i + 1;
  end loop;
  if not exists (select 1 from public.guides) then
    insert into public.guides (title, steps, sort) select x->>'title', x->'steps', (n - 1)::int from jsonb_array_elements(guides) with ordinality as e(x, n);
  end if;
  if not exists (select 1 from training_stages) then
    insert into training_stages (grp, name, sort) select x->>'group', x->>'name', (n - 1)::int from jsonb_array_elements(stages) with ordinality as e(x, n);
  end if;
  update settings set setup_done = true where id = 1;
end $$;
revoke execute on function public.finish_setup(jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.finish_setup(jsonb, jsonb, jsonb, jsonb) to authenticated;

-- 2) 퇴사자 로그인 막기: 'infinity'는 로그인 서버가 읽지 못해 오류가 나므로 아주 먼 날짜로
create or replace function public.retire_staff(staff uuid) returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if staff = auth.uid() then raise exception 'cannot_retire_self'; end if;
  update profiles set status = 'retired', retired_at = (local_now())::date where id = staff and status = 'active';
  if not found then raise exception 'not_active'; end if;
  delete from shifts where staff_id = staff and date > (local_now())::date;
  delete from push_subscriptions where staff_id = staff;
  update auth.users set banned_until = '2999-12-31'::timestamptz where id = staff;
end $$;
update auth.users set banned_until = '2999-12-31'::timestamptz where banned_until = 'infinity';

-- 3) 기록 고치기: 분 단위로 같으면 원래 기록(초·위치)을 그대로 둔다
create or replace function public.edit_attendance(staff uuid, day date, new_in timestamptz, new_out timestamptz, reason text) returns void language plpgsql security definer set search_path = public as $$
declare a attendance; ni timestamptz; no timestamptz;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if coalesce(trim(reason), '') = '' then raise exception 'reason_required'; end if;
  if new_in is not null and new_out is not null and new_out <= new_in then raise exception 'out_before_in'; end if;
  insert into attendance (staff_id, date) values (staff, day) on conflict (staff_id, date) do nothing;
  select * into a from attendance where staff_id = staff and date = day;
  ni := case when date_trunc('minute', new_in) = date_trunc('minute', a.in_at) then a.in_at else new_in end;
  no := case when date_trunc('minute', new_out) = date_trunc('minute', a.out_at) then a.out_at else new_out end;
  insert into attendance_edits (attendance_id, edited_by, reason, before_in, before_out, after_in, after_out) values (a.id, auth.uid(), reason, a.in_at, a.out_at, ni, no);
  update attendance set in_at = ni, out_at = no,
    in_loc = case when ni is distinct from a.in_at then 'unknown' else in_loc end,
    out_loc = case when no is distinct from a.out_at then 'unknown' else out_loc end where id = a.id;
end $$;
