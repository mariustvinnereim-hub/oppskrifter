-- Handleliste, step 5: week plan (Ukemeny), shared per household.
-- One row is one dinner: a recipe (or a free-text dish) cooked on start_date that lasts `days` days.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

create table if not exists public.meal_plan (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  recipe_id uuid references public.recipes (id) on delete set null,
  title text not null default '',
  start_date date not null,
  days int not null default 1 check (days between 1 and 14),
  servings_per_day int not null default 4 check (servings_per_day between 1 and 99),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (recipe_id is not null or length(trim(title)) > 0)
);
create index if not exists meal_plan_household_date_idx on public.meal_plan (household_id, start_date);

alter table public.meal_plan enable row level security;
drop policy if exists "meal plan for household members" on public.meal_plan;
create policy "meal plan for household members" on public.meal_plan
  for all to authenticated
  using (public.is_household_member(household_id))
  with check (public.is_household_member(household_id));
grant select, insert, update, delete on public.meal_plan to authenticated;

-- Live updates, so everyone in the household sees changes right away.
alter table public.meal_plan replica identity full;
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'meal_plan') then
    alter publication supabase_realtime add table public.meal_plan;
  end if;
end $$;
