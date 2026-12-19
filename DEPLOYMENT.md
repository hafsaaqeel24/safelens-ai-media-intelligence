# SafeLens deployment

SafeLens is a React, TypeScript, and Vite application with Supabase authentication, PostgreSQL persistence, private storage, audit events, and an analysis Edge Function.

## Before deploying

1. Create a Supabase project.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.
3. Enable Email authentication in Supabase Authentication → Providers.
4. Deploy the analysis function:

```bash
supabase functions deploy analyze-asset
supabase secrets set OPENAI_API_KEY=your_key_here
```

The OpenAI key is required for audio, video, and image analysis. Text files still receive built-in PII pattern analysis without it.

## Vercel

1. Upload the project folder to a Git repository or import the folder into Vercel.
2. Vercel will read `vercel.json` automatically.
3. Add these environment variables for the Production, Preview, and Development environments:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

4. Deploy. The build command is `pnpm build:static` and the output directory is `dist/public`.

## Netlify

1. Upload the project folder to a Git repository or use Netlify's manual deploy flow.
2. Netlify will read `netlify.toml` automatically.
3. Add the same `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables in Site configuration → Environment variables.
4. Deploy. The build command is `pnpm build:static` and the publish directory is `dist/public`.

## Local verification

```bash
pnpm install
cp .env.example .env.local
# edit .env.local with your Supabase values
pnpm build:static
pnpm dev:static
```

## What is production-backed

The deployed app uses Supabase for account creation and sign-in, row-level secured asset metadata, private file storage, audit events, privacy findings, and real upload state. The Edge Function processes text files locally and uses the configured provider key for audio, video, and image analysis.
