import {
  Calculator,
  CheckCircle2,
  FileCheck,
  Plus,
  Printer,
  Save,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../../api/supabase_api';
import {
  DossierDetail,
  ReportDraft,
  ValuationRow,
} from '../../api/types';
import {HashChip} from '../../components/StatusBadges';
import {TaiebSeal} from '../../components/TaiebSeal';
import {formatDateTime, formatTnd, useAppContext} from '../../lib/i18n';

interface Props {
  detail: DossierDetail;
  onUpdated: (next: DossierDetail) => void;
}

/** Bilingual Mixed-Direction Report Builder with 4 Authentic Tunisian Templates, Valuation/Share/Harvest Calculators & TunTrust/Panel Signing. */
export function ReportBuilderTab({detail, onUpdated}: Props) {
  const {lang, role, bootstrap, t} = useAppContext();
  const [draft, setDraft] = react.useState<ReportDraft>(() => ({
    template_id: detail.report_draft.template_id || detail.dossier.template_id,
    sections: detail.report_draft.sections || [],
    valuation_rows: detail.report_draft.valuation_rows || [],
    share_rows: detail.report_draft.share_rows || [],
    harvest_calc: detail.report_draft.harvest_calc ?? null,
    boundaries: detail.report_draft.boundaries || {},
  }));
  const [showPrintPreview, setShowPrintPreview] = react.useState(false);
  const [saving, setSaving] = react.useState(false);
  const [message, setMessage] = react.useState('');
  const [errorMsg, setErrorMsg] = react.useState('');

  // Signature panel form
  const [signerName, setSignerName] = react.useState(
    role === 'CO_EXPERT'
      ? 'الأستاذ رضا الماجري (خبير مشارك 3)'
      : detail.cabinet.expert_name_fr,
  );
  const [sigMode, setSigMode] = react.useState(
    role === 'CO_EXPERT' ? 'JOINT_APPROVAL' : 'TUNTRUST_QES',
  );
  const [opinionNote, setOpinionNote] = react.useState('');

  const canEdit =
    role === 'PRINCIPAL_EXPERT' ||
    role === 'CO_EXPERT' ||
    role === 'TECHNICAL_ASSISTANT';
  const canSign = role === 'PRINCIPAL_EXPERT' || role === 'CO_EXPERT';

  const valuationTotal = draft.valuation_rows.reduce(
    (acc, r) => acc + (Number(r.qty) || 0) * (Number(r.unit_price_tnd) || 0),
    0,
  );

  // Harvest Cost Formula (from Template C File: 30% good/normal vs 40% weak yield)
  const hc = draft.harvest_calc;
  const yieldPerTree =
    hc && hc.tree_count > 0 ? hc.total_kg / hc.tree_count : 0;
  const harvestRate =
    hc && yieldPerTree < (hc.normal_yield_threshold_kg || 45) ? 0.4 : 0.3;
  const harvestCostTnd = hc ? hc.gross_value_tnd * harvestRate : 0;
  const harvestNetTnd = hc ? hc.gross_value_tnd - harvestCostTnd : 0;

  const handleLoadTemplate = (tplId: string) => {
    const tpl = bootstrap?.templates.find((x) => x.id === tplId);
    if (!tpl) return;
    setDraft({
      ...draft,
      template_id: tpl.id,
      sections: tpl.sections.map((s) => ({...s})),
    });
    setMessage(
      t(
        `تم تحميل هيكل النموذج القضائي: ${tpl.title_ar}`,
        `Modèle judiciaire chargé : ${tpl.title_fr}`,
      ),
    );
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    setErrorMsg('');
    setMessage('');
    try {
      const next = await getApiClientService().saveReportDraft(
        detail.dossier.id,
        role,
        draft,
      );
      onUpdated(next);
      setMessage(
        t(
          'تم حفظ التقرير الثنائي اللغة وجداول التقويم بنجاح.',
          'Projet de rapport bilingue et tableaux sauvegardés.',
        ),
      );
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleSign = async (e: react.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    try {
      const res = await getApiClientService().signReport({
        dossierId: detail.dossier.id,
        role,
        signerName,
        signatureMode: sigMode,
        opinionNote,
      });
      onUpdated(res.detail);
      setOpinionNote('');
      setMessage(
        t(
          `تم الإمضاء الإلكتروني الموثّق (${sigMode}) — البصمة: ${res.signatureHash.slice(0, 14)}…`,
          `Rapport signé (${sigMode}) — Empreinte : ${res.signatureHash.slice(0, 14)}…`,
        ),
      );
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSaving(false);
    }
  };

  const addValuationRow = () => {
    const row: ValuationRow = {
      label_ar: 'أصل زيتون بالغ الإطعام',
      label_fr: 'Olivier adulte productif',
      qty: 10,
      unit: 'أصل',
      unit_price_tnd: 1000,
    };
    setDraft({...draft, valuation_rows: [...draft.valuation_rows, row]});
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print paper-sheet flex flex-wrap items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-elevated p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-on-surface-variant">
            {t('القالب التونسي:', 'Modèle tunisien :')}
          </span>
          <select
            disabled={!canEdit}
            value={draft.template_id}
            onChange={(e) => {
              handleLoadTemplate(e.target.value);
            }}
            className="rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-medium">
            {(bootstrap?.templates ?? []).map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {lang === 'ar' ? tpl.title_ar : tpl.title_fr}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowPrintPreview(!showPrintPreview);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary">
            <FileCheck className="h-3.5 w-3.5" />
            {showPrintPreview
              ? t('العودة للتحرير', 'Retour Éditeur')
              : t('معاينة الطباعة / PDF القضائي', 'Aperçu PDF Judiciaire')}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowPrintPreview(true);
              setTimeout(() => {
                window.print();
              }, 120);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary">
            <Printer className="h-3.5 w-3.5" />
            {t('طباعة / PDF', 'Imprimer / PDF')}
          </button>
          {canEdit && (
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                void handleSaveDraft();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-50">
              <Save className="h-3.5 w-3.5" />
              {saving ? t('جاري الحفظ...', 'Sauvegarde…') : t('حفظ التقرير', 'Enregistrer')}
            </button>
          )}
        </div>
      </div>

      {message && (
        <div className="no-print rounded-lg border border-success/30 bg-success-container p-3 text-xs text-on-success-container">
          {message}
        </div>
      )}
      {errorMsg && (
        <div className="no-print rounded-lg border border-danger/30 bg-danger-container p-3 text-xs text-on-danger-container">
          {errorMsg}
        </div>
      )}

      {showPrintPreview ? (
        /* Official Tunisian Court Report Paper Preview — authentic white A4 paper even in Terre Nocturne */
        <article className="print-report-sheet taieb-a4-sheet mx-auto max-w-4xl space-y-6 p-8 sm:p-10">
          <header className="space-y-4 border-b border-outline pb-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <TaiebSeal size={60} />
                <span className="h-12 w-px bg-outline" aria-hidden="true" />
                <div>
                  <div className="taieb-wordmark-ar text-lg text-on-surface">
                    مكتب الخبرة الطيب الجربي
                  </div>
                  <div className="taieb-wordmark-fr text-xs text-on-surface-variant">
                    CABINET D&apos;EXPERTISE TAIEB JERBI · AGRICULTURE
                  </div>
                  <div className="mt-0.5 text-[11px] text-on-surface-variant">
                    JORT N° 29 (12/03/2025) · Tableau B
                  </div>
                </div>
              </div>
              <div className="text-end text-xs text-on-surface-variant">
                <div className="font-semibold text-on-surface">
                  الجمهورية التونسية — وزارة العدل
                </div>
                <div dir="ltr">République Tunisienne — Ministère de la Justice</div>
              </div>
            </div>

            <div className="border-t border-outline-variant pt-4 text-center">
              <h2 className="font-judicial-serif text-2xl font-bold text-on-surface">
                {detail.dossier.court_name_ar}
              </h2>
              <div className="mt-1 text-sm font-semibold text-on-surface">
                {detail.dossier.chamber_ar} — القضية عدد{' '}
                <bdi dir="ltr" className="font-code">{detail.dossier.case_number}</bdi>
              </div>
              <div dir="ltr" className="mt-1 text-xs text-on-surface-variant">
                {detail.dossier.court_name_fr} • {detail.dossier.chamber_fr} • Affaire n°{' '}
                {detail.dossier.case_number}
              </div>
            </div>
          </header>

          {draft.sections.map((sec) => (
            <section key={sec.key} className="space-y-2 border-b border-outline-variant pb-4">
              <h3 className="font-judicial-serif text-lg font-bold text-primary">
                {sec.title_ar}
                <span dir="ltr" className="ms-2 font-sans text-xs font-normal text-on-surface-variant">
                  ({sec.title_fr})
                </span>
              </h3>
              <p dir="rtl" className="whitespace-pre-line text-sm leading-relaxed text-on-surface">
                {sec.content_ar}
              </p>
              {sec.content_fr && (
                <p dir="ltr" className="whitespace-pre-line rounded bg-surface-subtle p-3 text-xs leading-relaxed text-on-surface-variant">
                  {sec.content_fr}
                </p>
              )}
            </section>
          ))}

          {draft.valuation_rows.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-judicial-serif text-lg font-bold text-primary">
                تقدير قيمة محل النزاع / Évaluation Détaillée
              </h3>
              <table className="w-full border-collapse border border-outline text-xs">
                <thead className="bg-surface-container">
                  <tr>
                    <th className="border border-outline p-2 text-start">البيان والنوع / Désignation</th>
                    <th className="border border-outline p-2 text-end">الكمية / Qté</th>
                    <th className="border border-outline p-2 text-end">السعر الفردي / P.U.</th>
                    <th className="border border-outline p-2 text-end">المجموع / Total (TND)</th>
                  </tr>
                </thead>
                <tbody>
                  {draft.valuation_rows.map((r, i) => (
                    <tr key={i}>
                      <td className="border border-outline p-2">
                        {r.label_ar} — <span dir="ltr" className="text-on-surface-variant">{r.label_fr}</span>
                      </td>
                      <td className="bidi-ltr border border-outline p-2 text-end font-code">
                        {r.qty} {r.unit}
                      </td>
                      <td className="bidi-ltr border border-outline p-2 text-end font-code">
                        {formatTnd(r.unit_price_tnd, lang)}
                      </td>
                      <td className="bidi-ltr border border-outline p-2 text-end font-code font-semibold">
                        {formatTnd(r.qty * r.unit_price_tnd, lang)}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-primary-container font-bold">
                    <td colSpan={3} className="border border-outline p-2 text-start">
                      القيمة الجملية لمحل النزاع / Valeur Totale Estimée
                    </td>
                    <td className="bidi-ltr border border-outline p-2 text-end font-code">
                      {formatTnd(valuationTotal, lang)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </section>
          )}

          {detail.dires.length > 0 && (
            <section className="space-y-2">
              <h3 className="font-judicial-serif text-lg font-bold text-primary">
                الردّ على ملاحظات الأطراف والمحامين (Réponse aux dires)
              </h3>
              {detail.dires.map((dr, idx) => (
                <div key={dr.id} className="rounded border border-outline-variant p-3 text-xs">
                  <div className="font-bold">
                    {idx + 1}. {dr.submitted_by_name}
                  </div>
                  <p dir="auto" className="mt-1 text-on-surface-variant">
                    <strong>الملاحظة:</strong> {dr.observation_ar}
                  </p>
                  <p dir="auto" className="mt-1 text-on-surface">
                    <strong>ردّ الخبير:</strong> {dr.response_ar || 'قيد التحرير'}
                  </p>
                </div>
              ))}
            </section>
          )}

          <footer className="border-t border-outline pt-4 text-xs text-on-surface-variant">
            <div className="font-bold text-on-surface">
              {detail.cabinet.expert_name_ar} | {detail.cabinet.expert_name_fr}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{detail.cabinet.address_ar}</span>
              <bdi dir="ltr" className="font-code">{detail.cabinet.phone}</bdi>
              <bdi dir="ltr" className="font-code">taieb.jerbi@taieb-lexpert.com</bdi>
              <bdi dir="ltr" className="font-code">MF: {detail.cabinet.matricule_fiscal}</bdi>
            </div>
            {detail.panel_signatures.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {detail.panel_signatures.map((sg) => (
                  <span
                    key={sg.id}
                    className="rounded border border-success/40 bg-success-container/60 px-2 py-1 text-[11px] font-medium text-on-success-container">
                    ✓ {sg.signer_name} ({sg.signature_mode})
                  </span>
                ))}
              </div>
            )}
          </footer>
        </article>
      ) : (
        /* Interactive Bilingual Editor + Calculators + TunTrust Signing */
        <div className="space-y-6">
          {/* Mixed-Direction Report Sections */}
          <div className="space-y-4">
            {draft.sections.map((sec, idx) => (
              <div
                key={sec.key}
                className="paper-sheet space-y-3 rounded-xl border border-outline-variant bg-surface-elevated p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-primary">
                    {idx + 1}. {lang === 'ar' ? sec.title_ar : sec.title_fr}
                  </div>
                  <span className="rounded bg-surface-container px-2 py-0.5 text-[10px] font-semibold uppercase text-on-surface-variant">
                    BiDi: {sec.direction}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-on-surface-variant">
                      النص العربي الرسمي (RTL)
                    </label>
                    <textarea
                      dir="rtl"
                      rows={4}
                      disabled={!canEdit}
                      value={sec.content_ar}
                      onChange={(e) => {
                        const nextSecs = [...draft.sections];
                        nextSecs[idx] = {...sec, content_ar: e.target.value};
                        setDraft({...draft, sections: nextSecs});
                      }}
                      className="w-full rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs leading-relaxed disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-on-surface-variant">
                      Annexe / Synthèse Technique en Français (LTR)
                    </label>
                    <textarea
                      dir="ltr"
                      rows={4}
                      disabled={!canEdit}
                      value={sec.content_fr}
                      onChange={(e) => {
                        const nextSecs = [...draft.sections];
                        nextSecs[idx] = {...sec, content_fr: e.target.value};
                        setDraft({...draft, sections: nextSecs});
                      }}
                      className="w-full rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs leading-relaxed disabled:opacity-60"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Tunisian Valuation, Share Distribution & Harvest Cost Calculators */}
          <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
                <Calculator className="h-4 w-4 text-secondary" />
                {t(
                  'حاسبات التقويم التونسية (الأرض وأصول الزيتون، توزيع المنابات، ومصاريف الجني 30%/40%)',
                  'Calculateurs Judiciaires Tunisiens (Évaluation, Quotes-Parts & Frais de Récolte 30%/40%)',
                )}
              </h3>
              {canEdit && (
                <button
                  type="button"
                  onClick={addValuationRow}
                  className="inline-flex items-center gap-1 rounded border border-outline-variant px-2.5 py-1 text-xs font-medium hover:border-primary">
                  <Plus className="h-3.5 w-3.5" />
                  {t('إضافة بند تقييم', 'Ajouter ligne')}
                </button>
              )}
            </div>

            {draft.valuation_rows.length > 0 && (
              <div className="space-y-2">
                {draft.valuation_rows.map((r, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-1 gap-2 rounded-lg border border-outline-variant bg-surface-subtle p-2.5 sm:grid-cols-12">
                    <input
                      dir="rtl"
                      disabled={!canEdit}
                      value={r.label_ar}
                      onChange={(e) => {
                        const rows = [...draft.valuation_rows];
                        rows[i] = {...r, label_ar: e.target.value};
                        setDraft({...draft, valuation_rows: rows});
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 text-xs sm:col-span-4"
                    />
                    <input
                      dir="ltr"
                      disabled={!canEdit}
                      value={r.label_fr}
                      onChange={(e) => {
                        const rows = [...draft.valuation_rows];
                        rows[i] = {...r, label_fr: e.target.value};
                        setDraft({...draft, valuation_rows: rows});
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 text-xs sm:col-span-3"
                    />
                    <input
                      dir="ltr"
                      type="number"
                      disabled={!canEdit}
                      value={r.qty}
                      onChange={(e) => {
                        const rows = [...draft.valuation_rows];
                        rows[i] = {...r, qty: Number(e.target.value) || 0};
                        setDraft({...draft, valuation_rows: rows});
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 font-code text-xs sm:col-span-1"
                    />
                    <input
                      dir="ltr"
                      type="number"
                      step="0.001"
                      disabled={!canEdit}
                      value={r.unit_price_tnd}
                      onChange={(e) => {
                        const rows = [...draft.valuation_rows];
                        rows[i] = {
                          ...r,
                          unit_price_tnd: Number(e.target.value) || 0,
                        };
                        setDraft({...draft, valuation_rows: rows});
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 font-code text-xs sm:col-span-2"
                    />
                    <div className="bidi-ltr flex items-center justify-between font-code text-xs font-semibold text-primary sm:col-span-2">
                      <span>{formatTnd(r.qty * r.unit_price_tnd, lang)}</span>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setDraft({
                              ...draft,
                              valuation_rows: draft.valuation_rows.filter(
                                (_, idx) => idx !== i,
                              ),
                            });
                          }}
                          className="text-on-surface-variant hover:text-danger">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                <div className="flex items-center justify-between rounded-lg bg-primary-container px-4 py-2.5 text-sm font-bold text-on-primary-container">
                  <span>{t('القيمة الجملية لمحل النزاع', 'Valeur Totale Estimée')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(valuationTotal, lang)}</span>
                </div>
              </div>
            )}

            {/* Legal Share Distribution (توزيع المنابات نقدا) */}
            {draft.share_rows.length > 0 && valuationTotal > 0 && (
              <div className="space-y-2 border-t border-outline-variant pt-3">
                <div className="text-xs font-bold text-primary">
                  {t('توزيع المنابات الشرعية نقدا', 'Répartition des Quotes-Parts Légales en Numéraire')}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {draft.share_rows.map((sh, i) => {
                    const shareVal =
                      sh.denominator > 0
                        ? (valuationTotal * sh.numerator) / sh.denominator
                        : 0;
                    return (
                      <div
                        key={i}
                        className="flex items-center justify-between rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs">
                        <div>
                          <div className="font-semibold text-on-surface">
                            {lang === 'ar' ? sh.party_ar : sh.party_fr}
                          </div>
                          <div className="text-on-surface-variant">
                            {sh.numerator}/{sh.denominator}
                          </div>
                        </div>
                        <span className="bidi-ltr font-code text-sm font-bold text-secondary">
                          {formatTnd(shareVal, lang)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Harvest Cost Calculator (30% vs 40%) */}
            {hc && (
              <div className="space-y-3 border-t border-outline-variant pt-3">
                <div className="text-xs font-bold text-primary">
                  {t(
                    'حاسبة مصاريف الجني (30% إنتاج عادي / 40% إنتاج ضعيف) والإنتاج الصافي',
                    'Calculateur Frais de Récolte (30 % normal / 40 % faible) & Produit Net',
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs">
                    <div className="text-on-surface-variant">{t('معدل الإنتاج / أصل', 'Rendement / pied')}</div>
                    <div className="bidi-ltr mt-1 font-code font-bold">
                      {yieldPerTree.toFixed(1)} kg
                    </div>
                  </div>
                  <div className="rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs">
                    <div className="text-on-surface-variant">{t('نسبة مصاريف الجني', 'Taux frais cueillette')}</div>
                    <div className="bidi-ltr mt-1 font-code font-bold text-warning">
                      {Math.round(harvestRate * 100)}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs">
                    <div className="text-on-surface-variant">{t('مصاريف الجني', 'Frais de récolte')}</div>
                    <div className="bidi-ltr mt-1 font-code font-bold">
                      {formatTnd(harvestCostTnd, lang)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-secondary/35 bg-secondary-container p-3 text-xs">
                    <div className="text-on-secondary-container">{t('قيمة الإنتاج الصافي', 'Production Nette')}</div>
                    <div className="bidi-ltr mt-1 font-code font-bold text-on-secondary-container">
                      {formatTnd(harvestNetTnd, lang)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3-Expert Panel Co-Signatures & TunTrust (ANCE) Qualified e-Signature */}
          <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
                <ShieldCheck className="h-4 w-4 text-success" />
                {t(
                  'الإمضاء الإلكتروني الموثّق (TunTrust ANCE) وإمضاءات اللجنة الثلاثية',
                  'Signature Électronique Qualifiée (TunTrust ANCE) & Co-Signatures Collégiales',
                )}
              </h3>
              <span className="bidi-ltr font-code text-xs text-on-surface-variant">
                Cert: {detail.cabinet.tuntrust_cert_id}
              </span>
            </div>

            {detail.dossier.is_three_expert_panel && (
              <div className="rounded-lg border border-primary/25 bg-primary-container/50 p-3 text-xs text-on-primary-container">
                {t(
                  `لجنة ثلاثية إلزامية (الفصل 101): تم جمع ${detail.panel_signatures.length} من أصل 3 إمضاءات مطلوبة قبل الإيداع بكتابة المحكمة.`,
                  `Collège de 3 experts (Art. 101) : ${detail.panel_signatures.length} / 3 signatures recueillies avant dépôt au greffe.`,
                )}
              </div>
            )}

            <div className="space-y-2">
              {detail.panel_signatures.map((sg) => (
                <div
                  key={sg.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-success/30 bg-success-container/40 p-3 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold text-on-surface">
                      <CheckCircle2 className="h-4 w-4 text-success" />
                      <span>{sg.signer_name}</span>
                      <span className="rounded bg-surface-elevated px-1.5 py-0.5 text-[10px]">
                        {sg.signature_mode}
                      </span>
                    </div>
                    {sg.opinion_note && (
                      <div className="text-on-surface-variant">{sg.opinion_note}</div>
                    )}
                    <div className="text-[10px] text-on-surface-variant">
                      {formatDateTime(sg.signed_at, lang)}
                    </div>
                  </div>
                  <HashChip hash={sg.signature_hash} label="QES" />
                </div>
              ))}
            </div>

            {canSign && (
              <form
                onSubmit={handleSign}
                className="grid grid-cols-1 gap-3 border-t border-outline-variant pt-4 sm:grid-cols-4">
                <input
                  dir="auto"
                  required
                  value={signerName}
                  onChange={(e) => {
                    setSignerName(e.target.value);
                  }}
                  placeholder={t('اسم الخبير الممضي', 'Nom du signataire')}
                  className="rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-xs"
                />
                <select
                  value={sigMode}
                  onChange={(e) => {
                    setSigMode(e.target.value);
                  }}
                  className="rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-xs">
                  <option value="TUNTRUST_QES">TunTrust QES (ANCE)</option>
                  <option value="JOINT_APPROVAL">{t('إمضاء مشترك (موافق)', 'Co-signature (Accord)')}</option>
                  <option value="DISSENTING_OPINION">{t('رأي مخالف (تحفظ)', 'Opinion dissidente')}</option>
                </select>
                <input
                  dir="auto"
                  value={opinionNote}
                  onChange={(e) => {
                    setOpinionNote(e.target.value);
                  }}
                  placeholder={t('ملاحظة الإمضاء أو الرأي المخالف...', 'Note ou avis dissident…')}
                  className="rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-secondary px-4 py-2 text-xs font-semibold text-on-secondary hover:opacity-95 disabled:opacity-50">
                  {t('إمضاء وختم التقرير', 'Signer & Sceller')}
                </button>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
