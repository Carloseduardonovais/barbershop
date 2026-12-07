import type React from 'react';
import { useLang, type Lang } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** Bandeiras em SVG (emoji de bandeira não aparece no Windows). */
function FlagBR() {
  return (
    <svg viewBox="0 0 28 20" className="h-full w-full" aria-hidden="true">
      <rect width="28" height="20" fill="#009b3a" />
      <polygon points="14,2.2 25.4,10 14,17.8 2.6,10" fill="#fedf00" />
      <circle cx="14" cy="10" r="4.3" fill="#002776" />
      <path d="M9.9 9.1c2.6-.6 5.6-.2 8.3 1.4" stroke="#fff" strokeWidth=".8" fill="none" />
    </svg>
  );
}
function FlagES() {
  return (
    <svg viewBox="0 0 28 20" className="h-full w-full" aria-hidden="true">
      <rect width="28" height="20" fill="#c60b1e" />
      <rect y="5" width="28" height="10" fill="#ffc400" />
    </svg>
  );
}

const OPTIONS: { lang: Lang; label: string; Flag: () => React.JSX.Element }[] = [
  { lang: 'pt', label: 'Português', Flag: FlagBR },
  { lang: 'es', label: 'Español', Flag: FlagES },
];

export function LanguageSwitcher({ className }: { className?: string }) {
  const { lang, setLang } = useLang();
  return (
    <div className={cn('flex items-center gap-1.5', className)} role="group" aria-label={lang === 'es' ? 'Idioma' : 'Idioma'}>
      {OPTIONS.map(({ lang: l, label, Flag }) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          title={label}
          aria-label={label}
          aria-pressed={lang === l}
          className={cn(
            'h-5 w-7 overflow-hidden rounded-[3px] border border-border/60 transition-all',
            lang === l ? 'ring-2 ring-primary ring-offset-1 ring-offset-background' : 'opacity-50 hover:opacity-100',
          )}
        >
          <Flag />
        </button>
      ))}
    </div>
  );
}
