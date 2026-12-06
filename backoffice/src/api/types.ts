export type UserRole =
  | 'PRINCIPAL_EXPERT'
  | 'CO_EXPERT'
  | 'TECHNICAL_ASSISTANT'
  | 'CABINET_CLERK';

export interface CabinetProfile {
  tenant_id: string;
  expert_name_ar: string;
  expert_name_fr: string;
  specialty_ar: string;
  specialty_fr: string;
  roster_tier: string;
  registration_number: string;
  appeal_court_ar: string;
  appeal_court_fr: string;
  address_ar: string;
  address_fr: string;
  phone: string;
  email?: string;
  matricule_fiscal: string;
  tuntrust_cert_id: string;
}

export interface PracticeMetrics {
  total_dossiers: number;
  active_investigations: number;
  urgent_deadlines: number;
  awaiting_provision_count: number;
  pending_dires_count: number;
  total_provisions_escrow_tnd: number;
  total_taxed_honoraria_tnd: number;
  verified_audit_events: number;
}

export interface DeadlineAlert {
  dossier_id: string;
  case_number: string;
  alert_type: string;
  severity: 'CRITICAL' | 'WARNING' | 'INFO';
  hours_remaining: number;
  due_iso: string;
  label_ar: string;
  label_fr: string;
}

export interface CourtEntry {
  id: string;
  tier_code: string;
  tier_ar: string;
  tier_fr: string;
  name_ar: string;
  name_fr: string;
  governorate: string;
}

export interface ReportSection {
  key: string;
  title_ar: string;
  title_fr: string;
  direction: 'rtl' | 'ltr' | 'mixed';
  content_ar: string;
  content_fr: string;
}

export interface ReportTemplate {
  id: string;
  code: string;
  title_ar: string;
  title_fr: string;
  category: string;
  court_tier_code: string;
  legal_basis_ar: string;
  legal_basis_fr: string;
  description_ar: string;
  description_fr: string;
  sections: ReportSection[];
}

export interface BootstrapData {
  cabinet: CabinetProfile;
  metrics: PracticeMetrics;
  alerts: DeadlineAlert[];
  courts: CourtEntry[];
  templates: ReportTemplate[];
  active_role: UserRole;
  merkle_root: string;
  merkle_verified: boolean;
}

export interface DossierSummary {
  id: string;
  case_number: string;
  court_id: string;
  court_name_ar: string;
  court_name_fr: string;
  court_tier_code: string;
  chamber_ar: string;
  chamber_fr: string;
  appointing_judge: string;
  subject_ar: string;
  subject_fr: string;
  state: string;
  template_id: string;
  is_three_expert_panel: boolean;
  notified_at: string;
  recusal_deadline_at: string;
  mission_deadline_at: string;
  deposited_at: string;
  notice_24h_deadline_at: string;
  provision_status: string;
  provision_amount_tnd: number;
  conflict_status: string;
  participant_count: number;
  piece_count: number;
  open_dires_count: number;
  constat_count: number;
  parcel_location_ar: string;
  parcel_location_fr: string;
}

export interface ParticipantRecord {
  id: string;
  role: string;
  name: string;
  cin: string;
  email: string;
  phone: string;
  address?: string;
}

export interface SummonsRecord {
  id: string;
  participant_id: string;
  participant_name: string;
  channel: string;
  tracking_code: string;
  inspection_date: string;
  gps_coords: string;
  delivery_status: string;
  dispatched_at: string;
  received_at: string;
  sms_reminder_sent: boolean;
  whatsapp_reminder_sent: boolean;
  summons_text_ar: string;
  summons_text_fr: string;
}

export interface PieceRecord {
  id: string;
  index_number: number;
  submitted_by_name: string;
  submitted_by_side: string;
  title_ar: string;
  title_fr: string;
  doc_reference: string;
  file_name: string;
  sha256_hash: string;
  watermarked_at: string;
  visible_to_opposing: boolean;
  application_note_ar: string;
}

export interface DireRecord {
  id: string;
  submitted_by_name: string;
  submitted_by_side: string;
  submitted_at: string;
  category: string;
  observation_ar: string;
  observation_fr: string;
  response_ar: string;
  response_fr: string;
  status: string;
}

export interface ConstatRecord {
  id: string;
  evidence_type: string;
  caption_ar: string;
  caption_fr: string;
  gps_decimal: string;
  gps_dms: string;
  measurement_label: string;
  measurement_value: string;
  sha256_hash: string;
  captured_at: string;
  captured_offline: boolean;
  included_in_report: boolean;
}

export interface AttendanceRecord {
  id: string;
  attendee_name: string;
  attendee_role: string;
  cin_number: string;
  cin_issued_date: string;
  profession: string;
  signed: boolean;
  refusal_note: string;
  signature_data_uri: string;
  recorded_at: string;
}

export interface PanelSignatureRecord {
  id: string;
  signer_name: string;
  signer_role: string;
  signature_mode: string;
  opinion_note: string;
  signature_hash: string;
  signed_at: string;
}

export interface FinancialEntryRecord {
  id: string;
  entry_type: string;
  description_ar: string;
  description_fr: string;
  amount_tnd: number;
  receipt_ref: string;
  recorded_at: string;
}

export interface TaxInvoice {
  honoraria_ht_tnd: number;
  tva_rate: number;
  tva_amount_tnd: number;
  disbursements_tnd: number;
  timbre_fiscal_tnd: number;
  total_ttc_tnd: number;
  withholding_rate: number;
  withholding_amount_tnd: number;
  provision_applied_tnd: number;
  balance_due_tnd: number;
}

export interface DossierFinancialSummary {
  provision_ordered_tnd: number;
  provision_paid_tnd: number;
  disbursements_tnd: number;
  requested_honoraria_tnd: number;
  taxed_honoraria_tnd: number;
  taxation_variance_tnd: number;
  complement_honoraires_tnd: number;
  invoice: TaxInvoice;
}

export interface ValuationRow {
  label_ar: string;
  label_fr: string;
  qty: number;
  unit: string;
  unit_price_tnd: number;
}

export interface ShareRow {
  party_ar: string;
  party_fr: string;
  numerator: number;
  denominator: number;
}

export interface HarvestCalc {
  tree_count: number;
  total_kg: number;
  gross_value_tnd: number;
  normal_yield_threshold_kg: number;
}

export interface ReportDraft {
  template_id: string;
  sections: ReportSection[];
  valuation_rows: ValuationRow[];
  share_rows: ShareRow[];
  harvest_calc?: HarvestCalc | null;
  boundaries?: Record<string, string>;
}

export interface ConflictMatch {
  severity: string;
  match_type: string;
  party_name: string;
  matched_entity_ar: string;
  matched_entity_fr: string;
  reason_ar: string;
  reason_fr: string;
  recommendation_ar: string;
  recommendation_fr: string;
}

export interface ConflictGraphResult {
  status: string;
  match_count: number;
  matches: ConflictMatch[];
}

export interface AuditEventRecord {
  id: string;
  dossier_id: string;
  event_type: string;
  actor_role: string;
  actor_name: string;
  summary_ar: string;
  summary_fr: string;
  payload_hash: string;
  event_hash: string;
  created_at: string;
}

export interface AuditVerificationReport {
  valid: boolean;
  total_events: number;
  tampered_event_ids: string[];
  global_merkle_root: string;
  daily_roots: Array<{date: string; event_count: number; merkle_root: string}>;
}

export interface DossierDetail {
  dossier: DossierSummary;
  cabinet: CabinetProfile;
  mission_questions: string[];
  conflict_result: ConflictGraphResult;
  report_draft: ReportDraft;
  participants: ParticipantRecord[];
  summonses: SummonsRecord[];
  pieces: PieceRecord[];
  dires: DireRecord[];
  constats: ConstatRecord[];
  attendance: AttendanceRecord[];
  panel_signatures: PanelSignatureRecord[];
  financial_access_allowed: boolean;
  financial_entries: FinancialEntryRecord[];
  taxation_order: Record<string, unknown>;
  financial_summary: DossierFinancialSummary | null;
  audit_events: AuditEventRecord[];
  audit_verification: AuditVerificationReport;
  allowed_next_states: string[];
}

export interface ParsedCourtOrder {
  court_id: string;
  court_name_ar: string;
  court_name_fr: string;
  court_tier_code: string;
  case_number: string;
  chamber_ar: string;
  chamber_fr: string;
  appointing_judge: string;
  is_three_expert_panel: boolean;
  provision_amount_tnd: number;
  template_id: string;
  parties: Array<{name: string; role: string; cin: string; email: string; phone: string}>;
  mission_questions: string[];
  ocr_confidence: number;
}

export interface FinanceOverview {
  access_denied: boolean;
  reason_ar?: string;
  reason_fr?: string;
  cabinet?: CabinetProfile;
  totals?: {
    provisions_ordered_tnd: number;
    provisions_escrow_tnd: number;
    disbursements_tnd: number;
    requested_honoraria_tnd: number;
    taxed_honoraria_tnd: number;
    tva_collected_tnd: number;
    complement_receivable_tnd: number;
  };
  dossiers?: Array<{
    dossier_id: string;
    case_number: string;
    court_name_ar: string;
    court_name_fr: string;
    state: string;
    provision_status: string;
    summary: DossierFinancialSummary;
  }>;
  sce_csv?: string;
}

export interface GeneratedProceduralDoc {
  title: string;
  content_markdown: string;
  generated_at: string;
  sha256_hash: string;
}

export interface ArchiveExportResult {
  filename: string;
  archive_html: string;
  manifest_json: string;
  archive_sha256: string;
}

export type ClientCategory =
  | 'INDIVIDUAL'
  | 'LAWYER'
  | 'CORPORATE'
  | 'CO_EXPERT'
  | 'INSTITUTION';

export type ClientStatus =
  | 'ACTIVE'
  | 'PROSPECT'
  | 'CONFLICT_FLAGGED'
  | 'ARCHIVED';

export interface ClientRecord {
  id: string;
  full_name: string;
  company_or_firm: string;
  category: ClientCategory;
  status: ClientStatus;
  cin_or_mf: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  private_consulting_client: boolean;
  contact_request_id?: string | null;
  linked_case_numbers?: string[];
  linked_dossiers_count?: number;
  created_at: string;
  updated_at: string;
}

export interface ContactRequestRecord {
  id: string;
  created_at: string;
  full_name: string;
  role: string;
  email: string;
  delegation: string;
  expertise_type: string;
  message: string;
  lang: string;
  status: 'nouveau' | 'en_cours' | 'cloture' | 'archive';
  internal_notes: string;
}

export interface ClientsOverview {
  clients: ClientRecord[];
  contact_requests: ContactRequestRecord[];
  summary: {
    total_clients: number;
    active_clients: number;
    conflict_flagged_count: number;
    lawyers_count: number;
    corporate_count: number;
    new_web_requests_count: number;
  };
  can_manage: boolean;
}

export type CalendarEventType =
  | 'FIELD_INSPECTION'
  | 'DEADLINE'
  | 'COURT_HEARING'
  | 'CLIENT_MEETING'
  | 'PANEL_MEETING';

export type CalendarEventSource =
  | 'CUSTOM'
  | 'DOSSIER_DEADLINE'
  | 'RECUSAL_5D'
  | 'NOTICE_24H'
  | 'SUMMONS';

export interface CalendarEventRecord {
  id: string;
  title_fr: string;
  title_ar: string;
  event_date: string;
  event_time: string;
  event_type: CalendarEventType;
  dossier_id: string;
  case_number: string;
  location: string;
  notes: string;
  source: CalendarEventSource;
  editable: boolean;
}

export interface CalendarOverview {
  events: CalendarEventRecord[];
  summary: {
    total_events: number;
    field_inspections: number;
    deadlines_count: number;
    upcoming_7d_count: number;
  };
  can_manage: boolean;
}
