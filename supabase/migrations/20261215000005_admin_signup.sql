-- 관리자 가입에는 출퇴근 위치 동의가 필요 없다 (관리자는 출퇴근하지 않음). 직원 가입은 그대로 두 동의 모두 필수.
alter table public.profiles alter column consent_location_at drop not null;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); first boolean; palette text[] := array['#1f3d2e','#d0843a','#3f6fd1','#8e59b8','#c24b4b','#2b8c95','#a7792b','#5b6b3a'];
begin
  first := not exists (select 1 from profiles);
  if not first and upper(coalesce(m->>'join_code', '')) <> (select join_code from settings) then raise exception 'invalid_join_code'; end if;
  if coalesce((m->>'consent_privacy')::boolean, false) is false then raise exception 'consent_required'; end if;
  if not first and coalesce((m->>'consent_location')::boolean, false) is false then raise exception 'consent_required'; end if;
  insert into profiles (id, name, phone, status, role, is_admin, joined_at, color, consent_privacy_at, consent_location_at)
  values (new.id, trim(m->>'name'), regexp_replace(m->>'phone', '\D', '', 'g'),
          (case when first then 'active' else 'pending' end)::staff_status, (case when first then 'manager' else 'part' end)::staff_role, first,
          case when first then (local_now())::date end,
          palette[1 + (select count(*) from profiles) % array_length(palette, 1)], now(),
          case when first then null else now() end);
  return new;
end $$;
-- 매장 처음 설정은 점장이 한다 (관리자는 시스템만)
create or replace function public.finish_setup(types jsonb, tpls jsonb, guides jsonb, stages jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t jsonb; i int := 0;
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
