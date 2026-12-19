# Supabase setup for SafeLens

The complete SafeLens version uses Supabase for authentication, PostgreSQL persistence, private file storage, privacy findings, and audit events.

## 1. Create a project

Create a project at https://supabase.com and copy the project URL and public anon key from **Project settings → API**.

## 2. Create the schema

Open **SQL Editor** in Supabase and run [`supabase/schema.sql`](supabase/schema.sql). This creates the SafeLens tables, RLS policies, and the private `safelens-assets` storage bucket.

## 3. Configure the frontend

Copy `.env.example` to `.env.local` and set:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

For Vercel or Netlify, add the same two variables in the project environment settings. Never put a Supabase service-role key in a `VITE_` variable or in browser code.

## 4. Configure authentication

In Supabase **Authentication → Providers**, enable Email. Configure the Site URL and redirect URL to the deployed site URL. Email confirmation can be disabled for a private portfolio demo or enabled for production use.

## 5. Deploy

Use `pnpm install` and `pnpm build:static`. Vercel uses `vercel.json`; Netlify uses `netlify.toml`.

## Processing note

The database and storage integration are designed to support real processing jobs. Actual speech-to-text, OCR, and multimodal analysis require a server-side provider key. Keep provider secrets in Supabase Edge Function secrets or a separate backend, never in the public frontend bundle.
