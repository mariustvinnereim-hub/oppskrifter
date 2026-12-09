# Handleliste

A family recipe app (shopping lists to come). React + Vite frontend, Supabase for login, database and images.

## Features
- Sign in with email and password (invite only), or a one-time email link.
- Recipe overview: your own recipes by default, or everyone's, filtered by search, user and tags.
- Recipe page: image, tags, servings scaler (1–99) above the ingredients, numbered procedure.
- Profile: display name, default servings (starts at 6, used to scale recipes and for new recipes), language (Norsk/English), password.

## Preview without a backend
```
npm install
npm run demo
```
Uses fake data stored in the browser.

## Setup
1. Create a free project at https://supabase.com.
2. SQL Editor → paste `supabase/schema.sql` → Run.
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
