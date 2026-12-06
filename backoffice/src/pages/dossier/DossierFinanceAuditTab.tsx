import {
  Archive,
  Camera,
  Lock,
  Receipt,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../../api/supabase_api';
import {DossierDetail} from '../../api/types';
import {HashChip} from '../../components/StatusBadges';
import {formatDateTime, formatTnd, useAppContext} from '../../lib/i18n';

interface Props {
  detail: DossierDetail;
  mode: 'field' | 'finance_audit';
  onUpdated: (next: DossierDetail) => void;
}

/** Displays Field Evidence/Attendance OR Dossier Finance/Taxation & Immutable Audit + Offline Archive Export. */
export function DossierFinanceAuditTab({detail, mode, onUpdated}: Props) {
  const {lang, role, refreshBootstrap, t} = useAppContext();
  const [entryType, setEntryType] = react.useState('PROVISION_CABINET_PAID');
  const [amount, setAmount] = react.useState('650');
  const [descAr, setDescAr] = react.useState('قبض التسبقة أو مصاريف تنقل');
  const [refCode, setRefCode] = react.useState('REC-2026-101');

  const [reqHon, setReqHon] = react.useState(
    String(detail.financial_summary?.requested_honoraria_tnd || 1400),
  );
  const [taxedHon, setTaxedHon] = react.useState(
    String(detail.financial_summary?.taxed_honoraria_tnd || 1250),
  );
  const disbTnd = String(detail.financial_summary?.disbursements_tnd || 120);
  const [withholdingRate, setWithholdingRate] = react.useState('0.03');
  const [orderRef, setOrderRef] = react.useState('ORD-TAX-2026-0210');

  const [notice, setNotice] = react.useState('');
  const [errorMsg, setErrorMsg] = react.useState('');

  if (mode === 'field') {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <h3 className="flex items-center gap-2 text-lg text-on-surface">
            <span className="taieb-numeral text-xs font-medium">01</span>
            <Camera className="h-4 w-4 text-accent" />
            {t(
              `أدلة المعاينة الميدانية الموثّقة (${detail.constats.length})`,
              `Preuves de Constat Terrain Vérifiées (${detail.constats.length})`,
            )}
          </h3>
          {detail.constats.length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              {t(
                'لم تُزامن أدلة ميدانية بعد. استخدم صفحة «المعاينة الميدانية (أوفلاين)» لإضافة صور ومقاسات.',
                'Aucune preuve terrain synchronisée. Utilisez le Compagnon Terrain (Hors-Ligne) pour capturer des constats.',
              )}
            </p>
          ) : (
            <div className="space-y-3">
              {detail.constats.map((c) => (
                <div
                  key={c.id}
                  className="space-y-2 rounded-lg border border-outline-variant bg-surface-subtle p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-on-surface">
                      {lang === 'ar' ? c.caption_ar : c.caption_fr}
                    </span>
                    <span className="rounded bg-primary-container px-1.5 py-0.5 text-[10px] font-medium text-on-primary-container">
                      {c.evidence_type}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-on-surface-variant">
                    <span className="bidi-ltr font-code">{c.gps_dms || c.gps_decimal}</span>
                    {c.measurement_value ? (
                      <span className="font-semibold text-secondary">
                        {c.measurement_label}: {c.measurement_value}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] text-on-surface-variant">
                      {formatDateTime(c.captured_at, lang)}
                      {c.captured_offline ? ' • Offline Sync' : ''}
                    </span>
                    <HashChip hash={c.sha256_hash} label="SHA-256" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <h3 className="flex items-center gap-2 text-lg text-on-surface">
            <span className="taieb-numeral text-xs font-medium">02</span>
            <UserCheck className="h-4 w-4 text-accent" />
            {t(
              `بطاقة الحضور الميداني (${detail.attendance.length})`,
              `Feuille de Présence sur Site (${detail.attendance.length})`,
            )}
          </h3>
          {detail.attendance.length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              {t('لا توجد سجلات حضور مسجلة بعد.', 'Aucune feuille de présence enregistrée.')}
            </p>
          ) : (
            <div className="space-y-3">
              {detail.attendance.map((a) => (
                <div
                  key={a.id}
                  className="space-y-1.5 rounded-lg border border-outline-variant bg-surface-subtle p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-on-surface">
                      {a.attendee_name} ({a.attendee_role})
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                        a.signed
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}>
                      {a.signed
                        ? t('أمضى على الحضور', 'Signé')
                        : t('رفض الإمضاء (مدوّن)', 'Refus consigné')}
                    </span>
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    CIN: <span className="bidi-ltr font-code">{a.cin_number}</span> • {a.profession}
                  </div>
                  {a.refusal_note && (
                    <div className="rounded bg-warning-container/60 p-2 text-[11px] text-on-warning-container">
                      {a.refusal_note}
                    </div>
                  )}
                  {a.signature_data_uri && (
                    <img
                      src={a.signature_data_uri}
                      alt={a.attendee_name}
                      className="mt-1 h-16 rounded border border-outline-variant bg-surface-elevated p-1"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  const handleAddFinancialEntry = async (e: react.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    try {
      const next = await getApiClientService().upsertFinancialEntry(
        detail.dossier.id,
        role,
        {
          entry_type: entryType,
          amount_tnd: Number(amount) || 0,
          description_ar: descAr,
          description_fr: descAr,
          receipt_ref: refCode,
        },
      );
      onUpdated(next);
      await refreshBootstrap();
      setNotice(
        t('تم تسجيل العملية المالية وتحديث حالة التسبقة.', 'Écriture enregistrée et statut provision mis à jour.'),
      );
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleRecordTaxation = async (e: react.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    try {
      const next = await getApiClientService().recordTaxationOrder({
        dossierId: detail.dossier.id,
        role,
        requestedHonorariaTnd: Number(reqHon) || 0,
        taxedHonorariaTnd: Number(taxedHon) || 0,
        disbursementsTnd: Number(disbTnd) || 0,
        withholdingTaxRate: Number(withholdingRate) || 0.03,
        orderReference: orderRef,
        orderDate: new Date().toISOString().slice(0, 10),
      });
      onUpdated(next);
      await refreshBootstrap();
      setNotice(
        t('تم تسجيل قرار التسعير وحساب الفاتورة الجبائية (TVA 19%).', 'Ordonnance de taxation enregistrée et facture TVA 19 % calculée.'),
      );
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleExportArchive = async () => {
    const res = await getApiClientService().exportDossierArchive(
      detail.dossier.id,
      role,
    );
    const blob = new Blob([res.archive_html], {
      type: 'text/html;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = res.filename;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(
      t(
        `تم تصدير الأرشيف المستقل للملف (${res.filename}) — SHA-256: ${res.archive_sha256.slice(0, 14)}…`,
        `Archive hors-ligne générée (${res.filename}) — SHA-256 : ${res.archive_sha256.slice(0, 14)}…`,
      ),
    );
  };

  const inv = detail.financial_summary?.invoice;

  return (
    <div className="space-y-6">
      {notice && (
        <div className="rounded-lg border border-success/30 bg-success-container p-3 text-xs text-on-success-container">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-danger/30 bg-danger-container p-3 text-xs text-on-danger-container">
          {errorMsg}
        </div>
      )}

      {/* Financial Ledger Section (RBAC gated) */}
      {!detail.financial_access_allowed ? (
        <div className="paper-sheet flex items-center gap-3 rounded-xl border border-danger/30 bg-surface-elevated p-5 text-xs text-on-surface-variant">
          <Lock className="h-5 w-5 text-danger" />
          <span>
            {t(
              'المعطيات المالية والفواتير الجبائية لهذا الملف محجوبة وفق قيود صلاحيات الدور الحالي (SAD §2).',
              'Les données financières et fiscales de ce dossier sont masquées selon les restrictions RBAC de votre rôle (SAD §2).',
            )}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Provision & Disbursement Recording */}
          <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
              <Receipt className="h-4 w-4 text-secondary" />
              {t('سجل التسبقات والمصاريف المسترجعة', 'Provisions & Débours Récupérables')}
            </h3>
            <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-subtle">
              {detail.financial_entries.map((fe) => (
                <div
                  key={fe.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div>
                    <div className="font-semibold text-on-surface">
                      {lang === 'ar' ? fe.description_ar : fe.description_fr}
                    </div>
                    <div className="text-[10px] text-on-surface-variant">
                      {fe.entry_type} • {fe.receipt_ref}
                    </div>
                  </div>
                  <span className="bidi-ltr font-code font-bold text-primary">
                    {formatTnd(fe.amount_tnd, lang)}
                  </span>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddFinancialEntry} className="space-y-2 border-t border-outline-variant pt-3">
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={entryType}
                  onChange={(e) => {
                    setEntryType(e.target.value);
                  }}
                  className="rounded border border-outline-variant bg-surface-subtle px-2 py-1.5 text-xs">
                  <option value="PROVISION_CABINET_PAID">{t('قبض تسبقة بالمكتب', 'Provision encaissée cabinet')}</option>
                  <option value="PROVISION_REGISTRY_PAID">{t('تأمين تسبقة بالمحكمة', 'Provision consignée greffe')}</option>
                  <option value="DISBURSEMENT">{t('مصروف مسترجع (تنقل/بريد)', 'Débours (déplacement/poste)')}</option>
                </select>
                <input
                  dir="ltr"
                  type="number"
                  step="0.001"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                  }}
                  className="rounded border border-outline-variant bg-surface-subtle px-2 py-1.5 font-code text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  dir="rtl"
                  value={descAr}
                  onChange={(e) => {
                    setDescAr(e.target.value);
                  }}
                  className="rounded border border-outline-variant bg-surface-subtle px-2 py-1.5 text-xs"
                />
                <input
                  dir="ltr"
                  value={refCode}
                  onChange={(e) => {
                    setRefCode(e.target.value);
                  }}
                  placeholder="Ref..."
                  className="rounded border border-outline-variant bg-surface-subtle px-2 py-1.5 font-code text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover">
                {t('إضافة قيد مالي', 'Enregistrer écriture')}
              </button>
            </form>
          </section>

          {/* Ordonnance de Taxation & Tunisian Tax Invoice */}
          <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
            <h3 className="text-sm font-bold text-primary">
              {t('قرار التسعير (Ordonnance de Taxation) والفاتورة الجبائية', 'Ordonnance de Taxation & Facture Fiscale Tunisienne')}
            </h3>

            {inv && (
              <div className="space-y-1.5 rounded-lg border border-outline-variant bg-surface-subtle p-3.5 text-xs">
                <div className="flex justify-between">
                  <span>{t('الأتعاب الصافية (HT)', 'Honoraires HT')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(inv.honoraria_ht_tnd, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('الأداء على القيمة المضافة (TVA 19%)', 'TVA (19 %)')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(inv.tva_amount_tnd, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('المصاريف المسترجعة', 'Débours remboursables')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(inv.disbursements_tnd, lang)}</span>
                </div>
                <div className="flex justify-between">
                  <span>{t('الطابع الجبائي (Timbre Fiscal)', 'Droit de Timbre Fiscal')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(inv.timbre_fiscal_tnd, lang)}</span>
                </div>
                <div className="flex justify-between border-t border-outline-variant pt-1.5 font-bold">
                  <span>{t('المجموع باعتبار الأداءات (TTC)', 'Total TTC')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(inv.total_ttc_tnd, lang)}</span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>
                    {t(
                      `الخصم من المورد (${Math.round(inv.withholding_rate * 100)}%)`,
                      `Retenue à la source (${Math.round(inv.withholding_rate * 100)} %)`,
                    )}
                  </span>
                  <span className="bidi-ltr font-code">-{formatTnd(inv.withholding_amount_tnd, lang)}</span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>{t('تطرح التسبقة المقبوضة', 'Déduction provision encaissée')}</span>
                  <span className="bidi-ltr font-code">-{formatTnd(inv.provision_applied_tnd, lang)}</span>
                </div>
                <div className="flex justify-between border-t border-outline pt-1.5 text-sm font-bold text-secondary">
                  <span>{t('الصافي المستحق / تكملة الأتعاب', 'Solde Net à Recouvrer')}</span>
                  <span className="bidi-ltr font-code">{formatTnd(inv.balance_due_tnd, lang)}</span>
                </div>
              </div>
            )}

            {role === 'PRINCIPAL_EXPERT' && (
              <form onSubmit={handleRecordTaxation} className="grid grid-cols-2 gap-2 border-t border-outline-variant pt-3 text-xs">
                <div>
                  <span className="text-[10px] text-on-surface-variant">{t('الأتعاب المطلوبة', 'Demandé (HT)')}</span>
                  <input
                    dir="ltr"
                    type="number"
                    step="0.001"
                    value={reqHon}
                    onChange={(e) => {
                      setReqHon(e.target.value);
                    }}
                    className="mt-0.5 w-full rounded border border-outline-variant bg-surface-subtle px-2 py-1 font-code"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant">{t('المسعّر من القاضي', 'Taxé par le juge')}</span>
                  <input
                    dir="ltr"
                    type="number"
                    step="0.001"
                    value={taxedHon}
                    onChange={(e) => {
                      setTaxedHon(e.target.value);
                    }}
                    className="mt-0.5 w-full rounded border border-outline-variant bg-surface-subtle px-2 py-1 font-code"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant">{t('نسبة الخصم من المورد', 'Retenue à la source')}</span>
                  <select
                    value={withholdingRate}
                    onChange={(e) => {
                      setWithholdingRate(e.target.value);
                    }}
                    className="mt-0.5 w-full rounded border border-outline-variant bg-surface-subtle px-2 py-1">
                    <option value="0.03">3 %</option>
                    <option value="0.10">10 %</option>
                    <option value="0.15">15 %</option>
                  </select>
                </div>
                <div>
                  <span className="text-[10px] text-on-surface-variant">{t('مرجع قرار التسعير', 'Réf. Ordonnance')}</span>
                  <input
                    dir="ltr"
                    value={orderRef}
                    onChange={(e) => {
                      setOrderRef(e.target.value);
                    }}
                    className="mt-0.5 w-full rounded border border-outline-variant bg-surface-subtle px-2 py-1 font-code"
                  />
                </div>
                <button
                  type="submit"
                  className="col-span-2 rounded-lg bg-secondary px-3 py-2 font-semibold text-on-secondary hover:opacity-95">
                  {t('تسجيل قرار التسعير وإصدار الفاتورة', 'Enregistrer Ordonnance de Taxation')}
                </button>
              </form>
            )}
          </section>
        </div>
      )}

      {/* Immutable Audit Trail & One-Click Offline Archive Export */}
      <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-success" />
            <h3 className="text-sm font-bold text-primary">
              {t('سجل التدقيق غير القابل للتعديل وأرشيف النسخ الاحتياطي', "Journal d'Audit Immuable & Export d'Archive Hors-Ligne")}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <HashChip
              hash={detail.audit_verification.global_merkle_root}
              label="Merkle Root"
            />
            <button
              type="button"
              id="export-offline-archive-btn"
              onClick={() => {
                void handleExportArchive();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary hover:bg-primary-hover">
              <Archive className="h-3.5 w-3.5" />
              {t('تصدير أرشيف الملف المستقل (Offline HTML)', 'Exporter Archive Hors-Ligne')}
            </button>
          </div>
        </div>

        <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-subtle">
          {detail.audit_events.map((ev) => (
            <div
              key={ev.id}
              className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
              <div className="space-y-0.5">
                <div className="font-semibold text-on-surface">
                  {lang === 'ar' ? ev.summary_ar : ev.summary_fr}
                </div>
                <div className="text-[10px] text-on-surface-variant">
                  {ev.actor_name} ({ev.actor_role}) • {formatDateTime(ev.created_at, lang)}
                </div>
              </div>
              <HashChip hash={ev.event_hash} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
