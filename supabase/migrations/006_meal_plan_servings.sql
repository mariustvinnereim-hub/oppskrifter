-- Handleliste, step 6: total servings for a dinner in the week plan (e.g. 4 servings over 2 days).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.
alter table public.meal_plan add column if not exists servings int check (servings between 1 and 99);
update public.meal_plan set servings = least(99, servings_per_day * days) where servings is null;
