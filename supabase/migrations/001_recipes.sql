-- Handleliste: recipes schema for Supabase.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

-- Profiles: one row per user, created automatically on sign-up.
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  default_servings int not null default 6 check (default_servings between 1 and 99),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Recipes. Ingredients and steps are stored as JSON arrays:
--   ingredients: [{ "amount": 2.5 | null, "unit": "dl", "name": "melk" }]
--   steps:       ["Pisk eggene", "Tilsett melk", ...]
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  servings int not null default 6 check (servings between 1 and 99),
  tags text[] not null default '{}',
  ingredients jsonb not null default '[]',
  steps jsonb not null default '[]',
  image_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists recipes_owner_idx on public.recipes (owner_id);
create index if not exists recipes_tags_idx on public.recipes using gin (tags);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recipes_touch on public.recipes;
create trigger recipes_touch before update on public.recipes
  for each row execute function public.touch_updated_at();

-- Table privileges. Newer Supabase projects no longer grant these by default;
-- row level security below still decides which rows each user can touch.
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.recipes to authenticated;

-- Row level security: every signed-in family member can read everything,
-- but only change their own profile and recipes.
alter table public.profiles enable row level security;
alter table public.recipes enable row level security;

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles
  for select to authenticated using (true);
drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "recipes readable" on public.recipes;
create policy "recipes readable" on public.recipes
  for select to authenticated using (true);
drop policy if exists "own recipes insert" on public.recipes;
create policy "own recipes insert" on public.recipes
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "own recipes update" on public.recipes;
create policy "own recipes update" on public.recipes
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "own recipes delete" on public.recipes;
create policy "own recipes delete" on public.recipes
  for delete to authenticated using (owner_id = auth.uid());

-- Image storage: public bucket for reading, each user writes only in their own folder.
insert into storage.buckets (id, name, public)
values ('recipe-images', 'recipe-images', true)
on conflict (id) do nothing;

drop policy if exists "recipe images upload" on storage.objects;
create policy "recipe images upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "recipe images update" on storage.objects;
create policy "recipe images update" on storage.objects
  for update to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "recipe images delete" on storage.objects;
create policy "recipe images delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'recipe-images' and (storage.foldername(name))[1] = auth.uid()::text);
