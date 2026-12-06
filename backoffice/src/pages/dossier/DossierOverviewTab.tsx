import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../../api/supabase_api';
import {DossierDetail, GeneratedProceduralDoc} from '../../api/types';
import {
  ConflictBadge,
  HashChip,
  ProvisionBadge,
} from '../../components/StatusBadges';
import {
  formatDateTime,
  STATE_LABELS,
  useAppContext,
} from '../../lib/i18n';

const MAIN_LIFECYCLE = [
  'NOTIFIED',
  'AWAITING_PROVISION',
  'ACTIVE_INVESTIGATION',
  'PRE_REPORT_ISSUED',
  'FINAL_REPORT_DRAFTING',
  'DEPOSITED_AT_REGISTRY',
  'AWAITING_TAXATION',
  'ARCHIVED_CLOSED',
];

interface Props {
  detail: DossierDetail;
  onUpdated: (next: DossierDetail) => void;
}

/** Dossier Overview: 8-State Lifecycle Stepper, Statutory Guards, Conflict Graph & Procedural Letters. */
export function DossierOverviewTab({detail, onUpdated}: Props) {
  const {lang, role, refreshBootstrap, t} = useAppContext();
  const [transitionNote, setTransitionNote] = react.useState('');
  const [transitionError, setTransitionError] = react.useState('');
  const [busy, setBusy] = react.useState(false);
  const [generatedDoc, setGeneratedDoc] =
    react.useState<GeneratedProceduralDoc | null>(null);
  const [docReason, setDocReason] = react.useState('');

  const {dossier} = detail;

  const handleTransition = async (
    targetState: string,
    extra?: Record<string, unknown>,
  ) => {
    setBusy(true);
    setTransitionError('');
    try {
      const res = await getApiClientService().transitionDossierState({
        dossierId: dossier.id,
        targetState,
        role,
        note: transitionNote,
        extra,
      });
      if (!res.ok) {
        setTransitionError(res.errorMessage);
      } else {
        setTransitionNote('');
        onUpdated(res.detail);
        await refreshBootstrap();
      }
    } catch (err) {
      setTransitionError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateDoc = async (docType: string) => {
    setBusy(true);
    try {
      const doc = await getApiClientService().generateDocument({
        dossierId: dossier.id,
        docType,
        language: lang,
        reason: docReason,
      });
      setGeneratedDoc(doc);
    } finally {
      setBusy(false);
    }
  };

  const handleRecheckConflict = async () => {
    setBusy(true);
    try {
      await getApiClientService().runConflictCheck(
        dossier.id,
        detail.participants.map((p) => ({...p})),
        `${dossier.parcel_location_ar} ${dossier.parcel_location_fr}`,
      );
      const fresh = await getApiClientService().getDossierDetail(
        dossier.id,
        role,
      );
      onUpdated(fresh);
    } finally {
      setBusy(false);
    }
  };

  const currentIdx = MAIN_LIFECYCLE.indexOf(dossier.state);

  return (
    <div className="space-y-6">
      {/* 8-State Procedural Stepper & Guarded Transition Controls */}
      <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg text-on-surface">
            <span className="taieb-numeral text-xs font-medium">01</span>
            {t(
              'دورة حياة المأمورية القانونية (8 مراحل)',
              'Machine à États Procédurale (8 Étapes)',
            )}
          </h2>
          <ProvisionBadge status={dossier.provision_status} lang={lang} />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {MAIN_LIFECYCLE.map((st, idx) => {
            const isCurrent = dossier.state === st;
            const isPast = currentIdx > idx;
            return (
              <div
                key={st}
                className={`rounded-lg border p-2 text-xs ${
                  isCurrent
                    ? 'border-primary bg-primary text-on-primary font-semibold'
                    : isPast
                      ? 'border-success/35 bg-success-container/60 text-on-success-container'
                      : 'border-outline-variant bg-surface-subtle text-on-surface-variant'
                }`}>
                <div className="flex items-center justify-between">
                  <span className="bidi-ltr font-code text-[10px]">
                    {idx + 1}
                  </span>
                  {isPast ? <CheckCircle2 className="h-3 w-3" /> : null}
                </div>
                <div className="mt-1 leading-snug">
                  {STATE_LABELS[st]?.[lang] ?? st}
                </div>
              </div>
            );
          })}
        </div>

        {/* Transition Actions */}
        {detail.allowed_next_states.length > 0 && (
          <div className="space-y-3 border-t border-outline-variant pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <input
                dir="auto"
                value={transitionNote}
                onChange={(e) => {
                  setTransitionNote(e.target.value);
                }}
                placeholder={t(
                  'ملاحظة إجرائية اختيارية تدوّن في سجل التدقيق...',
                  'Note procédurale optionnelle pour le journal d’audit…',
                )}
                className="min-w-[240px] flex-1 rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs"
              />
              {detail.allowed_next_states.map((nextSt) => (
                <button
                  key={nextSt}
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    void handleTransition(nextSt);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    nextSt === 'RECUSAL_REQUESTED'
                      ? 'bg-danger text-on-primary hover:opacity-95'
                      : 'bg-primary text-on-primary hover:bg-primary-hover'
                  }`}>
                  → {STATE_LABELS[nextSt]?.[lang] ?? nextSt}
                </button>
              ))}
              {dossier.provision_status === 'UNPAID' &&
                detail.allowed_next_states.includes('ACTIVE_INVESTIGATION') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      void handleTransition('ACTIVE_INVESTIGATION', {
                        provision_status: 'WAIVED',
                      });
                    }}
                    className="rounded-lg border border-secondary bg-secondary-container px-3 py-1.5 text-xs font-semibold text-on-secondary-container">
                    {t(
                      'تجاوز التسبقة (مساعدة عدلية) وبدء الأعمال',
                      'Dispenser provision & démarrer',
                    )}
                  </button>
                )}
            </div>

            {transitionError && (
              <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger-container p-3 text-xs text-on-danger-container">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{transitionError}</span>
              </div>
            )}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Statutory Clocks + Verbatim Mission Questions */}
        <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
          <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
            <Clock className="h-4 w-4 text-warning" />
            {t('الآجال القانونية ونص المأمورية', 'Horloges Légales & Questions de Mission')}
          </h3>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-lg border border-outline-variant bg-surface-subtle p-3">
              <div className="text-on-surface-variant">{t('تاريخ التبليغ', 'Notification Greffe')}</div>
              <div className="mt-1 font-semibold">{formatDateTime(dossier.notified_at, lang)}</div>
            </div>
            <div className="rounded-lg border border-warning/30 bg-warning-container/40 p-3">
              <div className="text-on-warning-container">{t('أجل 5 أيام للتجريح (ف 103)', 'Fenêtre 5j Récusation (Art. 103)')}</div>
              <div className="mt-1 font-semibold">{formatDateTime(dossier.recusal_deadline_at, lang)}</div>
            </div>
            <div className="rounded-lg border border-outline-variant bg-surface-subtle p-3">
              <div className="text-on-surface-variant">{t('أجل إيداع التقرير', 'Échéance Rapport')}</div>
              <div className="mt-1 font-semibold">{formatDateTime(dossier.mission_deadline_at, lang)}</div>
            </div>
            <div className="rounded-lg border border-outline-variant bg-surface-subtle p-3">
              <div className="text-on-surface-variant">{t('إعلام 24س بعد الإيداع (ف 111)', 'Avis 24h Post-Dépôt (Art. 111)')}</div>
              <div className="mt-1 font-semibold">
                {dossier.notice_24h_deadline_at
                  ? formatDateTime(dossier.notice_24h_deadline_at, lang)
                  : t('يفعّل آلياً عند الإيداع', 'Activé au dépôt')}
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t border-outline-variant pt-3">
            <div className="text-xs font-bold text-primary">
              {t('نقاط المأمورية المسطرة من المحكمة:', 'Questions Verbatim de la Mission :')}
            </div>
            <ol className="list-decimal space-y-1.5 ps-5 text-xs leading-relaxed text-on-surface">
              {detail.mission_questions.map((q, idx) => (
                <li key={idx} dir="auto">
                  {q}
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Conflict Graph + Participants */}
        <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
              <Users className="h-4 w-4" />
              {t('أطراف النزاع ومخطط تضارب المصالح', 'Parties & Graphe de Conflits')}
            </h3>
            <div className="flex items-center gap-2">
              <ConflictBadge status={dossier.conflict_status} lang={lang} />
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  void handleRecheckConflict();
                }}
                className="rounded border border-outline-variant p-1 text-on-surface-variant hover:border-primary hover:text-primary"
                title={t('إعادة فحص تضارب المصالح', 'Relancer contrôle conflits')}>
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {detail.conflict_result.matches?.length > 0 && (
            <div className="space-y-2">
              {detail.conflict_result.matches.map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-danger/30 bg-danger-container/60 p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-on-danger-container">
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                    {lang === 'ar' ? m.matched_entity_ar : m.matched_entity_fr}
                  </div>
                  <p className="mt-1 text-on-surface">
                    {lang === 'ar' ? m.reason_ar : m.reason_fr}
                  </p>
                  <p className="mt-1 font-medium text-on-danger-container">
                    {lang === 'ar' ? m.recommendation_ar : m.recommendation_fr}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-subtle">
            {detail.participants.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs">
                <div>
                  <span className="font-semibold text-on-surface">{p.name}</span>
                  <span className="ms-2 rounded bg-surface-container px-1.5 py-0.5 text-[10px] font-medium text-on-surface-variant">
                    {p.role}
                  </span>
                </div>
                <div className="bidi-ltr flex items-center gap-3 font-code text-[11px] text-on-surface-variant">
                  {p.cin ? <bdi dir="ltr">CIN: {p.cin}</bdi> : null}
                  {p.phone ? <bdi dir="ltr">{p.phone}</bdi> : null}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Automated Procedural Letter Generator */}
      <section className="paper-sheet space-y-4 rounded-xl border border-outline-variant bg-surface-elevated p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
            <FileText className="h-4 w-4" />
            {t(
              'مولّد المراسلات القضائية الإلزامية (عربي / فرنسي)',
              'Générateur de Courriers Judiciaires Officiels (AR / FR)',
            )}
          </h3>
          <input
            dir="auto"
            value={docReason}
            onChange={(e) => {
              setDocReason(e.target.value);
            }}
            placeholder={t('السبب (للتجريح أو التمديد)...', 'Motif (récusation ou prorogation)…')}
            className="min-w-[220px] rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              void handleGenerateDoc('RECUSAL_LETTER');
            }}
            className="rounded-lg border border-danger/35 bg-danger-container/50 px-3 py-1.5 text-xs font-semibold text-on-danger-container hover:bg-danger-container">
            {t('مطلب إعفاء / تجريح (قبل اليوم 5)', 'Lettre de Récusation (< 5j)')}
          </button>
          <button
            type="button"
            onClick={() => {
              void handleGenerateDoc('EXTENSION_REQUEST');
            }}
            className="rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary">
            {t('مطلب تمديد أجل (+30 يوم)', 'Demande de Prorogation (+30j)')}
          </button>
          <button
            type="button"
            onClick={() => {
              void handleGenerateDoc('DEPOSIT_SLIP');
            }}
            className="rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs font-semibold text-on-surface hover:border-primary">
            {t('بطاقة إيداع بالكتابة (Bordereau)', 'Bordereau de Dépôt au Greffe')}
          </button>
          <button
            type="button"
            onClick={() => {
              void handleGenerateDoc('NOTICE_24H');
            }}
            className="rounded-lg border border-secondary/35 bg-secondary-container/60 px-3 py-1.5 text-xs font-semibold text-on-secondary-container hover:bg-secondary-container">
            {t('إعلام 24 ساعة للأطراف (ف 111)', 'Avis Recommandé 24h (Art. 111)')}
          </button>
        </div>

        {generatedDoc && (
          <div className="space-y-2 rounded-lg border border-outline bg-surface-subtle p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-primary">
                {generatedDoc.title}
              </div>
              <HashChip hash={generatedDoc.sha256_hash} label="SHA-256" />
            </div>
            <pre
              dir="auto"
              className="whitespace-pre-wrap rounded border border-outline-variant bg-surface-elevated p-4 font-sans text-xs leading-relaxed text-on-surface">
              {generatedDoc.content_markdown}
            </pre>
          </div>
        )}
      </section>
    </div>
  );
}
