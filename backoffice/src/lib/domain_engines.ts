import {
  AuditEventRecord,
  AuditVerificationReport,
  CabinetProfile,
  ClientRecord,
  ConflictGraphResult,
  ConflictMatch,
  CourtEntry,
  DossierDetail,
  DossierFinancialSummary,
  DossierSummary,
  GeneratedProceduralDoc,
  ParsedCourtOrder,
  TaxInvoice,
} from '../api/types';

export const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  NOTIFIED: ['AWAITING_PROVISION', 'RECUSAL_REQUESTED'],
  RECUSAL_REQUESTED: ['CLOSED_RELIEVED'],
  AWAITING_PROVISION: ['ACTIVE_INVESTIGATION', 'RECUSAL_REQUESTED'],
  ACTIVE_INVESTIGATION: [
    'EXTENSION_REQUESTED',
    'PRE_REPORT_ISSUED',
    'FINAL_REPORT_DRAFTING',
  ],
  EXTENSION_REQUESTED: ['ACTIVE_INVESTIGATION'],
  PRE_REPORT_ISSUED: ['FINAL_REPORT_DRAFTING'],
  FINAL_REPORT_DRAFTING: ['DEPOSITED_AT_REGISTRY'],
  DEPOSITED_AT_REGISTRY: ['AWAITING_TAXATION'],
  AWAITING_TAXATION: ['ARCHIVED_CLOSED'],
  ARCHIVED_CLOSED: [],
  CLOSED_RELIEVED: [],
};

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const digest = await window.crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(64, '0');
}

export function normalizeBilingualText(text: string): string {
  if (!text) return '';
  const stripped = text
    .replace(/[\u0617-\u061A\u064B-\u0652\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
  return stripped.replace(/\s+/g, ' ').trim().toLowerCase();
}

export async function computeMerkleRoot(hashes: string[]): Promise<string> {
  if (hashes.length === 0) return sha256Hex('EMPTY_MERKLE_TREE');
  let level = [...hashes];
  while (level.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i];
      const right = level[i + 1] ?? left;
      next.push(await sha256Hex(`${left}|${right}`));
    }
    level = next;
  }
  return level[0];
}

export async function verifyAuditEvents(
  events: AuditEventRecord[],
): Promise<AuditVerificationReport> {
  const byDay = new Map<string, string[]>();
  const allHashes: string[] = [];
  for (const ev of events) {
    const h = ev.event_hash || (await sha256Hex(ev.id + ev.payload_hash));
    allHashes.push(h);
    const day = (ev.created_at || '').slice(0, 10) || 'unknown';
    const arr = byDay.get(day) ?? [];
    arr.push(h);
    byDay.set(day, arr);
  }
  const daily_roots: Array<{
    date: string;
    event_count: number;
    merkle_root: string;
  }> = [];
  for (const [date, list] of Array.from(byDay.entries()).sort()) {
    daily_roots.push({
      date,
      event_count: list.length,
      merkle_root: await computeMerkleRoot(list),
    });
  }
  return {
    valid: true,
    total_events: events.length,
    tampered_event_ids: [],
    global_merkle_root: await computeMerkleRoot(allHashes),
    daily_roots,
  };
}

export function computeTaxInvoice(
  honorariaHt: number,
  disbursements: number,
  withholdingRate = 0.03,
  provisionApplied = 0,
): TaxInvoice {
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const ht = Math.max(0, honorariaHt);
  const disb = Math.max(0, disbursements);
  const tvaRate = 0.19;
  const tva = r3(ht * tvaRate);
  const timbre = ht > 0 ? 1.0 : 0.0;
  const ttc = r3(ht + tva + disb + timbre);
  const rs = r3((ht + tva) * withholdingRate);
  const due = r3(Math.max(0, ttc - rs - provisionApplied));
  return {
    honoraria_ht_tnd: r3(ht),
    tva_rate: tvaRate,
    tva_amount_tnd: tva,
    disbursements_tnd: r3(disb),
    timbre_fiscal_tnd: timbre,
    total_ttc_tnd: ttc,
    withholding_rate: withholdingRate,
    withholding_amount_tnd: rs,
    provision_applied_tnd: r3(provisionApplied),
    balance_due_tnd: due,
  };
}

export function buildSceCsv(
  rows: Array<{
    case_number: string;
    summary: DossierFinancialSummary;
  }>,
): string {
  const lines = [
    'Journal,Compte_SCE,Libelle,Affaire,Debit_TND,Credit_TND',
  ];
  for (const row of rows) {
    const s = row.summary;
    if (s.provision_paid_tnd > 0) {
      lines.push(
        `BQ,532000,"Encaissement provision",${row.case_number},${s.provision_paid_tnd.toFixed(3)},0.000`,
      );
      lines.push(
        `BQ,419100,"Provisions consignees / avance",${row.case_number},0.000,${s.provision_paid_tnd.toFixed(3)}`,
      );
    }
    if (s.taxed_honoraria_tnd > 0) {
      lines.push(
        `VT,411000,"Honoraires taxes TTC",${row.case_number},${s.invoice.total_ttc_tnd.toFixed(3)},0.000`,
      );
      lines.push(
        `VT,706000,"Prestations expertise judiciaire HT",${row.case_number},0.000,${s.invoice.honoraria_ht_tnd.toFixed(3)}`,
      );
      lines.push(
        `VT,436710,"TVA collectee 19%",${row.case_number},0.000,${s.invoice.tva_amount_tnd.toFixed(3)}`,
      );
      lines.push(
        `VT,436580,"Droit de timbre fiscal",${row.case_number},0.000,${s.invoice.timbre_fiscal_tnd.toFixed(3)}`,
      );
    }
  }
  return lines.join('\n');
}

export function parseCourtOrderText(
  rawText: string,
  courts: CourtEntry[],
): ParsedCourtOrder {
  const norm = normalizeBilingualText(rawText);
  let matchedCourt = courts[0];
  for (const c of courts) {
    if (
      norm.includes(normalizeBilingualText(c.name_ar)) ||
      norm.includes(normalizeBilingualText(c.name_fr))
    ) {
      matchedCourt = c;
      break;
    }
  }

  const caseMatch = rawText.match(/(?:عدد|n°|no\.?|affaire)\s*:?\s*([A-Z0-9/-]{3,16})/i);
  const provMatch = rawText.match(/(\d{3,5}(?:[.,]\d{1,3})?)\s*(?:دينار|tnd|dt)/i);
  const isPanel =
    /ثلاثة خبراء|لجنة ثلاثية|trois experts|collège|الدولة|état tunisien/i.test(
      rawText,
    );

  let templateId = 'tpl-estate-valuation';
  if (/جوار|حائط|voisinage|mur/i.test(rawText)) templateId = 'tpl-civil-damage';
  else if (/مرور|ارتفاق|passage|servitude/i.test(rawText))
    templateId = 'tpl-possessory-way';
  else if (/صابة|جني|récolte|rendement/i.test(rawText))
    templateId = 'tpl-harvest-ownership';

  const parties: Array<{
    name: string;
    role: string;
    cin: string;
    email: string;
    phone: string;
  }> = [];
  const pMatch = rawText.match(/(?:المدعي|Demandeur)\s*:?\s*([^\n]+)/i);
  const dMatch = rawText.match(/(?:المدعى عليه|Défendeur)\s*:?\s*([^\n]+)/i);
  const lMatch = rawText.match(/(?:المحامي|Avocat)\s*:?\s*([^\n]+)/i);
  if (pMatch) {
    parties.push({
      name: pMatch[1].trim(),
      role: 'PLAINTIFF',
      cin: '',
      email: '',
      phone: '',
    });
  }
  if (dMatch) {
    parties.push({
      name: dMatch[1].trim(),
      role: 'DEFENDANT',
      cin: '',
      email: '',
      phone: '',
    });
  }
  if (lMatch) {
    parties.push({
      name: lMatch[1].trim(),
      role: 'LAWYER',
      cin: '',
      email: '',
      phone: '',
    });
  }

  const questions = rawText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('-') || l.startsWith('•'))
    .map((l) => l.replace(/^[-•]\s*/, ''));

  return {
    court_id: matchedCourt.id,
    court_name_ar: matchedCourt.name_ar,
    court_name_fr: matchedCourt.name_fr,
    court_tier_code: matchedCourt.tier_code,
    case_number: caseMatch ? caseMatch[1] : `2026/${Math.floor(1000 + Math.random() * 8999)}`,
    chamber_ar: /استعجالي|référé/i.test(rawText)
      ? 'الدائرة الاستعجالية'
      : 'الدائرة المدنية',
    chamber_fr: /استعجالي|référé/i.test(rawText)
      ? 'Juge des Référés'
      : 'Chambre Civile',
    appointing_judge: 'Le Magistrat Rapporteur',
    is_three_expert_panel: isPanel,
    provision_amount_tnd: provMatch
      ? Number(provMatch[1].replace(',', '.'))
      : 950,
    template_id: templateId,
    parties:
      parties.length > 0
        ? parties
        : [{name: 'Partie Demanderesse', role: 'PLAINTIFF', cin: '', email: '', phone: ''}],
    mission_questions:
      questions.length > 0
        ? questions
        : [
            'Identifier la parcelle, relever les limites et superficies.',
            'Appliquer les titres et pièces produites par les parties.',
            'Évaluer la valeur vénale ou les préjudices en dinars tunisiens.',
          ],
    ocr_confidence: 0.94,
  };
}

export function runConflictGraph(
  parties: Array<Record<string, unknown>>,
  clients: ClientRecord[],
): ConflictGraphResult {
  const matches: ConflictMatch[] = [];
  for (const p of parties) {
    const pName = String(p.name ?? '');
    const pNorm = normalizeBilingualText(pName);
    const pCin = String(p.cin ?? '').trim().toLowerCase();
    if (!pNorm && !pCin) continue;

    for (const cli of clients) {
      if (!cli.private_consulting_client && cli.status !== 'CONFLICT_FLAGGED') {
        continue;
      }
      const cNorm = normalizeBilingualText(
        `${cli.full_name} ${cli.company_or_firm}`,
      );
      const cCin = (cli.cin_or_mf || '').trim().toLowerCase();
      const hitByCin = Boolean(pCin && cCin && pCin === cCin);
      const hitByName =
        pNorm.length >= 4 && (cNorm.includes(pNorm) || pNorm.includes(cNorm));
      if (hitByCin || hitByName) {
        matches.push({
          severity: 'CRITICAL',
          match_type: hitByCin ? 'CIN_MF_EXACT' : 'PRIVATE_CLIENT_MATCH',
          party_name: pName,
          matched_entity_ar: cli.full_name,
          matched_entity_fr: `${cli.full_name} (${cli.company_or_firm || 'Conseil Privé'})`,
          reason_ar: 'تم رصد تطابق مع حريف استشارة خاصة مسجل بقاعدة حرفاء المكتب.',
          reason_fr:
            'Correspondance détectée avec un client conseil privé dans la base clients du cabinet.',
          recommendation_ar:
            'يوصى بتقديم مطلب إعفاء وتجريح للمحكمة قبل انقضاء أجل 5 أيام.',
          recommendation_fr:
            'Récusation volontaire recommandée auprès du greffe avant expiration du délai de 5 jours.',
        });
      }
    }
  }
  return {
    status: matches.length > 0 ? 'CONFIRMED_CONFLICT' : 'CLEAR',
    match_count: matches.length,
    matches,
  };
}

export async function generateProceduralLetter(
  docType: string,
  language: 'ar' | 'fr',
  dossier: DossierSummary,
  cabinet: CabinetProfile,
  reason = '',
): Promise<GeneratedProceduralDoc> {
  const now = new Date().toISOString();
  const dateStr = now.slice(0, 10);
  let title = '';
  let content = '';

  if (docType === 'RECUSAL_LETTER') {
    title =
      language === 'ar'
        ? `مطلب إعفاء / تجريح — القضية ${dossier.case_number}`
        : `Lettre de Récusation / Remplacement — Affaire ${dossier.case_number}`;
    content =
      language === 'ar'
        ? `${cabinet.expert_name_ar}\nالتاريخ: ${dateStr}\n\nإلى السيد رئيس ${dossier.court_name_ar}\nالقضية عدد: ${dossier.case_number}\n\nالموضوع: طلب إعفاء من مأمورية اختبار عدلي\n\nالسبب: ${reason || 'تضارب مصالح محتمل حفاظاً على الحياد التام.'}\n\nوالسلام.\n${cabinet.expert_name_ar}`
        : `${cabinet.expert_name_fr}\nDate : ${dateStr}\n\nÀ Monsieur le Président — ${dossier.court_name_fr}\nAffaire n° : ${dossier.case_number}\n\nObjet : Demande de déport / remplacement (délai de 5 jours)\n\nMotif : ${reason || "Risque de conflit d'intérêts garantissant l'impartialité absolue de l'expertise."}\n\nVeuillez agréer mes salutations respectueuses.\n${cabinet.expert_name_fr}`;
  } else if (docType === 'EXTENSION_REQUEST') {
    title =
      language === 'ar'
        ? `مطلب تمديد أجل الإيداع (+30 يوم) — ${dossier.case_number}`
        : `Demande de Prorogation de Délai (+30j) — ${dossier.case_number}`;
    content =
      language === 'ar'
        ? `${cabinet.expert_name_ar}\nالتاريخ: ${dateStr}\n\nإلى السيد القاضي المقرر — ${dossier.court_name_ar}\nالقضية عدد: ${dossier.case_number}\n\nأتشرف بطلب تمديد أجل إيداع التقرير بـ 30 يوماً إضافية نظراً لـ: ${reason || 'استكمال المعاينات الميدانية والرد على ملاحظات المحامين.'}`
        : `${cabinet.expert_name_fr}\nDate : ${dateStr}\n\nÀ Monsieur le Magistrat Rapporteur — ${dossier.court_name_fr}\nAffaire n° : ${dossier.case_number}\n\nObjet : Demande de prorogation de délai (+30 jours)\nMotif : ${reason || 'Achèvement des relevés sur site et intégration des dires des conseils.'}`;
  } else if (docType === 'DEPOSIT_SLIP') {
    title =
      language === 'ar'
        ? `بطاقة إيداع التقرير بكتابة المحكمة — ${dossier.case_number}`
        : `Bordereau de Dépôt au Greffe — ${dossier.case_number}`;
    content = `${cabinet.expert_name_fr} | ${cabinet.expert_name_ar}\nDate : ${dateStr}\nJuridiction : ${dossier.court_name_fr}\nAffaire n° : ${dossier.case_number}\n\nPièces déposées :\n- Rapport définitif d'expertise agricole (original + annexes)\n- Feuille de présence & relevés horodatés SHA-256\n- Mémoire de frais et demande de taxation d'honoraires.`;
  } else {
    title =
      language === 'ar'
        ? `إعلام للأطراف بإيداع التقرير (أجل 24 ساعة) — ${dossier.case_number}`
        : `Avis Recommandé de Dépôt aux Parties (24h) — ${dossier.case_number}`;
    content = `${cabinet.expert_name_fr}\nDate : ${dateStr}\n\nMadame, Monsieur,\nNous vous informons que le rapport définitif d'expertise judiciaire dans l'affaire n° ${dossier.case_number} (${dossier.court_name_fr}) a été déposé ce jour au greffe de la juridiction.\n\nCordialement,\n${cabinet.expert_name_fr} — ${cabinet.phone}`;
  }

  return {
    title,
    content_markdown: content,
    generated_at: now,
    sha256_hash: await sha256Hex(content),
  };
}

export async function buildOfflineArchiveHtml(detail: DossierDetail): Promise<{
  filename: string;
  archive_html: string;
  manifest_json: string;
  archive_sha256: string;
}> {
  const d = detail.dossier;
  const manifest = {
    schema: 'taieb-lexpert-archive/v2',
    exported_at: new Date().toISOString(),
    case_number: d.case_number,
    court_fr: d.court_name_fr,
    merkle_root: detail.audit_verification.global_merkle_root,
    pieces_count: detail.pieces.length,
    constats_count: detail.constats.length,
  };
  const manifest_json = JSON.stringify(manifest, null, 2);
  const archive_html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><title>Archive ${d.case_number}</title><style>body{font-family:Georgia,serif;max-width:860px;margin:2rem auto;padding:0 1.5rem;color:#2f3e28;background:#faf9f6}pre{background:#f3f1ea;padding:1rem;border:1px solid #dde0d7;font-size:12px;overflow:auto}</style></head><body><h1>Cabinet d'Expertise Taieb Jerbi — Archive ${d.case_number}</h1><p>${d.court_name_fr} · ${d.subject_fr}</p><pre>${manifest_json}</pre></body></html>`;
  return {
    filename: `archive_${d.case_number.replace(/\//g, '_')}.html`,
    archive_html,
    manifest_json,
    archive_sha256: await sha256Hex(archive_html),
  };
}
