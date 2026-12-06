import {Link, useParams} from '@tanstack/react-router';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  FileText,
  Mail,
  Receipt,
  Scale,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {DossierDetail} from '../api/types';
import {
  ConflictBadge,
  PanelBadge,
  StateBadge,
} from '../components/StatusBadges';
import {useAppContext} from '../lib/i18n';
import {AdversarialTab} from './dossier/AdversarialTab';
import {DossierFinanceAuditTab} from './dossier/DossierFinanceAuditTab';
import {DossierOverviewTab} from './dossier/DossierOverviewTab';
import {ReportBuilderTab} from './dossier/ReportBuilderTab';

type TabKey = 'overview' | 'adversarial' | 'field' | 'report' | 'finance';

/** Complete Tabbed Judicial Dossier Workbench (/dossiers/$dossierId). */
export function DossierDetailPage() {
  const params = useParams({strict: false}) as {dossierId?: string};
  const dossierId = params.dossierId ?? 'dos-2026-1563';
  const {lang, dir, role, t} = useAppContext();

  const [detail, setDetail] = react.useState<DossierDetail | null>(null);
  const [loading, setLoading] = react.useState(true);
  const [error, setError] = react.useState('');
  const [activeTab, setActiveTab] = react.useState<TabKey>('overview');

  react.useEffect(() => {
    setLoading(true);
    setError('');
    getApiClientService()
      .getDossierDetail(dossierId, role)
      .then((res) => {
        setDetail(res);
      })
      .catch((err) => {
        setError(String(err));
      })
      .finally(() => {
        setLoading(false);
      });
  }, [dossierId, role]);

  const BackIcon = dir === 'rtl' ? ArrowRight : ArrowLeft;

  if (loading) {
    return (
      <div className="py-16 text-center text-sm text-on-surface-variant">
        {t('جاري تحميل الملف القضائي...', 'Chargement du dossier…')}
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-danger/30 bg-danger-container p-6 text-sm text-on-danger-container">
        {error || t('تعذر العثور على الملف.', 'Dossier introuvable.')}
      </div>
    );
  }

  const {dossier} = detail;

  const tabs: Array<{
    num: string;
    key: TabKey;
    label: string;
    icon: typeof Scale;
  }> = [
    {
      num: '01',
      key: 'overview',
      label: t('الدورة والآجال والتجريح', 'Cycle, Délais & Conflits'),
      icon: Scale,
    },
    {
      num: '02',
      key: 'adversarial',
      label: t(
        `المواجهة والملاحظات (${detail.pieces.length} / ${detail.dires.length})`,
        `Contradictoire & Dires (${detail.pieces.length} / ${detail.dires.length})`,
      ),
      icon: Mail,
    },
    {
      num: '03',
      key: 'field',
      label: t(
        `المعاينة والحضور (${detail.constats.length})`,
        `Constats & Présence (${detail.constats.length})`,
      ),
      icon: Camera,
    },
    {
      num: '04',
      key: 'report',
      label: t('محرر التقرير الثنائي والتوقيع', 'Rapport Bilingue & Signature'),
      icon: FileText,
    },
    {
      num: '05',
      key: 'finance',
      label: t('المالية والتسعير والتدقيق', 'Finances, Taxation & Audit'),
      icon: Receipt,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Editorial Dossier Header */}
      <div className="no-print space-y-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant hover:text-on-surface">
          <BackIcon className="h-3.5 w-3.5" />
          {t('العودة إلى سجل المأموريات', 'Retour au registre des missions')}
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-4 border-t border-b border-outline-variant bg-surface-elevated px-5 py-5 rounded-[2px]">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <bdi
                dir="ltr"
                className="rounded-[2px] bg-primary px-2.5 py-0.5 font-code text-xs font-semibold text-on-primary">
                {dossier.case_number}
              </bdi>
              <StateBadge state={dossier.state} lang={lang} />
              {dossier.is_three_expert_panel && <PanelBadge lang={lang} />}
              <ConflictBadge status={dossier.conflict_status} lang={lang} />
            </div>
            <h1 className="text-2xl leading-snug text-on-surface sm:text-3xl">
              {lang === 'ar' ? dossier.subject_ar : dossier.subject_fr}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
              <span className="font-semibold text-on-surface">
                {lang === 'ar' ? dossier.court_name_ar : dossier.court_name_fr}
              </span>
              <span>{lang === 'ar' ? dossier.chamber_ar : dossier.chamber_fr}</span>
              <span>{dossier.appointing_judge}</span>
              <span>
                {lang === 'ar'
                  ? dossier.parcel_location_ar
                  : dossier.parcel_location_fr}
              </span>
            </div>
          </div>
        </div>

        {/* Architectural Numbered Workbench Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-outline-variant pb-3">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                id={`tab-${tab.key}`}
                onClick={() => {
                  setActiveTab(tab.key);
                }}
                className={`inline-flex items-center gap-2 rounded-[2px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-elevated text-on-surface-variant hover:border-outline hover:text-on-surface'
                }`}>
                <span
                  className={`font-code text-[10px] ${active ? 'opacity-80' : 'text-accent'}`}>
                  {tab.num}
                </span>
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === 'overview' && (
        <DossierOverviewTab detail={detail} onUpdated={setDetail} />
      )}
      {activeTab === 'adversarial' && (
        <AdversarialTab detail={detail} onUpdated={setDetail} />
      )}
      {activeTab === 'field' && (
        <DossierFinanceAuditTab
          detail={detail}
          mode="field"
          onUpdated={setDetail}
        />
      )}
      {activeTab === 'report' && (
        <ReportBuilderTab detail={detail} onUpdated={setDetail} />
      )}
      {activeTab === 'finance' && (
        <DossierFinanceAuditTab
          detail={detail}
          mode="finance_audit"
          onUpdated={setDetail}
        />
      )}
    </div>
  );
}
