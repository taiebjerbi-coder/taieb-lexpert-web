import {Link} from '@tanstack/react-router';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  FolderOpen,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {
  CalendarEventRecord,
  CalendarEventType,
  CalendarOverview,
  DossierSummary,
} from '../api/types';
import {useAppContext} from '../lib/i18n';

const EVENT_TYPE_LABELS: Record<
  CalendarEventType | 'ALL',
  {ar: string; fr: string}
> = {
  ALL: {ar: 'جميع المواعيد', fr: 'Tous les événements'},
  FIELD_INSPECTION: {ar: 'معاينة ميدانية', fr: 'Constat terrain'},
  DEADLINE: {ar: 'أجل قانوني / إيداع', fr: 'Échéance & Délai'},
  COURT_HEARING: {ar: 'محكمة / إيداع بالكتابة', fr: 'Audience & Greffe'},
  CLIENT_MEETING: {ar: 'اجتماع حريف / محامي', fr: 'Réunion Client / Avocat'},
  PANEL_MEETING: {ar: 'لجنة 3 خبراء', fr: 'Collège 3 Experts'},
};

const SOURCE_LABELS: Record<string, {ar: string; fr: string}> = {
  CUSTOM: {ar: 'أجندة المكتب', fr: 'Agenda Cabinet'},
  DOSSIER_DEADLINE: {ar: 'أجل إيداع تلقائي', fr: 'Délai Dossier'},
  RECUSAL_5D: {ar: 'أجل 5 أيام', fr: 'Fenêtre 5j'},
  NOTICE_24H: {ar: 'إعلام 24 ساعة', fr: 'Avis 24h'},
  SUMMONS: {ar: 'استدعاء معاينة', fr: 'Convocation'},
};

const MONTH_NAMES_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTH_NAMES_AR = [
  'جانفي',
  'فيفري',
  'مارس',
  'أفريل',
  'ماي',
  'جوان',
  'جويلية',
  'أوت',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

const WEEKDAYS_FR = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
const WEEKDAYS_AR = ['إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت', 'أحد'];

interface EventFormState {
  id: string;
  title_fr: string;
  title_ar: string;
  event_date: string;
  event_time: string;
  event_type: CalendarEventType;
  dossier_id: string;
  location: string;
  notes: string;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDate(year: number, monthIdx: number, day: number): string {
  return `${year}-${pad2(monthIdx + 1)}-${pad2(day)}`;
}

/** Tab 02: Cabinet Calendar & Statutory Agenda (Monthly Grid, Auto-Synced Dossier Deadlines, CRUD & .ICS Export). */
export function CalendarPage() {
  const {lang, dir, role, t} = useAppContext();
  const today = react.useMemo(() => new Date(), []);
  const todayIso = toIsoDate(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const [viewYear, setViewYear] = react.useState(today.getFullYear());
  const [viewMonth, setViewMonth] = react.useState(today.getMonth()); // 0..11
  const [selectedDate, setSelectedDate] = react.useState<string>('');
  const [typeFilter, setTypeFilter] = react.useState<string>('ALL');

  const [overview, setOverview] = react.useState<CalendarOverview | null>(null);
  const [dossiers, setDossiers] = react.useState<DossierSummary[]>([]);
  const [loading, setLoading] = react.useState(true);

  const [formOpen, setFormOpen] = react.useState(false);
  const [saving, setSaving] = react.useState(false);
  const [notice, setNotice] = react.useState('');
  const [errorMsg, setErrorMsg] = react.useState('');
  const [form, setForm] = react.useState<EventFormState>({
    id: '',
    title_fr: '',
    title_ar: '',
    event_date: todayIso,
    event_time: '09:30',
    event_type: 'FIELD_INSPECTION',
    dossier_id: '',
    location: '',
    notes: '',
  });

  const monthIso = `${viewYear}-${pad2(viewMonth + 1)}`;

  const loadCalendar = react.useCallback(async () => {
    setLoading(true);
    try {
      const res = await getApiClientService().listCalendarEvents({
        monthIso,
        eventTypeFilter: typeFilter,
        role,
      });
      setOverview(res);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setLoading(false);
    }
  }, [monthIso, typeFilter, role]);

  react.useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  react.useEffect(() => {
    getApiClientService()
      .listDossiers({role})
      .then((list) => {
        setDossiers(list);
      })
      .catch(() => {});
  }, [role]);

  const canManage =
    overview?.can_manage ??
    (role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK');
  const events = overview?.events ?? [];
  const summary = overview?.summary;

  // Group events by YYYY-MM-DD for the monthly grid
  const eventsByDate = react.useMemo(() => {
    const map = new Map<string, CalendarEventRecord[]>();
    for (const ev of events) {
      const list = map.get(ev.event_date) ?? [];
      list.push(ev);
      map.set(ev.event_date, list);
    }
    return map;
  }, [events]);

  // Build Monday-first calendar grid cells (leading blanks + month days + trailing blanks)
  const calendarCells = react.useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS getDay() (0=Sun..6=Sat) to Monday-first offset (0=Mon..6=Sun)
    const startOffset = (firstOfMonth.getDay() + 6) % 7;
    const cells: Array<{day: number | null; iso: string}> = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({day: null, iso: ''});
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({day: d, iso: toIsoDate(viewYear, viewMonth, d)});
    }
    while (cells.length % 7 !== 0) {
      cells.push({day: null, iso: ''});
    }
    return cells;
  }, [viewYear, viewMonth]);

  const displayedAgenda = selectedDate
    ? events.filter((e) => e.event_date === selectedDate)
    : events;

  const shiftMonth = (delta: number) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDate('');
  };

  const jumpToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayIso);
  };

  const openCreateForm = (prefillDate?: string) => {
    setForm({
      id: '',
      title_fr: '',
      title_ar: '',
      event_date: prefillDate || selectedDate || todayIso,
      event_time: '09:30',
      event_type: 'FIELD_INSPECTION',
      dossier_id: '',
      location: '',
      notes: '',
    });
    setNotice('');
    setErrorMsg('');
    setFormOpen(true);
  };

  const openEditForm = (ev: CalendarEventRecord) => {
    setForm({
      id: ev.id,
      title_fr: ev.title_fr,
      title_ar: ev.title_ar,
      event_date: ev.event_date,
      event_time: ev.event_time || '09:30',
      event_type: ev.event_type,
      dossier_id: ev.dossier_id || '',
      location: ev.location || '',
      notes: ev.notes || '',
    });
    setNotice('');
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSave = async (e: react.FormEvent) => {
    e.preventDefault();
    if (!form.title_fr.trim() && !form.title_ar.trim()) return;
    setSaving(true);
    setErrorMsg('');
    setNotice('');
    try {
      await getApiClientService().upsertCalendarEvent(
        {
          id: form.id || undefined,
          title_fr: form.title_fr.trim() || form.title_ar.trim(),
          title_ar: form.title_ar.trim() || form.title_fr.trim(),
          event_date: form.event_date,
          event_time: form.event_time,
          event_type: form.event_type,
          dossier_id: form.dossier_id,
          location: form.location,
          notes: form.notes,
        },
        role,
      );
      setFormOpen(false);
      setNotice(
        t(
          'تم حفظ الموعد في الرزنامة وتوثيقه بسجل التدقيق.',
          "Événement enregistré dans l'agenda et journalisé avec succès.",
        ),
      );
      await loadCalendar();
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: CalendarEventRecord) => {
    setErrorMsg('');
    setNotice('');
    try {
      await getApiClientService().deleteCalendarEvent(ev.id, role);
      setNotice(
        t(
          `تم حذف الموعد: ${ev.title_ar || ev.title_fr}`,
          `Événement supprimé : ${ev.title_fr}`,
        ),
      );
      await loadCalendar();
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleExportIcs = () => {
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      "PRODID:-//Cabinet d'Expertise Taieb Jerbi//Agenda//FR",
      'CALSCALE:GREGORIAN',
    ];
    for (const ev of events) {
      const dt = ev.event_date.replace(/-/g, '');
      const tm = (ev.event_time || '09:30').replace(':', '') + '00';
      const summaryText = (lang === 'ar' ? ev.title_ar : ev.title_fr)
        .replace(/\n/g, ' ')
        .replace(/,/g, '\\,');
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:${ev.id}@taieb-lexpert.com`);
      lines.push(`DTSTART:${dt}T${tm}`);
      lines.push(`SUMMARY:${summaryText}`);
      if (ev.location) {
        lines.push(`LOCATION:${ev.location.replace(/,/g, '\\,')}`);
      }
      if (ev.notes) {
        lines.push(`DESCRIPTION:${ev.notes.replace(/\n/g, '\\n')}`);
      }
      lines.push('END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], {
      type: 'text/calendar;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cabinet_expertise_taieb_jerbi_${monthIso}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getEventChipClass = (evType: CalendarEventType): string => {
    if (evType === 'DEADLINE') {
      return 'border-danger/40 bg-danger-container text-on-danger-container';
    }
    if (evType === 'FIELD_INSPECTION') {
      return 'border-outline bg-primary-container text-on-primary-container';
    }
    if (evType === 'COURT_HEARING' || evType === 'PANEL_MEETING') {
      return 'border-warning/40 bg-warning-container text-on-warning-container';
    }
    return 'border-outline-variant bg-surface-container text-on-surface';
  };

  const PrevIcon = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const weekdays = lang === 'ar' ? WEEKDAYS_AR : WEEKDAYS_FR;
  const monthLabel =
    lang === 'ar'
      ? `${MONTH_NAMES_AR[viewMonth]} ${viewYear}`
      : `${MONTH_NAMES_FR[viewMonth]} ${viewYear}`;

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-outline-variant pb-6">
        <div className="max-w-3xl space-y-2.5">
          <div className="taieb-eyebrow">
            {t(
              'مكتب الخبرة الطيب الجربي · الرزنامة والمواعيد',
              "CABINET D'EXPERTISE TAIEB JERBI · AGENDA & CALENDRIER",
            )}
          </div>
          <h1 className="text-3xl leading-tight text-on-surface sm:text-[2.15rem]">
            {t(
              'رزنامة المعاينات والآجال القانونية والاجتماعات',
              'Calendrier des Constats, Échéances & Rendez-Vous',
            )}
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            {t(
              'تجميع آلي لآجال إيداع التقارير ومواعيد الاستدعاءات الميدانية إلى جانب اجتماعات المكتب واللجان الثلاثية مع إمكانية التصدير بصيغة ICS.',
              "Consolidation automatique des échéances de dépôt, convocations de constats sur site, réunions collégiales et rendez-vous du cabinet, avec export iCalendar (.ICS).",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="export-calendar-ics-btn"
            onClick={handleExportIcs}
            className="inline-flex items-center gap-2 rounded-[2px] border border-outline-variant bg-surface-elevated px-4 py-2.5 text-xs font-medium text-on-surface transition-colors hover:border-outline">
            <Download className="h-4 w-4 text-accent" />
            {t('تصدير .ICS', 'Exporter .ICS')}
          </button>
          {canManage && (
            <button
              type="button"
              id="add-calendar-event-btn"
              onClick={() => {
                openCreateForm();
              }}
              className="inline-flex items-center gap-2 rounded-[2px] bg-primary px-5 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-on-primary transition-colors hover:bg-primary-hover">
              <Plus className="h-4 w-4" />
              {t('إضافة موعد جديد', 'Nouvel Événement')}
            </button>
          )}
        </div>
      </header>

      {/* Top-Rule Architectural KPI Pillars (01..04) */}
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">01</span>
            <span className="text-on-surface-variant">
              {t('مواعيد هذا الشهر', 'Événements du Mois')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-on-surface">
            {summary?.total_events ?? events.length}
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">02</span>
            <span className="text-on-surface-variant">
              {t('المعاينات الميدانية', 'Constats Terrain')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-on-surface">
            {summary?.field_inspections ?? 0}
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">03</span>
            <span className="text-on-surface-variant">
              {t('الآجال والإيداعات', 'Échéances & Délais')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-danger">
            {summary?.deadlines_count ?? 0}
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">04</span>
            <span className="text-on-surface-variant">
              {t('خلال الـ 7 أيام القادمة', 'Prochains 7 Jours')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-accent">
            {summary?.upcoming_7d_count ?? 0}
          </div>
        </div>
      </section>

      {notice && (
        <div className="rounded-[2px] border border-outline bg-primary-container px-4 py-3 text-xs font-medium text-on-primary-container">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-[2px] border border-danger/35 bg-danger-container px-4 py-3 text-xs font-medium text-on-danger-container">
          {errorMsg}
        </div>
      )}

      {/* Inline Create / Edit Event Form */}
      {formOpen && canManage && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[2px] border border-outline bg-surface-elevated p-5">
          <div className="flex items-center justify-between border-b border-outline-variant pb-3">
            <h2 className="flex items-center gap-2 text-lg text-on-surface">
              <Calendar className="h-4 w-4 text-accent" />
              {form.id
                ? t('تعديل الموعد', "Modifier l'Événement")
                : t('إضافة موعد جديد بالرزنامة', 'Planifier un Nouvel Événement')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
              }}
              className="rounded-[2px] border border-outline-variant p-1 text-on-surface-variant hover:text-on-surface">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('العنوان (بالفرنسية)', 'Intitulé (Français)')} *
              </label>
              <input
                id="cal-title-fr"
                dir="ltr"
                required
                value={form.title_fr}
                onChange={(e) => {
                  setForm({...form, title_fr: e.target.value});
                }}
                placeholder="Ex : Constat sur site parcelle agricole…"
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('العنوان (بالعربية — اختياري)', 'Intitulé (Arabe — optionnel)')}
              </label>
              <input
                dir="rtl"
                value={form.title_ar}
                onChange={(e) => {
                  setForm({...form, title_ar: e.target.value});
                }}
                placeholder="مثال: معاينة ميدانية لضيعة فلاحية..."
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('التاريخ', 'Date')} *
              </label>
              <input
                id="cal-date-input"
                dir="ltr"
                type="date"
                required
                value={form.event_date}
                onChange={(e) => {
                  setForm({...form, event_date: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 font-code text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('الساعة', 'Heure')}
              </label>
              <input
                dir="ltr"
                type="time"
                value={form.event_time}
                onChange={(e) => {
                  setForm({...form, event_time: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 font-code text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('نوع الموعد', 'Catégorie')}
              </label>
              <select
                value={form.event_type}
                onChange={(e) => {
                  setForm({
                    ...form,
                    event_type: e.target.value as CalendarEventType,
                  });
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-2.5 py-2 text-xs">
                {(
                  [
                    'FIELD_INSPECTION',
                    'COURT_HEARING',
                    'CLIENT_MEETING',
                    'PANEL_MEETING',
                    'DEADLINE',
                  ] as CalendarEventType[]
                ).map((et) => (
                  <option key={et} value={et}>
                    {EVENT_TYPE_LABELS[et][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('الملف القضائي المرتبط', 'Dossier lié')}
              </label>
              <select
                value={form.dossier_id}
                onChange={(e) => {
                  setForm({...form, dossier_id: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-2.5 py-2 text-xs">
                <option value="">{t('بدون ملف مرتبط', 'Aucun dossier lié')}</option>
                {dossiers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.case_number} — {lang === 'ar' ? d.subject_ar : d.subject_fr}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('المكان / الموقع', 'Lieu / Adresse')}
              </label>
              <input
                dir="auto"
                value={form.location}
                onChange={(e) => {
                  setForm({...form, location: e.target.value});
                }}
                placeholder={t('المكتب، المحكمة أو موقع العقار...', 'Cabinet, greffe ou localisation de la parcelle…')}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('ملاحظات تحضيرية', 'Notes préparatoires')}
              </label>
              <input
                dir="auto"
                value={form.notes}
                onChange={(e) => {
                  setForm({...form, notes: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-outline-variant pt-3">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
              }}
              className="rounded-[2px] border border-outline-variant px-4 py-2 text-xs font-medium text-on-surface-variant hover:text-on-surface">
              {t('إلغاء', 'Annuler')}
            </button>
            <button
              type="submit"
              id="save-calendar-event-submit"
              disabled={saving}
              className="rounded-[2px] bg-primary px-5 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50">
              {saving
                ? t('جاري الحفظ...', 'Enregistrement…')
                : t('حفظ الموعد', "Enregistrer l'événement")}
            </button>
          </div>
        </form>
      )}

      {/* Filter Chips */}
      <div className="flex flex-wrap gap-1.5">
        {(
          Object.keys(EVENT_TYPE_LABELS) as Array<CalendarEventType | 'ALL'>
        ).map((et) => (
          <button
            key={et}
            type="button"
            onClick={() => {
              setTypeFilter(et);
            }}
            className={`rounded-[2px] border px-3 py-1.5 text-xs font-medium transition-colors ${
              typeFilter === et
                ? 'border-primary bg-primary text-on-primary'
                : 'border-outline-variant bg-surface-elevated text-on-surface-variant hover:border-outline hover:text-on-surface'
            }`}>
            {EVENT_TYPE_LABELS[et][lang]}
          </button>
        ))}
      </div>

      {/* Main Split Grid: Monthly Calendar (Left) + Agenda Panel (Right) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Monthly Architectural Grid */}
        <section className="xl:col-span-7 rounded-[2px] border border-outline-variant bg-surface-elevated">
          {/* Month Switcher Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant px-4 py-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="cal-prev-month"
                aria-label={t('الشهر السابق', 'Mois précédent')}
                onClick={() => {
                  shiftMonth(-1);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-outline-variant bg-surface text-on-surface hover:border-outline">
                <PrevIcon className="h-4 w-4" />
              </button>
              <h2 className="min-w-[155px] text-center text-xl text-on-surface">
                {monthLabel}
              </h2>
              <button
                type="button"
                id="cal-next-month"
                aria-label={t('الشهر الموالي', 'Mois suivant')}
                onClick={() => {
                  shiftMonth(1);
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-outline-variant bg-surface text-on-surface hover:border-outline">
                <NextIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate('');
                  }}
                  className="rounded-[2px] border border-outline-variant bg-surface px-2.5 py-1 text-xs text-on-surface-variant hover:text-on-surface">
                  {t('عرض كامل الشهر', 'Tout le mois')}
                </button>
              )}
              <button
                type="button"
                id="cal-today-btn"
                onClick={jumpToday}
                className="rounded-[2px] border border-outline bg-surface-container px-3 py-1 text-xs font-medium text-on-surface hover:border-primary">
                {t('اليوم', "Aujourd'hui")}
              </button>
            </div>
          </div>

          {/* Weekday Header Row */}
          <div className="grid grid-cols-7 border-b border-outline-variant bg-surface-container text-center text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
            {weekdays.map((wd) => (
              <div key={wd} className="py-2">
                {wd}
              </div>
            ))}
          </div>

          {/* Day Cells */}
          <div className="grid grid-cols-7">
            {calendarCells.map((cell, idx) => {
              if (cell.day === null) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="min-h-[76px] sm:min-h-[92px] border-b border-e border-outline-variant bg-surface/50"
                  />
                );
              }
              const dayEvents = eventsByDate.get(cell.iso) ?? [];
              const isToday = cell.iso === todayIso;
              const isSelected = cell.iso === selectedDate;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => {
                    setSelectedDate(isSelected ? '' : cell.iso);
                  }}
                  className={`flex min-h-[76px] sm:min-h-[92px] flex-col items-stretch justify-start gap-1 border-b border-e border-outline-variant p-1.5 text-start transition-colors ${
                    isSelected
                      ? 'bg-primary-container/80 ring-1 ring-inset ring-primary'
                      : 'hover:bg-surface-container/60'
                  }`}>
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-[2px] font-code text-xs ${
                        isToday
                          ? 'bg-primary font-semibold text-on-primary'
                          : 'text-on-surface'
                      }`}>
                      {cell.day}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="font-code text-[10px] text-accent">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>
                  <div className="space-y-0.5 overflow-hidden">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`truncate rounded-[2px] border px-1 py-0.5 text-[10px] leading-tight ${getEventChipClass(ev.event_type)}`}>
                        {lang === 'ar' ? ev.title_ar : ev.title_fr}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="px-1 text-[10px] text-on-surface-variant">
                        +{dayEvents.length - 2}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Chronological Day / Month Agenda List */}
        <section className="xl:col-span-5 space-y-4 rounded-[2px] border border-outline-variant bg-surface-elevated p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-3">
            <div>
              <div className="taieb-eyebrow">
                {selectedDate
                  ? t('مواعيد اليوم المحدد', 'AGENDA DU JOUR')
                  : t('البرنامج الشهري المفصّل', 'CHRONOLOGIE DU MOIS')}
              </div>
              <h2 className="mt-1 text-xl text-on-surface">
                {selectedDate ? (
                  <bdi dir="ltr" className="font-code text-lg">
                    {selectedDate}
                  </bdi>
                ) : (
                  monthLabel
                )}
              </h2>
            </div>
            {canManage && selectedDate && (
              <button
                type="button"
                onClick={() => {
                  openCreateForm(selectedDate);
                }}
                className="inline-flex items-center gap-1 rounded-[2px] border border-outline bg-surface px-2.5 py-1.5 text-xs font-medium text-on-surface hover:border-primary">
                <Plus className="h-3.5 w-3.5 text-accent" />
                {t('إضافة لهذا اليوم', 'Ajouter ce jour')}
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-10 text-center text-xs text-on-surface-variant">
              {t('جاري تحميل المواعيد...', "Chargement de l'agenda…")}
            </div>
          ) : displayedAgenda.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-xs text-on-surface-variant">
              <Calendar className="h-6 w-6 opacity-40" />
              <span>
                {t(
                  'لا توجد مواعيد مسجلة في هذه الفترة.',
                  'Aucun événement planifié sur cette période.',
                )}
              </span>
            </div>
          ) : (
            <div className="divide-y divide-outline-variant">
              {displayedAgenda.map((ev, idx) => (
                <div
                  key={ev.id}
                  className="taieb-index-row space-y-2 py-3.5 pe-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="taieb-numeral text-xs">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <bdi
                        dir="ltr"
                        className="rounded-[2px] border border-outline-variant bg-surface-container px-2 py-0.5 font-code text-[11px] font-semibold text-on-surface">
                        {ev.event_date} · {ev.event_time}
                      </bdi>
                      <span
                        className={`rounded-[2px] border px-2 py-0.5 text-[10px] font-medium ${getEventChipClass(ev.event_type)}`}>
                        {EVENT_TYPE_LABELS[ev.event_type]?.[lang] ??
                          ev.event_type}
                      </span>
                    </div>

                    {canManage && ev.editable && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            openEditForm(ev);
                          }}
                          className="rounded-[2px] border border-outline-variant p-1 text-on-surface-variant hover:text-on-surface"
                          title={t('تعديل', 'Modifier')}>
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void handleDelete(ev);
                          }}
                          className="rounded-[2px] border border-outline-variant p-1 text-on-surface-variant hover:border-danger hover:text-danger"
                          title={t('حذف', 'Supprimer')}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="font-judicial-serif text-base font-medium text-on-surface">
                    {lang === 'ar' ? ev.title_ar : ev.title_fr}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-accent" />
                      {SOURCE_LABELS[ev.source]?.[lang] ?? ev.source}
                    </span>
                    {ev.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-accent" />
                        <span>{ev.location}</span>
                      </span>
                    )}
                    {ev.dossier_id && ev.case_number && (
                      <Link
                        to="/dossiers/$dossierId"
                        params={{dossierId: ev.dossier_id}}
                        className="inline-flex items-center gap-1 font-medium text-on-surface underline-offset-2 hover:underline">
                        <FolderOpen className="h-3 w-3 text-accent" />
                        <bdi dir="ltr" className="font-code">
                          {ev.case_number}
                        </bdi>
                      </Link>
                    )}
                  </div>

                  {ev.notes && (
                    <p className="text-xs text-on-surface-variant">{ev.notes}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
