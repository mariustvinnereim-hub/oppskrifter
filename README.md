# Handleliste

A family recipe app (shopping lists to come). React + Vite frontend, Supabase for login, database and images.

## Features
- Sign in with email and password (invite only), or a one-time email link.
- Recipe overview: your own recipes by default, or everyone's, filtered by search, user and tags.
- Recipe page: image, tags, servings scaler (1–99) above the ingredients, numbered procedure.
- Shopping lists in households: the household owner adds members; every member sees the household's lists live. List and household ownership can be handed over.
- Add a recipe's ingredients (scaled) to a list; same items are merged.
- Import recipes from links (schema.org data, e.g. matprat.no), favourites and ratings, prep/cook time filter, cooking mode with screen kept on, copy others' recipes, print, read-only share links.
- Week plan (Ukemeny) per household: put a dinner on a day and drag its bottom edge (or tap it and use +1 day) so it lasts several days; servings per day × days; add the week's dinners to a shopping list with duplicates combined. Needs `supabase/migrations/005_meal_plan.sql`.
- Units are picked from a dropdown (g, hg, kg, ml, dl, l, ss, ts, kopp, stk, fedd …). US units (lb, oz, fl oz, cup, pint, quart, gallon) are converted to metric as you pick them or import a recipe, with an undo hint; cups of flour, sugar, melis, butter and oats become grams. °F and inches in steps become °C and cm. Run `supabase/migrations/007_unit_dropdown.sql` to tidy up units in existing recipes.
- Profile: display name, default servings (starts at 6, used to scale recipes and for new recipes), language (Norsk/English), password.

## Preview without a backend
```
npm install
npm run demo
```
Uses fake data stored in the browser.

## Setup
1. Create a free project at https://supabase.com.
2. SQL Editor → run each file in `supabase/migrations/` in order (001, 002, …).
   Edge Functions → Deploy a new function → Via editor → name it `import-recipe`, paste `supabase/functions/import-recipe/index.ts`, deploy (keep JWT verification on).
3. Authentication → Sign In / Providers → Email: turn **off** "Allow new users to sign up" so only invited people can join.
4. Authentication → URL Configuration: set Site URL to the deployed address.
5. Authentication → Users → **Invite user** for each family member. They click the email link, land on Profile, and set a password.
6. Copy `.env.example` to `.env` with the project URL and anon key (Project Settings → API).
7. Hosting: pushes to `main` deploy to GitHub Pages via `.github/workflows/deploy.yml`. Set repo variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions → Variables) and set Pages source to "GitHub Actions". For Apache hosts such as Hostinger, `npm run build` and upload `dist/` (includes `.htaccess`).

## Develop
```
npm run dev
npm run build
```
