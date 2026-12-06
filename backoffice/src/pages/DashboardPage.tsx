import {Link} from '@tanstack/react-router';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Clock,
  FilePlus2,
  FileText,
  Filter,
  FolderOpen,
  Scale,
  Search,
  ShieldAlert,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {DossierSummary} from '../api/types';
import {
  ConflictBadge,
  PanelBadge,
  ProvisionBadge,
  StateBadge,
} from '../components/StatusBadges';
import {
  formatDateOnly,
  formatTnd,
  STATE_LABELS,
  TIER_LABELS,
  useAppContext,
} from '../lib/i18n';
import {cacheDossiersOffline} from '../lib/offline_db';

const PIPELINE_FILTERS = [
  'ALL',
  'NOTIFIED',
  'AWAITING_PROVISION',
  'ACTIVE_INVESTIGATION',
  'PRE_REPORT_ISSUED',
  'FINAL_REPORT_DRAFTING',
  'DEPOSITED_AT_REGISTRY',
  'AWAITING_TAXATION',
];

/** Editorial Command Center: Top-Rule KPI Pillars, Statutory Deadline Radar & Numbered Dossier Index. */
export function DashboardPage() {
  const {lang, dir, role, bootstrap, t} = useAppContext();
  const [dossiers, setDossiers] = react.useState<DossierSummary[]>([]);
  const [stateFilter, setStateFilter] = react.useState('ALL');
  const [tierFilter, setTierFilter] = react.useState('ALL');
  const [searchQuery, setSearchQuery] = react.useState('');
  const [loading, setLoading] = react.useState(true);

  const loadDossiers = react.useCallback(async () => {
    setLoading(true);
    try {
      const list = await getApiClientService().listDossiers({
        stateFilter,
        courtTierFilter: tierFilter,
        searchQuery,
        role,
      });
      setDossiers(list);
      if (stateFilter === 'ALL' && tierFilter === 'ALL' && !searchQuery) {
        await cacheDossiersOffline(list);
      }
    } catch (err) {
      console.error('Failed to list dossiers', err);
    } finally {
      setLoading(false);
    }
  }, [stateFilter, tierFilter, searchQuery, role]);

  react.useEffect(() => {
    void loadDossiers();
  }, [loadDossiers]);

  const metrics = bootstrap?.metrics;
  const alerts = bootstrap?.alerts ?? [];
  const showFinanceMetrics =
    role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK';
  const NavArrow = dir === 'rtl' ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-8">
      {/* Editorial Hero Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-outline-variant pb-6">
        <div className="max-w-3xl space-y-2.5">
          <div className="taieb-eyebrow">
            {t(
              'مكتب الخبرة الطيب الجربي · الجدول «ب»',
              "CABINET D'EXPERTISE TAIEB JERBI · TABLEAU B",
            )}
          </div>
          <h1 className="text-3xl leading-tight text-on-surface sm:text-[2.15rem]">
            {t(
              'لوحة قيادة المأموريات والآجال القانونية',
              'Registre des Missions & Pilotage des Délais Statutaires',
            )}
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            {t(
              'متابعة كاملة لدورة الاختبار العدلي من التبليغ (أجل 5 أيام) إلى المعاينة الميدانية وتبادل المؤيدات والردّ على الملاحظات والإيداع بالكتابة (إعلام 24 ساعة) وقرارات التسعير.',
              "Suivi intégral du cycle d'expertise judiciaire : notification (5j), constats contradictoires, réponses aux dires, dépôt au greffe (avis 24h) et ordonnances de taxation.",
            )}
          </p>
        </div>

        {(role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK') && (
          <Link
            to="/intake"
            id="cta-new-mandate"
            className="inline-flex items-center gap-2 rounded-[2px] bg-primary px-5 py-3 text-xs font-medium uppercase tracking-[0.12em] text-on-primary transition-colors hover:bg-primary-hover">
            <FilePlus2 className="h-4 w-4" />
            {t('إدراج مأمورية جديدة', 'Nouvelle Mission')}
          </Link>
        )}
      </header>

      {/* Co-Expert Scope Notice */}
      {role === 'CO_EXPERT' && (
        <div className="flex items-center gap-3 rounded-[2px] border border-outline bg-surface-container px-4 py-3 text-sm text-on-surface">
          <Scale className="h-4 w-4 shrink-0 text-accent" />
          <span>
            {t(
              'بصفتك خبيراً مشاركاً، يقتصر العرض حصرياً على ملفات اللجان الثلاثية (الفصل 101 م م م ت) التي تشارك في إمضائها.',
              "En tant que Co-Expert, votre accès est strictement cloisonné aux dossiers collégiaux de 3 experts.",
            )}
          </span>
        </div>
      )}

      {/* Top-Rule Architectural KPI Pillars (01..04 — zero drop shadows) */}
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">01</span>
            <span className="text-on-surface-variant">
              {t('المأموريات الجارية', 'Missions Actives')}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-1">
            <span className="font-judicial-serif tabular-nums text-4xl text-on-surface">
              {metrics?.active_investigations ?? '—'}
            </span>
            <span className="text-xs text-on-surface-variant">
              {t(
                `من أصل ${metrics?.total_dossiers ?? 0} ملف`,
                `sur ${metrics?.total_dossiers ?? 0} dossiers`,
              )}
            </span>
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">02</span>
            <span className="text-on-surface-variant">
              {t('الآجال الحرجة (5أ / 24س)', 'Alertes Légales (5j / 24h)')}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-1">
            <span className="font-judicial-serif tabular-nums text-4xl text-danger">
              {metrics?.urgent_deadlines ?? 0}
            </span>
            <span className="text-xs text-on-surface-variant">
              {t(
                `${metrics?.pending_dires_count ?? 0} ملاحظة مفتوحة`,
                `${metrics?.pending_dires_count ?? 0} dire(s) ouverts`,
              )}
            </span>
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">03</span>
            <span className="text-on-surface-variant">
              {showFinanceMetrics
                ? t('التسبقات المؤمّنة', 'Provisions Consignées')
                : t('بيانات مالية مقيدة', 'Finances Restreintes')}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-1">
            <bdi
              dir="ltr"
              className="font-judicial-serif tabular-nums text-3xl text-on-surface">
              {showFinanceMetrics
                ? formatTnd(metrics?.total_provisions_escrow_tnd ?? 0, lang)
                : '•••'}
            </bdi>
            <span className="text-xs text-on-surface-variant">
              {showFinanceMetrics
                ? t(
                    `${metrics?.awaiting_provision_count ?? 0} غير مؤمّنة`,
                    `${metrics?.awaiting_provision_count ?? 0} impayée(s)`,
                  )
                : t('صلاحية الخبير والكتابة', 'Expert & Clerc')}
            </span>
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">04</span>
            <span className="text-on-surface-variant">
              {showFinanceMetrics
                ? t('الأتعاب المسعّرة (HT)', 'Honoraires Taxés (HT)')
                : t('سجل التدقيق الموثق', 'Audit Merkle SHA-256')}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-1">
            <bdi
              dir="ltr"
              className="font-judicial-serif tabular-nums text-3xl text-on-surface">
              {showFinanceMetrics
                ? formatTnd(metrics?.total_taxed_honoraria_tnd ?? 0, lang)
                : String(metrics?.verified_audit_events ?? 0)}
            </bdi>
            <span className="text-xs text-on-surface-variant">
              {t('SHA-256 موثق', 'SHA-256 vérifié')}
            </span>
          </div>
        </div>
      </section>

      {/* Statutory Deadline Radar */}
      {alerts.length > 0 && (
        <section className="space-y-4 border-t border-outline-variant pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-1">
              <div className="taieb-eyebrow">
                {t('رادار الآجال الإلزامية', 'RADAR DES DÉLAIS STATUTAIRES')}
              </div>
              <h2 className="flex items-center gap-2 text-xl text-on-surface">
                <Clock className="h-4 w-4 text-accent" />
                {t(
                  'التنبيهات الإجرائية العاجلة',
                  'Échéances Impératives en Cours',
                )}
              </h2>
            </div>
            <span className="text-xs text-on-surface-variant">
              {t(
                `${alerts.length} تنبيه نشط`,
                `${alerts.length} alerte(s) active(s)`,
              )}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {alerts.map((al, idx) => {
              const isCritical = al.severity === 'CRITICAL';
              return (
                <Link
                  key={`${al.dossier_id}-${al.alert_type}-${idx}`}
                  to="/dossiers/$dossierId"
                  params={{dossierId: al.dossier_id}}
                  className={`flex items-start justify-between gap-3 rounded-[2px] border p-4 transition-colors hover:border-outline ${
                    isCritical
                      ? 'border-danger/35 bg-danger-container'
                      : 'border-warning/35 bg-warning-container'
                  }`}>
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      {isCritical ? (
                        <ShieldAlert className="h-4 w-4 shrink-0 text-danger" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-warning" />
                      )}
                      <bdi
                        dir="ltr"
                        className="font-code text-xs font-semibold text-on-surface">
                        {al.case_number}
                      </bdi>
                    </div>
                    <p className="text-xs leading-relaxed text-on-surface">
                      {lang === 'ar' ? al.label_ar : al.label_fr}
                    </p>
                  </div>
                  <NavArrow className="mt-1 h-4 w-4 shrink-0 text-on-surface-variant" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Numbered Dossier Index & Architectural Filter Strip */}
      <section className="space-y-5 border-t border-outline-variant pt-6">
        <div className="space-y-1">
          <div className="taieb-eyebrow">
            {t('السجل العام للمأموريات', 'REGISTRE DES DOSSIERS JUDICIAIRES')}
          </div>
          <h2 className="text-xl text-on-surface">
            {t(
              'الملفات الجارية والمنجزة حسب المرحلة القانونية',
              'Dossiers Actifs & Clôturés par Phase Procédurale',
            )}
          </h2>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border border-outline-variant bg-surface-elevated p-4 rounded-[2px]">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="dossier-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
              }}
              placeholder={t(
                'بحث برقم القضية، المحكمة، الموقع، أو الموضوع (تطبيع الحركات)...',
                'Rechercher par n° affaire, juridiction, parcelle ou objet…',
              )}
              className="w-full rounded-[2px] border border-outline-variant bg-surface py-2 pe-3 ps-9 text-sm text-on-surface placeholder:text-on-surface-variant/70"
            />
          </div>

          <label className="flex items-center gap-2 rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs">
            <Filter className="h-3.5 w-3.5 text-accent" />
            <select
              id="tier-filter-select"
              value={tierFilter}
              onChange={(e) => {
                setTierFilter(e.target.value);
              }}
              className="bg-transparent font-medium text-on-surface focus:outline-none">
              <option value="ALL">
                {t('جميع درجات المحاكم (151)', 'Toutes juridictions (151)')}
              </option>
              {Object.keys(TIER_LABELS).map((code) => (
                <option key={code} value={code}>
                  {TIER_LABELS[code][lang]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* 8-State Pipeline Hairline Filter Buttons */}
        <div className="flex flex-wrap gap-1.5">
          {PIPELINE_FILTERS.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStateFilter(st);
              }}
              className={`rounded-[2px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                stateFilter === st
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-outline-variant bg-surface-elevated text-on-surface-variant hover:border-outline hover:text-on-surface'
              }`}>
              {st === 'ALL'
                ? t('الكل', 'Tous')
                : STATE_LABELS[st]?.[lang] ?? st}
            </button>
          ))}
        </div>

        {/* Numbered Architectural Index List */}
        {loading ? (
          <div className="border-t border-b border-outline-variant py-12 text-center text-sm text-on-surface-variant">
            {t('جاري تحميل الملفات القضائية...', 'Chargement des dossiers judiciaires…')}
          </div>
        ) : dossiers.length === 0 ? (
          <div className="flex flex-col items-center gap-2 border-t border-b border-outline-variant py-12 text-center text-sm text-on-surface-variant">
            <FolderOpen className="h-7 w-7 opacity-40" />
            <span>
              {t(
                'لا توجد ملفات مطابقة لمرشحات البحث.',
                'Aucun dossier correspondant aux filtres.',
              )}
            </span>
          </div>
        ) : (
          <div className="border-t border-outline-variant bg-surface-elevated">
            {dossiers.map((d, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              return (
                <Link
                  key={d.id}
                  to="/dossiers/$dossierId"
                  params={{dossierId: d.id}}
                  className="taieb-index-row group flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <span className="taieb-numeral mt-0.5 text-xs font-medium">
                      {rowNum}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <bdi
                          dir="ltr"
                          className="rounded-[2px] border border-outline-variant bg-surface-container px-2 py-0.5 font-code text-xs font-semibold text-on-surface">
                          {d.case_number}
                        </bdi>
                        <StateBadge state={d.state} lang={lang} />
                        {d.is_three_expert_panel && <PanelBadge lang={lang} />}
                        {d.conflict_status !== 'CLEAR' && (
                          <ConflictBadge status={d.conflict_status} lang={lang} />
                        )}
                      </div>
                      <div className="font-judicial-serif text-lg font-medium text-on-surface">
                        {lang === 'ar' ? d.subject_ar : d.subject_fr}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                        <span className="font-medium text-on-surface">
                          {lang === 'ar' ? d.court_name_ar : d.court_name_fr}
                        </span>
                        <span>
                          {lang === 'ar' ? d.chamber_ar : d.chamber_fr}
                        </span>
                        <span>
                          {lang === 'ar'
                            ? d.parcel_location_ar
                            : d.parcel_location_fr}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-3 ps-8 sm:flex-col sm:items-end sm:ps-0">
                    <ProvisionBadge status={d.provision_status} lang={lang} />
                    <div className="flex items-center gap-3 text-xs text-on-surface-variant">
                      <span className="inline-flex items-center gap-1">
                        <FileText className="h-3.5 w-3.5 text-accent" />
                        {t(`${d.piece_count} مؤيد`, `${d.piece_count} pièces`)}
                      </span>
                      <span>
                        {t(
                          `الأجل: ${formatDateOnly(d.mission_deadline_at, lang)}`,
                          `Échéance : ${formatDateOnly(d.mission_deadline_at, lang)}`,
                        )}
                      </span>
                      <NavArrow className="h-4 w-4 text-on-surface opacity-70" />
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
