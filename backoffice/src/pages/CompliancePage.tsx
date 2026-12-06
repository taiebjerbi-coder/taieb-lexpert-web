import {
  Cloud,
  Landmark,
  Search,
  Server,
  ShieldCheck,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {AuditVerificationReport} from '../api/types';
import {HashChip} from '../components/StatusBadges';
import {TIER_LABELS, useAppContext} from '../lib/i18n';

const CORE_DOMAINS = [
  {
    num: '01',
    ar: 'التثمين العقاري والفلاحي للأراضي والضيعات',
    fr: 'Évaluation foncière et agricole (terres & exploitations)',
  },
  {
    num: '02',
    ar: 'تقدير أضرار الزياتين والغراسات والمزروعات',
    fr: 'Dommages aux cultures, oliveraies & plantations',
  },
  {
    num: '03',
    ar: 'قسمة العقارات الفلاحية والتركات العقارية',
    fr: 'Partage de terrains agricoles & successions rurales',
  },
  {
    num: '04',
    ar: 'نزاعات الري والمياه والبنية التحتية الفلاحية',
    fr: "Litiges d'irrigation, eau & infrastructures rurales",
  },
  {
    num: '05',
    ar: 'الانتزاع للمصلحة العامة والتعويض العادل',
    fr: "Expropriation pour utilité publique & indemnisation",
  },
  {
    num: '06',
    ar: 'معاينة التعديات والحدود وحقوق الارتفاق',
    fr: 'Empiètements, bornage contradictoire & servitudes',
  },
];

/** Official 151 Tunisian Courts Directory, Merkle Audit Verifier & Vercel/Supabase Hosting Blueprint. */
export function CompliancePage() {
  const {lang, bootstrap, t} = useAppContext();
  const [tier, setTier] = react.useState('ALL');
  const [query, setQuery] = react.useState('');
  const [auditReport, setAuditReport] =
    react.useState<AuditVerificationReport | null>(null);
  const [verifying, setVerifying] = react.useState(false);

  const courts = bootstrap?.courts ?? [];
  const filteredCourts = react.useMemo(() => {
    const q = query.trim().toLowerCase();
    return courts.filter((c) => {
      if (tier !== 'ALL' && c.tier_code !== tier) return false;
      if (!q) return true;
      return (
        c.name_ar.toLowerCase().includes(q) ||
        c.name_fr.toLowerCase().includes(q) ||
        c.governorate.toLowerCase().includes(q)
      );
    });
  }, [courts, tier, query]);

  const handleVerifyMerkle = async () => {
    setVerifying(true);
    try {
      const res = await getApiClientService().verifyAuditChain('');
      setAuditReport(res.report);
    } finally {
      setVerifying(false);
    }
  };

  react.useEffect(() => {
    void handleVerifyMerkle();
  }, []);

  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-outline-variant pb-6">
        <div className="taieb-eyebrow">
          {t(
            'مكتب الخبرة الطيب الجربي · الرائد الرسمي عدد 29 — 12 مارس 2025',
            "CABINET D'EXPERTISE TAIEB JERBI · JORT N° 29 · TABLEAU B",
          )}
        </div>
        <h1 className="text-3xl leading-tight text-on-surface">
          {t(
            'دليل المحاكم التونسية (151)، سجل ميركل، وهندسة الاستضافة',
            'Annuaire des 151 Juridictions, Audit Merkle & Architecture de Déploiement',
          )}
        </h1>
        <p className="max-w-3xl text-sm text-on-surface-variant">
          {t(
            'مكتب الخبرة الطيب الجربي — الدليل القضائي التونسي الكامل (151 محكمة وهيئة عبر 5 أصناف)، مجالات الاختصاص الفلاحي، وسجل التدقيق التشفيري SHA-256.',
            "Cabinet d'Expertise Taieb Jerbi — Référentiel officiel des 151 juridictions tunisiennes (5 ordres), domaines d'expertise agricole et vérification cryptographique Merkle SHA-256.",
          )}
        </p>
      </header>

      {/* 6 Core Agricultural Expertise Domains */}
      <section className="space-y-4">
        <div className="taieb-eyebrow">
          {t('مجالات الاختصاص القضائي في الفلاحة', "DOMAINES D'EXPERTISE AGRICOLE")}
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_DOMAINS.map((dom) => (
            <div key={dom.num} className="taieb-pillar space-y-1.5">
              <div className="taieb-numeral text-xs font-medium">{dom.num}</div>
              <div className="font-judicial-serif text-lg text-on-surface">
                {lang === 'ar' ? dom.ar : dom.fr}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hosting Architecture Options (taieb-lexpert.com Vercel/Supabase + GCP Cloud Run + Myriad) */}
      <section className="grid grid-cols-1 gap-5 border-t border-outline-variant pt-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-[2px] border border-outline bg-surface-elevated p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
            <Cloud className="h-4 w-4 text-accent" />
            {t(
              'المسار السريع لـ taieb-lexpert.com: Vercel + Supabase',
              'Intégration Directe taieb-lexpert.com : Vercel + Supabase',
            )}
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {t(
              'يتكامل مباشرة مع البنية الحالية للموقع الرسمي (GitHub → Vercel) بإضافة فضاء /admin محمي بقاعدة Supabase PostgreSQL + RLS وتخزين خاص للمؤيدات.',
              "Extension native de l'architecture actuelle de taieb-lexpert.com (GitHub → Vercel) pour le portail /admin sur Supabase PostgreSQL (RLS) et Storage privé.",
            )}
          </p>
          <ul className="space-y-1 text-xs text-on-surface">
            <li>• Next.js / React sur Vercel (<bdi dir="ltr">taieb-lexpert.com/admin</bdi>)</li>
            <li>• Supabase Auth + PostgreSQL RLS (<bdi dir="ltr">tenant_id</bdi>)</li>
            <li>• PDF bilingue RTL/LTR + empreintes SHA-256</li>
          </ul>
        </div>

        <div className="space-y-3 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
            <Cloud className="h-4 w-4 text-on-surface" />
            {t(
              'الإنتاج السيادي متعدد المكاتب: Google Cloud (باريس)',
              'Production Multi-Cabinets : Google Cloud (europe-west9)',
            )}
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {t(
              'معمارية حاويات متوافقة مع INPDP (القانون 2004-63) وRGPD، بـ RPO < 6 ساعات وRTO < ساعتين:',
              'Architecture conteneurisée conforme INPDP (Loi 2004-63) / RGPD avec RPO < 6h et RTO < 2h :',
            )}
          </p>
          <ul className="space-y-1 text-xs text-on-surface">
            <li>• <strong>Cloud Run</strong> + <strong>Cloud SQL PostgreSQL 16</strong> (CMEK)</li>
            <li>• <strong>Cloud Storage Bucket Lock (WORM)</strong> pour preuves SHA-256</li>
            <li>• <strong>Cloud Armor WAF</strong> + Redis + Cloud Tasks (5j / 24h)</li>
          </ul>
        </div>

        <div className="space-y-3 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-on-surface">
            <Server className="h-4 w-4 text-accent" />
            {t(
              'الحماية والتوثيق (Supabase Auth + RLS + Storage)',
              'Sécurité Active : Supabase Auth, RLS & Coffre Privé',
            )}
          </div>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            {t(
              'جميع الجداول والمؤيدات محمية بسياسات عزل الصفوف (Row-Level Security) مع سجل تدقيق غير قابل للتعديل ومجلد تخزين مشفر.',
              "Toutes les tables et pièces sont protégées par Row-Level Security (RLS), journal d'audit immuable (append-only) et coffre Storage privé (expertise-vault).",
            )}
          </p>
          <ul className="space-y-1 text-xs text-on-surface">
            <li>• Auth : <bdi dir="ltr">public.cabinet_staff</bdi> + JWT Email/Magic Link</li>
            <li>• Stockage privé : bucket <bdi dir="ltr">expertise-vault</bdi></li>
            <li>• Demandes web reliées : <bdi dir="ltr">public.contact_requests</bdi></li>
          </ul>
        </div>
      </section>

      {/* Merkle-Tree Immutable Audit Trail Verifier */}
      <section className="space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="taieb-eyebrow">
              {t('التوثيق التشفيري للسجل', 'INTÉGRITÉ CRYPTOGRAPHIQUE · MERKLE TREE')}
            </div>
            <h2 className="flex items-center gap-2 text-lg text-on-surface">
              <ShieldCheck className="h-5 w-5 text-success" />
              {t(
                'التحقق التشفيري من السجل غير القابل للتعديل (Daily Merkle Tree)',
                'Vérification Cryptographique du Journal Immuable (Arbre de Merkle)',
              )}
            </h2>
          </div>
          <button
            type="button"
            id="verify-merkle-btn"
            disabled={verifying}
            onClick={() => {
              void handleVerifyMerkle();
            }}
            className="rounded-[2px] bg-primary px-4 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover">
            {verifying
              ? t('جاري التدقيق...', 'Vérification…')
              : t('إعادة تدقيق سلسلة SHA-256', 'Re-vérifier la chaîne SHA-256')}
          </button>
        </div>

        {auditReport && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3 rounded-[2px] border border-outline bg-surface-container p-3 text-xs">
              <span className="font-semibold text-on-surface">
                {auditReport.valid
                  ? t(
                      'السجل سليم 100% — لم يُرصد أي تلاعب',
                      'Intégrité 100 % confirmée — aucune altération',
                    )
                  : t('تحذير: تلاعب مرصود!', 'Alerte : altération détectée')}
              </span>
              <span className="text-on-surface-variant">
                {auditReport.total_events} {t('حدث مسجل', 'événements scellés')}
              </span>
              <HashChip hash={auditReport.global_merkle_root} label="Global Root" />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {auditReport.daily_roots.map((dr) => (
                <div
                  key={dr.date}
                  className="flex items-center justify-between rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs">
                  <div>
                    <bdi dir="ltr" className="block font-code font-semibold text-on-surface">
                      {dr.date}
                    </bdi>
                    <div className="text-[11px] text-on-surface-variant">
                      {dr.event_count} {t('أحداث', 'événements')}
                    </div>
                  </div>
                  <HashChip hash={dr.merkle_root} />
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Official 151 Tunisian Courts Explorer */}
      <section className="space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-xl text-on-surface">
            <Landmark className="h-5 w-5 text-accent" />
            {t(
              `دليل المحاكم والهيئات التونسية الرسمية (${filteredCourts.length} / ${courts.length})`,
              `Annuaire Officiel des Juridictions Tunisiennes (${filteredCourts.length} / ${courts.length})`,
            )}
          </h2>
          <div className="relative min-w-[240px]">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
              placeholder={t(
                'ابحث عن محكمة أو ولاية...',
                'Rechercher tribunal ou gouvernorat…',
              )}
              className="w-full rounded-[2px] border border-outline-variant bg-surface py-1.5 pe-3 ps-9 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => {
              setTier('ALL');
            }}
            className={`rounded-[2px] border px-2.5 py-1 text-xs font-medium ${
              tier === 'ALL'
                ? 'border-primary bg-primary text-on-primary'
                : 'border-outline-variant bg-surface text-on-surface-variant'
            }`}>
            {t(`الكل (${courts.length})`, `Toutes (${courts.length})`)}
          </button>
          {Object.keys(TIER_LABELS).map((code) => {
            const cnt = courts.filter((c) => c.tier_code === code).length;
            return (
              <button
                key={code}
                type="button"
                onClick={() => {
                  setTier(code);
                }}
                className={`rounded-[2px] border px-2.5 py-1 text-xs font-medium ${
                  tier === code
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface text-on-surface-variant'
                }`}>
                {TIER_LABELS[code][lang]} ({cnt})
              </button>
            );
          })}
        </div>

        <div className="grid max-h-96 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
          {filteredCourts.map((c) => (
            <div
              key={c.id}
              className="rounded-[2px] border border-outline-variant bg-surface p-3 text-xs">
              <div className="font-semibold text-on-surface">{c.name_ar}</div>
              <div dir="ltr" className="mt-0.5 text-[11px] text-on-surface-variant">
                {c.name_fr}
              </div>
              <div className="mt-2 flex items-center justify-between text-[10px] text-on-surface-variant">
                <span>{lang === 'ar' ? c.tier_ar : c.tier_fr}</span>
                <span className="rounded-[2px] border border-outline-variant bg-surface-container px-1.5 py-0.5 font-medium text-on-surface">
                  {c.governorate}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
