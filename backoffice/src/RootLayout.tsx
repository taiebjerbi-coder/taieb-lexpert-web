import {Link, Outlet} from '@tanstack/react-router';
import {
  ExternalLink,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  Sun,
  UserCog,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import * as react from 'react';
import {getApiClientService} from './api/supabase_api';
import {BootstrapData, UserRole} from './api/types';
import {TaiebBrandLockup} from './components/TaiebSeal';
import {
  AppContext,
  BrandTheme,
  Language,
  ROLE_LABELS,
} from './lib/i18n';
import {listOfflineQueue} from './lib/offline_db';
import {supabase} from './lib/supabase';

const ROLES: UserRole[] = [
  'PRINCIPAL_EXPERT',
  'CO_EXPERT',
  'TECHNICAL_ASSISTANT',
  'CABINET_CLERK',
];

/**
 * Root architectural shell matching taieb-lexpert.com:
 * - Dual-theme Monochrome Dark Olive (Terre et Olivier <-> Terre Nocturne)
 * - Un-mirrored 68px three-olive-leaf TJ seal + Cinzel (FR) / Amiri (AR) lockup
 * - Zero-overflow compact mobile bar + fixed slide-down drawer
 */
export function RootLayout() {
  const [lang, setLangState] = react.useState<Language>('fr');
  const [theme, setThemeState] = react.useState<BrandTheme>('terre-et-olivier');
  const [role, setRole] = react.useState<UserRole>('PRINCIPAL_EXPERT');
  const [bootstrap, setBootstrap] = react.useState<BootstrapData | null>(null);
  const [loadingBootstrap, setLoadingBootstrap] = react.useState(true);
  const [offlineQueueCount, setOfflineQueueCount] = react.useState(0);
  const [simulateOffline, setSimulateOffline] = react.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = react.useState(false);

  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';

  const setLang = react.useCallback((next: Language) => {
    setLangState(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr';
  }, []);

  const setTheme = react.useCallback((next: BrandTheme) => {
    setThemeState(next);
    document.body.setAttribute('data-theme', next);
  }, []);

  react.useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    document.body.classList.add('taieb-theme');
    document.body.setAttribute('data-theme', theme);
  }, [lang, dir, theme]);

  react.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const refreshBootstrap = react.useCallback(async () => {
    setLoadingBootstrap(true);
    try {
      const data = await getApiClientService().getBootstrap(role);
      setBootstrap(data);
    } catch (err) {
      console.error('Bootstrap fetch failed', err);
    } finally {
      setLoadingBootstrap(false);
    }
  }, [role]);

  const refreshOfflineCount = react.useCallback(async () => {
    const queued = await listOfflineQueue();
    setOfflineQueueCount(queued.length);
  }, []);

  react.useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const {
          data: {user},
        } = await supabase.auth.getUser();
        if (!user?.email || !active) return;
        const {data} = await supabase
          .from('cabinet_staff')
          .select('role')
          .ilike('email', user.email)
          .maybeSingle();
        if (
          active &&
          data?.role &&
          ROLES.includes(data.role as UserRole)
        ) {
          setRole(data.role as UserRole);
        }
      } catch {
        // Fallback to default role
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  react.useEffect(() => {
    void refreshBootstrap();
    void refreshOfflineCount();
  }, [refreshBootstrap, refreshOfflineCount]);

  const t = react.useCallback(
    (ar: string, fr: string) => (lang === 'ar' ? ar : fr),
    [lang],
  );

  const ctxValue = react.useMemo(
    () => ({
      lang,
      dir,
      setLang,
      theme,
      setTheme,
      role,
      setRole,
      bootstrap,
      loadingBootstrap,
      refreshBootstrap,
      offlineQueueCount,
      refreshOfflineCount,
      simulateOffline,
      setSimulateOffline,
      t,
    }),
    [
      lang,
      dir,
      setLang,
      theme,
      setTheme,
      role,
      bootstrap,
      loadingBootstrap,
      refreshBootstrap,
      offlineQueueCount,
      refreshOfflineCount,
      simulateOffline,
      t,
    ],
  );

  const navItems = [
    {
      num: '01',
      to: '/',
      label: t('لوحة المأموريات والآجال', 'Dossiers & Délais'),
    },
    {
      num: '02',
      to: '/calendar',
      label: t('الرزنامة والمواعيد', 'Calendrier & Agenda'),
    },
    {
      num: '03',
      to: '/intake',
      label: t('إدراج مأمورية (OCR + تجريح)', 'Nouvelle Mission'),
    },
    {
      num: '04',
      to: '/field',
      label: t('المعاينة الميدانية (أوفلاين)', 'Constat Terrain'),
      badge: offlineQueueCount > 0 ? String(offlineQueueCount) : undefined,
    },
    {
      num: '05',
      to: '/finance',
      label: t('التسبقات والتسعير (TVA 19%)', 'Provisions & Taxation'),
    },
    {
      num: '06',
      to: '/clients',
      label: t('إدارة قاعدة الحرفاء', 'Gestion Base Clients'),
    },
    {
      num: '07',
      to: '/compliance',
      label: t('المحاكم (151) والأمن والاستضافة', 'Juridictions & Sécurité'),
    },
  ];

  const nextTheme: BrandTheme =
    theme === 'terre-et-olivier' ? 'terre-nocturne' : 'terre-et-olivier';

  return (
    <AppContext.Provider value={ctxValue}>
      <div
        dir={dir}
        data-theme={theme}
        className="taieb-theme flex min-h-screen w-full bg-surface text-on-surface">
        {/* Desktop Collapsible Architectural Sidebar (--tl-bg-surface, 256px) */}
        <aside className="no-print hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between border-e border-outline-variant bg-surface-container">
          <div className="flex flex-col gap-6 p-6">
            {/* Finalized Un-Mirrored TJ Seal Lockup */}
            <div className="border-b border-outline-variant pb-5">
              <TaiebBrandLockup lang={lang} />
              <div className="mt-3">
                <span className="taieb-eyebrow">
                  {t('مكتب الخبرة الطيب الجربي · الجدول «ب»', "CABINET D'EXPERTISE TAIEB JERBI")}
                </span>
              </div>
            </div>

            {/* Numbered Architectural Navigation */}
            <nav className="flex flex-col divide-y divide-outline-variant border-t border-b border-outline-variant">
              {navItems.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  activeOptions={{exact: item.to === '/'}}
                  activeProps={{
                    className:
                      'bg-surface-elevated text-on-surface font-semibold border-s-2 border-outline',
                  }}
                  inactiveProps={{
                    className:
                      'text-on-surface-variant hover:bg-surface hover:text-on-surface',
                  }}
                  className="flex items-center justify-between gap-2 px-3 py-3 text-sm transition-colors">
                  <span className="flex items-baseline gap-3 truncate">
                    <span className="taieb-numeral text-xs font-medium">
                      {item.num}
                    </span>
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge ? (
                    <span className="bidi-ltr rounded-[2px] border border-secondary/40 bg-secondary-container px-1.5 py-0.5 font-code text-[11px] font-semibold text-on-secondary-container">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              ))}
            </nav>
          </div>

          {/* Verified Cabinet Taieb Jerbi Coordinates & Merkle Verification */}
          <div className="space-y-3 border-t border-outline-variant bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border border-outline-variant bg-surface-elevated px-3 py-2 rounded-[2px]">
              <div className="flex items-center gap-2 text-xs">
                <ShieldCheck
                  className={`h-4 w-4 shrink-0 ${bootstrap?.merkle_verified ? 'text-success' : 'text-danger'}`}
                />
                <span className="font-medium text-on-surface">
                  {t('سجل ميركل موثق', 'Audit Merkle')}
                </span>
              </div>
              <bdi dir="ltr" className="font-code text-[11px] text-on-surface-variant">
                {bootstrap?.merkle_root
                  ? `${bootstrap.merkle_root.slice(0, 8)}…`
                  : '…'}
              </bdi>
            </div>

            <div className="space-y-1 text-xs leading-relaxed text-on-surface-variant">
              <div className="font-semibold text-on-surface">
                {t('الرائد الرسمي عدد 29 — 12 مارس 2025', 'JORT N° 29 · 12 mars 2025')}
              </div>
              <div>
                {t(
                  'شارع الهادي شاكر، 5170 الشابة، تونس',
                  'Avenue Hedi Chaker, 5170 La Chebba, Tunisie',
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-1 pt-1 font-code text-[11px]">
                <bdi dir="ltr">+216 98 408 727</bdi>
                <bdi dir="ltr">taieb.jerbi@taieb-lexpert.com</bdi>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Shell Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Sticky Translucent Architectural Header */}
          <header className="no-print taieb-header sticky top-0 z-50 flex items-center justify-between gap-3 px-4 sm:px-6">
            {/* Mobile Compact Brand Lockup (<= 1023px) */}
            <div className="flex items-center lg:hidden">
              <TaiebBrandLockup lang={lang} compact />
            </div>

            {/* Desktop Institutional Reference */}
            <div className="hidden lg:flex lg:items-center lg:gap-4 text-xs text-on-surface-variant">
              <span className="taieb-eyebrow">
                {t(
                  'مكتب الخبرة الطيب الجربي',
                  "CABINET D'EXPERTISE TAIEB JERBI",
                )}
              </span>
            </div>

            {/* Desktop Utility Controls */}
            <div className="hidden sm:flex items-center gap-2">
              <button
                type="button"
                id="toggle-offline-mode"
                onClick={() => {
                  setSimulateOffline(!simulateOffline);
                }}
                className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  simulateOffline
                    ? 'border-secondary/50 bg-secondary-container text-on-secondary-container'
                    : 'border-outline-variant bg-surface-elevated text-on-surface-variant hover:border-outline hover:text-on-surface'
                }`}>
                {simulateOffline ? (
                  <WifiOff className="h-3.5 w-3.5" />
                ) : (
                  <Wifi className="h-3.5 w-3.5 text-success" />
                )}
                <span>
                  {simulateOffline
                    ? t('أوفلاين', 'Hors-Ligne')
                    : t('متصل', 'En ligne')}
                </span>
                {offlineQueueCount > 0 ? (
                  <bdi
                    dir="ltr"
                    className="ms-1 rounded-[2px] bg-primary px-1 font-code text-[10px] text-on-primary">
                    {offlineQueueCount}
                  </bdi>
                ) : null}
              </button>

              {/* RBAC Role Switcher */}
              <label className="hidden xl:flex items-center gap-1.5 rounded-[2px] border border-outline-variant bg-surface-elevated px-2.5 py-1.5 text-xs">
                <UserCog className="h-3.5 w-3.5 shrink-0 text-accent" />
                <select
                  id="role-switcher"
                  aria-label={t('تبديل الصفة المهنية', 'Changer de rôle')}
                  value={role}
                  onChange={(e) => {
                    setRole(e.target.value as UserRole);
                  }}
                  className="bg-transparent font-medium text-on-surface focus:outline-none">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r][lang]}
                    </option>
                  ))}
                </select>
              </label>

              {/* Dual-Theme Monochrome Olive Toggle (Terre et Olivier <-> Terre Nocturne) */}
              <button
                type="button"
                id="theme-toggle-btn"
                onClick={() => {
                  setTheme(nextTheme);
                }}
                className="inline-flex items-center gap-1.5 rounded-[2px] border border-outline-variant bg-surface-elevated px-3 py-1.5 text-xs font-medium text-on-surface transition-colors hover:border-outline">
                {theme === 'terre-et-olivier' ? (
                  <Moon className="h-3.5 w-3.5 text-accent" />
                ) : (
                  <Sun className="h-3.5 w-3.5 text-accent" />
                )}
                <span>
                  {theme === 'terre-et-olivier'
                    ? t('ليل الزيتون', 'Terre Nocturne')
                    : t('أرض وزيتون', 'Terre et Olivier')}
                </span>
              </button>

              {/* FR | عربي Segmented Switch */}
              <div className="inline-flex rounded-[2px] border border-outline-variant bg-surface-elevated p-0.5 text-xs">
                <button
                  type="button"
                  id="lang-fr-btn"
                  onClick={() => {
                    setLang('fr');
                  }}
                  className={`rounded-[2px] px-2.5 py-1 font-medium transition-colors ${
                    lang === 'fr'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}>
                  FR
                </button>
                <button
                  type="button"
                  id="lang-ar-btn"
                  onClick={() => {
                    setLang('ar');
                  }}
                  className={`rounded-[2px] px-2.5 py-1 font-medium transition-colors ${
                    lang === 'ar'
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}>
                  عربي
                </button>
              </div>

              <a
                href="/"
                title={t('الموقع العمومي', 'Retour au site public')}
                className="inline-flex items-center gap-1 rounded-[2px] border border-outline-variant bg-surface-elevated px-2.5 py-1.5 text-xs text-on-surface-variant hover:border-outline hover:text-on-surface">
                <ExternalLink className="h-3.5 w-3.5 text-accent" />
                <span className="hidden xl:inline">{t('الموقع', 'Site')}</span>
              </a>

              <button
                type="button"
                id="signout-btn"
                onClick={() => {
                  void supabase.auth.signOut();
                }}
                title={t('تسجيل الخروج', 'Déconnexion')}
                className="inline-flex items-center gap-1 rounded-[2px] border border-outline-variant bg-surface-elevated px-2.5 py-1.5 text-xs text-on-surface-variant hover:border-danger hover:text-danger">
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Mobile Zero-Overflow Controls (1-tap quick lang + fixed drawer trigger) */}
            <div className="flex items-center gap-2 sm:hidden">
              <button
                type="button"
                data-quick-lang="true"
                onClick={() => {
                  setLang(lang === 'ar' ? 'fr' : 'ar');
                }}
                className="rounded-[2px] border border-outline-variant bg-surface-elevated px-2.5 py-1.5 text-xs font-semibold text-on-surface">
                {lang === 'ar' ? 'FR' : 'عربي'}
              </button>
              <button
                type="button"
                data-mobile-menu="true"
                aria-label={t('القائمة', 'Menu')}
                onClick={() => {
                  setMobileMenuOpen(!mobileMenuOpen);
                }}
                className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-outline-variant bg-surface-elevated text-on-surface">
                {mobileMenuOpen ? (
                  <X className="h-4 w-4" />
                ) : (
                  <Menu className="h-4 w-4" />
                )}
              </button>
            </div>

            {/* Tablet Menu Trigger (sm..lg) */}
            <button
              type="button"
              aria-label={t('القائمة', 'Menu')}
              onClick={() => {
                setMobileMenuOpen(!mobileMenuOpen);
              }}
              className="hidden sm:inline-flex lg:hidden h-9 w-9 items-center justify-center rounded-[2px] border border-outline-variant bg-surface-elevated text-on-surface">
              {mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </header>

          {/* Fixed Slide-Down Mobile & Tablet Navigation Drawer */}
          {mobileMenuOpen && (
            <>
              <div
                className="mobile-backdrop lg:hidden"
                onClick={() => {
                  setMobileMenuOpen(false);
                }}
              />
              <div className="mobile-drawer lg:hidden space-y-4">
                <nav className="divide-y divide-outline-variant">
                  {navItems.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => {
                        setMobileMenuOpen(false);
                      }}
                      className="flex min-h-[48px] items-center justify-between gap-3 py-2 text-sm font-medium text-on-surface">
                      <span className="flex items-baseline gap-3">
                        <span className="taieb-numeral text-xs">{item.num}</span>
                        <span>{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className="rounded-[2px] border border-secondary/40 bg-secondary-container px-2 py-0.5 text-xs">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  ))}
                </nav>

                <div className="space-y-3 border-t border-outline-variant pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setTheme(nextTheme);
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-[2px] border border-outline-variant bg-surface-container px-3 py-2 text-xs font-medium text-on-surface">
                      {theme === 'terre-et-olivier' ? (
                        <Moon className="h-3.5 w-3.5 text-accent" />
                      ) : (
                        <Sun className="h-3.5 w-3.5 text-accent" />
                      )}
                      {theme === 'terre-et-olivier'
                        ? t('الوضع الليلي (Terre Nocturne)', 'Terre Nocturne')
                        : t('الوضع النهاري (Terre et Olivier)', 'Terre et Olivier')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setLang(lang === 'ar' ? 'fr' : 'ar');
                      }}
                      className="rounded-[2px] border border-outline bg-primary px-4 py-2 text-xs font-medium text-on-primary">
                      {lang === 'ar' ? 'Français (LTR)' : 'العربية (RTL)'}
                    </button>
                  </div>

                  <label className="flex items-center gap-2 rounded-[2px] border border-outline-variant bg-surface-container px-3 py-2 text-xs">
                    <UserCog className="h-4 w-4 text-accent" />
                    <select
                      value={role}
                      onChange={(e) => {
                        setRole(e.target.value as UserRole);
                      }}
                      className="flex-1 bg-transparent text-on-surface focus:outline-none">
                      {ROLES.map((r) => (
                        <option key={r} value={r}>
                          {ROLE_LABELS[r][lang]}
                        </option>
                      ))}
                    </select>
                  </label>

                  <div className="flex items-center gap-2 pt-1">
                    <a
                      href="/"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-outline-variant bg-surface-container px-3 py-2 text-xs font-medium text-on-surface">
                      <ExternalLink className="h-3.5 w-3.5 text-accent" />
                      {t('الموقع العمومي', 'Site public')}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void supabase.auth.signOut();
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-danger/40 bg-danger-container px-3 py-2 text-xs font-medium text-on-danger-container">
                      <LogOut className="h-3.5 w-3.5" />
                      {t('تسجيل الخروج', 'Déconnexion')}
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* Main Editorial Workspace */}
          <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-7 sm:px-8">
            <Outlet />
          </main>
        </div>
      </div>
    </AppContext.Provider>
  );
}
