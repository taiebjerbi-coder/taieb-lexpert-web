-- ============================================================================
-- Taieb l'Expert (taieb-lexpert.com) — Supabase Initial Schema
-- Paste into Supabase -> SQL Editor -> Run
-- ============================================================================

create table if not exists public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null,
  role text,
  email text not null,
  delegation text,
  expertise_type text,
  message text not null,
  lang text not null default 'fr' check (lang in ('fr', 'ar')),
  status text not null default 'nouveau' check (status in ('nouveau', 'en_cours', 'cloture', 'archive')),
  internal_notes text
);

-- Enable Row Level Security (only authenticated admin or Vercel service_role can read/write)
alter table public.contact_requests enable row level security;

-- Authenticated cabinet admin policy (for future /admin management dashboard)
create policy "Authenticated admins can manage contact requests"
  on public.contact_requests
  for all
  to authenticated
  using (true)
  with check (true);
