-- SafeLens Supabase setup
-- Run this script in Supabase SQL Editor before deploying.

create extension if not exists pgcrypto;

create table if not exists public.assets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  file_type text not null check (file_type in ('Video','Audio','Document','Image')),
  mime_type text not null,
  byte_size bigint not null default 0,
  storage_path text not null,
  status text not null default 'Processing' check (status in ('Ready','Processing','Review')),
  findings integer not null default 0,
  extracted_text text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.privacy_findings (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  finding_type text not null,
  matched_text text not null,
  confidence numeric(5,4) not null default 0.8,
  is_redacted boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  asset_id uuid references public.assets(id) on delete set null,
  action text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists assets_owner_updated_idx on public.assets(owner_id, updated_at desc);
create index if not exists findings_asset_idx on public.privacy_findings(asset_id);
create index if not exists audit_owner_created_idx on public.audit_events(owner_id, created_at desc);

alter table public.assets enable row level security;
alter table public.privacy_findings enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists "Users can read own assets" on public.assets;
create policy "Users can read own assets" on public.assets for select using (auth.uid() = owner_id);
drop policy if exists "Users can create own assets" on public.assets;
create policy "Users can create own assets" on public.assets for insert with check (auth.uid() = owner_id);
drop policy if exists "Users can update own assets" on public.assets;
create policy "Users can update own assets" on public.assets for update using (auth.uid() = owner_id);
drop policy if exists "Users can delete own assets" on public.assets;
create policy "Users can delete own assets" on public.assets for delete using (auth.uid() = owner_id);

drop policy if exists "Users can read own findings" on public.privacy_findings;
create policy "Users can read own findings" on public.privacy_findings for select using (auth.uid() = owner_id);
drop policy if exists "Users can manage own findings" on public.privacy_findings;
create policy "Users can manage own findings" on public.privacy_findings for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

drop policy if exists "Users can read own audit" on public.audit_events;
create policy "Users can read own audit" on public.audit_events for select using (auth.uid() = owner_id);
drop policy if exists "Users can create own audit" on public.audit_events;
create policy "Users can create own audit" on public.audit_events for insert with check (auth.uid() = owner_id);

insert into storage.buckets (id, name, public) values ('safelens-assets', 'safelens-assets', false) on conflict (id) do nothing;

drop policy if exists "Users can upload own SafeLens files" on storage.objects;
create policy "Users can upload own SafeLens files" on storage.objects for insert to authenticated with check (bucket_id = 'safelens-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can read own SafeLens files" on storage.objects;
create policy "Users can read own SafeLens files" on storage.objects for select to authenticated using (bucket_id = 'safelens-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can update own SafeLens files" on storage.objects;
create policy "Users can update own SafeLens files" on storage.objects for update to authenticated using (bucket_id = 'safelens-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Users can delete own SafeLens files" on storage.objects;
create policy "Users can delete own SafeLens files" on storage.objects for delete to authenticated using (bucket_id = 'safelens-assets' and (storage.foldername(name))[1] = auth.uid()::text);
