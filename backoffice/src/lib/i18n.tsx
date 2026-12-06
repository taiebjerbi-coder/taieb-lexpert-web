import * as react from 'react';
import {BootstrapData, UserRole} from '../api/types';

export type Language = 'ar' | 'fr';
export type BrandTheme = 'terre-et-olivier' | 'terre-nocturne';

export interface BiText {
  ar: string;
  fr: string;
}

/** State labels mirroring SAD §5.2 statutory dossier lifecycle. */
export const STATE_LABELS: Record<string, BiText> = {
  NOTIFIED: {ar: '1. مبلّغ (أجل 5 أيام)', fr: '1. Notifié (Fenêtre 5j)'},
  RECUSAL_REQUESTED: {ar: '1أ. مطلب إعفاء/تجريح', fr: '1a. Récusation demandée'},
  CLOSED_RELIEVED: {ar: 'مغلق (معفى)', fr: 'Clôturé (Déchargé)'},
  AWAITING_PROVISION: {ar: '2. بانتظار التسبقة', fr: '2. Attente provision'},
  ACTIVE_INVESTIGATION: {ar: '3. أعمال الاختبار الجارية', fr: '3. Investigation active'},
  EXTENSION_REQUESTED: {ar: '3أ. مطلب تمديد أجل', fr: '3a. Prorogation demandée'},
  PRE_REPORT_ISSUED: {ar: '4. تقرير تمهيدي (Dires)', fr: '4. Pré-rapport diffusé'},
  FINAL_REPORT_DRAFTING: {ar: '5. تحرير التقرير النهائي', fr: '5. Rédaction rapport final'},
  DEPOSITED_AT_REGISTRY: {ar: '6. مودع بالكتابة (24س)', fr: '6. Déposé au greffe (24h)'},
  AWAITING_TAXATION: {ar: '7. بانتظار قرار التسعير', fr: '7. Attente taxation'},
  ARCHIVED_CLOSED: {ar: '8. مؤرشف ومغلق', fr: '8. Archivé & clôturé'},
};

export const ROLE_LABELS: Record<UserRole, BiText> = {
  PRINCIPAL_EXPERT: {
    ar: 'الخبير العدلي الأصلي (صاحب المكتب)',
    fr: 'Expert Judiciaire Principal (Titulaire)',
  },
  CO_EXPERT: {
    ar: 'خبير مشارك (لجنة 3 خبراء — ف 101)',
    fr: 'Co-Expert (Collège 3 experts — Art. 101)',
  },
  TECHNICAL_ASSISTANT: {
    ar: 'مساعد تقني / مهندس معاينة',
    fr: 'Assistant Technique / Ingénieur',
  },
  CABINET_CLERK: {
    ar: 'كاتب(ة) المكتب / المتابعة الإدارية',
    fr: 'Secrétaire / Clerc de Cabinet',
  },
};

export const PROVISION_LABELS: Record<string, BiText> = {
  UNPAID: {ar: 'غير مؤمنة (توقف الأعمال)', fr: 'Non payée (Opérations suspendues)'},
  REGISTRY_ESCROW: {ar: 'مؤمنة بكتابة المحكمة', fr: 'Consignée au greffe'},
  CABINET_CLEARED: {ar: 'مقبوضة بحساب المكتب', fr: 'Encaissée au cabinet'},
  WAIVED: {ar: 'معفاة / مساعدة عدلية', fr: 'Dispensée / Aide judiciaire'},
};

export const CONFLICT_LABELS: Record<string, BiText> = {
  CLEAR: {ar: 'خالي من تضارب المصالح', fr: 'Aucun conflit détecté'},
  POTENTIAL_CONFLICT: {ar: 'شبهة تضارب — للمراجعة', fr: 'Conflit potentiel à vérifier'},
  CONFIRMED_CONFLICT: {ar: 'تضارب مصالح مؤكد (تجريح)', fr: 'Conflit confirmé (Récusation)'},
};

export const TIER_LABELS: Record<string, BiText> = {
  CANTONAL: {ar: 'محاكم الناحية', fr: 'Tribunaux Cantonaux'},
  FIRST_INSTANCE: {ar: 'المحاكم الابتدائية', fr: 'Tribunaux de 1ère Instance'},
  APPEAL: {ar: 'محاكم الاستئناف', fr: "Cours d'Appel"},
  REAL_ESTATE: {ar: 'المحاكم العقارية', fr: 'Tribunal Immobilier'},
  QUASI_JUDICIAL: {ar: 'الهيئات شبه القضائية', fr: 'Instances Quasi-Judiciaires'},
};

/** Formats currency in Tunisian Dinars (TND) with 3 millime decimals via Intl. */
export function formatTnd(amount: number, lang: Language): string {
  const locale = lang === 'ar' ? 'fr-TN' : 'fr-TN';
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  }).format(amount);
  return lang === 'ar' ? `${formatted} د.ت` : `${formatted} TND`;
}

/** Formats ISO date/time with locale-aware Intl.DateTimeFormat. */
export function formatDateTime(iso: string, lang: Language): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN' : 'fr-TN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(dt);
}

/** Formats ISO date only via Intl.DateTimeFormat. */
export function formatDateOnly(iso: string, lang: Language): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-TN' : 'fr-TN', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  }).format(dt);
}

export interface AppContextValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  setLang: (l: Language) => void;
  theme: BrandTheme;
  setTheme: (th: BrandTheme) => void;
  role: UserRole;
  setRole: (r: UserRole) => void;
  bootstrap: BootstrapData | null;
  loadingBootstrap: boolean;
  refreshBootstrap: () => Promise<void>;
  offlineQueueCount: number;
  refreshOfflineCount: () => Promise<void>;
  simulateOffline: boolean;
  setSimulateOffline: (v: boolean) => void;
  t: (ar: string, fr: string) => string;
}

export const AppContext = react.createContext<AppContextValue>({
  lang: 'ar',
  dir: 'rtl',
  setLang: () => {},
  theme: 'terre-et-olivier',
  setTheme: () => {},
  role: 'PRINCIPAL_EXPERT',
  setRole: () => {},
  bootstrap: null,
  loadingBootstrap: false,
  refreshBootstrap: async () => {},
  offlineQueueCount: 0,
  refreshOfflineCount: async () => {},
  simulateOffline: false,
  setSimulateOffline: () => {},
  t: (ar: string) => ar,
});

/** Hook to access bilingual language, role, and bootstrap context. */
export function useAppContext(): AppContextValue {
  return react.useContext(AppContext);
}
