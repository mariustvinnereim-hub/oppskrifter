-- Handleliste, step 2: households, shopping lists, favourites/ratings, times, sharing.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

-- ---------- Recipe extras ----------
alter table public.recipes add column if not exists prep_minutes int check (prep_minutes between 0 and 10000);
alter table public.recipes add column if not exists cook_minutes int check (cook_minutes between 0 and 10000);
alter table public.recipes add column if not exists source_url text;
alter table public.recipes add column if not exists copied_from uuid references public.recipes (id) on delete set null;
alter table public.recipes add column if not exists share_token uuid unique;

-- Per-user favourite and rating (1-5) for any recipe.
create table if not exists public.recipe_marks (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipe_id uuid not null references public.recipes (id) on delete cascade,
  favorite boolean not null default false,
  rating smallint check (rating between 1 and 5),
  primary key (user_id, recipe_id)
);
alter table public.recipe_marks enable row level security;
drop policy if exists "marks readable" on public.recipe_marks;
create policy "marks readable" on public.recipe_marks for select to authenticated using (true);
drop policy if exists "own marks" on public.recipe_marks;
create policy "own marks" on public.recipe_marks for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.recipe_marks to authenticated;

-- Read-only share links: anyone with the token can read that one recipe.
create or replace function public.get_shared_recipe(token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', r.name, 'servings', r.servings, 'tags', r.tags, 'ingredients', r.ingredients,
    'steps', r.steps, 'image_path', r.image_path, 'prep_minutes', r.prep_minutes,
    'cook_minutes', r.cook_minutes, 'owner_name', p.display_name)
  from public.recipes r join public.profiles p on p.id = r.owner_id
  where r.share_token = token;
$$;
revoke all on function public.get_shared_recipe(uuid) from public;
grant execute on function public.get_shared_recipe(uuid) to anon, authenticated;

-- Signed-in users may read image files (needed to copy a recipe with its image).
drop policy if exists "recipe images read" on storage.objects;
create policy "recipe images read" on storage.objects
  for select to authenticated using (bucket_id = 'recipe-images');

-- ---------- Households ----------
create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  owner_id uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create or replace function public.is_household_member(hid uuid, uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.household_members where household_id = hid and user_id = uid);
$$;
create or replace function public.is_household_owner(hid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.households where id = hid and owner_id = auth.uid());
$$;

-- The creator becomes the first member.
create or replace function public.add_household_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.household_members (household_id, user_id) values (new.id, new.owner_id)
  on conflict do nothing;
  return new;
end;
$$;
drop trigger if exists household_created on public.households;
create trigger household_created after insert on public.households
  for each row execute function public.add_household_owner();

alter table public.households enable row level security;
alter table public.household_members enable row level security;

drop policy if exists "households visible to members" on public.households;
create policy "households visible to members" on public.households
  for select to authenticated using (owner_id = auth.uid() or public.is_household_member(id));
drop policy if exists "households create" on public.households;
create policy "households create" on public.households
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "households owner update" on public.households;
create policy "households owner update" on public.households
  for update to authenticated using (owner_id = auth.uid())
  with check (public.is_household_member(id, owner_id));
drop policy if exists "households owner delete" on public.households;
create policy "households owner delete" on public.households
  for delete to authenticated using (owner_id = auth.uid());

drop policy if exists "members visible to members" on public.household_members;
create policy "members visible to members" on public.household_members
  for select to authenticated using (public.is_household_member(household_id));
drop policy if exists "owner adds members" on public.household_members;
create policy "owner adds members" on public.household_members
  for insert to authenticated with check (public.is_household_owner(household_id));
drop policy if exists "owner removes or member leaves" on public.household_members;
create policy "owner removes or member leaves" on public.household_members
  for delete to authenticated using (public.is_household_owner(household_id) or user_id = auth.uid());

grant select, insert, update, delete on public.households to authenticated;
grant select, insert, delete on public.household_members to authenticated;

-- ---------- Shopping lists ----------
create table if not exists public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  owner_id uuid not null default auth.uid() references public.profiles (id),
  created_at timestamptz not null default now()
);
create index if not exists shopping_lists_household_idx on public.shopping_lists (household_id);

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  list_id uuid not null references public.shopping_lists (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  amount numeric,
  unit text not null default '',
  checked boolean not null default false,
  recipe_id uuid references public.recipes (id) on delete set null,
  added_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists shopping_items_list_idx on public.shopping_items (list_id);

create or replace function public.can_use_list(lid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.shopping_lists l
    join public.household_members m on m.household_id = l.household_id
    where l.id = lid and m.user_id = auth.uid());
$$;

alter table public.shopping_lists enable row level security;
alter table public.shopping_items enable row level security;

drop policy if exists "lists visible to household" on public.shopping_lists;
create policy "lists visible to household" on public.shopping_lists
  for select to authenticated using (public.is_household_member(household_id));
drop policy if exists "lists create in own household" on public.shopping_lists;
create policy "lists create in own household" on public.shopping_lists
  for insert to authenticated with check (owner_id = auth.uid() and public.is_household_member(household_id));
drop policy if exists "list owner updates" on public.shopping_lists;
create policy "list owner updates" on public.shopping_lists
  for update to authenticated
  using (owner_id = auth.uid() or public.is_household_owner(household_id))
  with check (public.is_household_member(household_id, owner_id));
drop policy if exists "list owner deletes" on public.shopping_lists;
create policy "list owner deletes" on public.shopping_lists
  for delete to authenticated using (owner_id = auth.uid() or public.is_household_owner(household_id));

drop policy if exists "items for list members" on public.shopping_items;
create policy "items for list members" on public.shopping_items
  for all to authenticated using (public.can_use_list(list_id)) with check (public.can_use_list(list_id));

grant select, insert, update, delete on public.shopping_lists to authenticated;
grant select, insert, update, delete on public.shopping_items to authenticated;

-- Live updates for shopping list items.
alter table public.shopping_items replica identity full;
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'shopping_items') then
    alter publication supabase_realtime add table public.shopping_items;
  end if;
end $$;
