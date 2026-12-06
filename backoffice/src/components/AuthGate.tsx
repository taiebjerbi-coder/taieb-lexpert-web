import {Session} from '@supabase/supabase-js';
import {AlertTriangle, ArrowLeft, Lock, Mail, ShieldCheck} from 'lucide-react';
import React from 'react';
import {isSupabaseConfigured, supabase} from '../lib/supabase';
import {TaiebBrandLockup} from './TaiebSeal';

interface AuthGateProps {
  children: (session: Session) => React.ReactNode;
}

/**
 * Branded Supabase Auth gate protecting https://www.taieb-lexpert.com/admin.
 * Supports Email + Password and passwordless Magic Link login, verifying staff
 * membership against public.cabinet_staff via RLS.
 */
export function AuthGate({children}: AuthGateProps) {
  const [session, setSession] = React.useState<Session | null>(null);
  const [checking, setChecking] = React.useState(true);
  const [email, setEmail] = React.useState('taieb.jerbi@taieb-lexpert.com');
  const [password, setPassword] = React.useState('');
  const [mode, setMode] = React.useState<'password' | 'magic'>('password');
  const [busy, setBusy] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');
  const [infoMsg, setInfoMsg] = React.useState('');

  React.useEffect(() => {
    if (!isSupabaseConfigured) {
      setChecking(false);
      return;
    }
    supabase.auth
      .getSession()
      .then(({data}) => {
        setSession(data.session ?? null);
      })
      .finally(() => {
        setChecking(false);
      });

    const {data: sub} = supabase.auth.onAuthStateChange((_ev, nextSession) => {
      setSession(nextSession);
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErrorMsg('');
    setInfoMsg('');
    try {
      if (mode === 'password') {
        const {error} = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) setErrorMsg(error.message);
      } else {
        const {error} = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {emailRedirectTo: `${window.location.origin}/admin`},
        });
        if (error) {
          setErrorMsg(error.message);
        } else {
          setInfoMsg(
            'Lien de connexion sécurisé envoyé par email. Vérifiez votre boîte de réception.',
          );
        }
      }
    } finally {
      setBusy(false);
    }
  };

  if (checking) {
    return (
      <div className="taieb-theme flex min-h-screen items-center justify-center bg-surface text-sm text-on-surface-variant">
        Vérification de la session sécurisée…
      </div>
    );
  }

  if (session) {
    return <>{children(session)}</>;
  }

  return (
    <div
      dir="ltr"
      data-theme="terre-et-olivier"
      className="taieb-theme flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-12 text-on-surface">
      <div className="w-full max-w-md space-y-6 rounded-[2px] border border-outline-variant bg-surface-elevated p-8">
        <div className="space-y-4 border-b border-outline-variant pb-6">
          <TaiebBrandLockup lang="fr" />
          <div className="taieb-eyebrow">
            CABINET D&apos;EXPERTISE TAIEB JERBI · BACK OFFICE
          </div>
          <h1 className="text-2xl text-on-surface">Accès Sécurisé au Cabinet</h1>
          <p className="text-xs leading-relaxed text-on-surface-variant">
            Espace réservé à l&apos;Expert Principal, aux co-experts et au secrétariat
            autorisé (authentification Supabase &amp; Row-Level Security).
          </p>
        </div>

        {!isSupabaseConfigured && (
          <div className="flex items-start gap-2.5 rounded-[2px] border border-warning/40 bg-warning-container p-3.5 text-xs text-on-warning-container">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong>Variables d&apos;environnement manquantes :</strong> définissez{' '}
              <code className="font-code">VITE_SUPABASE_URL</code> et{' '}
              <code className="font-code">VITE_SUPABASE_ANON_KEY</code> dans Vercel
              (ou <code className="font-code">backoffice/.env.local</code>).
            </div>
          </div>
        )}

        <div className="inline-flex w-full rounded-[2px] border border-outline-variant bg-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => {
              setMode('password');
            }}
            className={`flex-1 rounded-[2px] py-1.5 font-medium transition-colors ${
              mode === 'password'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant'
            }`}>
            Mot de passe
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('magic');
            }}
            className={`flex-1 rounded-[2px] py-1.5 font-medium transition-colors ${
              mode === 'magic'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant'
            }`}>
            Lien Magique (Email)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs text-on-surface-variant">
              Adresse Email Professionnelle
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
              <input
                type="email"
                dir="ltr"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                }}
                className="w-full rounded-[2px] border border-outline-variant bg-surface py-2 pe-3 ps-9 font-code text-xs"
              />
            </div>
          </div>

          {mode === 'password' && (
            <div>
              <label className="mb-1 block text-xs text-on-surface-variant">
                Mot de passe
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                  }}
                  placeholder="••••••••••••"
                  className="w-full rounded-[2px] border border-outline-variant bg-surface py-2 pe-3 ps-9 text-xs"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-[2px] border border-danger/35 bg-danger-container p-3 text-xs text-on-danger-container">
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div className="rounded-[2px] border border-outline bg-primary-container p-3 text-xs text-on-primary-container">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={busy || !isSupabaseConfigured}
            className="inline-flex w-full items-center justify-center gap-2 rounded-[2px] bg-primary px-4 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-on-primary transition-colors hover:bg-primary-hover disabled:opacity-50">
            <ShieldCheck className="h-4 w-4" />
            {busy
              ? 'Connexion…'
              : mode === 'password'
                ? 'Se connecter au Back Office'
                : 'Envoyer le lien de connexion'}
          </button>
        </form>

        <div className="flex items-center justify-between border-t border-outline-variant pt-4 text-xs text-on-surface-variant">
          <a
            href="/"
            className="inline-flex items-center gap-1.5 hover:text-on-surface">
            <ArrowLeft className="h-3.5 w-3.5" />
            Retour au site public
          </a>
          <span className="font-code text-[10px]">taieb-lexpert.com</span>
        </div>
      </div>
    </div>
  );
}
