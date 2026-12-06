import {
  FileCheck2,
  Mail,
  MessageSquare,
  Send,
  Smartphone,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../../api/supabase_api';
import {DossierDetail} from '../../api/types';
import {HashChip} from '../../components/StatusBadges';
import {formatDateTime, useAppContext} from '../../lib/i18n';

interface Props {
  detail: DossierDetail;
  onUpdated: (next: DossierDetail) => void;
}

/** Adversarial Contradictoire Manager: Summonses (La Poste RR / Huissier), Bordereaux, Dires, & Zero-Trust Portal Tokens. */
export function AdversarialTab({detail, onUpdated}: Props) {
  const {lang, role, t} = useAppContext();
  const [errorMsg, setErrorMsg] = react.useState('');
  const [statusMsg, setStatusMsg] = react.useState('');

  // Summons form
  const [participantId, setParticipantId] = react.useState(
    detail.participants[0]?.id ?? '',
  );
  const [channel, setChannel] = react.useState('LA_POSTE_RR');
  const [inspectionDate, setInspectionDate] = react.useState('2026-12-18 10:00');
  const gpsCoords = '35°25\'12.10"N - 10°58\'14.20"E';
  const [sendSms, setSendSms] = react.useState(true);

  // Piece form
  const [pieceSide, setPieceSide] = react.useState('PLAINTIFF');
  const [pieceTitleAr, setPieceTitleAr] = react.useState('');
  const [pieceTitleFr, setPieceTitleFr] = react.useState('');
  const [pieceFile, setPieceFile] = react.useState('piece_contradictoire.pdf');

  // Dire response drafts keyed by dire.id
  const [direDrafts, setDireDrafts] = react.useState<
    Record<string, {ar: string; fr: string}>
  >({});

  const canIssueSummons =
    role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK';
  const canRespondDires =
    role === 'PRINCIPAL_EXPERT' || role === 'CO_EXPERT';

  const handleIssueSummons = async (e: react.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    const pt = detail.participants.find((p) => p.id === participantId);
    try {
      const next = await getApiClientService().issueSummons(
        detail.dossier.id,
        role,
        {
          participant_id: pt?.id ?? '',
          participant_name: pt?.name ?? 'الطرف المعني',
          channel,
          inspection_date: inspectionDate,
          gps_coords: gpsCoords,
          send_sms: sendSms,
          send_whatsapp: sendSms,
        },
      );
      onUpdated(next);
      setStatusMsg(
        t(
          'تم إصدار الاستدعاء وتسجيل رقم التتبع البريدي/العدل المنفذ في سجل التدقيق.',
          'Convocation émise et numéro de suivi enregistré au journal contradictoire.',
        ),
      );
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleMarkDelivered = async (summonsId: string, nextStatus: string) => {
    setErrorMsg('');
    try {
      const next = await getApiClientService().updateSummonsStatus({
        dossierId: detail.dossier.id,
        summonsId,
        deliveryStatus: nextStatus,
        sendSmsReminder: true,
        role,
      });
      onUpdated(next);
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleAddPiece = async (e: react.FormEvent) => {
    e.preventDefault();
    if (!pieceTitleAr.trim()) return;
    setErrorMsg('');
    try {
      const next = await getApiClientService().addBordereauPiece(
        detail.dossier.id,
        role,
        {
          submitted_by_name:
            pieceSide === 'PLAINTIFF'
              ? t('محامي المدعي', 'Conseil Demandeur')
              : t('محامي المدعى عليه', 'Conseil Défendeur'),
          submitted_by_side: pieceSide,
          title_ar: pieceTitleAr,
          title_fr: pieceTitleFr || pieceTitleAr,
          file_name: pieceFile,
        },
      );
      onUpdated(next);
      setPieceTitleAr('');
      setPieceTitleFr('');
      setStatusMsg(
        t(
          'تم ترقيم المؤيد وختمه ببصمة SHA-256 وإتاحته للخصم تلقائياً.',
          'Pièce indexée, horodatée en SHA-256 et partagée à la partie adverse.',
        ),
      );
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleSaveDireResponse = async (direId: string, status: string) => {
    setErrorMsg('');
    const existing = detail.dires.find((d) => d.id === direId);
    const draft = direDrafts[direId] ?? {
      ar: existing?.response_ar ?? '',
      fr: existing?.response_fr ?? '',
    };
    try {
      const next = await getApiClientService().respondToDire({
        dossierId: detail.dossier.id,
        direId,
        responseAr: draft.ar,
        responseFr: draft.fr,
        status,
        role,
      });
      onUpdated(next);
      setStatusMsg(
        t(
          'تم حفظ الردّ على الملاحظة وسيتم تجميعه آلياً في التقرير النهائي.',
          'Réponse au dire enregistrée et liée à la compilation du rapport final.',
        ),
      );
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  return (
    <div className="space-y-6">
      {errorMsg && (
        <div className="rounded-lg border border-danger/30 bg-danger-container p-3 text-xs text-on-danger-container">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="rounded-lg border border-success/30 bg-success-container p-3 text-xs text-on-success-container">
          {statusMsg}
        </div>
      )}

      {/* 1. Summons & La Poste Tunisienne / Huissier-Notaire Tracker */}
      <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
        <h3 className="flex items-center gap-2 text-lg text-on-surface">
          <span className="taieb-numeral text-xs font-medium">01</span>
          <Mail className="h-4 w-4 text-accent" />
          {t(
            'الاستدعاءات والتبليغات (البريد التونسي RR...TN / عدل منفذ) وتذكير SMS',
            'Convocations (La Poste Tunisienne RR…TN / Huissier-Notaire) & Rappels SMS',
          )}
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-start text-xs">
            <thead className="border-b border-outline-variant bg-surface-subtle text-on-surface-variant">
              <tr>
                <th className="px-3 py-2 text-start">{t('الطرف', 'Destinataire')}</th>
                <th className="px-3 py-2 text-start">{t('الوسيلة والمرجع', 'Canal & Code Suivi')}</th>
                <th className="px-3 py-2 text-start">{t('موعد الاختبار', 'Date Constat')}</th>
                <th className="px-3 py-2 text-start">{t('الإعلام بالبلوغ (AR)', 'Statut AR')}</th>
                <th className="px-3 py-2 text-end">{t('إجراءات', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant">
              {detail.summonses.map((s) => (
                <tr key={s.id}>
                  <td className="px-3 py-2.5 font-medium text-on-surface">
                    {s.participant_name}
                    {s.sms_reminder_sent ? (
                      <span className="ms-2 inline-flex items-center gap-0.5 rounded bg-surface-container px-1.5 py-0.5 text-[10px] text-on-surface-variant">
                        <Smartphone className="h-2.5 w-2.5" />
                        SMS
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="bidi-ltr rounded bg-primary-container px-1.5 py-0.5 font-code text-[11px] font-semibold text-on-primary-container">
                      {s.tracking_code}
                    </span>
                    <div className="mt-0.5 text-[10px] text-on-surface-variant">
                      {s.channel === 'HUISSIER_NOTAIRE'
                        ? t('عدل منفذ', 'Huissier-Notaire')
                        : t('البريد التونسي (مضمون الوصول)', 'La Poste Tunisienne (RR)')}
                    </div>
                  </td>
                  <td className="bidi-ltr px-3 py-2.5 font-code text-[11px]">
                    {s.inspection_date}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                        s.delivery_status === 'DELIVERED_AR' ||
                        s.delivery_status === 'BAILIFF_SERVED'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-warning-container text-on-warning-container'
                      }`}>
                      {s.delivery_status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-end">
                    {canIssueSummons &&
                      s.delivery_status !== 'DELIVERED_AR' &&
                      s.delivery_status !== 'BAILIFF_SERVED' && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleMarkDelivered(
                              s.id,
                              s.channel === 'HUISSIER_NOTAIRE'
                                ? 'BAILIFF_SERVED'
                                : 'DELIVERED_AR',
                            );
                          }}
                          className="rounded border border-success/40 bg-success-container/60 px-2 py-1 text-[11px] font-semibold text-on-success-container hover:bg-success-container">
                          {t('تأكيد البلوغ (AR)', 'Confirmer AR')}
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canIssueSummons && (
          <form
            onSubmit={handleIssueSummons}
            className="grid grid-cols-1 gap-3 border-t border-outline-variant pt-4 sm:grid-cols-5">
            <select
              value={participantId}
              onChange={(e) => {
                setParticipantId(e.target.value);
              }}
              className="rounded-lg border border-outline-variant bg-surface-subtle px-2.5 py-2 text-xs sm:col-span-2">
              {detail.participants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.role})
                </option>
              ))}
            </select>
            <select
              value={channel}
              onChange={(e) => {
                setChannel(e.target.value);
              }}
              className="rounded-lg border border-outline-variant bg-surface-subtle px-2.5 py-2 text-xs">
              <option value="LA_POSTE_RR">{t('البريد المضمون RR', 'La Poste RR')}</option>
              <option value="HUISSIER_NOTAIRE">{t('عدل منفذ', 'Huissier-Notaire')}</option>
            </select>
            <input
              dir="ltr"
              value={inspectionDate}
              onChange={(e) => {
                setInspectionDate(e.target.value);
              }}
              className="rounded-lg border border-outline-variant bg-surface-subtle px-2.5 py-2 font-code text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-on-primary hover:bg-primary-hover">
              <Send className="h-3.5 w-3.5" />
              {t('إصدار استدعاء', 'Convoquer')}
            </button>
            <label className="flex items-center gap-2 text-[11px] text-on-surface-variant sm:col-span-5">
              <input
                type="checkbox"
                checked={sendSms}
                onChange={(e) => {
                  setSendSms(e.target.checked);
                }}
                className="accent-primary"
              />
              {t(
                'إرسال تذكير فوري عبر SMS/WhatsApp بموعد المعاينة والإحداثيات (مكمّل ولا يعوّض البريد المضمون القانوني)',
                'Envoyer un rappel SMS/WhatsApp avec date & GPS (complémentaire, ne remplace jamais la lettre recommandée légale)',
              )}
            </label>
          </form>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 2. Contradictory Pieces (Bordereaux de pièces) */}
        <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <h3 className="flex items-center gap-2 text-lg text-on-surface">
            <span className="taieb-numeral text-xs font-medium">02</span>
            <FileCheck2 className="h-4 w-4 text-accent" />
            {t('تبادل المؤيدات (Bordereau Contradictoire)', 'Bordereau de Pièces Contradictoire')}
          </h3>

          <div className="space-y-2.5">
            {detail.pieces.map((pc) => (
              <div
                key={pc.id}
                className="rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-on-surface">
                    #{pc.index_number} — {lang === 'ar' ? pc.title_ar : pc.title_fr}
                  </span>
                  <span className="rounded bg-secondary-container px-1.5 py-0.5 text-[10px] font-medium text-on-secondary-container">
                    {t('متاح للخصم', 'Partagé adverse')}
                  </span>
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant">
                  {pc.submitted_by_name} • {pc.file_name} • {formatDateTime(pc.watermarked_at, lang)}
                </div>
                <div className="mt-2">
                  <HashChip hash={pc.sha256_hash} label="SHA-256" />
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddPiece} className="space-y-2 border-t border-outline-variant pt-3">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={pieceSide}
                onChange={(e) => {
                  setPieceSide(e.target.value);
                }}
                className="rounded border border-outline-variant bg-surface-subtle px-2 py-1.5 text-xs">
                <option value="PLAINTIFF">{t('المدعي', 'Demandeur')}</option>
                <option value="DEFENDANT">{t('المدعى عليه', 'Défendeur')}</option>
              </select>
              <input
                dir="ltr"
                value={pieceFile}
                onChange={(e) => {
                  setPieceFile(e.target.value);
                }}
                className="rounded border border-outline-variant bg-surface-subtle px-2 py-1.5 font-code text-xs"
              />
            </div>
            <input
              dir="rtl"
              required
              value={pieceTitleAr}
              onChange={(e) => {
                setPieceTitleAr(e.target.value);
              }}
              placeholder="عنوان المؤيد المودع بالعربية..."
              className="w-full rounded border border-outline-variant bg-surface-subtle px-2.5 py-1.5 text-xs"
            />
            <input
              dir="ltr"
              value={pieceTitleFr}
              onChange={(e) => {
                setPieceTitleFr(e.target.value);
              }}
              placeholder="Intitulé de la pièce (FR)..."
              className="w-full rounded border border-outline-variant bg-surface-subtle px-2.5 py-1.5 text-xs"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-secondary px-3 py-2 text-xs font-semibold text-on-secondary hover:opacity-95">
              {t('إضافة مؤيد وختم SHA-256 للمواجهة', 'Indexer & sceller SHA-256')}
            </button>
          </form>
        </section>

        {/* 3. Dires & Expert Responses + Zero-Trust Portal Links */}
        <section className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <h3 className="flex items-center gap-2 text-lg text-on-surface">
            <span className="taieb-numeral text-xs font-medium">03</span>
            <MessageSquare className="h-4 w-4 text-accent" />
            {t('ملاحظات المحامين (Dires) والردّ المبرمَج بالتقرير', 'Dires des Conseils & Réponse aux Dires')}
          </h3>

          {detail.dires.length === 0 ? (
            <p className="text-xs text-on-surface-variant">
              {t('لا توجد ملاحظات مسجلة حالياً في هذا الملف.', 'Aucun dire soumis pour le moment sur ce dossier.')}
            </p>
          ) : (
            <div className="space-y-3">
              {detail.dires.map((dr) => {
                const draft = direDrafts[dr.id] ?? {
                  ar: dr.response_ar,
                  fr: dr.response_fr,
                };
                return (
                  <div
                    key={dr.id}
                    className="space-y-2 rounded-lg border border-outline-variant bg-surface-subtle p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-on-surface">
                        {dr.submitted_by_name}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                          dr.status === 'FINALIZED'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}>
                        {dr.status}
                      </span>
                    </div>
                    <p dir="auto" className="text-on-surface">
                      {lang === 'ar' ? dr.observation_ar : dr.observation_fr}
                    </p>
                    {canRespondDires && (
                      <div className="space-y-2 border-t border-outline-variant pt-2">
                        <textarea
                          dir="rtl"
                          rows={2}
                          value={draft.ar}
                          onChange={(e) => {
                            setDireDrafts({
                              ...direDrafts,
                              [dr.id]: {...draft, ar: e.target.value},
                            });
                          }}
                          placeholder="رد الخبير بالعربية (يُدمج تلقائياً في التقرير)..."
                          className="w-full rounded border border-outline-variant bg-surface-elevated p-2 text-xs"
                        />
                        <textarea
                          dir="ltr"
                          rows={2}
                          value={draft.fr}
                          onChange={(e) => {
                            setDireDrafts({
                              ...direDrafts,
                              [dr.id]: {...draft, fr: e.target.value},
                            });
                          }}
                          placeholder="Réponse de l'expert (FR)…"
                          className="w-full rounded border border-outline-variant bg-surface-elevated p-2 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void handleSaveDireResponse(dr.id, 'DRAFT_RESPONSE');
                            }}
                            className="rounded border border-outline-variant bg-surface-elevated px-2.5 py-1 text-[11px] font-medium hover:border-primary">
                            {t('حفظ مسودة', 'Brouillon')}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              void handleSaveDireResponse(dr.id, 'FINALIZED');
                            }}
                            className="rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-on-primary hover:bg-primary-hover">
                            {t('اعتماد للدمج بالتقرير النهائي', 'Finaliser pour rapport')}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
