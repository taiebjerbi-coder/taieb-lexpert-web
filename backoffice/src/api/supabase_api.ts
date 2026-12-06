import courtsRaw from '../data/courts.json';
import templatesRaw from '../data/templates.json';
import {
  ALLOWED_TRANSITIONS,
  buildOfflineArchiveHtml,
  buildSceCsv,
  computeTaxInvoice,
  generateProceduralLetter,
  normalizeBilingualText,
  parseCourtOrderText,
  runConflictGraph,
  sha256Hex,
  verifyAuditEvents,
} from '../lib/domain_engines';
import {supabase} from '../lib/supabase';
import {
  ArchiveExportResult,
  AuditEventRecord,
  AuditVerificationReport,
  BootstrapData,
  CabinetProfile,
  CalendarEventRecord,
  CalendarOverview,
  ClientRecord,
  ClientsOverview,
  ConflictGraphResult,
  ContactRequestRecord,
  CourtEntry,
  DeadlineAlert,
  DossierDetail,
  DossierFinancialSummary,
  DossierSummary,
  FinanceOverview,
  GeneratedProceduralDoc,
  ParsedCourtOrder,
  ReportDraft,
  ReportTemplate,
  UserRole,
} from './types';

const ALL_COURTS = courtsRaw as CourtEntry[];
const ALL_TEMPLATES = templatesRaw as ReportTemplate[];
const COURT_BY_ID = new Map(ALL_COURTS.map((c) => [c.id, c]));

const DEFAULT_CABINET: CabinetProfile = {
  tenant_id: 'tenant-cabinet-taieb-jerbi-01',
  expert_name_ar: 'مكتب الخبرة الطيب الجربي',
  expert_name_fr: "Cabinet d'Expertise Taieb Jerbi",
  specialty_ar: 'خبير عدلي محلف — الاختصاص : الفلاحة',
  specialty_fr: 'Expert Judiciaire Assermenté — Spécialité : Agriculture',
  roster_tier: 'TABLEAU_B',
  registration_number: 'JORT N° 29 · 12 MARS 2025',
  appeal_court_ar: 'الخبراء العدليون لدى المحاكم التونسية',
  appeal_court_fr: 'Expert Judiciaire près les Tribunaux Tunisiens',
  address_ar: 'شارع الهادي شاكر، 5170 الشابة، تونس',
  address_fr: 'Avenue Hedi Chaker, 5170 La Chebba, Tunisie',
  phone: '+216 98 408 727',
  email: 'taieb.jerbi@taieb-lexpert.com',
  matricule_fiscal: '0001517/P/A/M/000',
  tuntrust_cert_id: 'ANCE-QES-TN-2025-0517',
};

function genId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

async function appendAuditEvent(params: {
  dossier_id: string;
  event_type: string;
  actor_role: string;
  summary_ar: string;
  summary_fr: string;
  payload: unknown;
}): Promise<void> {
  const payloadHash = await sha256Hex(JSON.stringify(params.payload));
  const created_at = new Date().toISOString();
  const id = genId('evt');
  const eventHash = await sha256Hex(
    `${id}|${params.dossier_id}|${params.event_type}|${payloadHash}|${created_at}`,
  );
  await supabase.from('audit_events').insert({
    id,
    dossier_id: params.dossier_id,
    event_type: params.event_type,
    actor_role: params.actor_role,
    actor_name: DEFAULT_CABINET.expert_name_fr,
    summary_ar: params.summary_ar,
    summary_fr: params.summary_fr,
    payload_hash: payloadHash,
    event_hash: eventHash,
    created_at,
  });
}

function hydrateDossierSummary(
  row: Record<string, unknown>,
  counts?: {parts: number; pieces: number; openDires: number; constats: number},
): DossierSummary {
  const court = COURT_BY_ID.get(String(row.court_id ?? '')) ?? ALL_COURTS[0];
  return {
    id: String(row.id),
    case_number: String(row.case_number ?? ''),
    court_id: court.id,
    court_name_ar: court.name_ar,
    court_name_fr: court.name_fr,
    court_tier_code: court.tier_code,
    chamber_ar: String(row.chamber_ar ?? ''),
    chamber_fr: String(row.chamber_fr ?? ''),
    appointing_judge: String(row.appointing_judge ?? ''),
    subject_ar: String(row.subject_ar ?? ''),
    subject_fr: String(row.subject_fr ?? ''),
    state: String(row.state ?? 'NOTIFIED'),
    template_id: String(row.template_id ?? 'tpl-estate-valuation'),
    is_three_expert_panel: Boolean(row.is_three_expert_panel),
    notified_at: String(row.notified_at ?? ''),
    recusal_deadline_at: String(row.recusal_deadline_at ?? ''),
    mission_deadline_at: String(row.mission_deadline_at ?? ''),
    deposited_at: String(row.deposited_at ?? ''),
    notice_24h_deadline_at: String(row.notice_24h_deadline_at ?? ''),
    provision_status: String(row.provision_status ?? 'UNPAID'),
    provision_amount_tnd: Number(row.provision_amount_tnd ?? 0),
    conflict_status: String(row.conflict_status ?? 'CLEAR'),
    participant_count: counts?.parts ?? 0,
    piece_count: counts?.pieces ?? 0,
    open_dires_count: counts?.openDires ?? 0,
    constat_count: counts?.constats ?? 0,
    parcel_location_ar: String(row.parcel_location_ar ?? ''),
    parcel_location_fr: String(row.parcel_location_fr ?? ''),
  };
}

function buildDossierFinanceSummary(
  dossierRow: Record<string, unknown>,
  entries: Array<Record<string, unknown>>,
): DossierFinancialSummary {
  const ordered = Number(dossierRow.provision_amount_tnd ?? 0);
  const paid = entries
    .filter(
      (e) =>
        e.entry_type === 'PROVISION_CABINET_PAID' ||
        e.entry_type === 'PROVISION_REGISTRY_PAID',
    )
    .reduce((acc, e) => acc + Number(e.amount_tnd ?? 0), 0);
  const disb = entries
    .filter((e) => e.entry_type === 'DISBURSEMENT')
    .reduce((acc, e) => acc + Number(e.amount_tnd ?? 0), 0);
  const taxOrder = (dossierRow.taxation_order_json ?? {}) as Record<
    string,
    number
  >;
  const reqHon = Number(taxOrder.requested_honoraria_tnd ?? 0);
  const taxedHon = Number(taxOrder.taxed_honoraria_tnd ?? 0);
  const rsRate = Number(taxOrder.withholding_tax_rate ?? 0.03);
  const inv = computeTaxInvoice(taxedHon, disb, rsRate, paid);
  return {
    provision_ordered_tnd: ordered,
    provision_paid_tnd: paid,
    disbursements_tnd: disb,
    requested_honoraria_tnd: reqHon,
    taxed_honoraria_tnd: taxedHon,
    taxation_variance_tnd: Math.round((taxedHon - reqHon) * 1000) / 1000,
    complement_honoraires_tnd: inv.balance_due_tnd,
    invoice: inv,
  };
}

export class SupabaseApiClient {
  async getCabinetProfile(): Promise<CabinetProfile> {
    const {data} = await supabase
      .from('cabinet_profiles')
      .select('*')
      .limit(1)
      .maybeSingle();
    return (data as CabinetProfile | null) ?? DEFAULT_CABINET;
  }

  async getBootstrap(role: UserRole): Promise<BootstrapData> {
    const [cabinet, dossiersRes, diresRes, finRes, auditRes] =
      await Promise.all([
        this.getCabinetProfile(),
        supabase.from('dossiers').select('*'),
        supabase.from('dires').select('id, status'),
        role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK'
          ? supabase.from('financial_entries').select('*')
          : Promise.resolve({data: []}),
        supabase
          .from('audit_events')
          .select('*')
          .order('created_at', {ascending: true}),
      ]);

    const dossiers = (dossiersRes.data ?? []) as Array<Record<string, unknown>>;
    const finEntries = (finRes.data ?? []) as Array<Record<string, unknown>>;
    const auditEvents = (auditRes.data ?? []) as AuditEventRecord[];
    const auditCheck = await verifyAuditEvents(auditEvents);

    const nowMs = Date.now();
    const alerts: DeadlineAlert[] = [];
    let activeInvestigations = 0;
    let awaitingProvision = 0;
    let totalTaxed = 0;

    for (const d of dossiers) {
      const st = String(d.state);
      if (
        st === 'ACTIVE_INVESTIGATION' ||
        st === 'PRE_REPORT_ISSUED' ||
        st === 'FINAL_REPORT_DRAFTING'
      ) {
        activeInvestigations += 1;
      }
      if (d.provision_status === 'UNPAID' && st !== 'ARCHIVED_CLOSED') {
        awaitingProvision += 1;
      }
      const tax = (d.taxation_order_json ?? {}) as Record<string, number>;
      totalTaxed += Number(tax.taxed_honoraria_tnd ?? 0);

      if (st === 'NOTIFIED' && d.recusal_deadline_at) {
        const hrs = Math.round(
          (new Date(String(d.recusal_deadline_at)).getTime() - nowMs) / 3600000,
        );
        alerts.push({
          dossier_id: String(d.id),
          case_number: String(d.case_number),
          alert_type: 'RECUSAL_5D',
          severity: hrs <= 48 ? 'CRITICAL' : 'WARNING',
          hours_remaining: hrs,
          due_iso: String(d.recusal_deadline_at),
          label_ar: `أجل 5 أيام للقبول أو التجريح — متبقي ${Math.max(0, hrs)} ساعة`,
          label_fr: `Fenêtre 5j acceptation/récusation — ${Math.max(0, hrs)}h restantes`,
        });
      }
      if (st === 'DEPOSITED_AT_REGISTRY' && d.notice_24h_deadline_at) {
        const hrs = Math.round(
          (new Date(String(d.notice_24h_deadline_at)).getTime() - nowMs) /
            3600000,
        );
        alerts.push({
          dossier_id: String(d.id),
          case_number: String(d.case_number),
          alert_type: 'NOTICE_24H',
          severity: 'CRITICAL',
          hours_remaining: hrs,
          due_iso: String(d.notice_24h_deadline_at),
          label_ar: `إعلام 24 ساعة للأطراف بعد الإيداع — متبقي ${Math.max(0, hrs)} ساعة`,
          label_fr: `Avis 24h post-dépôt aux parties — ${Math.max(0, hrs)}h restantes`,
        });
      }
    }

    const totalEscrow = finEntries
      .filter(
        (f) =>
          f.entry_type === 'PROVISION_CABINET_PAID' ||
          f.entry_type === 'PROVISION_REGISTRY_PAID',
      )
      .reduce((acc, f) => acc + Number(f.amount_tnd ?? 0), 0);

    const pendingDires = (diresRes.data ?? []).filter(
      (dr: Record<string, unknown>) => dr.status !== 'FINALIZED',
    ).length;

    return {
      cabinet,
      metrics: {
        total_dossiers: dossiers.length,
        active_investigations: activeInvestigations,
        urgent_deadlines: alerts.length,
        awaiting_provision_count: awaitingProvision,
        pending_dires_count: pendingDires,
        total_provisions_escrow_tnd: totalEscrow,
        total_taxed_honoraria_tnd: totalTaxed,
        verified_audit_events: auditEvents.length,
      },
      alerts,
      courts: ALL_COURTS,
      templates: ALL_TEMPLATES,
      active_role: role,
      merkle_root: auditCheck.global_merkle_root,
      merkle_verified: auditCheck.valid,
    };
  }

  async listDossiers(params: {
    stateFilter?: string;
    courtTierFilter?: string;
    searchQuery?: string;
    role: UserRole;
  }): Promise<DossierSummary[]> {
    const [dRes, pRes, pcRes, drRes, coRes] = await Promise.all([
      supabase
        .from('dossiers')
        .select('*')
        .order('created_at', {ascending: false}),
      supabase.from('participants').select('dossier_id'),
      supabase.from('pieces').select('dossier_id'),
      supabase.from('dires').select('dossier_id, status'),
      supabase.from('constats').select('dossier_id'),
    ]);

    const rows = (dRes.data ?? []) as Array<Record<string, unknown>>;
    const normQ = normalizeBilingualText(params.searchQuery ?? '');

    return rows
      .map((r) => {
        const id = String(r.id);
        return hydrateDossierSummary(r, {
          parts: (pRes.data ?? []).filter((x) => x.dossier_id === id).length,
          pieces: (pcRes.data ?? []).filter((x) => x.dossier_id === id).length,
          openDires: (drRes.data ?? []).filter(
            (x) => x.dossier_id === id && x.status !== 'FINALIZED',
          ).length,
          constats: (coRes.data ?? []).filter((x) => x.dossier_id === id).length,
        });
      })
      .filter((d) => {
        if (params.role === 'CO_EXPERT' && !d.is_three_expert_panel)
          return false;
        if (
          params.stateFilter &&
          params.stateFilter !== 'ALL' &&
          d.state !== params.stateFilter
        )
          return false;
        if (
          params.courtTierFilter &&
          params.courtTierFilter !== 'ALL' &&
          d.court_tier_code !== params.courtTierFilter
        )
          return false;
        if (normQ) {
          const hay = normalizeBilingualText(
            `${d.case_number} ${d.court_name_ar} ${d.court_name_fr} ${d.subject_ar} ${d.subject_fr} ${d.parcel_location_ar} ${d.parcel_location_fr}`,
          );
          if (!hay.includes(normQ)) return false;
        }
        return true;
      });
  }

  async getDossierDetail(
    dossierId: string,
    role: UserRole,
  ): Promise<DossierDetail> {
    const canSeeFinance = role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK';
    const [
      cabinet,
      dRes,
      partRes,
      sumRes,
      pcRes,
      drRes,
      coRes,
      attRes,
      sigRes,
      finRes,
      audRes,
    ] = await Promise.all([
      this.getCabinetProfile(),
      supabase.from('dossiers').select('*').eq('id', dossierId).single(),
      supabase.from('participants').select('*').eq('dossier_id', dossierId),
      supabase.from('summonses').select('*').eq('dossier_id', dossierId),
      supabase
        .from('pieces')
        .select('*')
        .eq('dossier_id', dossierId)
        .order('index_number', {ascending: true}),
      supabase.from('dires').select('*').eq('dossier_id', dossierId),
      supabase.from('constats').select('*').eq('dossier_id', dossierId),
      supabase
        .from('attendance_records')
        .select('*')
        .eq('dossier_id', dossierId),
      supabase
        .from('panel_signatures')
        .select('*')
        .eq('dossier_id', dossierId),
      canSeeFinance
        ? supabase
            .from('financial_entries')
            .select('*')
            .eq('dossier_id', dossierId)
        : Promise.resolve({data: []}),
      supabase
        .from('audit_events')
        .select('*')
        .eq('dossier_id', dossierId)
        .order('created_at', {ascending: true}),
    ]);

    if (dRes.error || !dRes.data) {
      throw new Error(dRes.error?.message || 'Dossier introuvable.');
    }

    const row = dRes.data as Record<string, unknown>;
    const summary = hydrateDossierSummary(row, {
      parts: (partRes.data ?? []).length,
      pieces: (pcRes.data ?? []).length,
      openDires: (drRes.data ?? []).filter((x) => x.status !== 'FINALIZED')
        .length,
      constats: (coRes.data ?? []).length,
    });

    const finEntries = (finRes.data ?? []) as Array<Record<string, unknown>>;
    const auditEvents = (audRes.data ?? []) as AuditEventRecord[];
    const tpl =
      ALL_TEMPLATES.find((t) => t.id === summary.template_id) ??
      ALL_TEMPLATES[0];
    const rawDraft = (row.report_draft_json ?? {}) as Partial<ReportDraft>;
    const report_draft: ReportDraft = {
      template_id: rawDraft.template_id || tpl.id,
      sections:
        rawDraft.sections && rawDraft.sections.length > 0
          ? rawDraft.sections
          : tpl.sections,
      valuation_rows: rawDraft.valuation_rows ?? [],
      share_rows: rawDraft.share_rows ?? [],
      harvest_calc: rawDraft.harvest_calc ?? null,
      boundaries: rawDraft.boundaries ?? {},
    };

    return {
      dossier: summary,
      cabinet,
      mission_questions: (row.mission_questions_json as string[]) ?? [],
      conflict_result: (row.conflict_result_json as ConflictGraphResult) ?? {
        status: summary.conflict_status,
        match_count: 0,
        matches: [],
      },
      report_draft,
      participants: (partRes.data ?? []) as DossierDetail['participants'],
      summonses: (sumRes.data ?? []) as DossierDetail['summonses'],
      pieces: (pcRes.data ?? []) as DossierDetail['pieces'],
      dires: (drRes.data ?? []) as DossierDetail['dires'],
      constats: (coRes.data ?? []) as DossierDetail['constats'],
      attendance: (attRes.data ?? []) as DossierDetail['attendance'],
      panel_signatures: (sigRes.data ?? []) as DossierDetail['panel_signatures'],
      financial_access_allowed: canSeeFinance,
      financial_entries: finEntries as unknown as DossierDetail['financial_entries'],
      taxation_order: (row.taxation_order_json as Record<string, unknown>) ?? {},
      financial_summary: canSeeFinance
        ? buildDossierFinanceSummary(row, finEntries)
        : null,
      audit_events: auditEvents,
      audit_verification: await verifyAuditEvents(auditEvents),
      allowed_next_states: ALLOWED_TRANSITIONS[summary.state] ?? [],
    };
  }

  async parseCourtOrder(rawText: string): Promise<ParsedCourtOrder> {
    return parseCourtOrderText(rawText, ALL_COURTS);
  }

  async runConflictCheck(
    dossierId: string,
    parties: Array<Record<string, unknown>>,
    _parcelRef?: string,
  ): Promise<ConflictGraphResult> {
    const {data} = await supabase.from('clients').select('*');
    const result = runConflictGraph(parties, (data ?? []) as ClientRecord[]);
    if (dossierId) {
      await supabase
        .from('dossiers')
        .update({
          conflict_status: result.status,
          conflict_result_json: result,
        })
        .eq('id', dossierId);
    }
    return result;
  }

  async createDossier(
    payload: Record<string, unknown>,
    role: UserRole,
  ): Promise<DossierDetail> {
    const id = genId('dos');
    const now = new Date();
    const recusal = new Date(now.getTime() + 5 * 86400000).toISOString();
    const missionDays = Number(payload.mission_days ?? 45);
    const deadline = new Date(
      now.getTime() + missionDays * 86400000,
    ).toISOString();
    const parties = (payload.parties as Array<Record<string, string>>) ?? [];
    const conflict = await this.runConflictCheck('', parties);
    const tpl =
      ALL_TEMPLATES.find((t) => t.id === payload.template_id) ??
      ALL_TEMPLATES[0];

    const {error} = await supabase.from('dossiers').insert({
      id,
      case_number: String(payload.case_number ?? ''),
      court_id: String(payload.court_id ?? ALL_COURTS[0].id),
      chamber_ar: String(payload.chamber_ar ?? ''),
      chamber_fr: String(payload.chamber_fr ?? ''),
      appointing_judge: String(payload.appointing_judge ?? ''),
      subject_ar: String(payload.subject_ar ?? ''),
      subject_fr: String(payload.subject_fr ?? ''),
      state: 'NOTIFIED',
      template_id: tpl.id,
      is_three_expert_panel: Boolean(payload.is_three_expert_panel),
      notified_at: now.toISOString(),
      recusal_deadline_at: recusal,
      mission_deadline_at: deadline,
      provision_status: 'UNPAID',
      provision_amount_tnd: Number(payload.provision_amount_tnd ?? 0),
      conflict_status: conflict.status,
      conflict_result_json: conflict,
      mission_questions_json: payload.mission_questions ?? [],
      parcel_location_ar: String(payload.parcel_location_ar ?? ''),
      parcel_location_fr: String(payload.parcel_location_fr ?? ''),
      report_draft_json: {
        template_id: tpl.id,
        sections: tpl.sections,
        valuation_rows: [],
        share_rows: [],
      },
    });
    if (error) throw new Error(error.message);

    if (parties.length > 0) {
      await supabase.from('participants').insert(
        parties
          .filter((p) => p.name?.trim())
          .map((p) => ({
            id: genId('part'),
            dossier_id: id,
            role: p.role || 'PLAINTIFF',
            name: p.name.trim(),
            cin: p.cin || '',
            email: p.email || '',
            phone: p.phone || '',
          })),
      );
    }

    await appendAuditEvent({
      dossier_id: id,
      event_type: 'DOSSIER_CREATED',
      actor_role: role,
      summary_ar: `إدراج مأمورية جديدة (${payload.case_number})`,
      summary_fr: `Nouvelle mission enregistrée (${payload.case_number})`,
      payload: {id, case_number: payload.case_number},
    });
    return this.getDossierDetail(id, role);
  }

  async transitionDossierState(params: {
    dossierId: string;
    targetState: string;
    role: UserRole;
    note?: string;
    extra?: Record<string, unknown>;
  }): Promise<{ok: boolean; errorMessage: string; detail: DossierDetail}> {
    const current = await this.getDossierDetail(params.dossierId, params.role);
    const d = current.dossier;

    if (
      params.targetState === 'ACTIVE_INVESTIGATION' &&
      d.provision_status === 'UNPAID' &&
      params.extra?.provision_status !== 'WAIVED'
    ) {
      return {
        ok: false,
        errorMessage:
          'Provision non consignée/encaissée — utilisez la dispense ou enregistrez le paiement avant de démarrer.',
        detail: current,
      };
    }

    if (
      params.targetState === 'DEPOSITED_AT_REGISTRY' &&
      d.is_three_expert_panel &&
      current.panel_signatures.length < 3
    ) {
      return {
        ok: false,
        errorMessage: `Collège de 3 experts : ${current.panel_signatures.length}/3 signatures recueillies avant dépôt.`,
        detail: current,
      };
    }

    const patch: Record<string, unknown> = {state: params.targetState};
    if (params.extra?.provision_status) {
      patch.provision_status = params.extra.provision_status;
    }
    if (params.targetState === 'DEPOSITED_AT_REGISTRY') {
      const now = new Date();
      patch.deposited_at = now.toISOString();
      patch.notice_24h_deadline_at = new Date(
        now.getTime() + 24 * 3600000,
      ).toISOString();
    }

    const {error} = await supabase
      .from('dossiers')
      .update(patch)
      .eq('id', params.dossierId);
    if (error) {
      return {ok: false, errorMessage: error.message, detail: current};
    }

    await appendAuditEvent({
      dossier_id: params.dossierId,
      event_type: 'STATE_TRANSITION',
      actor_role: params.role,
      summary_ar: `تغيير حالة الملف إلى ${params.targetState}`,
      summary_fr: `Transition vers ${params.targetState}${params.note ? ` — ${params.note}` : ''}`,
      payload: patch,
    });
    return {
      ok: true,
      errorMessage: '',
      detail: await this.getDossierDetail(params.dossierId, params.role),
    };
  }

  async generateDocument(params: {
    dossierId: string;
    docType: string;
    language: 'ar' | 'fr';
    reason?: string;
  }): Promise<GeneratedProceduralDoc> {
    const detail = await this.getDossierDetail(
      params.dossierId,
      'PRINCIPAL_EXPERT',
    );
    return generateProceduralLetter(
      params.docType,
      params.language,
      detail.dossier,
      detail.cabinet,
      params.reason,
    );
  }

  async issueSummons(
    dossierId: string,
    role: UserRole,
    payload: Record<string, unknown>,
  ): Promise<DossierDetail> {
    const code =
      payload.channel === 'HUISSIER_NOTAIRE'
        ? `HN-${Math.floor(10000 + Math.random() * 89999)}-TN`
        : `RR${Math.floor(100000000 + Math.random() * 899999999)}TN`;
    await supabase.from('summonses').insert({
      id: genId('sum'),
      dossier_id: dossierId,
      participant_id: String(payload.participant_id ?? ''),
      participant_name: String(payload.participant_name ?? ''),
      channel: String(payload.channel ?? 'LA_POSTE_RR'),
      tracking_code: code,
      inspection_date: String(payload.inspection_date ?? ''),
      gps_coords: String(payload.gps_coords ?? ''),
      delivery_status: 'DISPATCHED',
      sms_reminder_sent: Boolean(payload.send_sms),
      whatsapp_reminder_sent: Boolean(payload.send_whatsapp),
    });
    await appendAuditEvent({
      dossier_id: dossierId,
      event_type: 'SUMMONS_ISSUED',
      actor_role: role,
      summary_ar: `إصدار استدعاء (${code})`,
      summary_fr: `Convocation émise (${code})`,
      payload: {code, ...payload},
    });
    return this.getDossierDetail(dossierId, role);
  }

  async updateSummonsStatus(params: {
    dossierId: string;
    summonsId: string;
    deliveryStatus: string;
    role: UserRole;
  }): Promise<DossierDetail> {
    await supabase
      .from('summonses')
      .update({
        delivery_status: params.deliveryStatus,
        received_at: new Date().toISOString(),
      })
      .eq('id', params.summonsId);
    return this.getDossierDetail(params.dossierId, params.role);
  }

  async addBordereauPiece(
    dossierId: string,
    role: string,
    payload: Record<string, unknown>,
  ): Promise<DossierDetail> {
    const existing = await supabase
      .from('pieces')
      .select('id')
      .eq('dossier_id', dossierId);
    const nextIdx = (existing.data?.length ?? 0) + 1;
    const hash = await sha256Hex(
      `${dossierId}|${nextIdx}|${payload.title_ar}|${payload.file_name}|${Date.now()}`,
    );
    await supabase.from('pieces').insert({
      id: genId('pc'),
      dossier_id: dossierId,
      index_number: nextIdx,
      submitted_by_name: String(payload.submitted_by_name ?? ''),
      submitted_by_side: String(payload.submitted_by_side ?? 'PLAINTIFF'),
      title_ar: String(payload.title_ar ?? ''),
      title_fr: String(payload.title_fr ?? payload.title_ar ?? ''),
      file_name: String(payload.file_name ?? 'piece.pdf'),
      sha256_hash: hash,
      visible_to_opposing: true,
    });
    await appendAuditEvent({
      dossier_id: dossierId,
      event_type: 'PIECE_ADDED',
      actor_role: role,
      summary_ar: `إيداع المؤيد #${nextIdx}`,
      summary_fr: `Pièce #${nextIdx} indexée et scellée SHA-256`,
      payload: {index: nextIdx, hash},
    });
    return this.getDossierDetail(dossierId, role as UserRole);
  }

  async respondToDire(params: {
    dossierId: string;
    direId: string;
    responseAr: string;
    responseFr: string;
    status: string;
    role: UserRole;
  }): Promise<DossierDetail> {
    await supabase
      .from('dires')
      .update({
        response_ar: params.responseAr,
        response_fr: params.responseFr,
        status: params.status,
      })
      .eq('id', params.direId);
    return this.getDossierDetail(params.dossierId, params.role);
  }

  async syncConstatEvidence(
    dossierId: string,
    role: UserRole,
    items: Array<Record<string, unknown>>,
  ): Promise<{syncedCount: number; detail: DossierDetail}> {
    let count = 0;
    for (const it of items) {
      if (it.kind === 'ATTENDANCE') {
        await supabase.from('attendance_records').insert({
          id: genId('att'),
          dossier_id: dossierId,
          attendee_name: String(it.attendee_name ?? ''),
          attendee_role: String(it.attendee_role ?? 'PLAINTIFF'),
          cin_number: String(it.cin_number ?? ''),
          cin_issued_date: String(it.cin_issued_date ?? ''),
          profession: String(it.profession ?? ''),
          signed: Boolean(it.signed),
          refusal_note: String(it.refusal_note ?? ''),
          signature_data_uri: String(it.signature_data_uri ?? ''),
        });
      } else {
        const hash =
          String(it.sha256_hash ?? '') ||
          (await sha256Hex(`${dossierId}|${it.caption_ar}|${Date.now()}`));
        await supabase.from('constats').insert({
          id: genId('con'),
          dossier_id: dossierId,
          evidence_type: String(it.evidence_type ?? 'PHOTO_MEASUREMENT'),
          caption_ar: String(it.caption_ar ?? ''),
          caption_fr: String(it.caption_fr ?? ''),
          gps_decimal: String(it.gps_decimal ?? ''),
          gps_dms: String(it.gps_dms ?? ''),
          measurement_label: String(it.measurement_label ?? ''),
          measurement_value: String(it.measurement_value ?? ''),
          sha256_hash: hash,
          captured_offline: Boolean(it.capturedOffline),
          included_in_report: true,
        });
      }
      count += 1;
    }
    await appendAuditEvent({
      dossier_id: dossierId,
      event_type: 'CONSTAT_SYNCED',
      actor_role: role,
      summary_ar: `مزامنة ${count} عنصر معاينة ميدانية`,
      summary_fr: `Synchronisation de ${count} élément(s) terrain SHA-256`,
      payload: {count},
    });
    return {
      syncedCount: count,
      detail: await this.getDossierDetail(dossierId, role),
    };
  }

  async saveReportDraft(
    dossierId: string,
    role: UserRole,
    draft: ReportDraft,
  ): Promise<DossierDetail> {
    await supabase
      .from('dossiers')
      .update({template_id: draft.template_id, report_draft_json: draft})
      .eq('id', dossierId);
    return this.getDossierDetail(dossierId, role);
  }

  async signReport(params: {
    dossierId: string;
    role: UserRole;
    signerName: string;
    signatureMode: string;
    opinionNote: string;
  }): Promise<{signatureHash: string; detail: DossierDetail}> {
    const signatureHash = await sha256Hex(
      `${params.dossierId}|${params.signerName}|${params.signatureMode}|${Date.now()}`,
    );
    await supabase.from('panel_signatures').insert({
      id: genId('sig'),
      dossier_id: params.dossierId,
      signer_name: params.signerName,
      signer_role: params.role,
      signature_mode: params.signatureMode,
      opinion_note: params.opinionNote,
      signature_hash: signatureHash,
    });
    await appendAuditEvent({
      dossier_id: params.dossierId,
      event_type: 'REPORT_SIGNED',
      actor_role: params.role,
      summary_ar: `توقيع التقرير (${params.signerName})`,
      summary_fr: `Rapport signé (${params.signerName} · ${params.signatureMode})`,
      payload: {signatureHash},
    });
    return {
      signatureHash,
      detail: await this.getDossierDetail(params.dossierId, params.role),
    };
  }

  async upsertFinancialEntry(
    dossierId: string,
    role: UserRole,
    entry: Record<string, unknown>,
  ): Promise<DossierDetail> {
    await supabase.from('financial_entries').insert({
      id: genId('fin'),
      dossier_id: dossierId,
      entry_type: String(entry.entry_type ?? 'DISBURSEMENT'),
      description_ar: String(entry.description_ar ?? ''),
      description_fr: String(entry.description_fr ?? entry.description_ar ?? ''),
      amount_tnd: Number(entry.amount_tnd ?? 0),
      receipt_ref: String(entry.receipt_ref ?? ''),
    });
    if (entry.entry_type === 'PROVISION_CABINET_PAID') {
      await supabase
        .from('dossiers')
        .update({provision_status: 'CABINET_CLEARED'})
        .eq('id', dossierId);
    } else if (entry.entry_type === 'PROVISION_REGISTRY_PAID') {
      await supabase
        .from('dossiers')
        .update({provision_status: 'REGISTRY_ESCROW'})
        .eq('id', dossierId);
    }
    return this.getDossierDetail(dossierId, role);
  }

  async recordTaxationOrder(params: {
    dossierId: string;
    role: UserRole;
    requestedHonorariaTnd: number;
    taxedHonorariaTnd: number;
    disbursementsTnd: number;
    withholdingTaxRate: number;
    orderReference: string;
    orderDate: string;
  }): Promise<DossierDetail> {
    await supabase
      .from('dossiers')
      .update({
        taxation_order_json: {
          requested_honoraria_tnd: params.requestedHonorariaTnd,
          taxed_honoraria_tnd: params.taxedHonorariaTnd,
          disbursements_tnd: params.disbursementsTnd,
          withholding_tax_rate: params.withholdingTaxRate,
          order_reference: params.orderReference,
          order_date: params.orderDate,
        },
      })
      .eq('id', params.dossierId);
    return this.getDossierDetail(params.dossierId, params.role);
  }

  async getFinanceOverview(role: UserRole): Promise<FinanceOverview> {
    if (role !== 'PRINCIPAL_EXPERT' && role !== 'CABINET_CLERK') {
      return {
        access_denied: true,
        reason_ar: 'الولوج المالي مقصور على الخبير الأصلي والكتابة.',
        reason_fr:
          "L'accès financier est réservé à l'Expert Principal et au Secrétariat.",
      };
    }
    const [cabinet, dRes, fRes] = await Promise.all([
      this.getCabinetProfile(),
      supabase.from('dossiers').select('*'),
      supabase.from('financial_entries').select('*'),
    ]);
    const allEntries = (fRes.data ?? []) as Array<Record<string, unknown>>;
    const rows = ((dRes.data ?? []) as Array<Record<string, unknown>>).map(
      (d) => {
        const court = COURT_BY_ID.get(String(d.court_id)) ?? ALL_COURTS[0];
        const summary = buildDossierFinanceSummary(
          d,
          allEntries.filter((e) => e.dossier_id === d.id),
        );
        return {
          dossier_id: String(d.id),
          case_number: String(d.case_number),
          court_name_ar: court.name_ar,
          court_name_fr: court.name_fr,
          state: String(d.state),
          provision_status: String(d.provision_status),
          summary,
        };
      },
    );
    const totals = rows.reduce(
      (acc, r) => ({
        provisions_ordered_tnd:
          acc.provisions_ordered_tnd + r.summary.provision_ordered_tnd,
        provisions_escrow_tnd:
          acc.provisions_escrow_tnd + r.summary.provision_paid_tnd,
        disbursements_tnd: acc.disbursements_tnd + r.summary.disbursements_tnd,
        requested_honoraria_tnd:
          acc.requested_honoraria_tnd + r.summary.requested_honoraria_tnd,
        taxed_honoraria_tnd:
          acc.taxed_honoraria_tnd + r.summary.taxed_honoraria_tnd,
        tva_collected_tnd:
          acc.tva_collected_tnd +
          (r.summary.taxed_honoraria_tnd > 0
            ? r.summary.invoice.tva_amount_tnd
            : 0),
        complement_receivable_tnd:
          acc.complement_receivable_tnd + r.summary.complement_honoraires_tnd,
      }),
      {
        provisions_ordered_tnd: 0,
        provisions_escrow_tnd: 0,
        disbursements_tnd: 0,
        requested_honoraria_tnd: 0,
        taxed_honoraria_tnd: 0,
        tva_collected_tnd: 0,
        complement_receivable_tnd: 0,
      },
    );
    return {
      access_denied: false,
      cabinet,
      totals,
      dossiers: rows,
      sce_csv: buildSceCsv(rows),
    };
  }

  async verifyAuditChain(dossierId = ''): Promise<{
    valid: boolean;
    totalEvents: number;
    merkleRoot: string;
    verifiedAt: string;
    report: AuditVerificationReport;
  }> {
    let query = supabase
      .from('audit_events')
      .select('*')
      .order('created_at', {ascending: true});
    if (dossierId) query = query.eq('dossier_id', dossierId);
    const {data} = await query;
    const report = await verifyAuditEvents((data ?? []) as AuditEventRecord[]);
    return {
      valid: report.valid,
      totalEvents: report.total_events,
      merkleRoot: report.global_merkle_root,
      verifiedAt: new Date().toISOString(),
      report,
    };
  }

  async exportDossierArchive(
    dossierId: string,
    role: UserRole,
  ): Promise<ArchiveExportResult> {
    const detail = await this.getDossierDetail(dossierId, role);
    return buildOfflineArchiveHtml(detail);
  }

  // --------------------------------------------------------------------------
  // Tab 06: Client Base Management + Live public.contact_requests Integration
  // --------------------------------------------------------------------------

  async listClients(params: {
    searchQuery?: string;
    categoryFilter?: string;
    statusFilter?: string;
    role: UserRole;
  }): Promise<ClientsOverview> {
    const [cliRes, reqRes, partRes, dosRes] = await Promise.all([
      supabase
        .from('clients')
        .select('*')
        .order('updated_at', {ascending: false}),
      supabase
        .from('contact_requests')
        .select('*')
        .order('created_at', {ascending: false}),
      supabase.from('participants').select('name, cin, dossier_id'),
      supabase.from('dossiers').select('id, case_number'),
    ]);

    const caseById = new Map(
      (dosRes.data ?? []).map((d) => [String(d.id), String(d.case_number)]),
    );
    const allClients = (cliRes.data ?? []) as ClientRecord[];
    const contactRequests = (reqRes.data ?? []) as ContactRequestRecord[];
    const normQ = normalizeBilingualText(params.searchQuery ?? '');

    const enriched: ClientRecord[] = allClients.map((c) => {
      const cNorm = normalizeBilingualText(c.full_name);
      const cCin = (c.cin_or_mf || '').trim().toLowerCase();
      const linked: string[] = [];
      for (const p of partRes.data ?? []) {
        const pNorm = normalizeBilingualText(String(p.name ?? ''));
        const pCin = String(p.cin ?? '').trim().toLowerCase();
        if (
          (cCin && pCin && cCin === pCin) ||
          (cNorm.length >= 4 && (pNorm.includes(cNorm) || cNorm.includes(pNorm)))
        ) {
          const cn = caseById.get(String(p.dossier_id));
          if (cn && !linked.includes(cn)) linked.push(cn);
        }
      }
      return {
        ...c,
        linked_case_numbers: linked,
        linked_dossiers_count: linked.length,
      };
    });

    const filtered = enriched.filter((c) => {
      if (
        params.categoryFilter &&
        params.categoryFilter !== 'ALL' &&
        c.category !== params.categoryFilter
      )
        return false;
      if (
        params.statusFilter &&
        params.statusFilter !== 'ALL' &&
        c.status !== params.statusFilter
      )
        return false;
      if (normQ) {
        const hay = normalizeBilingualText(
          `${c.full_name} ${c.company_or_firm} ${c.cin_or_mf} ${c.phone} ${c.email} ${c.address} ${c.notes}`,
        );
        if (!hay.includes(normQ)) return false;
      }
      return true;
    });

    return {
      clients: filtered,
      contact_requests: contactRequests,
      summary: {
        total_clients: allClients.length,
        active_clients: allClients.filter((c) => c.status === 'ACTIVE').length,
        conflict_flagged_count: allClients.filter(
          (c) => c.private_consulting_client || c.status === 'CONFLICT_FLAGGED',
        ).length,
        lawyers_count: allClients.filter((c) => c.category === 'LAWYER').length,
        corporate_count: allClients.filter((c) => c.category === 'CORPORATE')
          .length,
        new_web_requests_count: contactRequests.filter(
          (r) => r.status === 'nouveau',
        ).length,
      },
      can_manage:
        params.role === 'PRINCIPAL_EXPERT' || params.role === 'CABINET_CLERK',
    };
  }

  async upsertClient(
    payload: Partial<ClientRecord>,
    role: UserRole,
  ): Promise<ClientRecord> {
    const now = new Date().toISOString();
    const id = payload.id?.trim() || genId('cli');
    const row = {
      id,
      full_name: (payload.full_name ?? '').trim(),
      company_or_firm: (payload.company_or_firm ?? '').trim(),
      category: payload.category ?? 'INDIVIDUAL',
      status: payload.status ?? 'ACTIVE',
      cin_or_mf: (payload.cin_or_mf ?? '').trim(),
      phone: (payload.phone ?? '').trim(),
      email: (payload.email ?? '').trim(),
      address: (payload.address ?? '').trim(),
      notes: (payload.notes ?? '').trim(),
      private_consulting_client: Boolean(payload.private_consulting_client),
      contact_request_id: payload.contact_request_id ?? null,
      updated_at: now,
    };
    const {data, error} = await supabase
      .from('clients')
      .upsert(row)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    await appendAuditEvent({
      dossier_id: 'client-base',
      event_type: 'CLIENT_UPSERTED',
      actor_role: role,
      summary_ar: `تحديث قاعدة الحرفاء: ${row.full_name}`,
      summary_fr: `Base clients mise à jour : ${row.full_name}`,
      payload: {id, category: row.category},
    });
    return data as ClientRecord;
  }

  async deleteClient(clientId: string, role: UserRole): Promise<boolean> {
    const {error} = await supabase.from('clients').delete().eq('id', clientId);
    if (error) throw new Error(error.message);
    await appendAuditEvent({
      dossier_id: 'client-base',
      event_type: 'CLIENT_DELETED',
      actor_role: role,
      summary_ar: `حذف بطاقة حريف (${clientId})`,
      summary_fr: `Fiche client supprimée (${clientId})`,
      payload: {clientId},
    });
    return true;
  }

  async updateContactRequestStatus(
    requestId: string,
    status: ContactRequestRecord['status'],
    internalNotes?: string,
  ): Promise<void> {
    const patch: Record<string, string> = {status};
    if (internalNotes !== undefined) patch.internal_notes = internalNotes;
    const {error} = await supabase
      .from('contact_requests')
      .update(patch)
      .eq('id', requestId);
    if (error) throw new Error(error.message);
  }

  async convertContactRequestToClient(
    req: ContactRequestRecord,
    role: UserRole,
  ): Promise<ClientRecord> {
    const category = /avocat|conseil|maître/i.test(req.role || '')
      ? 'LAWYER'
      : /société|entreprise|coopérative|banque/i.test(req.role || '')
        ? 'CORPORATE'
        : 'INDIVIDUAL';
    const created = await this.upsertClient(
      {
        full_name: req.full_name,
        company_or_firm: req.role || '',
        category,
        status: 'ACTIVE',
        email: req.email || '',
        address: req.delegation || '',
        notes: `[Demande Web taieb-lexpert.com · ${req.expertise_type || 'Expertise'}] ${req.message || ''}`,
        contact_request_id: String(req.id),
      },
      role,
    );
    await this.updateContactRequestStatus(req.id, 'en_cours');
    return created;
  }

  // --------------------------------------------------------------------------
  // Tab 02: Cabinet Calendar & Statutory Agenda
  // --------------------------------------------------------------------------

  async listCalendarEvents(params: {
    monthIso?: string;
    eventTypeFilter?: string;
    role: UserRole;
  }): Promise<CalendarOverview> {
    const [calRes, dosRes, sumRes] = await Promise.all([
      supabase
        .from('calendar_events')
        .select('*')
        .order('event_date', {ascending: true}),
      supabase
        .from('dossiers')
        .select(
          'id, case_number, subject_fr, subject_ar, state, recusal_deadline_at, mission_deadline_at, notice_24h_deadline_at, parcel_location_fr',
        )
        .neq('state', 'ARCHIVED_CLOSED'),
      supabase.from('summonses').select('*'),
    ]);

    const events: CalendarEventRecord[] = [];
    for (const r of (calRes.data ?? []) as Array<Record<string, unknown>>) {
      events.push({
        id: String(r.id),
        title_fr: String(r.title_fr),
        title_ar: String(r.title_ar || r.title_fr),
        event_date: String(r.event_date),
        event_time: String(r.event_time || '09:30'),
        event_type: r.event_type as CalendarEventRecord['event_type'],
        dossier_id: String(r.dossier_id || ''),
        case_number: String(r.case_number || ''),
        location: String(r.location || ''),
        notes: String(r.notes || ''),
        source: 'CUSTOM',
        editable: true,
      });
    }

    const dossierMap = new Map<string, Record<string, unknown>>();
    for (const d of (dosRes.data ?? []) as Array<Record<string, unknown>>) {
      dossierMap.set(String(d.id), d);
      if (d.mission_deadline_at) {
        events.push({
          id: `auto-due-${d.id}`,
          title_fr: `Échéance dépôt rapport — Affaire ${d.case_number}`,
          title_ar: `أجل إيداع التقرير — القضية ${d.case_number}`,
          event_date: String(d.mission_deadline_at).slice(0, 10),
          event_time: '14:00',
          event_type: 'DEADLINE',
          dossier_id: String(d.id),
          case_number: String(d.case_number),
          location: String(d.parcel_location_fr || ''),
          notes: String(d.subject_fr || ''),
          source: 'DOSSIER_DEADLINE',
          editable: false,
        });
      }
      if (d.state === 'NOTIFIED' && d.recusal_deadline_at) {
        events.push({
          id: `auto-rec-${d.id}`,
          title_fr: `Fin fenêtre 5j acceptation / récusation — ${d.case_number}`,
          title_ar: `انقضاء أجل 5 أيام للقبول أو التجريح — ${d.case_number}`,
          event_date: String(d.recusal_deadline_at).slice(0, 10),
          event_time: '16:00',
          event_type: 'DEADLINE',
          dossier_id: String(d.id),
          case_number: String(d.case_number),
          location: '',
          notes: String(d.subject_fr || ''),
          source: 'RECUSAL_5D',
          editable: false,
        });
      }
    }

    for (const s of (sumRes.data ?? []) as Array<Record<string, unknown>>) {
      const rawDt = String(s.inspection_date ?? '').trim();
      if (rawDt.length < 10 || rawDt[4] !== '-') continue;
      const d = dossierMap.get(String(s.dossier_id));
      if (!d) continue;
      events.push({
        id: `auto-sum-${s.id}`,
        title_fr: `Constat convoqué — Affaire ${d.case_number}`,
        title_ar: `موعد معاينة مستدعى لها — القضية ${d.case_number}`,
        event_date: rawDt.slice(0, 10),
        event_time: rawDt.length >= 16 ? rawDt.slice(11, 16) : '10:00',
        event_type: 'FIELD_INSPECTION',
        dossier_id: String(d.id),
        case_number: String(d.case_number),
        location: String(d.parcel_location_fr || s.gps_coords || ''),
        notes: `Convocation (${s.participant_name})`,
        source: 'SUMMONS',
        editable: false,
      });
    }

    events.sort((a, b) =>
      `${a.event_date} ${a.event_time}`.localeCompare(
        `${b.event_date} ${b.event_time}`,
      ),
    );

    const todayStr = new Date().toISOString().slice(0, 10);
    const next7d = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const monthScoped = events.filter(
      (e) => !params.monthIso || e.event_date.startsWith(params.monthIso),
    );
    const filtered = monthScoped.filter(
      (e) =>
        !params.eventTypeFilter ||
        params.eventTypeFilter === 'ALL' ||
        e.event_type === params.eventTypeFilter,
    );

    return {
      events: filtered,
      summary: {
        total_events: monthScoped.length,
        field_inspections: monthScoped.filter(
          (e) => e.event_type === 'FIELD_INSPECTION',
        ).length,
        deadlines_count: monthScoped.filter((e) => e.event_type === 'DEADLINE')
          .length,
        upcoming_7d_count: events.filter(
          (e) => e.event_date >= todayStr && e.event_date <= next7d,
        ).length,
      },
      can_manage:
        params.role === 'PRINCIPAL_EXPERT' || params.role === 'CABINET_CLERK',
    };
  }

  async upsertCalendarEvent(
    payload: Partial<CalendarEventRecord>,
    role: UserRole,
  ): Promise<CalendarEventRecord> {
    const id = payload.id?.trim() || genId('cal');
    let caseNumber = payload.case_number ?? '';
    if (payload.dossier_id && !caseNumber) {
      const {data} = await supabase
        .from('dossiers')
        .select('case_number')
        .eq('id', payload.dossier_id)
        .maybeSingle();
      if (data?.case_number) caseNumber = String(data.case_number);
    }
    const row = {
      id,
      title_fr: (payload.title_fr ?? '').trim(),
      title_ar: (payload.title_ar ?? payload.title_fr ?? '').trim(),
      event_date: (payload.event_date ?? '').slice(0, 10),
      event_time: (payload.event_time ?? '09:30').slice(0, 5),
      event_type: payload.event_type ?? 'CLIENT_MEETING',
      dossier_id: payload.dossier_id ?? '',
      case_number: caseNumber,
      location: (payload.location ?? '').trim(),
      notes: (payload.notes ?? '').trim(),
      updated_at: new Date().toISOString(),
    };
    const {error} = await supabase.from('calendar_events').upsert(row);
    if (error) throw new Error(error.message);
    await appendAuditEvent({
      dossier_id: row.dossier_id || 'calendar',
      event_type: 'CALENDAR_EVENT_UPSERTED',
      actor_role: role,
      summary_ar: `تحديث موعد بالرزنامة: ${row.title_ar}`,
      summary_fr: `Agenda mis à jour : ${row.title_fr} (${row.event_date})`,
      payload: row,
    });
    return {
      ...row,
      event_type: row.event_type as CalendarEventRecord['event_type'],
      source: 'CUSTOM',
      editable: true,
    };
  }

  async deleteCalendarEvent(eventId: string, role: UserRole): Promise<boolean> {
    const {error} = await supabase
      .from('calendar_events')
      .delete()
      .eq('id', eventId);
    if (error) throw new Error(error.message);
    await appendAuditEvent({
      dossier_id: 'calendar',
      event_type: 'CALENDAR_EVENT_DELETED',
      actor_role: role,
      summary_ar: `حذف موعد من الرزنامة (${eventId})`,
      summary_fr: `Événement supprimé de l'agenda (${eventId})`,
      payload: {eventId},
    });
    return true;
  }
}

const clientSingleton = new SupabaseApiClient();

export function getApiClientService(): SupabaseApiClient {
  return clientSingleton;
}
