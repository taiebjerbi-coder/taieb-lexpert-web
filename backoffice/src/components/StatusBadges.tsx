import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import * as react from 'react';
import {
  CONFLICT_LABELS,
  Language,
  PROVISION_LABELS,
  STATE_LABELS,
} from '../lib/i18n';

/** Restrained monochrome olive & earth-toned 2px status chip (Terre et Olivier / Terre Nocturne). */
export function StateBadge({state, lang}: {state: string; lang: Language}) {
  const label = STATE_LABELS[state]?.[lang] ?? state;
  let tone = 'bg-primary-container text-on-primary-container border-outline';
  if (
    state === 'NOTIFIED' ||
    state === 'RECUSAL_REQUESTED' ||
    state === 'DEPOSITED_AT_REGISTRY'
  ) {
    tone = 'bg-danger-container text-on-danger-container border-danger/40';
  } else if (
    state === 'AWAITING_PROVISION' ||
    state === 'PRE_REPORT_ISSUED' ||
    state === 'AWAITING_TAXATION' ||
    state === 'EXTENSION_REQUESTED'
  ) {
    tone = 'bg-secondary-container text-on-secondary-container border-secondary/40';
  } else if (state === 'ARCHIVED_CLOSED' || state === 'CLOSED_RELIEVED') {
    tone = 'bg-surface-container text-on-surface-variant border-outline-variant';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-[2px] border px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {label}
    </span>
  );
}

/** Displays restrained earth-toned provision escrow status chip. */
export function ProvisionBadge({
  status,
  lang,
}: {
  status: string;
  lang: Language;
}) {
  const label = PROVISION_LABELS[status]?.[lang] ?? status;
  const tone =
    status === 'UNPAID'
      ? 'bg-danger-container text-on-danger-container border-danger/40'
      : status === 'REGISTRY_ESCROW'
        ? 'bg-secondary-container text-on-secondary-container border-secondary/40'
        : 'bg-primary-container text-on-primary-container border-outline';
  return (
    <span
      className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 text-xs font-medium ${tone}`}>
      {label}
    </span>
  );
}

/** Displays automated conflict-of-interest check chip. */
export function ConflictBadge({
  status,
  lang,
}: {
  status: string;
  lang: Language;
}) {
  const label = CONFLICT_LABELS[status]?.[lang] ?? status;
  if (status === 'CONFIRMED_CONFLICT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-[2px] border border-danger/40 bg-danger-container px-2 py-0.5 text-xs font-semibold text-on-danger-container">
        <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }
  if (status === 'POTENTIAL_CONFLICT') {
    return (
      <span className="inline-flex items-center gap-1 rounded-[2px] border border-secondary/40 bg-secondary-container px-2 py-0.5 text-xs font-medium text-on-secondary-container">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-[2px] border border-outline bg-primary-container px-2 py-0.5 text-xs font-medium text-on-primary-container">
      <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}

/** Displays mandatory 3-expert panel indicator (CPCC Art. 101). */
export function PanelBadge({lang}: {lang: Language}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-[2px] border border-outline bg-surface-container px-2 py-0.5 text-xs font-medium text-on-surface">
      <Users className="h-3.5 w-3.5 shrink-0 text-accent" />
      {lang === 'ar' ? 'لجنة 3 خبراء (ف 101)' : 'Collège 3 experts (Art. 101)'}
    </span>
  );
}

/** Renders a truncated LTR SHA-256 cryptographic fingerprint with copy action. */
export function HashChip({hash, label}: {hash: string; label?: string}) {
  const [copied, setCopied] = react.useState(false);
  const short = hash ? `${hash.slice(0, 12)}…${hash.slice(-6)}` : '—';
  const handleCopy = () => {
    if (!hash || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(hash)
      .then(() => {
        setCopied(true);
        setTimeout(() => {
          setCopied(false);
        }, 1600);
      })
      .catch(() => {});
  };
  return (
    <button
      type="button"
      onClick={handleCopy}
      title={hash}
      className="bidi-ltr inline-flex items-center gap-1.5 rounded-[2px] border border-outline-variant bg-surface px-2 py-0.5 font-code text-[11px] text-on-surface-variant transition-colors hover:border-outline hover:text-on-surface">
      <CheckCircle2 className="h-3 w-3 shrink-0 text-success" />
      {label ? <span className="font-sans font-medium">{label}:</span> : null}
      <bdi dir="ltr">{short}</bdi>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-success" />
      ) : (
        <Copy className="h-3 w-3 shrink-0 opacity-60" />
      )}
    </button>
  );
}
