import {
  Download,
  Edit3,
  FolderOpen,
  Mail,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from '../api/supabase_api';
import {
  ClientCategory,
  ClientRecord,
  ClientsOverview,
  ClientStatus,
  ContactRequestRecord,
} from '../api/types';
import {useAppContext} from '../lib/i18n';

const CATEGORY_LABELS: Record<
  ClientCategory | 'ALL',
  {ar: string; fr: string}
> = {
  ALL: {ar: 'جميع الأصناف', fr: 'Toutes catégories'},
  INDIVIDUAL: {ar: 'حرفاء خواص / ورثة', fr: 'Particuliers & Héritiers'},
  CORPORATE: {ar: 'شركات وتعاونيات فلاحية', fr: 'Sociétés & Coopératives'},
  LAWYER: {ar: 'محامون ومستشارون', fr: 'Avocats & Conseils'},
  CO_EXPERT: {ar: 'خبراء مشاركون ومهندسون', fr: 'Co-Experts & Topographes'},
  INSTITUTION: {ar: 'بنوك ومؤسسات', fr: 'Banques & Institutions'},
};

const STATUS_LABELS: Record<ClientStatus | 'ALL', {ar: string; fr: string}> = {
  ALL: {ar: 'كل الحالات', fr: 'Tous statuts'},
  ACTIVE: {ar: 'نشط', fr: 'Actif'},
  PROSPECT: {ar: 'مرتقب', fr: 'Prospect'},
  CONFLICT_FLAGGED: {ar: 'تنبيه تضارب مصالح', fr: 'Vigilance Conflit'},
  ARCHIVED: {ar: 'مؤرشف', fr: 'Archivé'},
};

interface ClientFormState {
  id: string;
  full_name: string;
  company_or_firm: string;
  category: ClientCategory;
  status: ClientStatus;
  cin_or_mf: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  private_consulting_client: boolean;
}

const EMPTY_FORM: ClientFormState = {
  id: '',
  full_name: '',
  company_or_firm: '',
  category: 'INDIVIDUAL',
  status: 'ACTIVE',
  cin_or_mf: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
  private_consulting_client: false,
};

/** Tab 05: Client Base Management (CRM / Répertoire Clients, Conseils & Vigilance Conflits). */
export function ClientsPage() {
  const {lang, role, t} = useAppContext();
  const [overview, setOverview] = react.useState<ClientsOverview | null>(null);
  const [loading, setLoading] = react.useState(true);
  const [searchQuery, setSearchQuery] = react.useState('');
  const [categoryFilter, setCategoryFilter] = react.useState('ALL');
  const [statusFilter, setStatusFilter] = react.useState('ALL');

  const [formOpen, setFormOpen] = react.useState(false);
  const [form, setForm] = react.useState<ClientFormState>(EMPTY_FORM);
  const [saving, setSaving] = react.useState(false);
  const [notice, setNotice] = react.useState('');
  const [errorMsg, setErrorMsg] = react.useState('');

  const loadClients = react.useCallback(async () => {
    setLoading(true);
    try {
      const res = await getApiClientService().listClients({
        searchQuery,
        categoryFilter,
        statusFilter,
        role,
      });
      setOverview(res);
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setLoading(false);
    }
  }, [searchQuery, categoryFilter, statusFilter, role]);

  react.useEffect(() => {
    void loadClients();
  }, [loadClients]);

  const canManage =
    overview?.can_manage ??
    (role === 'PRINCIPAL_EXPERT' || role === 'CABINET_CLERK');
  const clients = overview?.clients ?? [];
  const contactRequests = overview?.contact_requests ?? [];
  const summary = overview?.summary;

  const handleConvertRequest = async (req: ContactRequestRecord) => {
    setErrorMsg('');
    setNotice('');
    try {
      await getApiClientService().convertContactRequestToClient(req, role);
      setNotice(
        t(
          `تم تحويل طلب ${req.full_name} إلى حريف في قاعدة الحرفاء.`,
          `Demande web de ${req.full_name} convertie en fiche client active.`,
        ),
      );
      await loadClients();
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleUpdateRequestStatus = async (
    reqId: string,
    nextStatus: ContactRequestRecord['status'],
  ) => {
    try {
      await getApiClientService().updateContactRequestStatus(reqId, nextStatus);
      await loadClients();
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const openCreateForm = () => {
    setForm(EMPTY_FORM);
    setErrorMsg('');
    setNotice('');
    setFormOpen(true);
  };

  const openEditForm = (client: ClientRecord) => {
    setForm({
      id: client.id,
      full_name: client.full_name,
      company_or_firm: client.company_or_firm,
      category: client.category,
      status: client.status,
      cin_or_mf: client.cin_or_mf,
      phone: client.phone,
      email: client.email,
      address: client.address,
      notes: client.notes,
      private_consulting_client: client.private_consulting_client,
    });
    setErrorMsg('');
    setNotice('');
    setFormOpen(true);
  };

  const handleSave = async (e: react.FormEvent) => {
    e.preventDefault();
    if (!form.full_name.trim()) return;
    setSaving(true);
    setErrorMsg('');
    setNotice('');
    try {
      await getApiClientService().upsertClient(
        {
          ...form,
          id: form.id || undefined,
        },
        role,
      );
      setFormOpen(false);
      setForm(EMPTY_FORM);
      setNotice(
        t(
          'تم حفظ بطاقة الحريف وتحديث سجل التدقيق بنجاح.',
          'Fiche client enregistrée et journalisée avec succès.',
        ),
      );
      await loadClients();
    } catch (err) {
      setErrorMsg(String(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (client: ClientRecord) => {
    setErrorMsg('');
    setNotice('');
    try {
      await getApiClientService().deleteClient(client.id, role);
      setNotice(
        t(
          `تم حذف بطاقة الحريف: ${client.full_name}`,
          `Fiche client supprimée : ${client.full_name}`,
        ),
      );
      await loadClients();
    } catch (err) {
      setErrorMsg(String(err));
    }
  };

  const handleExportCsv = () => {
    const header = [
      'ID',
      'Nom Complet',
      'Societe / Cabinet',
      'Categorie',
      'Statut',
      'CIN / MF',
      'Telephone',
      'Email',
      'Adresse',
      'Conseil Prive',
      'Dossiers Lies',
    ].join(',');
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const rows = clients.map((c) =>
      [
        esc(c.id),
        esc(c.full_name),
        esc(c.company_or_firm),
        esc(c.category),
        esc(c.status),
        esc(c.cin_or_mf),
        esc(c.phone),
        esc(c.email),
        esc(c.address),
        c.private_consulting_client ? 'OUI' : 'NON',
        esc((c.linked_case_numbers ?? []).join(' ; ')),
      ].join(','),
    );
    const csv = '\uFEFF' + [header, ...rows].join('\n');
    const blob = new Blob([csv], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cabinet_expertise_taieb_jerbi_clients.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const getStatusChipClass = (status: ClientStatus): string => {
    if (status === 'CONFLICT_FLAGGED') {
      return 'border-danger/40 bg-danger-container text-on-danger-container';
    }
    if (status === 'PROSPECT') {
      return 'border-warning/40 bg-warning-container text-on-warning-container';
    }
    if (status === 'ARCHIVED') {
      return 'border-outline-variant bg-surface-container text-on-surface-variant';
    }
    return 'border-outline bg-primary-container text-on-primary-container';
  };

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-wrap items-end justify-between gap-6 border-b border-outline-variant pb-6">
        <div className="max-w-3xl space-y-2.5">
          <div className="taieb-eyebrow">
            {t(
              'مكتب الخبرة الطيب الجربي · إدارة قاعدة الحرفاء',
              "CABINET D'EXPERTISE TAIEB JERBI · CLIENT BASE MANAGEMENT",
            )}
          </div>
          <h1 className="text-3xl leading-tight text-on-surface sm:text-[2.15rem]">
            {t(
              'إدارة قاعدة الحرفاء والمحامين والشركاء',
              'Gestion de la Base Clients & Partenaires',
            )}
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            {t(
              'دليل مركزي للحرفاء الخواص والشركات الفلاحية والمحامين والخبراء المشاركين، مرتبط آلياً بالملفات القضائية وسجل تضارب المصالح.',
              "Répertoire centralisé des propriétaires, sociétés agricoles, avocats conseils, co-experts et institutions, relié automatiquement aux dossiers et à la détection de conflits d'intérêts.",
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            id="export-clients-csv-btn"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-[2px] border border-outline-variant bg-surface-elevated px-4 py-2.5 text-xs font-medium text-on-surface transition-colors hover:border-outline">
            <Download className="h-4 w-4 text-accent" />
            {t('تصدير CSV', 'Exporter CSV')}
          </button>
          {canManage && (
            <button
              type="button"
              id="add-client-btn"
              onClick={openCreateForm}
              className="inline-flex items-center gap-2 rounded-[2px] bg-primary px-5 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-on-primary transition-colors hover:bg-primary-hover">
              <UserPlus className="h-4 w-4" />
              {t('إضافة حريف جديد', 'Nouveau Client')}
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
              {t('إجمالي قاعدة الحرفاء', 'Total Base Clients')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-on-surface">
            {summary?.total_clients ?? clients.length}
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">02</span>
            <span className="text-on-surface-variant">
              {t('الحرفاء النشطون', 'Clients Actifs')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-on-surface">
            {summary?.active_clients ?? 0}
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">03</span>
            <span className="text-on-surface-variant">
              {t('المحامون والشركات', 'Avocats & Sociétés')}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-judicial-serif tabular-nums text-4xl text-on-surface">
              {(summary?.lawyers_count ?? 0) + (summary?.corporate_count ?? 0)}
            </span>
            <span className="text-xs text-on-surface-variant">
              {t(
                `${summary?.lawyers_count ?? 0} محامي · ${summary?.corporate_count ?? 0} شركة`,
                `${summary?.lawyers_count ?? 0} avocats · ${summary?.corporate_count ?? 0} sociétés`,
              )}
            </span>
          </div>
        </div>

        <div className="taieb-pillar space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="taieb-numeral font-medium">04</span>
            <span className="text-on-surface-variant">
              {t('يقظة تضارب المصالح', 'Vigilance Conflits')}
            </span>
          </div>
          <div className="font-judicial-serif tabular-nums text-4xl text-danger">
            {summary?.conflict_flagged_count ?? 0}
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

      {/* Create / Edit Client Architectural Form Drawer */}
      {formOpen && canManage && (
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-[2px] border border-outline bg-surface-elevated p-5">
          <div className="flex items-center justify-between border-b border-outline-variant pb-3">
            <h2 className="flex items-center gap-2 text-lg text-on-surface">
              <Plus className="h-4 w-4 text-accent" />
              {form.id
                ? t('تعديل بطاقة حريف', 'Modifier la Fiche Client')
                : t('إدراج حريف أو شريك جديد', 'Enregistrer un Nouveau Client')}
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('الاسم الكامل / التسمية', 'Nom complet / Raison sociale')} *
              </label>
              <input
                id="client-name-input"
                dir="auto"
                required
                value={form.full_name}
                onChange={(e) => {
                  setForm({...form, full_name: e.target.value});
                }}
                placeholder={t('مثال: الأستاذ ... / شركة ...', 'Ex : Me Ahmed Ben Salem / Domaine…')}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('المكتب أو المؤسسة', 'Cabinet / Société')}
              </label>
              <input
                dir="auto"
                value={form.company_or_firm}
                onChange={(e) => {
                  setForm({...form, company_or_firm: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-xs text-on-surface-variant">
                  {t('الصنف', 'Catégorie')}
                </label>
                <select
                  value={form.category}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      category: e.target.value as ClientCategory,
                    });
                  }}
                  className="w-full rounded-[2px] border border-outline-variant bg-surface px-2 py-2 text-xs">
                  {(
                    [
                      'INDIVIDUAL',
                      'CORPORATE',
                      'LAWYER',
                      'CO_EXPERT',
                      'INSTITUTION',
                    ] as ClientCategory[]
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABELS[cat][lang]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-on-surface-variant">
                  {t('الحالة', 'Statut')}
                </label>
                <select
                  value={form.status}
                  onChange={(e) => {
                    setForm({...form, status: e.target.value as ClientStatus});
                  }}
                  className="w-full rounded-[2px] border border-outline-variant bg-surface px-2 py-2 text-xs">
                  {(
                    [
                      'ACTIVE',
                      'PROSPECT',
                      'CONFLICT_FLAGGED',
                      'ARCHIVED',
                    ] as ClientStatus[]
                  ).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st][lang]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('ب ت و / المعرف الجبائي', 'CIN / Matricule Fiscal')}
              </label>
              <input
                dir="ltr"
                value={form.cin_or_mf}
                onChange={(e) => {
                  setForm({...form, cin_or_mf: e.target.value});
                }}
                placeholder="00001234 / MF"
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 font-code text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('الهاتف', 'Téléphone')}
              </label>
              <input
                dir="ltr"
                value={form.phone}
                onChange={(e) => {
                  setForm({...form, phone: e.target.value});
                }}
                placeholder="+216 ..."
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 font-code text-xs"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('البريد الإلكتروني', 'Email')}
              </label>
              <input
                dir="ltr"
                type="email"
                value={form.email}
                onChange={(e) => {
                  setForm({...form, email: e.target.value});
                }}
                placeholder="contact@exemple.tn"
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 font-code text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('العنوان', 'Adresse')}
              </label>
              <input
                dir="auto"
                value={form.address}
                onChange={(e) => {
                  setForm({...form, address: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs"
              />
            </div>

            <div className="flex items-end">
              <label className="flex w-full items-center gap-2 rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.private_consulting_client}
                  onChange={(e) => {
                    setForm({
                      ...form,
                      private_consulting_client: e.target.checked,
                    });
                  }}
                  className="h-4 w-4 accent-primary"
                />
                <span>
                  {t(
                    'حريف استشارة خاصة (تنبيه تجريح)',
                    "Client conseil privé (vigilance conflit)",
                  )}
                </span>
              </label>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs text-on-surface-variant">
                {t('ملاحظات المكتب', 'Notes internes du cabinet')}
              </label>
              <textarea
                dir="auto"
                rows={2}
                value={form.notes}
                onChange={(e) => {
                  setForm({...form, notes: e.target.value});
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface p-2.5 text-xs"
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
              id="save-client-submit"
              disabled={saving}
              className="rounded-[2px] bg-primary px-5 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover disabled:opacity-50">
              {saving
                ? t('جاري الحفظ...', 'Enregistrement…')
                : t('حفظ البطاقة', 'Enregistrer la fiche')}
            </button>
          </div>
        </form>
      )}

      {/* Live public.contact_requests Inbox from https://www.taieb-lexpert.com */}
      {contactRequests.length > 0 && (
        <section className="space-y-4 border-t border-outline-variant pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="taieb-eyebrow">
                {t(
                  'طلبات الموقع العمومي (taieb-lexpert.com)',
                  'DEMANDES WEB EN DIRECT · PUBLIC.CONTACT_REQUESTS',
                )}
              </div>
              <h2 className="mt-1 text-xl text-on-surface">
                {t(
                  `الطلبات الواردة من الموقع (${contactRequests.length})`,
                  `Demandes Reçues via taieb-lexpert.com (${contactRequests.length})`,
                )}
              </h2>
            </div>
          </div>

          <div className="border-t border-outline-variant bg-surface-elevated">
            {contactRequests.map((req, idx) => (
              <div
                key={req.id}
                className="taieb-index-row flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-start gap-4">
                  <span className="taieb-numeral mt-1 text-xs">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-judicial-serif text-lg text-on-surface">
                        {req.full_name}
                      </span>
                      {req.role && (
                        <span className="rounded-[2px] border border-outline-variant bg-surface-container px-2 py-0.5 text-[11px] text-on-surface-variant">
                          {req.role}
                        </span>
                      )}
                      {req.expertise_type && (
                        <span className="rounded-[2px] border border-outline bg-primary-container px-2 py-0.5 text-[11px] text-on-primary-container">
                          {req.expertise_type}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-on-surface-variant">
                      {req.email && (
                        <bdi dir="ltr" className="font-code text-[11px]">
                          {req.email}
                        </bdi>
                      )}
                      {req.delegation && <span>{req.delegation}</span>}
                    </div>
                    {req.message && (
                      <p className="text-xs text-on-surface-variant">
                        {req.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 ps-8 lg:ps-0">
                  <select
                    value={req.status}
                    onChange={(e) => {
                      void handleUpdateRequestStatus(
                        req.id,
                        e.target.value as ContactRequestRecord['status'],
                      );
                    }}
                    className="rounded-[2px] border border-outline-variant bg-surface px-2.5 py-1.5 text-xs">
                    <option value="nouveau">Nouveau</option>
                    <option value="en_cours">En cours</option>
                    <option value="cloture">Clôturé</option>
                    <option value="archive">Archivé</option>
                  </select>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleConvertRequest(req);
                      }}
                      className="inline-flex items-center gap-1 rounded-[2px] bg-primary px-3 py-1.5 text-xs font-medium text-on-primary hover:bg-primary-hover">
                      <UserPlus className="h-3.5 w-3.5" />
                      {t('تحويل إلى حريف', 'Convertir en Client')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Search & Category Filter Bar */}
      <section className="space-y-4 border-t border-outline-variant pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[2px] border border-outline-variant bg-surface-elevated p-4">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-on-surface-variant" />
            <input
              id="clients-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
              }}
              placeholder={t(
                'بحث بالاسم، المكتب، ب ت و، الهاتف أو البريد...',
                'Rechercher par nom, société, CIN/MF, téléphone ou email…',
              )}
              className="w-full rounded-[2px] border border-outline-variant bg-surface py-2 pe-3 ps-9 text-sm text-on-surface"
            />
          </div>

          <select
            id="clients-status-select"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
            }}
            className="rounded-[2px] border border-outline-variant bg-surface px-3 py-2 text-xs font-medium text-on-surface">
            {(Object.keys(STATUS_LABELS) as Array<ClientStatus | 'ALL'>).map(
              (st) => (
                <option key={st} value={st}>
                  {STATUS_LABELS[st][lang]}
                </option>
              ),
            )}
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(CATEGORY_LABELS) as Array<ClientCategory | 'ALL'>).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat);
                }}
                className={`rounded-[2px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                  categoryFilter === cat
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-outline-variant bg-surface-elevated text-on-surface-variant hover:border-outline hover:text-on-surface'
                }`}>
                {CATEGORY_LABELS[cat][lang]}
              </button>
            ),
          )}
        </div>

        {/* Numbered Architectural Client Directory */}
        {loading ? (
          <div className="border-t border-b border-outline-variant py-12 text-center text-sm text-on-surface-variant">
            {t('جاري تحميل قاعدة الحرفاء...', 'Chargement de la base clients…')}
          </div>
        ) : clients.length === 0 ? (
          <div className="flex flex-col items-center gap-2 border-t border-b border-outline-variant py-12 text-center text-sm text-on-surface-variant">
            <Users className="h-7 w-7 opacity-40" />
            <span>
              {t(
                'لا يوجد حرفاء مطابقون لمرشحات البحث.',
                'Aucun client correspondant aux critères de recherche.',
              )}
            </span>
          </div>
        ) : (
          <div className="border-t border-outline-variant bg-surface-elevated">
            {clients.map((c, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              return (
                <div
                  key={c.id}
                  className="taieb-index-row flex flex-col gap-3 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 flex-1 items-start gap-4">
                    <span className="taieb-numeral mt-1 text-xs font-medium">
                      {rowNum}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-judicial-serif text-lg font-medium text-on-surface">
                          {c.full_name}
                        </span>
                        <span className="rounded-[2px] border border-outline-variant bg-surface-container px-2 py-0.5 text-[11px] text-on-surface-variant">
                          {CATEGORY_LABELS[c.category]?.[lang] ?? c.category}
                        </span>
                        <span
                          className={`rounded-[2px] border px-2 py-0.5 text-[11px] font-medium ${getStatusChipClass(c.status)}`}>
                          {STATUS_LABELS[c.status]?.[lang] ?? c.status}
                        </span>
                        {c.private_consulting_client && (
                          <span className="inline-flex items-center gap-1 rounded-[2px] border border-danger/35 bg-danger-container px-2 py-0.5 text-[10px] font-medium text-on-danger-container">
                            <ShieldAlert className="h-3 w-3" />
                            {t('استشارة خاصة', 'Conseil Privé')}
                          </span>
                        )}
                      </div>

                      {c.company_or_firm && (
                        <div className="text-xs font-medium text-on-surface-variant">
                          {c.company_or_firm}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant">
                        {c.cin_or_mf && (
                          <bdi dir="ltr" className="font-code text-[11px]">
                            ID: {c.cin_or_mf}
                          </bdi>
                        )}
                        {c.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3 w-3 text-accent" />
                            <bdi dir="ltr" className="font-code text-[11px]">
                              {c.phone}
                            </bdi>
                          </span>
                        )}
                        {c.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail className="h-3 w-3 text-accent" />
                            <bdi dir="ltr" className="font-code text-[11px]">
                              {c.email}
                            </bdi>
                          </span>
                        )}
                        {c.address && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3 w-3 text-accent" />
                            <span>{c.address}</span>
                          </span>
                        )}
                      </div>

                      {c.notes && (
                        <p className="text-xs text-on-surface-variant">
                          {c.notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 ps-8 lg:flex-col lg:items-end lg:ps-0">
                    {(c.linked_case_numbers?.length ?? 0) > 0 && (
                      <div className="flex flex-wrap items-center gap-1">
                        <FolderOpen className="h-3.5 w-3.5 text-accent" />
                        {c.linked_case_numbers?.map((cn) => (
                          <bdi
                            key={cn}
                            dir="ltr"
                            className="rounded-[2px] border border-outline-variant bg-surface-container px-1.5 py-0.5 font-code text-[11px] text-on-surface">
                            {cn}
                          </bdi>
                        ))}
                      </div>
                    )}

                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            openEditForm(c);
                          }}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-outline-variant bg-surface px-2.5 py-1 text-xs text-on-surface hover:border-outline">
                          <Edit3 className="h-3 w-3 text-accent" />
                          {t('تعديل', 'Modifier')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void handleDelete(c);
                          }}
                          className="inline-flex items-center gap-1 rounded-[2px] border border-outline-variant bg-surface px-2 py-1 text-xs text-on-surface-variant hover:border-danger hover:text-danger"
                          title={t('حذف', 'Supprimer')}>
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
