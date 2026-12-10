-- Handleliste, step 4: each user's default shopping list.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
alter table public.profiles
  add column if not exists default_list_id uuid references public.shopping_lists (id) on delete set null;
