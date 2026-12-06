-- ============================================================================
-- Cabinet d'Expertise Taieb Jerbi — Back Office (/admin)
-- Supabase PostgreSQL Migration + Row-Level Security (RLS) + Storage Vault
-- Safe to run on the existing taieb-lexpert.com Supabase project (idempotent).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. Authorized Staff & Tenant Context (bound to Supabase Auth JWT email)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cabinet_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  email text NOT NULL UNIQUE,
  full_name text NOT NULL,
  role text NOT NULL DEFAULT 'PRINCIPAL_EXPERT'
    CHECK (role IN ('PRINCIPAL_EXPERT', 'CO_EXPERT', 'TECHNICAL_ASSISTANT', 'CABINET_CLERK')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Seed primary owner (matches taieb.jerbi@taieb-lexpert.com in Supabase Auth)
INSERT INTO public.cabinet_staff (tenant_id, email, full_name, role)
VALUES (
  'tenant-cabinet-taieb-jerbi-01',
  'taieb.jerbi@taieb-lexpert.com',
  'Taieb Jerbi',
  'PRINCIPAL_EXPERT'
)
ON CONFLICT (email) DO NOTHING;

CREATE OR REPLACE FUNCTION public.is_cabinet_staff()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.cabinet_staff cs
    WHERE cs.active = true
      AND lower(cs.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

CREATE OR REPLACE FUNCTION public.current_tenant_id()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (
      SELECT cs.tenant_id
      FROM public.cabinet_staff cs
      WHERE cs.active = true
        AND lower(cs.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      LIMIT 1
    ),
    'tenant-cabinet-taieb-jerbi-01'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (
      SELECT cs.role
      FROM public.cabinet_staff cs
      WHERE cs.active = true
        AND lower(cs.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      LIMIT 1
    ),
    'NONE'
  );
$$;

CREATE OR REPLACE FUNCTION public.can_access_finances()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_staff_role() IN ('PRINCIPAL_EXPERT', 'CABINET_CLERK');
$$;

-- ----------------------------------------------------------------------------
-- 2. Cabinet Profile
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cabinet_profiles (
  tenant_id text PRIMARY KEY,
  expert_name_ar text NOT NULL,
  expert_name_fr text NOT NULL,
  specialty_ar text NOT NULL,
  specialty_fr text NOT NULL,
  roster_tier text NOT NULL DEFAULT 'TABLEAU_B',
  registration_number text NOT NULL DEFAULT 'JORT N° 29 · 12 MARS 2025',
  appeal_court_ar text NOT NULL DEFAULT '',
  appeal_court_fr text NOT NULL DEFAULT '',
  address_ar text NOT NULL DEFAULT '',
  address_fr text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '+216 98 408 727',
  email text NOT NULL DEFAULT 'taieb.jerbi@taieb-lexpert.com',
  matricule_fiscal text NOT NULL DEFAULT '',
  tuntrust_cert_id text NOT NULL DEFAULT 'ANCE-QES-TN-2025-0517',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.cabinet_profiles (
  tenant_id, expert_name_ar, expert_name_fr, specialty_ar, specialty_fr,
  roster_tier, registration_number, appeal_court_ar, appeal_court_fr,
  address_ar, address_fr, phone, email, matricule_fiscal, tuntrust_cert_id
)
VALUES (
  'tenant-cabinet-taieb-jerbi-01',
  'مكتب الخبرة الطيب الجربي',
  'Cabinet d''Expertise Taieb Jerbi',
  'خبير عدلي محلف — الاختصاص : الفلاحة',
  'Expert Judiciaire Assermenté — Spécialité : Agriculture',
  'TABLEAU_B',
  'JORT N° 29 · 12 MARS 2025',
  'الخبراء العدليون لدى المحاكم التونسية',
  'Expert Judiciaire près les Tribunaux Tunisiens',
  'شارع الهادي شاكر، 5170 الشابة، تونس',
  'Avenue Hedi Chaker, 5170 La Chebba, Tunisie',
  '+216 98 408 727',
  'taieb.jerbi@taieb-lexpert.com',
  '0001517/P/A/M/000',
  'ANCE-QES-TN-2025-0517'
)
ON CONFLICT (tenant_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Core Judicial Expertise Tables
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.dossiers (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  case_number text NOT NULL,
  court_id text NOT NULL,
  chamber_ar text NOT NULL DEFAULT '',
  chamber_fr text NOT NULL DEFAULT '',
  appointing_judge text NOT NULL DEFAULT '',
  subject_ar text NOT NULL DEFAULT '',
  subject_fr text NOT NULL DEFAULT '',
  state text NOT NULL DEFAULT 'NOTIFIED',
  template_id text NOT NULL DEFAULT 'tpl-estate-valuation',
  is_three_expert_panel boolean NOT NULL DEFAULT false,
  notified_at timestamptz NOT NULL DEFAULT now(),
  recusal_deadline_at timestamptz NOT NULL DEFAULT (now() + interval '5 days'),
  mission_deadline_at timestamptz NOT NULL DEFAULT (now() + interval '45 days'),
  deposited_at timestamptz,
  notice_24h_deadline_at timestamptz,
  provision_status text NOT NULL DEFAULT 'UNPAID',
  provision_amount_tnd numeric(12, 3) NOT NULL DEFAULT 0,
  conflict_status text NOT NULL DEFAULT 'CLEAR',
  conflict_result_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  mission_questions_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  parcel_location_ar text NOT NULL DEFAULT '',
  parcel_location_fr text NOT NULL DEFAULT '',
  report_draft_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  taxation_order_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.participants (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  role text NOT NULL,
  name text NOT NULL,
  cin text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.summonses (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  participant_id text NOT NULL DEFAULT '',
  participant_name text NOT NULL,
  channel text NOT NULL DEFAULT 'LA_POSTE_RR',
  tracking_code text NOT NULL,
  inspection_date text NOT NULL DEFAULT '',
  gps_coords text NOT NULL DEFAULT '',
  delivery_status text NOT NULL DEFAULT 'DISPATCHED',
  dispatched_at timestamptz NOT NULL DEFAULT now(),
  received_at timestamptz,
  sms_reminder_sent boolean NOT NULL DEFAULT false,
  whatsapp_reminder_sent boolean NOT NULL DEFAULT false,
  summons_text_ar text NOT NULL DEFAULT '',
  summons_text_fr text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.pieces (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  index_number integer NOT NULL,
  submitted_by_name text NOT NULL,
  submitted_by_side text NOT NULL DEFAULT 'PLAINTIFF',
  title_ar text NOT NULL,
  title_fr text NOT NULL DEFAULT '',
  doc_reference text NOT NULL DEFAULT '',
  file_name text NOT NULL DEFAULT '',
  storage_path text NOT NULL DEFAULT '',
  sha256_hash text NOT NULL,
  watermarked_at timestamptz NOT NULL DEFAULT now(),
  visible_to_opposing boolean NOT NULL DEFAULT true,
  application_note_ar text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.dires (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  submitted_by_name text NOT NULL,
  submitted_by_side text NOT NULL DEFAULT 'DEFENDANT',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  category text NOT NULL DEFAULT 'VALUATION',
  observation_ar text NOT NULL DEFAULT '',
  observation_fr text NOT NULL DEFAULT '',
  response_ar text NOT NULL DEFAULT '',
  response_fr text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'OPEN'
);

CREATE TABLE IF NOT EXISTS public.constats (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  evidence_type text NOT NULL DEFAULT 'PHOTO_MEASUREMENT',
  caption_ar text NOT NULL DEFAULT '',
  caption_fr text NOT NULL DEFAULT '',
  gps_decimal text NOT NULL DEFAULT '',
  gps_dms text NOT NULL DEFAULT '',
  measurement_label text NOT NULL DEFAULT '',
  measurement_value text NOT NULL DEFAULT '',
  storage_path text NOT NULL DEFAULT '',
  sha256_hash text NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now(),
  captured_offline boolean NOT NULL DEFAULT false,
  included_in_report boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS public.attendance_records (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  attendee_name text NOT NULL,
  attendee_role text NOT NULL DEFAULT 'PLAINTIFF',
  cin_number text NOT NULL DEFAULT '',
  cin_issued_date text NOT NULL DEFAULT '',
  profession text NOT NULL DEFAULT '',
  signed boolean NOT NULL DEFAULT true,
  refusal_note text NOT NULL DEFAULT '',
  signature_data_uri text NOT NULL DEFAULT '',
  recorded_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.panel_signatures (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  signer_name text NOT NULL,
  signer_role text NOT NULL DEFAULT 'PRINCIPAL_EXPERT',
  signature_mode text NOT NULL DEFAULT 'TUNTRUST_QES',
  opinion_note text NOT NULL DEFAULT '',
  signature_hash text NOT NULL,
  signed_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.financial_entries (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL REFERENCES public.dossiers(id) ON DELETE CASCADE,
  entry_type text NOT NULL,
  description_ar text NOT NULL DEFAULT '',
  description_fr text NOT NULL DEFAULT '',
  amount_tnd numeric(12, 3) NOT NULL DEFAULT 0,
  receipt_ref text NOT NULL DEFAULT '',
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Client Base Management (CRM) & Integration with public.contact_requests
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contact_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  full_name text NOT NULL,
  role text DEFAULT '',
  email text DEFAULT '',
  delegation text DEFAULT '',
  expertise_type text DEFAULT '',
  message text DEFAULT '',
  lang text DEFAULT 'fr',
  status text NOT NULL DEFAULT 'nouveau'
    CHECK (status IN ('nouveau', 'en_cours', 'cloture', 'archive')),
  internal_notes text DEFAULT ''
);

-- Ensure status & internal_notes columns exist on pre-existing contact_requests
ALTER TABLE public.contact_requests
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'nouveau';
ALTER TABLE public.contact_requests
  ADD COLUMN IF NOT EXISTS internal_notes text DEFAULT '';

CREATE TABLE IF NOT EXISTS public.clients (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  full_name text NOT NULL,
  company_or_firm text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT 'INDIVIDUAL'
    CHECK (category IN ('INDIVIDUAL', 'CORPORATE', 'LAWYER', 'CO_EXPERT', 'INSTITUTION')),
  status text NOT NULL DEFAULT 'ACTIVE'
    CHECK (status IN ('ACTIVE', 'PROSPECT', 'CONFLICT_FLAGGED', 'ARCHIVED')),
  cin_or_mf text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  address text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  private_consulting_client boolean NOT NULL DEFAULT false,
  contact_request_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. Cabinet Calendar & Appointments
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.calendar_events (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  title_fr text NOT NULL,
  title_ar text NOT NULL DEFAULT '',
  event_date text NOT NULL, -- YYYY-MM-DD
  event_time text NOT NULL DEFAULT '09:30', -- HH:MM
  event_type text NOT NULL DEFAULT 'CLIENT_MEETING'
    CHECK (event_type IN ('FIELD_INSPECTION', 'DEADLINE', 'COURT_HEARING', 'CLIENT_MEETING', 'PANEL_MEETING')),
  dossier_id text NOT NULL DEFAULT '',
  case_number text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. Append-Only SHA-256 Merkle Audit Ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_events (
  id text PRIMARY KEY,
  tenant_id text NOT NULL DEFAULT 'tenant-cabinet-taieb-jerbi-01',
  dossier_id text NOT NULL DEFAULT '',
  event_type text NOT NULL,
  actor_role text NOT NULL,
  actor_name text NOT NULL,
  summary_ar text NOT NULL DEFAULT '',
  summary_fr text NOT NULL DEFAULT '',
  payload_hash text NOT NULL,
  event_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast filtering
CREATE INDEX IF NOT EXISTS idx_dossiers_tenant_state ON public.dossiers (tenant_id, state);
CREATE INDEX IF NOT EXISTS idx_clients_tenant_cat ON public.clients (tenant_id, category, status);
CREATE INDEX IF NOT EXISTS idx_calendar_tenant_date ON public.calendar_events (tenant_id, event_date);
CREATE INDEX IF NOT EXISTS idx_audit_tenant_created ON public.audit_events (tenant_id, created_at);

-- ----------------------------------------------------------------------------
-- 7. Row-Level Security (RLS) — Strict Cabinet Isolation
-- ----------------------------------------------------------------------------
ALTER TABLE public.cabinet_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cabinet_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dossiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.summonses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pieces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dires ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.constats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.panel_signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_requests ENABLE ROW LEVEL SECURITY;

-- Cabinet Staff (read own record)
DROP POLICY IF EXISTS "staff_read_self" ON public.cabinet_staff;
CREATE POLICY "staff_read_self" ON public.cabinet_staff
  FOR SELECT TO authenticated
  USING (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id());

-- Cabinet Profiles
DROP POLICY IF EXISTS "staff_manage_profile" ON public.cabinet_profiles;
CREATE POLICY "staff_manage_profile" ON public.cabinet_profiles
  FOR ALL TO authenticated
  USING (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id())
  WITH CHECK (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id());

-- Dossiers & sub-tables (tenant scoped)
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'dossiers', 'participants', 'summonses', 'pieces', 'dires',
    'constats', 'attendance_records', 'panel_signatures', 'clients', 'calendar_events'
  ]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "staff_all_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "staff_all_%s" ON public.%I FOR ALL TO authenticated '
      'USING (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id()) '
      'WITH CHECK (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id());',
      tbl, tbl
    );
  END LOOP;
END $$;

-- Financial Entries: strictly restricted to PRINCIPAL_EXPERT & CABINET_CLERK
DROP POLICY IF EXISTS "finance_staff_only" ON public.financial_entries;
CREATE POLICY "finance_staff_only" ON public.financial_entries
  FOR ALL TO authenticated
  USING (public.is_cabinet_staff() AND public.can_access_finances() AND tenant_id = public.current_tenant_id())
  WITH CHECK (public.is_cabinet_staff() AND public.can_access_finances() AND tenant_id = public.current_tenant_id());

-- Audit Events: APPEND-ONLY (SELECT + INSERT only; UPDATE and DELETE forbidden!)
DROP POLICY IF EXISTS "audit_read" ON public.audit_events;
CREATE POLICY "audit_read" ON public.audit_events
  FOR SELECT TO authenticated
  USING (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id());

DROP POLICY IF EXISTS "audit_append_only" ON public.audit_events;
CREATE POLICY "audit_append_only" ON public.audit_events
  FOR INSERT TO authenticated
  WITH CHECK (public.is_cabinet_staff() AND tenant_id = public.current_tenant_id());

-- Existing public.contact_requests: staff can read/update leads; public site keeps insert
DROP POLICY IF EXISTS "staff_read_contact_requests" ON public.contact_requests;
CREATE POLICY "staff_read_contact_requests" ON public.contact_requests
  FOR SELECT TO authenticated
  USING (public.is_cabinet_staff());

DROP POLICY IF EXISTS "staff_update_contact_requests" ON public.contact_requests;
CREATE POLICY "staff_update_contact_requests" ON public.contact_requests
  FOR UPDATE TO authenticated
  USING (public.is_cabinet_staff())
  WITH CHECK (public.is_cabinet_staff());

DROP POLICY IF EXISTS "public_insert_contact_requests" ON public.contact_requests;
CREATE POLICY "public_insert_contact_requests" ON public.contact_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 8. Private Storage Bucket for Court Orders, Constat Photos & PDF Reports
-- ----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('expertise-vault', 'expertise-vault', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "staff_vault_access" ON storage.objects;
CREATE POLICY "staff_vault_access" ON storage.objects
  FOR ALL TO authenticated
  USING (bucket_id = 'expertise-vault' AND public.is_cabinet_staff())
  WITH CHECK (bucket_id = 'expertise-vault' AND public.is_cabinet_staff());
