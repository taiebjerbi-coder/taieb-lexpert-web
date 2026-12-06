import * as react from 'react';
import {Language} from '../lib/i18n';

interface TaiebSealProps {
  size?: number;
  className?: string;
}

/**
 * Finalized three-olive-leaf TJ monogram seal (100% pure outlined Bezier vector paths).
 * Strictly un-mirrored in RTL; adapts automatically between Terre et Olivier and Terre Nocturne
 * via --tl-ink-primary, --tl-border-strong, and --tl-ink-secondary.
 */
export function TaiebSeal({size = 56, className = ''}: TaiebSealProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      role="img"
      aria-label="Sceau Taieb Jerbi"
      style={{direction: 'ltr'}}
      className={`shrink-0 ${className}`}>
      <g id="emblem-monogramme-tj">
        <path
          d="M28.5 15.0 H10 V91.0 H90 V15.0 H71.5"
          fill="none"
          stroke="var(--tl-ink-primary, #2F3E28)"
          strokeWidth="2.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M28.5 20.0 H15 V86.0 H85 V20.0 H71.5"
          fill="none"
          stroke="var(--tl-border-strong, #7D8C75)"
          strokeWidth="1.0"
          strokeLinecap="square"
        />
        <path
          d="M50 22.8 V17.2"
          fill="none"
          stroke="var(--tl-ink-primary, #2F3E28)"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M50 18.0 C52.25 14.3 52.15 8.1 50 3.2 C47.85 8.1 47.75 14.3 50 18.0 Z"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
        <path
          d="M49.1 19.0 C45.4 13.7 39.8 10.7 33.8 10.4 C37.9 15.0 43.3 18.4 49.1 19.0 Z"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
        <path
          d="M50.9 19.0 C54.6 13.7 60.2 10.7 66.2 10.4 C62.1 15.0 56.7 18.4 50.9 19.0 Z"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
        <path
          d="M14.51 -26.14L14.51 0L9.94 0L9.94 -26.14ZM23.81 -26.29L23.81 -24.86L0.6 -24.86L0.6 -26.29ZM23.81 -24.97L23.81 -21.04L23.44 -21.07L23.44 -21.56Q23.44 -23.02 22.54 -23.92Q21.64 -24.82 20.18 -24.86L20.18 -24.97ZM23.81 -26.96L23.81 -25.88L19.24 -26.29Q20.06 -26.29 20.98 -26.4Q21.9 -26.51 22.69 -26.66Q23.47 -26.81 23.81 -26.96ZM10.05 -2.74L10.05 0L7.05 0L7.05 -0.38Q7.05 -0.38 7.29 -0.38Q7.54 -0.38 7.54 -0.38Q8.51 -0.38 9.21 -1.07Q9.9 -1.76 9.94 -2.74ZM14.4 -2.74L14.51 -2.74Q14.55 -1.76 15.24 -1.07Q15.94 -0.38 16.91 -0.38Q16.91 -0.38 17.16 -0.38Q17.4 -0.38 17.4 -0.38L17.4 0L14.4 0ZM4.24 -24.97L4.24 -24.86Q2.77 -24.82 1.88 -23.92Q0.97 -23.02 0.97 -21.56L0.97 -21.07L0.6 -21.04L0.6 -24.97ZM0.6 -26.96Q0.97 -26.81 1.74 -26.66Q2.51 -26.51 3.45 -26.4Q4.39 -26.29 5.17 -26.29L0.6 -25.88Z"
          transform="translate(20.59,63.96)"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
        <path
          d="M9.34 -26.25L9.34 -0.75Q9.34 1.16 8.61 2.72Q7.88 4.27 6.62 5.38Q5.36 6.49 3.75 7.05Q2.14 7.61 0.38 7.5L0.38 7.16Q1.84 6.56 2.81 5.31Q3.79 4.05 4.28 2.44Q4.76 0.82 4.76 -0.86L4.76 -26.25ZM4.88 -23.51L4.76 -23.51Q4.72 -24.49 4.03 -25.18Q3.34 -25.88 2.36 -25.88Q2.36 -25.88 2.12 -25.88Q1.88 -25.88 1.88 -25.88L1.88 -26.25L4.88 -26.25ZM9.22 -23.51L9.22 -26.25L12.22 -26.25L12.22 -25.88Q12.22 -25.88 11.98 -25.88Q11.74 -25.88 11.74 -25.88Q10.76 -25.88 10.07 -25.18Q9.38 -24.49 9.34 -23.51Z"
          transform="translate(59.70,63.25)"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
        <line
          x1="50"
          y1="35.0"
          x2="50"
          y2="69.5"
          stroke="var(--tl-ink-secondary, #4B5B43)"
          strokeWidth="1.2"
        />
        <path
          d="M50 31.3 L52.6 33.9 L50 36.5 L47.4 33.9 Z"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
        <line
          x1="24.5"
          y1="77.6"
          x2="46.2"
          y2="77.6"
          stroke="var(--tl-ink-primary, #2F3E28)"
          strokeWidth="1.45"
        />
        <line
          x1="53.8"
          y1="77.6"
          x2="75.5"
          y2="77.6"
          stroke="var(--tl-ink-primary, #2F3E28)"
          strokeWidth="1.45"
        />
        <path
          d="M50 75.1 L52.5 77.6 L50 80.1 L47.5 77.6 Z"
          fill="var(--tl-ink-primary, #2F3E28)"
        />
      </g>
    </svg>
  );
}

/** Finalized bilingual horizontal brand lockup: 68px TJ seal + 1px divider + Cinzel/Amiri wordmark. */
export function TaiebBrandLockup({
  lang,
  compact = false,
}: {
  lang: Language;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center gap-3">
      <TaiebSeal size={compact ? 48 : 68} />
      <span
        aria-hidden="true"
        className={`w-px shrink-0 bg-outline ${compact ? 'h-10' : 'h-14'}`}
      />
      <div className="min-w-0">
        <div
          className={
            lang === 'ar'
              ? `taieb-wordmark-ar text-on-surface ${compact ? 'text-[1.28rem]' : 'text-[1.48rem]'}`
              : `taieb-wordmark-fr text-on-surface ${compact ? 'text-[0.98rem]' : 'text-[1.28rem]'}`
          }>
          {lang === 'ar' ? 'الطيب الجربي' : 'TAIEB JERBI'}
        </div>
        <div
          className={
            lang === 'ar'
              ? 'taieb-subtitle-ar mt-0.5 text-on-surface-variant'
              : 'taieb-subtitle-fr mt-1 text-on-surface-variant'
          }>
          {lang === 'ar'
            ? 'خبير عدلي · الفلاحة'
            : 'EXPERT JUDICIAIRE · AGRICULTURE'}
        </div>
      </div>
    </div>
  );
}
