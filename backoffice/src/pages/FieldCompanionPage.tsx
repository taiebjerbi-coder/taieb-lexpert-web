import {
  Camera,
  CloudUpload,
  Compass,
  MapPin,
  Ruler,
  ShieldCheck,
  UserCheck,
  WifiOff,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {DossierSummary} from '../api/types';
import {SignaturePad} from '../components/SignaturePad';
import {HashChip} from '../components/StatusBadges';
import {formatDateTime, useAppContext} from '../lib/i18n';
import {
  computeClientSha256,
  formatGpsToDms,
  listOfflineQueue,
  OfflineConstatItem,
  queueOfflineItem,
  removeOfflineItems,
} from '../lib/offline_db';

/** Offline-First Field Inspection (Constat) Mobile Companion with IndexedDB queue, SHA-256 stamping, GPS DMS, & Digital Attendance Sheet. */
export function FieldCompanionPage() {
  const {lang, role, simulateOffline, setSimulateOffline, refreshOfflineCount, t} =
    useAppContext();

  const [dossiers, setDossiers] = react.useState<DossierSummary[]>([]);
  const [selectedDossierId, setSelectedDossierId] =
    react.useState('dos-2026-1563');
  const [queue, setQueue] = react.useState<OfflineConstatItem[]>([]);
  const [syncMessage, setSyncMessage] = react.useState('');
  const [syncing, setSyncing] = react.useState(false);

  // Evidence capture form
  const [evidenceType, setEvidenceType] = react.useState('PHOTO_MEASUREMENT');
  const [captionAr, setCaptionAr] = react.useState('');
  const [captionFr, setCaptionFr] = react.useState('');
  const [lat, setLat] = react.useState('35.420028');
  const [lng, setLng] = react.useState('10.970611');
  const [measureLabel, setMeasureLabel] = react.useState('المساحة / الطول المقاس');
  const [measureValue, setMeasureValue] = react.useState('');

  // 4-side parcel area calculator (from Template C File)
  const [sideSouth, setSideSouth] = react.useState('56.60');
  const [sideEast, setSideEast] = react.useState('74.00');
  const [sideNorth, setSideNorth] = react.useState('49.60');
  const [sideWest, setSideWest] = react.useState('76.00');

  // Digital attendance sheet (Feuille de Présence)
  const [attendeeName, setAttendeeName] = react.useState('');
  const [attendeeRole, setAttendeeRole] = react.useState('PLAINTIFF');
  const [cinNumber, setCinNumber] = react.useState('');
  const [cinIssued, setCinIssued] = react.useState('2022-05-10');
  const [profession, setProfession] = react.useState('فلاح');
  const [refusedToSign, setRefusedToSign] = react.useState(false);
  const [refusalNote, setRefusalNote] = react.useState('');
  const [signatureUri, setSignatureUri] = react.useState('');

  const loadQueue = react.useCallback(async () => {
    const items = await listOfflineQueue();
    setQueue(items);
    await refreshOfflineCount();
  }, [refreshOfflineCount]);

  react.useEffect(() => {
    void loadQueue();
    getApiClientService()
      .listDossiers({role})
      .then((list) => {
        setDossiers(list);
        if (list.length > 0 && !list.some((d) => d.id === selectedDossierId)) {
          setSelectedDossierId(list[0].id);
        }
      })
      .catch(() => {});
  }, [role, loadQueue, selectedDossierId]);

  const activeDossier = dossiers.find((d) => d.id === selectedDossierId);
  const computedDms = formatGpsToDms(
    Number(lat) || 35.42,
    Number(lng) || 10.97,
  );

  // Average-sides Tunisian parcel estimation ((S+N)/2 * (E+W)/2)
  const avgHorizontal = ((Number(sideSouth) || 0) + (Number(sideNorth) || 0)) / 2;
  const avgVertical = ((Number(sideEast) || 0) + (Number(sideWest) || 0)) / 2;
  const estimatedAreaM2 = Math.round(avgHorizontal * avgVertical);

  const handleCaptureBrowserGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
      },
      () => {
        // Keep default Tunisian coastal coordinates if geolocation permission declined
      },
    );
  };

  const handleSaveEvidence = async (e: react.FormEvent) => {
    e.preventDefault();
    if (!selectedDossierId) return;
    const capturedAt = new Date().toISOString();
    const rawFingerprint = `${selectedDossierId}|${evidenceType}|${captionAr}|${lat},${lng}|${measureValue}|${capturedAt}`;
    const sha256 = await computeClientSha256(rawFingerprint);
    const item: OfflineConstatItem = {
      localId: `loc-ev-${Date.now()}`,
      dossierId: selectedDossierId,
      caseNumber: activeDossier?.case_number ?? selectedDossierId,
      kind: 'EVIDENCE',
      capturedAt,
      capturedOffline: simulateOffline || !navigator.onLine,
      evidence_type: evidenceType,
      caption_ar: captionAr || 'معاينة ميدانية موثقة بالإحداثيات والبصمة الرقمية',
      caption_fr: captionFr || 'Constat de terrain horodaté et géolocalisé',
      gps_decimal: `${lat}, ${lng}`,
      gps_dms: computedDms,
      measurement_label: measureLabel,
      measurement_value: measureValue || `${estimatedAreaM2} m²`,
      sha256_hash: sha256,
      included_in_report: true,
    };

    if (simulateOffline || !navigator.onLine) {
      await queueOfflineItem(item);
      await loadQueue();
      setSyncMessage(
        t(
          'تم الحفظ محلياً في IndexedDB بانتظار استعادة الاتصال.',
          'Enregistré localement dans IndexedDB en attente de synchronisation.',
        ),
      );
    } else {
      await getApiClientService().syncConstatEvidence(selectedDossierId, role, [
        {...item},
      ]);
      setSyncMessage(
        t(
          `تم تسجيل الدليل ومزامنته فورياً ببصمة SHA-256 (${sha256.slice(0, 12)}…)`,
          `Preuve enregistrée et synchronisée avec empreinte SHA-256 (${sha256.slice(0, 12)}…)`,
        ),
      );
    }
    setCaptionAr('');
    setCaptionFr('');
    setMeasureValue('');
  };

  const handleSaveAttendance = async (e: react.FormEvent) => {
    e.preventDefault();
    if (!selectedDossierId || !attendeeName.trim()) return;
    const capturedAt = new Date().toISOString();
    const item: OfflineConstatItem = {
      localId: `loc-att-${Date.now()}`,
      dossierId: selectedDossierId,
      caseNumber: activeDossier?.case_number ?? selectedDossierId,
      kind: 'ATTENDANCE',
      capturedAt,
      capturedOffline: simulateOffline || !navigator.onLine,
      attendee_name: attendeeName.trim(),
      attendee_role: attendeeRole,
      cin_number: cinNumber.trim() || '00000000',
      cin_issued_date: cinIssued,
      profession,
      signed: !refusedToSign,
      refusal_note: refusedToSign
        ? refusalNote || 'حضر المعاينة ورفض الإمضاء على بطاقة الحضور.'
        : '',
      signature_data_uri: refusedToSign ? '' : signatureUri,
      recorded_at: capturedAt,
    };

    if (simulateOffline || !navigator.onLine) {
      await queueOfflineItem(item);
      await loadQueue();
      setSyncMessage(
        t(
          'تم حفظ بطاقة الحضور محلياً في IndexedDB (وضع أوفلاين).',
          'Feuille de présence mise en file IndexedDB (hors-ligne).',
        ),
      );
    } else {
      await getApiClientService().syncConstatEvidence(selectedDossierId, role, [
        {...item},
      ]);
      setSyncMessage(
        t(
          'تمت مزامنة حضور الطرف والإمضاء الرقمي مباشرة مع الملف.',
          'Présence et signature électronique synchronisées dans le dossier.',
        ),
      );
    }
    setAttendeeName('');
    setCinNumber('');
    setRefusalNote('');
  };

  const handleSyncAllQueue = async () => {
    if (queue.length === 0) return;
    setSyncing(true);
    setSyncMessage('');
    try {
      const byDossier = new Map<string, OfflineConstatItem[]>();
      for (const item of queue) {
        const arr = byDossier.get(item.dossierId) ?? [];
        arr.push(item);
        byDossier.set(item.dossierId, arr);
      }
      let total = 0;
      const syncedIds: string[] = [];
      for (const [dosId, items] of byDossier.entries()) {
        const res = await getApiClientService().syncConstatEvidence(
          dosId,
          role,
          items.map((it) => ({...it})),
        );
        total += res.syncedCount;
        for (const it of items) {
          syncedIds.push(it.localId);
        }
      }
      await removeOfflineItems(syncedIds);
      await loadQueue();
      setSimulateOffline(false);
      setSyncMessage(
        t(
          `تمت مزامنة ${total} عنصر ميداني بنجاح مع التحقق من بصمة SHA-256.`,
          `${total} élément(s) terrain synchronisé(s) avec succès et scellés en SHA-256.`,
        ),
      );
    } catch (err) {
      setSyncMessage(String(err));
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-outline-variant pb-6">
        <div className="max-w-3xl space-y-2">
          <div className="taieb-eyebrow">
            {t('المعاينة الميدانية · أوفلاين + GPS + SHA-256', 'CONSTAT TERRAIN · PWA HORS-LIGNE & GPS')}
          </div>
          <h1 className="text-3xl leading-tight text-on-surface">
            {t(
              'المرافق الميداني للمعاينة (Constat) — جاهز للعمل دون إنترنت',
              'Compagnon Mobile de Constat Terrain — Résilient Hors-Ligne (PWA)',
            )}
          </h1>
          <p className="text-sm text-on-surface-variant">
            {t(
              'تخزين محلي في IndexedDB للقطع الريفية والمناطق ضعيفة التغطية مع بصمة SHA-256 وإحداثيات GPS وبطاقة حضور إلكترونية.',
              'Capture locale IndexedDB pour parcelles rurales et zones hors réseau : empreintes SHA-256, coordonnées GPS DMS et feuille de présence tactile.',
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            id="field-dossier-select"
            value={selectedDossierId}
            onChange={(e) => {
              setSelectedDossierId(e.target.value);
            }}
            className="rounded-[2px] border border-outline-variant bg-surface-elevated px-3 py-2 text-sm font-medium">
            {dossiers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.case_number} — {lang === 'ar' ? d.court_name_ar : d.court_name_fr}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Offline Queue Banner */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
          simulateOffline
            ? 'border-warning/40 bg-warning-container/60'
            : 'border-outline-variant bg-surface-elevated'
        }`}>
        <div className="flex items-center gap-3 text-sm">
          {simulateOffline ? (
            <WifiOff className="h-5 w-5 text-warning" />
          ) : (
            <ShieldCheck className="h-5 w-5 text-success" />
          )}
          <div>
            <div className="font-semibold text-on-surface">
              {simulateOffline
                ? t(
                    'وضع الميدان دون اتصال مفعّل — التسجيلات تحفظ محلياً في IndexedDB',
                    'Mode Hors-Ligne actif — Captures stockées localement dans IndexedDB',
                  )
                : t(
                    'الاتصال متاح — المزامنة المباشرة مع الخادم مفعّلة',
                    'Connexion active — Synchronisation directe vers le dossier',
                  )}
            </div>
            <div className="text-xs text-on-surface-variant">
              {t(
                `عناصر في طابور IndexedDB بانتظار الإرسال: ${queue.length}`,
                `Éléments en file locale IndexedDB : ${queue.length}`,
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSimulateOffline(!simulateOffline);
            }}
            className="rounded-lg border border-outline bg-surface-elevated px-3 py-1.5 text-xs font-medium text-on-surface hover:border-primary">
            {simulateOffline
              ? t('العودة للوضع المتصل', 'Repasser en ligne')
              : t('محاكاة انقطاع الشبكة (أوفلاين)', 'Simuler hors-ligne')}
          </button>
          {queue.length > 0 && (
            <button
              type="button"
              id="sync-offline-queue-btn"
              disabled={syncing}
              onClick={() => {
                void handleSyncAllQueue();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-secondary px-3.5 py-1.5 text-xs font-semibold text-on-secondary hover:opacity-95 disabled:opacity-50">
              <CloudUpload className="h-4 w-4" />
              {syncing
                ? t('جاري المزامنة...', 'Synchronisation…')
                : t(`مزامنة الكل (${queue.length})`, `Synchroniser (${queue.length})`)}
            </button>
          )}
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-lg border border-success/30 bg-success-container px-4 py-3 text-sm font-medium text-on-success-container">
          {syncMessage}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Geotagged + SHA-256 Evidence Capture & 4-Side Geometry Calculator */}
        <form
          onSubmit={handleSaveEvidence}
          className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-lg text-on-surface">
              <span className="taieb-numeral text-xs font-medium">01</span>
              <Camera className="h-4 w-4 text-accent" />
              {t('التقاط دليل ميداني موثّق (GPS + SHA-256)', 'Capture de Preuve Vérifiable (GPS + SHA-256)')}
            </h2>
            <button
              type="button"
              onClick={handleCaptureBrowserGps}
              className="inline-flex items-center gap-1 rounded border border-outline-variant px-2.5 py-1 text-xs font-medium hover:border-primary">
              <MapPin className="h-3.5 w-3.5 text-secondary" />
              {t('تحديد GPS', 'GPS Live')}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                {t('نوع المعاينة', 'Type de Constat')}
              </label>
              <select
                value={evidenceType}
                onChange={(e) => {
                  setEvidenceType(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-xs">
                <option value="PHOTO_MEASUREMENT">{t('صورة موثقة ومقاس', 'Photo horodatée & cote')}</option>
                <option value="LASER_DISTANCE">{t('قيس ليزري (Télémètre)', 'Mesure télémètre laser')}</option>
                <option value="GPS_SURVEY">{t('مسح إحداثيات وحدود', 'Relevé GPS & bornage')}</option>
                <option value="VOICE_MEMO">{t('مذكرة صوتية مفرغة', 'Mémo vocal transcrit')}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-on-surface-variant">
                {t('الإحداثيات بصيغة المحاكم (DMS)', 'Format DMS Judiciaire')}
              </label>
              <div className="bidi-ltr flex items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container/60 px-2.5 py-2 font-code text-[11px] text-on-surface">
                <Compass className="h-3.5 w-3.5 shrink-0 text-secondary" />
                <span className="truncate">{computedDms}</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">Latitude</label>
              <input
                dir="ltr"
                value={lat}
                onChange={(e) => {
                  setLat(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 font-code text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">Longitude</label>
              <input
                dir="ltr"
                value={lng}
                onChange={(e) => {
                  setLng(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 font-code text-xs"
              />
            </div>
          </div>

          {/* 4-Side Tunisian Parcel Geometry Calculator */}
          <div className="space-y-2 rounded-lg border border-outline-variant bg-surface-subtle p-3">
            <div className="flex items-center justify-between text-xs font-semibold text-primary">
              <span className="inline-flex items-center gap-1.5">
                <Ruler className="h-3.5 w-3.5" />
                {t('حاسبة قياس الأضلاع الأربعة (قبلة / شرقا / جوفا / غربا)', 'Calculateur 4 Côtés (Sud / Est / Nord / Ouest)')}
              </span>
              <span className="bidi-ltr rounded bg-secondary-container px-2 py-0.5 font-code text-on-secondary-container">
                ≈ {estimatedAreaM2} m²
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                {label: t('قبلة (م)', 'Sud (m)'), val: sideSouth, set: setSideSouth},
                {label: t('شرقا (م)', 'Est (m)'), val: sideEast, set: setSideEast},
                {label: t('جوفا (م)', 'Nord (m)'), val: sideNorth, set: setSideNorth},
                {label: t('غربا (م)', 'Ouest (m)'), val: sideWest, set: setSideWest},
              ].map((s, idx) => (
                <div key={idx}>
                  <span className="block text-[10px] text-on-surface-variant">{s.label}</span>
                  <input
                    dir="ltr"
                    type="number"
                    step="0.01"
                    value={s.val}
                    onChange={(e) => {
                      s.set(e.target.value);
                    }}
                    className="mt-0.5 w-full rounded border border-outline-variant bg-surface-elevated px-2 py-1 font-code text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('تسمية القياس', 'Libellé de mesure')}
              </label>
              <input
                dir="auto"
                value={measureLabel}
                onChange={(e) => {
                  setMeasureLabel(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('القيمة المقاسة', 'Valeur relevée')}
              </label>
              <input
                dir="auto"
                value={measureValue}
                onChange={(e) => {
                  setMeasureValue(e.target.value);
                }}
                placeholder={`${estimatedAreaM2} m² / 0.30 m`}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">
              {t('الوصف الميداني (بالعربية)', 'Légende de constat (Arabe)')}
            </label>
            <input
              dir="rtl"
              required
              value={captionAr}
              onChange={(e) => {
                setCaptionAr(e.target.value);
              }}
              placeholder="مثال: معاينة الحد الشرقي المجسم بخندق وإحصاء 20 أصل زيتون..."
              className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-on-surface-variant">
              {t('الوصف الميداني (بالفرنسية)', 'Légende technique (Français)')}
            </label>
            <input
              dir="ltr"
              value={captionFr}
              onChange={(e) => {
                setCaptionFr(e.target.value);
              }}
              placeholder="Ex : Constat limite Est matérialisée par tranchée + 20 oliviers"
              className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            id="save-constat-btn"
            className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary hover:bg-primary-hover">
            {simulateOffline
              ? t('ختم ببصمة SHA-256 وحفظ في IndexedDB', 'Sceller SHA-256 & sauvegarder hors-ligne')
              : t('ختم ببصمة SHA-256 ومزامنة مع الملف', 'Sceller SHA-256 & synchroniser')}
          </button>
        </form>

        {/* Right: Digital Attendance Sheet (Feuille de Présence) */}
        <form
          onSubmit={handleSaveAttendance}
          className="paper-sheet space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <h2 className="flex items-center gap-2 text-lg text-on-surface">
            <span className="taieb-numeral text-xs font-medium">02</span>
            <UserCheck className="h-4 w-4 text-accent" />
            {t('بطاقة الحضور الرقمية (Feuille de Présence)', 'Feuille de Présence Numérique sur Site')}
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('الاسم واللقب الكامل', 'Nom & Prénom complet')}
              </label>
              <input
                dir="auto"
                required
                value={attendeeName}
                onChange={(e) => {
                  setAttendeeName(e.target.value);
                }}
                placeholder="مثال: سامي بن عبد الله"
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('الصفة في النزاع', 'Qualité')}
              </label>
              <select
                value={attendeeRole}
                onChange={(e) => {
                  setAttendeeRole(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-3 py-2 text-sm">
                <option value="PLAINTIFF">{t('المدعي / العارض', 'Demandeur')}</option>
                <option value="DEFENDANT">{t('المدعى عليه / المطلوب', 'Défendeur')}</option>
                <option value="LAWYER">{t('محامي الطرف', 'Avocat / Conseil')}</option>
                <option value="TECH_REP">{t('ممثل فني / شاهد', 'Représentant technique')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('رقم ب ت و (CIN)', 'N° CIN')}
              </label>
              <input
                dir="ltr"
                value={cinNumber}
                onChange={(e) => {
                  setCinNumber(e.target.value);
                }}
                placeholder="00001234"
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-2.5 py-1.5 font-code text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('تاريخ الإصدار', 'Date délivrance')}
              </label>
              <input
                dir="ltr"
                type="date"
                value={cinIssued}
                onChange={(e) => {
                  setCinIssued(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-2 py-1.5 font-code text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('المهنة', 'Profession')}
              </label>
              <input
                dir="auto"
                value={profession}
                onChange={(e) => {
                  setProfession(e.target.value);
                }}
                className="w-full rounded-lg border border-outline-variant bg-surface-subtle px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-on-surface">
            <input
              type="checkbox"
              checked={refusedToSign}
              onChange={(e) => {
                setRefusedToSign(e.target.checked);
              }}
              className="h-4 w-4 accent-danger"
            />
            {t(
              'حضر الطرف ورفض الإمضاء (تدوين ملاحظة الرفض القانونية)',
              "Partie présente ayant refusé de signer (consigner mention légale)",
            )}
          </label>

          {refusedToSign ? (
            <textarea
              dir="auto"
              rows={3}
              value={refusalNote}
              onChange={(e) => {
                setRefusalNote(e.target.value);
              }}
              placeholder={t(
                'اذكر أسباب رفض الإمضاء كما صرح بها الطرف على العين...',
                'Consigner le motif du refus de signature déclaré sur les lieux…',
              )}
              className="w-full rounded-lg border border-danger/30 bg-danger-container/40 p-2.5 text-xs"
            />
          ) : (
            <SignaturePad
              onChange={setSignatureUri}
              clearLabel={t('مسح التوقيع', 'Effacer')}
              hintLabel={t('التوقيع بالقلم أو الإصبع على الشاشة', 'Signature au stylet / doigt')}
            />
          )}

          <button
            type="submit"
            id="save-attendance-btn"
            className="w-full rounded-lg bg-secondary px-4 py-2.5 text-sm font-semibold text-on-secondary hover:opacity-95">
            {t('توثيق الحضور في المحضر الميداني', 'Enregistrer la présence au procès-verbal')}
          </button>
        </form>
      </div>

      {/* Pending IndexedDB Offline Queue Preview */}
      {queue.length > 0 && (
        <section className="paper-sheet space-y-3 rounded-xl border border-warning/35 bg-surface-elevated p-5">
          <h3 className="text-sm font-bold text-primary">
            {t('طابور المزامنة المحلي (IndexedDB)', 'File Locale IndexedDB en Attente de Synchronisation')}
          </h3>
          <div className="divide-y divide-outline-variant">
            {queue.map((item) => (
              <div
                key={item.localId}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div className="space-y-0.5">
                  <span className="bidi-ltr me-2 rounded bg-primary-container px-1.5 py-0.5 font-code font-semibold text-on-primary-container">
                    {item.caseNumber}
                  </span>
                  <span className="font-semibold text-on-surface">
                    {item.kind === 'ATTENDANCE'
                      ? `${t('حضور', 'Présence')}: ${item.attendee_name}`
                      : lang === 'ar'
                        ? item.caption_ar
                        : item.caption_fr}
                  </span>
                  <div className="text-on-surface-variant">
                    {formatDateTime(item.capturedAt, lang)}{' '}
                    {item.gps_dms ? `• ${item.gps_dms}` : ''}
                  </div>
                </div>
                {item.sha256_hash ? <HashChip hash={item.sha256_hash} /> : null}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
