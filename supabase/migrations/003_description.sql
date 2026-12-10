-- Handleliste, step 3: recipe description. Subheadings need no database change
-- (they are stored as {"heading": "..."} entries in the ingredients and steps lists).
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

alter table public.recipes add column if not exists description text;

create or replace function public.get_shared_recipe(token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'name', r.name, 'servings', r.servings, 'tags', r.tags, 'ingredients', r.ingredients,
    'steps', r.steps, 'image_path', r.image_path, 'prep_minutes', r.prep_minutes,
    'cook_minutes', r.cook_minutes, 'description', r.description, 'owner_name', p.display_name)
  from public.recipes r join public.profiles p on p.id = r.owner_id
  where r.share_token = token;
$$;
