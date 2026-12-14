-- Handleliste, step 7: tidy up free-text units so they match the new unit dropdown.
-- Plurals, other spellings and English names become one unit, e.g. "bokser" -> "boks",
-- "Stk." -> "stk", "cloves" -> "fedd", "tbsp" -> "ss", "cups" -> "cup".
-- US units (cup, lb, oz ...) are not converted here: the recipe editor converts them
-- to metric the next time the recipe is opened and saved.
-- Units that aren't recognised are left as they are.
-- Run once in Supabase: SQL Editor -> New query -> paste -> Run. Safe to run again.

drop table if exists unit_alias;
create temporary table unit_alias (alias text primary key, unit text not null);
insert into unit_alias values
    ('g', 'g'), ('hg', 'hg'), ('kg', 'kg'), ('ml', 'ml'), ('dl', 'dl'), ('l', 'l'),
    ('ss', 'ss'), ('ts', 'ts'), ('kopp', 'kopp'), ('stk', 'stk'), ('fedd', 'fedd'), ('klype', 'klype'),
    ('bunt', 'bunt'), ('skive', 'skive'), ('pk', 'pk'), ('boks', 'boks'), ('glass', 'glass'), ('beger', 'beger'),
    ('dæsj', 'dæsj'), ('skvett', 'skvett'), ('neve', 'neve'), ('kvast', 'kvast'), ('blad', 'blad'), ('pose', 'pose'),
    ('flaske', 'flaske'), ('porsjon', 'porsjon'), ('etter smak', 'etter smak'), ('lb', 'lb'), ('oz', 'oz'), ('fl oz', 'fl oz'),
    ('cup', 'cup'), ('pint', 'pint'), ('quart', 'quart'), ('gallon', 'gallon'), ('gram', 'g'), ('gr', 'g'),
    ('grams', 'g'), ('gramm', 'g'), ('hekto', 'hg'), ('hektogram', 'hg'), ('kilo', 'kg'), ('kilogram', 'kg'),
    ('kilograms', 'kg'), ('milliliter', 'ml'), ('milliliters', 'ml'), ('millilitre', 'ml'), ('millilitres', 'ml'), ('desiliter', 'dl'),
    ('liter', 'l'), ('litre', 'l'), ('liters', 'l'), ('litres', 'l'), ('spiseskje', 'ss'), ('spiseskjeer', 'ss'),
    ('tbsp', 'ss'), ('tbs', 'ss'), ('tablespoon', 'ss'), ('tablespoons', 'ss'), ('teskje', 'ts'), ('teskjeer', 'ts'),
    ('tsp', 'ts'), ('teaspoon', 'ts'), ('teaspoons', 'ts'), ('kopper', 'kopp'), ('stykk', 'stk'), ('stykker', 'stk'),
    ('klyper', 'klype'), ('bunter', 'bunt'), ('skiver', 'skive'), ('pakke', 'pk'), ('pakker', 'pk'), ('pkt', 'pk'),
    ('bokser', 'boks'), ('poser', 'pose'), ('flasker', 'flaske'), ('never', 'neve'), ('kvaster', 'kvast'), ('porsjoner', 'porsjon'),
    ('dæsjer', 'dæsj'), ('skvetter', 'skvett'), ('piece', 'stk'), ('pieces', 'stk'), ('pc', 'stk'), ('pcs', 'stk'),
    ('whole', 'stk'), ('clove', 'fedd'), ('cloves', 'fedd'), ('pinch', 'klype'), ('pinches', 'klype'), ('bunch', 'bunt'),
    ('bunches', 'bunt'), ('slice', 'skive'), ('slices', 'skive'), ('package', 'pk'), ('packages', 'pk'), ('pack', 'pk'),
    ('packs', 'pk'), ('packet', 'pk'), ('packets', 'pk'), ('can', 'boks'), ('cans', 'boks'), ('tin', 'boks'),
    ('tins', 'boks'), ('jar', 'glass'), ('jars', 'glass'), ('tub', 'beger'), ('tubs', 'beger'), ('dash', 'dæsj'),
    ('dashes', 'dæsj'), ('splash', 'skvett'), ('handful', 'neve'), ('handfuls', 'neve'), ('sprig', 'kvast'), ('sprigs', 'kvast'),
    ('leaf', 'blad'), ('leaves', 'blad'), ('bag', 'pose'), ('bags', 'pose'), ('bottle', 'flaske'), ('bottles', 'flaske'),
    ('portion', 'porsjon'), ('portions', 'porsjon'), ('serving', 'porsjon'), ('servings', 'porsjon'), ('to taste', 'etter smak'), ('pound', 'lb'),
    ('pounds', 'lb'), ('lbs', 'lb'), ('ounce', 'oz'), ('ounces', 'oz'), ('fluid ounce', 'fl oz'), ('fluid ounces', 'fl oz'),
    ('floz', 'fl oz'), ('fl. oz', 'fl oz'), ('fl.oz', 'fl oz'), ('cups', 'cup'), ('c', 'cup'), ('pints', 'pint'),
    ('pt', 'pint'), ('quarts', 'quart'), ('qt', 'quart'), ('gallons', 'gallon'), ('gal', 'gallon')
;

update public.recipes r
set ingredients = (
  select jsonb_agg(
    case when e ? 'unit' and a.unit is not null and e->>'unit' <> a.unit
      then jsonb_set(e, '{unit}', to_jsonb(a.unit)) else e end
    order by i)
  from jsonb_array_elements(r.ingredients) with ordinality as x(e, i)
  left join unit_alias a on a.alias = rtrim(lower(btrim(x.e->>'unit')), '.')
)
where jsonb_typeof(r.ingredients) = 'array' and jsonb_array_length(r.ingredients) > 0
  and exists (
    select 1 from jsonb_array_elements(r.ingredients) e
    join unit_alias a on a.alias = rtrim(lower(btrim(e->>'unit')), '.')
    where e->>'unit' <> a.unit
  );

update public.shopping_items s
set unit = a.unit
from unit_alias a
where a.alias = rtrim(lower(btrim(s.unit)), '.') and s.unit <> a.unit;

drop table unit_alias;
