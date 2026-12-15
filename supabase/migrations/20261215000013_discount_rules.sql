-- 할인·결제 규정 (매뉴얼 › 할인·결제). 내용은 매장이 서버에 직접 넣는다 (공개 저장소에 올리지 않음)
create table if not exists public.discount_rules (
  id uuid primary key default gen_random_uuid(),
  grp text not null,           -- 구분 (예: 제휴업체 할인)
  target text not null,        -- 대상
  places text not null default '', -- 해당 매장·건물 (여러 줄)
  benefit text not null,       -- 혜택
  cond text not null default '', -- 적용 조건 / 확인할 것
  sort int not null default 0
);
alter table public.discount_rules enable row level security;
revoke all on public.discount_rules from anon;
grant select, insert, update, delete on public.discount_rules to authenticated;
drop policy if exists dr_read on public.discount_rules;
drop policy if exists dr_write on public.discount_rules;
create policy dr_read on public.discount_rules for select to authenticated using (public.is_active());
create policy dr_write on public.discount_rules for all to authenticated using (public.is_manager()) with check (public.is_manager());
