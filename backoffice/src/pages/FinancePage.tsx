import {Link} from '@tanstack/react-router';
import {
  Download,
  FileSpreadsheet,
  Lock,
  Receipt,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {FinanceOverview} from '../api/types';
import {ProvisionBadge, StateBadge} from '../components/StatusBadges';
import {formatTnd, useAppContext} from '../lib/i18n';

/** Cabinet-wide Financial, Provision Escrow, Ordonnance de Taxation & Tunisian SCE Export Ledger (SAD §3.5). */
export function FinancePage() {
  const {lang, role, t} = useAppContext();
  const [data, setData] = react.useState<FinanceOverview | null>(null);
  const [loading, setLoading] = react.useState(true);

  react.useEffect(() => {
    setLoading(true);
    getApiClientService()
      .getFinanceOverview(role)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [role]);

  const handleDownloadSceCsv = () => {
    if (!data?.sce_csv) return;
    const blob = new Blob([data.sce_csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'taieb_expert_journal_sce_tunisie.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant pb-6">
        <div className="max-w-3xl space-y-2">
          <div className="taieb-eyebrow">
            {t('السجل المالي والجبائي · SCE تونس', 'COMPTABILITÉ JUDICIAIRE · SCE & TVA 19 %')}
          </div>
          <h1 className="text-3xl leading-tight text-on-surface">
            {t(
              'التسبقات، قرارات التسعير والأداء على القيمة المضافة 19%',
              'Provisions, Ordonnances de Taxation & Export SCE',
            )}
          </h1>
          <p className="text-sm text-on-surface-variant">
            {t(
              'الفصل المحاسبي بين التسبقات المؤمّنة (4191) والأتعاب المسعّرة (706) والأداء على القيمة المضافة 19% والطابع الجبائي (1.000 د.ت) والخصم من المورد.',
              'Séparation comptable SCE entre provisions consignées (4191), honoraires taxés (706), TVA 19 %, droit de timbre (1,000 TND) et retenue à la source.',
            )}
          </p>
        </div>

        {data && !data.access_denied && (
          <button
            type="button"
            id="download-sce-csv-btn"
            onClick={handleDownloadSceCsv}
            className="inline-flex items-center gap-2 rounded-[2px] bg-primary px-5 py-3 text-xs font-medium uppercase tracking-[0.12em] text-on-primary transition-colors hover:bg-primary-hover">
            <Download className="h-4 w-4" />
            {t('تصدير دفتر اليومية (SCE CSV)', 'Exporter Journal SCE (CSV)')}
          </button>
        )}
      </header>

      {loading ? (
        <div className="py-12 text-center text-sm text-on-surface-variant">
          {t('جاري تحميل الدفتر المالي...', 'Chargement du grand livre…')}
        </div>
      ) : data?.access_denied ? (
        <div className="flex flex-col items-center gap-3 rounded-[2px] border border-danger/35 bg-surface-elevated p-10 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-[2px] border border-danger/40 bg-danger-container text-on-danger-container">
            <Lock className="h-5 w-5" />
          </div>
          <h2 className="text-xl text-on-surface">
            {t(
              'الولوج المالي محجوب حسب صلاحيات الدور (RBAC)',
              'Accès Financier Restreint (RBAC)',
            )}
          </h2>
          <p className="max-w-lg text-sm text-on-surface-variant">
            {lang === 'ar' ? data.reason_ar : data.reason_fr}
          </p>
        </div>
      ) : (
        <>
          {/* Top-Rule Architectural KPI Pillars */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="taieb-pillar space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="taieb-numeral">01</span>
                <span className="text-on-surface-variant">
                  {t('التسبقات المؤمّنة (4191)', 'Provisions Consignées (4191)')}
                </span>
              </div>
              <bdi
                dir="ltr"
                className="font-judicial-serif block tabular-nums text-3xl text-on-surface">
                {formatTnd(data?.totals?.provisions_escrow_tnd ?? 0, lang)}
              </bdi>
            </div>
            <div className="taieb-pillar space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="taieb-numeral">02</span>
                <span className="text-on-surface-variant">
                  {t('الأتعاب المسعّرة (HT — 706)', 'Honoraires Taxés HT (706)')}
                </span>
              </div>
              <bdi
                dir="ltr"
                className="font-judicial-serif block tabular-nums text-3xl text-on-surface">
                {formatTnd(data?.totals?.taxed_honoraria_tnd ?? 0, lang)}
              </bdi>
            </div>
            <div className="taieb-pillar space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="taieb-numeral">03</span>
                <span className="text-on-surface-variant">
                  {t('TVA المحصّلة 19% (4367)', 'TVA Collectée 19 % (4367)')}
                </span>
              </div>
              <bdi
                dir="ltr"
                className="font-judicial-serif block tabular-nums text-3xl text-accent">
                {formatTnd(data?.totals?.tva_collected_tnd ?? 0, lang)}
              </bdi>
            </div>
            <div className="taieb-pillar space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="taieb-numeral">04</span>
                <span className="text-on-surface-variant">
                  {t('تكملة الأتعاب المستحقة', "Complément d'Honoraires Dû")}
                </span>
              </div>
              <bdi
                dir="ltr"
                className="font-judicial-serif block tabular-nums text-3xl text-warning">
                {formatTnd(data?.totals?.complement_receivable_tnd ?? 0, lang)}
              </bdi>
            </div>
          </div>

          {/* Dossier Financial Reconciliation Table */}
          <section className="overflow-hidden rounded-[2px] border border-outline-variant bg-surface-elevated">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-5 py-4">
              <h2 className="flex items-center gap-2 text-lg text-on-surface">
                <Receipt className="h-4 w-4 text-accent" />
                {t(
                  'متابعة التسبقات وقرارات التسعير والفواتير الجبائية',
                  'Suivi par Dossier : Provisions, Taxation & Facturation',
                )}
              </h2>
              <bdi
                dir="ltr"
                className="font-code text-xs text-on-surface-variant">
                MF: {data?.cabinet?.matricule_fiscal}
              </bdi>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-start text-xs">
                <thead className="border-b border-outline-variant bg-surface-container text-on-surface-variant">
                  <tr>
                    <th className="px-4 py-3 text-start font-medium">
                      {t('القضية والمحكمة', 'Affaire & Juridiction')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {t('الوضعية', 'État')}
                    </th>
                    <th className="px-4 py-3 text-start font-medium">
                      {t('التسبقة', 'Provision')}
                    </th>
                    <th className="px-4 py-3 text-end font-medium">
                      {t('المصاريف', 'Débours')}
                    </th>
                    <th className="px-4 py-3 text-end font-medium">
                      {t('المسعّر (HT)', 'Taxé (HT)')}
                    </th>
                    <th className="px-4 py-3 text-end font-medium">
                      {t('TVA 19%', 'TVA 19 %')}
                    </th>
                    <th className="px-4 py-3 text-end font-medium">
                      {t('الرصيد المتبقي', 'Solde Dû')}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant">
                  {(data?.dossiers ?? []).map((row) => (
                    <tr
                      key={row.dossier_id}
                      className="transition-colors hover:bg-surface-container/60">
                      <td className="px-4 py-3">
                        <Link
                          to="/dossiers/$dossierId"
                          params={{dossierId: row.dossier_id}}
                          className="font-semibold text-on-surface hover:underline">
                          <bdi dir="ltr" className="font-code">
                            {row.case_number}
                          </bdi>
                        </Link>
                        <div className="text-[11px] text-on-surface-variant">
                          {lang === 'ar' ? row.court_name_ar : row.court_name_fr}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StateBadge state={row.state} lang={lang} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <ProvisionBadge status={row.provision_status} lang={lang} />
                          <div className="bidi-ltr font-code text-[11px] text-on-surface-variant">
                            {formatTnd(row.summary.provision_paid_tnd, lang)}
                          </div>
                        </div>
                      </td>
                      <td className="bidi-ltr px-4 py-3 text-end font-code">
                        {formatTnd(row.summary.disbursements_tnd, lang)}
                      </td>
                      <td className="bidi-ltr px-4 py-3 text-end font-code font-semibold text-on-surface">
                        {formatTnd(row.summary.taxed_honoraria_tnd, lang)}
                      </td>
                      <td className="bidi-ltr px-4 py-3 text-end font-code">
                        {formatTnd(
                          row.summary.taxed_honoraria_tnd > 0
                            ? row.summary.invoice.tva_amount_tnd
                            : 0,
                          lang,
                        )}
                      </td>
                      <td className="bidi-ltr px-4 py-3 text-end font-code font-semibold text-accent">
                        {formatTnd(row.summary.complement_honoraires_tnd, lang)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Preview of SCE Accounting Export */}
          <section className="space-y-3 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
            <h3 className="flex items-center gap-2 text-base text-on-surface">
              <FileSpreadsheet className="h-4 w-4 text-accent" />
              {t(
                'معاينة تصدير النظام المحاسبي للمؤسسات التونسي (SCE)',
                'Aperçu Export Comptable Tunisien (SCE)',
              )}
            </h3>
            <pre
              dir="ltr"
              className="max-h-56 overflow-auto rounded-[2px] border border-outline-variant bg-surface-container p-3 font-code text-[11px] leading-relaxed text-on-surface">
              {data?.sce_csv}
            </pre>
          </section>
        </>
      )}
    </div>
  );
}
