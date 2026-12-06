import {useNavigate} from '@tanstack/react-router';
import {
  AlertTriangle,
  FileSearch,
  Plus,
  ScanText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {ConflictGraphResult} from '../api/types';
import {ConflictBadge} from '../components/StatusBadges';
import {TIER_LABELS, useAppContext} from '../lib/i18n';

const SAMPLE_ARABIC_JUDGMENT = `الجمهورية التونسية — وزارة العدل
المحكمة الابتدائية — الدائرة الاستحقاقية
حكم تحضيري في القضية عدد: 31840/26
المدعي: ورثة المرحوم الطاهر الساحلي
المدعى عليه: شركة الواحة للتطوير العقاري
المحامي: الأستاذ المنصف القروي
قررت المحكمة تعيين خبير عدلي في الفلاحة للقيام بما يلي:
- التوجه إلى العقار الكائن بمعتمدية قصور الساف (TF 48291) وتشخيصه حدا وموقعا ومساحة.
- تطبيق عقود الحجة العادلة المدلى بها على العين.
- تقدير قيمة الأرضية وأصول الزيتون وتوزيع المنابات نقدا.
وحددت المحكمة تأمين تسبقة قدرها 1250 دينار بكتابة المحكمة.`;

const SAMPLE_FRENCH_REFEREE = `Tribunal de Première Instance — Juge des Référés
Ordonnance de référé — Affaire n° 9412/26
Demandeur : Société Coopérative Oléicole de La Chebba
Défendeur : État Tunisien — Chef du Contentieux de l'État
Mission confiée à un collège de trois experts :
- Relever les limites exactes des quatre côtés de la parcelle agricole.
- Évaluer le rendement oléicole et calculer les frais de récolte (30% / 40%) et le produit net.
Provision ordonnée : 2100 TND.`;

interface PartyDraft {
  name: string;
  role: string;
  cin: string;
  email: string;
  phone: string;
}

/** Mandate Intake, Bilingual Court Order OCR Parser, 151-Court Selector, & Live Conflict Graph Check. */
export function IntakePage() {
  const {lang, role, bootstrap, refreshBootstrap, t} = useAppContext();
  const navigate = useNavigate();

  const [rawOrderText, setRawOrderText] = react.useState('');
  const [ocrLoading, setOcrLoading] = react.useState(false);
  const [ocrConfidence, setOcrConfidence] = react.useState<number | null>(null);

  const [courtTierFilter, setCourtTierFilter] = react.useState('ALL');
  const [courtSearch, setCourtSearch] = react.useState('');
  const [courtId, setCourtId] = react.useState('tn-first_instance-098');
  const [caseNumber, setCaseNumber] = react.useState('31840/26');
  const [chamberAr, setChamberAr] = react.useState('الدائرة المدنية');
  const [chamberFr, setChamberFr] = react.useState('Chambre Civile');
  const [judge, setJudge] = react.useState('السيد القاضي المقرر');
  const [subjectAr, setSubjectAr] = react.useState('');
  const [subjectFr, setSubjectFr] = react.useState('');
  const [parcelAr, setParcelAr] = react.useState('');
  const [parcelFr, setParcelFr] = react.useState('');
  const [templateId, setTemplateId] = react.useState('tpl-estate-valuation');
  const [isPanel, setIsPanel] = react.useState(false);
  const [provisionTnd, setProvisionTnd] = react.useState('950');
  const [missionDays, setMissionDays] = react.useState('45');
  const [questionsText, setQuestionsText] = react.useState(
    'التوجه إلى محل النزاع وتشخيصه حدا وموقعا ومساحة وإحداثيات GPS.\nتطبيق المؤيدات والعقود المدلى بها من الطرفين.\nتقدير القيمة أو المصاريف اللازمة بالدينار التونسي.',
  );
  const [parties, setParties] = react.useState<PartyDraft[]>([
    {name: 'ورثة المرحوم الطاهر الساحلي', role: 'PLAINTIFF', cin: '00003184', email: 'conseil.sahel@example.tn', phone: '+216 98 000 318'},
    {name: 'شركة الواحة للتطوير العقاري', role: 'DEFENDANT', cin: '1498210/A', email: 'juridique.waha@example.tn', phone: '+216 73 000 202'},
  ]);

  const [conflictResult, setConflictResult] =
    react.useState<ConflictGraphResult | null>(null);
  const [submitting, setSubmitting] = react.useState(false);
  const [errorMsg, setErrorMsg] = react.useState('');

  const courts = bootstrap?.courts ?? [];
  const filteredCourts = react.useMemo(() => {
    const q = courtSearch.trim().toLowerCase();
    return courts.filter((c) => {
      if (courtTierFilter !== 'ALL' && c.tier_code !== courtTierFilter) {
        return false;
      }
      if (!q) return true;
      return (
        c.name_ar.toLowerCase().includes(q) ||
        c.name_fr.toLowerCase().includes(q) ||
        c.governorate.toLowerCase().includes(q)
      );
    });
  }, [courts, courtTierFilter, courtSearch]);

  const handleRunOcr = async () => {
    if (!rawOrderText.trim()) return;
    setOcrLoading(true);
    setErrorMsg('');
    try {
      const parsed = await getApiClientService().parseCourtOrder(rawOrderText);
      setCourtId(parsed.court_id);
      setCaseNumber(parsed.case_number);
      setChamberAr(parsed.chamber_ar);
      setChamberFr(parsed.chamber_fr);
      setJudge(parsed.appointing_judge);
      setIsPanel(parsed.is_three_expert_panel);
      setProvisionTnd(String(parsed.provision_amount_tnd));
      setTemplateId(parsed.template_id);
      setQuestionsText(parsed.mission_questions.join('\n'));
      setParties(parsed.parties);
      setOcrConfidence(parsed.ocr_confidence);
      if (!subjectAr) {
        setSubjectAr(`مأمورية اختبار عدلي — ${parsed.court_name_ar} (${parsed.case_number})`);
        setSubjectFr(`Mission d'expertise judiciaire — ${parsed.court_name_fr} (${parsed.case_number})`);
      }
      // Immediately preview conflict graph on parsed parties
      const cRes = await getApiClientService().runConflictCheck(
        '',
        parsed.parties.map((p) => ({...p})),
        rawOrderText,
      );
      setConflictResult(cRes);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setOcrLoading(false);
    }
  };

  const handlePreviewConflicts = async () => {
    try {
      const cRes = await getApiClientService().runConflictCheck(
        '',
        parties.map((p) => ({...p})),
        `${parcelAr} ${parcelFr}`,
      );
      setConflictResult(cRes);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleCreate = async (e: react.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const questions = questionsText
        .split('\n')
        .map((q) => q.trim())
        .filter(Boolean);
      const detail = await getApiClientService().createDossier(
        {
          court_id: courtId,
          case_number: caseNumber,
          chamber_ar: chamberAr,
          chamber_fr: chamberFr,
          appointing_judge: judge,
          subject_ar:
            subjectAr || `مأمورية اختبار عدلي عدد ${caseNumber}`,
          subject_fr:
            subjectFr || `Mission d'expertise judiciaire n° ${caseNumber}`,
          parcel_location_ar: parcelAr || 'الجمهورية التونسية',
          parcel_location_fr: parcelFr || 'Tunisie',
          template_id: templateId,
          is_three_expert_panel: isPanel,
          provision_amount_tnd: Number(provisionTnd) || 0,
          mission_days: Number(missionDays) || 45,
          mission_questions: questions,
          parties,
        },
        role,
      );
      await refreshBootstrap();
      void navigate({
        to: '/dossiers/$dossierId',
        params: {dossierId: detail.dossier.id},
      });
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const canCreate = role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK';

  return (
    <div className="space-y-8">
      <header className="space-y-2 border-b border-outline-variant pb-6">
        <div className="taieb-eyebrow">
          {t('إدراج مأمورية جديدة · OCR وتجريح', 'NOUVELLE MISSION · OCR & CONFLITS')}
        </div>
        <h1 className="text-3xl leading-tight text-on-surface">
          {t(
            'إدراج مأمورية جديدة — الرقمنة (OCR) وفحص تضارب المصالح',
            "Enregistrement de Mission — OCR Bilingue & Contrôle Conflit d'Intérêts",
          )}
        </h1>
        <p className="text-sm text-on-surface-variant">
          {t(
            'استخراج آلي لمعطيات الحكم التحضيري أو الإذن الاستعجالي باللغتين العربية والفرنسية وتفعيل عدّاد 5 أيام.',
            "Numérisation des jugements avant-dire droit ou ordonnances de référé (AR/FR), contrôle graphe de conflits et démarrage automatique du compteur 5 jours.",
          )}
        </p>
      </header>

      {!canCreate && (
        <div className="flex items-center gap-3 rounded-lg border border-warning/30 bg-warning-container p-4 text-sm text-on-warning-container">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            {t(
              'إدراج المأموريات الجديدة متاح حصرياً للخبير الأصلي أو كتابة المكتب.',
              "L'enregistrement d'une nouvelle mission est réservé à l'Expert Principal ou au Clerc de cabinet.",
            )}
          </span>
        </div>
      )}

      {/* Bilingual Court Order OCR Extractor */}
      <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="taieb-numeral text-xs font-medium">01</span>
            <ScanText className="h-4 w-4 text-accent" />
            <h2 className="text-lg text-on-surface">
              {t(
                'رقمنة الحكم التحضيري / الإذن على عريضة (OCR ثنائي اللغة)',
                "Numérisation d'Ordonnance / Jugement Avant-Dire Droit (OCR AR/FR)",
              )}
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setRawOrderText(SAMPLE_ARABIC_JUDGMENT);
              }}
              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-medium text-on-surface hover:border-primary">
              {t('تحميل نموذج حكم عربي (تضارب مصالح)', 'Exemple Jugement Arabe (Conflit)')}
            </button>
            <button
              type="button"
              onClick={() => {
                setRawOrderText(SAMPLE_FRENCH_REFEREE);
              }}
              className="rounded-md border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-medium text-on-surface hover:border-primary">
              {t('تحميل نموذج إذن فرنسي (لجنة 3 خبراء)', 'Exemple Référé FR (Collège 3 Experts)')}
            </button>
          </div>
        </div>

        <textarea
          id="ocr-order-textarea"
          dir="auto"
          rows={5}
          value={rawOrderText}
          onChange={(e) => {
            setRawOrderText(e.target.value);
          }}
          placeholder={t(
            'الصق نص الحكم التحضيري أو نتيجة المسح الضوئي (PaddleOCR / Tesseract) بالعربية أو الفرنسية هنا...',
            'Collez le texte issu du scan OCR (arabe ou français) du jugement avant-dire droit ou de l’ordonnance de référé...',
          )}
          className="w-full rounded-lg border border-outline-variant bg-surface-subtle p-3 text-sm text-on-surface focus:border-primary focus:outline-none"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            id="run-ocr-btn"
            disabled={ocrLoading || !rawOrderText.trim()}
            onClick={() => {
              void handleRunOcr();
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-secondary px-4 py-2 text-sm font-medium text-on-secondary transition-colors hover:opacity-95 disabled:opacity-50">
            <Sparkles className="h-4 w-4" />
            {ocrLoading
              ? t('جاري الاستخراج وفحص تضارب المصالح...', 'Extraction & contrôle en cours…')
              : t('استخراج بيانات المأمورية وتشغيل فحص التجريح', 'Extraire la mission & analyser les conflits')}
          </button>
          {ocrConfidence !== null && (
            <span className="rounded-md bg-success-container px-2.5 py-1 text-xs font-medium text-on-success-container">
              {t(
                `دقة الاستخراج OCR: ${Math.round(ocrConfidence * 100)}% — تم تعبئة الحقول آلياً`,
                `Confiance OCR : ${Math.round(ocrConfidence * 100)} % — Champs pré-remplis`,
              )}
            </span>
          )}
        </div>
      </section>

      {/* Main Mandate Creation Form */}
      <form onSubmit={handleCreate} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Court & Mandate Details */}
          <div className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg text-on-surface">
              <span className="taieb-numeral text-xs font-medium">02</span>
              {t(
                'المحكمة المختصة (151 هيئة قضائية) وتفاصيل المأمورية',
                'Juridiction (151 tribunaux tunisiens) & Détails de la Mission',
              )}
            </h2>

            {/* 151 Courts Filter + Select */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('درجة المحكمة', 'Ordre de Juridiction')}
                </label>
                <select
                  value={courtTierFilter}
                  onChange={(e) => {
                    setCourtTierFilter(e.target.value);
                  }}
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm">
                  <option value="ALL">
                    {t('كل المحاكم التونسية (151)', 'Toutes les juridictions (151)')}
                  </option>
                  {Object.keys(TIER_LABELS).map((code) => (
                    <option key={code} value={code}>
                      {TIER_LABELS[code][lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('تصفية سريعة بالاسم أو الولاية', 'Filtre rapide (nom / gouvernorat)')}
                </label>
                <input
                  type="text"
                  value={courtSearch}
                  onChange={(e) => {
                    setCourtSearch(e.target.value);
                  }}
                  placeholder={t('مثال: قصور الساف، سوسة، المنستير...', 'Ex : Ksour Essef, Sousse, Monastir…')}
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                {t(
                  `المحكمة المختصة (${filteredCourts.length} خيار)`,
                  `Juridiction compétente (${filteredCourts.length} résultats)`,
                )}
              </label>
              <select
                id="court-select"
                value={courtId}
                onChange={(e) => {
                  setCourtId(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm font-medium">
                {filteredCourts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {lang === 'ar'
                      ? `${c.name_ar} — (${c.tier_ar})`
                      : `${c.name_fr} — (${c.name_ar})`}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('عدد القضية', "Numéro d'Affaire")}
                </label>
                <input
                  id="case-number-input"
                  dir="ltr"
                  required
                  value={caseNumber}
                  onChange={(e) => {
                    setCaseNumber(e.target.value);
                  }}
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 font-code text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('التسبقة المأذون بها (د.ت)', 'Provision Ordonnée (TND)')}
                </label>
                <input
                  dir="ltr"
                  type="number"
                  step="0.001"
                  value={provisionTnd}
                  onChange={(e) => {
                    setProvisionTnd(e.target.value);
                  }}
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 font-code text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('أجل الإيداع (بالأيام)', 'Délai de Dépôt (jours)')}
                </label>
                <input
                  dir="ltr"
                  type="number"
                  value={missionDays}
                  onChange={(e) => {
                    setMissionDays(e.target.value);
                  }}
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 font-code text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('موضوع المأمورية (بالعربية)', 'Objet de la Mission (Arabe)')}
                </label>
                <input
                  dir="rtl"
                  value={subjectAr}
                  onChange={(e) => {
                    setSubjectAr(e.target.value);
                  }}
                  placeholder="مثال: تشخيص عقار فلاحي وتقدير أصول الزيتون..."
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('موضوع المأمورية (بالفرنسية)', 'Objet de la Mission (Français)')}
                </label>
                <input
                  dir="ltr"
                  value={subjectFr}
                  onChange={(e) => {
                    setSubjectFr(e.target.value);
                  }}
                  placeholder="Ex : Évaluation foncière agricole & partage..."
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('موقع العقار / المرجع العقاري', 'Localisation / Titre Foncier')}
                </label>
                <input
                  dir="auto"
                  value={parcelAr}
                  onChange={(e) => {
                    setParcelAr(e.target.value);
                    setParcelFr(e.target.value);
                  }}
                  placeholder="مثال: قصور الساف (TF 48291)"
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                  {t('نموذج التقرير القضائي المسبق', 'Modèle de Rapport Judiciaire')}
                </label>
                <select
                  value={templateId}
                  onChange={(e) => {
                    setTemplateId(e.target.value);
                  }}
                  className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm">
                  {(bootstrap?.templates ?? []).map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {lang === 'ar' ? tpl.title_ar : tpl.title_fr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2.5 text-sm">
              <input
                type="checkbox"
                checked={isPanel}
                onChange={(e) => {
                  setIsPanel(e.target.checked);
                }}
                className="h-4 w-4 accent-primary"
              />
              <span className="font-medium text-on-surface">
                {t(
                  'مأمورية لجنة ثلاثية إلزامية (3 خبراء — نزاع يشمل الدولة أو مؤسسة عمومية)',
                  "Collège obligatoire de 3 experts (Litige impliquant l'État ou un organisme public)",
                )}
              </span>
            </label>

            <div>
              <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                {t('أسئلة المأمورية (سطر لكل نقطة)', 'Questions de la Mission (une par ligne)')}
              </label>
              <textarea
                dir="auto"
                rows={3}
                value={questionsText}
                onChange={(e) => {
                  setQuestionsText(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle p-3 text-sm"
              />
            </div>
          </div>

          {/* Parties & Real-Time Conflict Graph Check */}
          <div className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg text-on-surface">
                <span className="taieb-numeral text-xs font-medium">03</span>
                {t('الأطراف وفحص تضارب المصالح', 'Parties & Graphe de Conflits')}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setParties([
                    ...parties,
                    {name: '', role: 'LAWYER', cin: '', email: '', phone: ''},
                  ]);
                }}
                className="inline-flex items-center gap-1 rounded border border-outline-variant px-2 py-1 text-xs font-medium hover:border-primary">
                <Plus className="h-3.5 w-3.5" />
                {t('طرف', 'Partie')}
              </button>
            </div>

            <div className="space-y-2.5">
              {parties.map((p, idx) => (
                <div
                  key={idx}
                  className="space-y-2 rounded-lg border border-outline-variant bg-surface-subtle p-3">
                  <div className="flex items-center gap-2">
                    <select
                      value={p.role}
                      onChange={(e) => {
                        const next = [...parties];
                        next[idx] = {...p, role: e.target.value};
                        setParties(next);
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 text-xs">
                      <option value="PLAINTIFF">{t('مدعي', 'Demandeur')}</option>
                      <option value="DEFENDANT">{t('مدعى عليه', 'Défendeur')}</option>
                      <option value="LAWYER">{t('محامي', 'Avocat')}</option>
                      <option value="CO_EXPERT">{t('خبير مشارك', 'Co-Expert')}</option>
                    </select>
                    <input
                      dir="auto"
                      placeholder={t('الاسم أو التسمية الاجتماعية', 'Nom / Raison sociale')}
                      value={p.name}
                      onChange={(e) => {
                        const next = [...parties];
                        next[idx] = {...p, name: e.target.value};
                        setParties(next);
                      }}
                      className="min-w-0 flex-1 rounded border border-outline-variant bg-surface-elevated px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setParties(parties.filter((_, i) => i !== idx));
                      }}
                      className="text-on-surface-variant hover:text-danger">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      dir="ltr"
                      placeholder="CIN / MF"
                      value={p.cin}
                      onChange={(e) => {
                        const next = [...parties];
                        next[idx] = {...p, cin: e.target.value};
                        setParties(next);
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 font-code text-xs"
                    />
                    <input
                      dir="ltr"
                      placeholder="+216 ..."
                      value={p.phone}
                      onChange={(e) => {
                        const next = [...parties];
                        next[idx] = {...p, phone: e.target.value};
                        setParties(next);
                      }}
                      className="rounded border border-outline-variant bg-surface-elevated px-2 py-1 font-code text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              id="run-conflict-preview-btn"
              onClick={() => {
                void handlePreviewConflicts();
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary bg-primary-container px-3 py-2 text-xs font-semibold text-on-primary-container transition-colors hover:bg-primary hover:text-on-primary">
              <FileSearch className="h-4 w-4" />
              {t('تشغيل فحص تضارب المصالح الآن', 'Lancer le contrôle de conflits')}
            </button>

            {conflictResult && (
              <div className="space-y-2.5 rounded-lg border border-outline-variant bg-surface-subtle p-3">
                <div className="flex items-center justify-between">
                  <ConflictBadge status={conflictResult.status} lang={lang} />
                  <span className="text-xs text-on-surface-variant">
                    {conflictResult.match_count}{' '}
                    {t('تطابق', 'correspondance(s)')}
                  </span>
                </div>
                {conflictResult.matches.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-success">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    {t(
                      'لا يوجد أي تضارب مع الملفات السابقة أو عملاء الاستشارات الخاصة.',
                      "Aucun lien détecté avec les dossiers historiques ou clients privés.",
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {conflictResult.matches.map((m, i) => (
                      <div
                        key={i}
                        className="rounded border border-danger/30 bg-danger-container/60 p-2.5 text-xs">
                        <div className="flex items-center gap-1.5 font-semibold text-on-danger-container">
                          <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? m.matched_entity_ar
                              : m.matched_entity_fr}
                          </span>
                        </div>
                        <p className="mt-1 text-on-surface">
                          {lang === 'ar' ? m.reason_ar : m.reason_fr}
                        </p>
                        <p className="mt-1 font-medium text-on-danger-container">
                          {lang === 'ar'
                            ? m.recommendation_ar
                            : m.recommendation_fr}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="rounded-lg bg-danger-container p-3 text-xs text-on-danger-container">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              id="create-dossier-submit"
              disabled={!canCreate || submitting}
              className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50">
              {submitting
                ? t('جاري فتح الملف...', 'Création du dossier…')
                : t(
                    'فتح الملف وتفعيل عدّاد 5 أيام (الفصل 103)',
                    'Créer le dossier & démarrer le délai 5j',
                  )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
