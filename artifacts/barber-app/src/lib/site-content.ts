/**
 * Editable content of the public site (Admin → Editor do Site).
 * Stored as JSON via /api/site-content and merged over DEFAULT_SITE_CONTENT,
 * so new fields added here work even if the saved document is older.
 */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';

export type BuiltinSectionId = 'services' | 'gallery' | 'products' | 'food' | 'contact' | 'cta';

export interface SectionText {
  visible: boolean;
  eyebrow: string;   // small text above the title
  title: string;
  subtitle: string;  // optional paragraph under the title
}

export interface CustomSection {
  id: string;        // "custom-<random>"
  visible: boolean;
  eyebrow: string;
  title: string;
  text: string;
  imageUrl: string | null;
  imagePosition: 'left' | 'right' | 'top';
  buttonLabel: string;
  buttonLink: string;
  background: 'default' | 'card' | 'primary';
}

export interface SiteContent {
  theme: {
    primaryColor: string; // hex, empty = default theme color
  };
  hero: {
    showLogo: boolean;
    primaryButton: string;
    secondaryButton: string;
  };
  sections: Record<BuiltinSectionId, SectionText>;
  food: {
    noticeTitle: string;
    noticeText: string;
    noticeButton: string;
  };
  contact: {
    hoursTitle: string;
    addressTitle: string;
    phoneTitle: string;
    socialTitle: string;
  };
  cta: {
    button: string;
  };
  footer: {
    description: string;
    contactText: string; // empty → address / phone / e-mail from Configurações
    hoursText: string;   // empty → business hours from Configurações
    copyright: string;   // empty → "© <ano> <nome>. Todos os direitos reservados."
  };
  customSections: CustomSection[];
  /** Render order of builtin + custom section ids (hero is always first). */
  order: string[];
}

export const BUILTIN_LABELS: Record<BuiltinSectionId, string> = {
  services: 'Serviços',
  gallery: 'Galeria',
  products: 'Produtos',
  food: 'Alimentos & Bebidas',
  contact: 'Horários & Contato',
  cta: 'Chamada final (CTA)',
};

export const DEFAULT_SITE_CONTENT: SiteContent = {
  theme: { primaryColor: '' },
  hero: {
    showLogo: true,
    primaryButton: 'Agendar Agora',
    secondaryButton: 'Ver Serviços',
  },
  sections: {
    services: { visible: true, eyebrow: 'O que oferecemos', title: 'Nossos Serviços', subtitle: '' },
    gallery: { visible: true, eyebrow: 'Nosso trabalho', title: 'Galeria', subtitle: '' },
    products: { visible: true, eyebrow: 'Loja', title: 'Produtos', subtitle: '' },
    food: {
      visible: true,
      eyebrow: 'Sabores da América',
      title: 'Alimentos & Bebidas',
      subtitle: 'Produtos autênticos disponíveis para retirada na loja. Reserve junto com o seu agendamento!',
    },
    contact: { visible: true, eyebrow: 'Venha nos visitar', title: 'Horários & Contato', subtitle: '' },
    cta: { visible: true, eyebrow: '', title: '', subtitle: '' }, // empty → uses slogan / tagline
  },
  food: {
    noticeTitle: 'Encomende com antecedência',
    noticeText:
      'Ao agendar seu horário, informe no campo de observações quais produtos deseja reservar. Teremos tudo separado para você retirar na loja no dia do atendimento.',
    noticeButton: 'Agendar e Reservar',
  },
  contact: {
    hoursTitle: 'Horário de Funcionamento',
    addressTitle: 'Endereço',
    phoneTitle: 'WhatsApp / Telefone',
    socialTitle: 'Redes Sociais',
  },
  cta: { button: 'Agendar Agora' },
  footer: {
    description: 'A experiência premium de barbearia e cuidados pessoais, agora na palma da sua mão.',
    contactText: '',
    hoursText: '',
    copyright: '',
  },
  customSections: [],
  order: ['services', 'gallery', 'products', 'food', 'contact', 'cta'],
};

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** Deep-merge saved content over defaults (objects merged, arrays/values replaced). */
function deepMerge<T>(base: T, over: unknown): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined ? base : (over as T));
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(over)) {
    if (v === undefined) continue;
    const b = (base as Record<string, unknown>)[k];
    out[k] = isObj(b) && isObj(v) ? deepMerge(b, v) : v;
  }
  return out as T;
}

export function normalizeSiteContent(raw: unknown): SiteContent {
  const c = deepMerge(DEFAULT_SITE_CONTENT, raw);
  const customs = Array.isArray(c.customSections) ? c.customSections : [];
  c.customSections = customs.map((s) => ({ ...newCustomSection(), ...s }));

  // Order: keep saved order, drop unknown ids, append missing ones
  const known = new Set<string>([...Object.keys(BUILTIN_LABELS), ...c.customSections.map((s) => s.id)]);
  const order = (Array.isArray(c.order) ? c.order : []).filter((id, i, a) => known.has(id) && a.indexOf(id) === i);
  for (const id of known) if (!order.includes(id)) order.push(id);
  c.order = order;
  return c;
}

export function newCustomSection(): CustomSection {
  return {
    id: `custom-${Math.random().toString(36).slice(2, 9)}`,
    visible: true,
    eyebrow: '',
    title: 'Nova seção',
    text: '',
    imageUrl: null,
    imagePosition: 'right',
    buttonLabel: '',
    buttonLink: '/booking',
    background: 'default',
  };
}

export const SITE_CONTENT_QUERY_KEY = ['site-content'] as const;

/** localStorage key the editor writes its unsaved draft to (read by the ?preview=1 iframe). */
export const PREVIEW_DRAFT_KEY = 'barberhub_site_draft';

const isPreview = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('preview');

function readDraft(): unknown {
  try { return JSON.parse(localStorage.getItem(PREVIEW_DRAFT_KEY) ?? 'null') ?? undefined; } catch { return undefined; }
}

export function useSiteContent() {
  const q = useQuery({
    queryKey: SITE_CONTENT_QUERY_KEY,
    queryFn: () => customFetch<unknown>('/api/site-content'),
    staleTime: 60_000,
  });
  // Live preview: the editor iframe loads "/?preview=1" and follows the draft in localStorage
  const [draft, setDraft] = useState<unknown>(() => (isPreview() ? readDraft() : undefined));
  useEffect(() => {
    if (!isPreview()) return;
    const onStorage = (e: StorageEvent) => { if (e.key === PREVIEW_DRAFT_KEY) setDraft(readDraft()); };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  return { ...q, content: normalizeSiteContent(draft ?? q.data) };
}

// ── Theme color ──────────────────────────────────────────────────────────────

/** "#1e6fd9" → "216 72% 48%" (format used by the --primary CSS variable). */
export function hexToHslTriplet(hex: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h *= 60;
  }
  return `${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/** Applies (or clears) the primary color override on <html>. */
export function applyPrimaryColor(hex: string) {
  const root = document.documentElement;
  const hsl = hex ? hexToHslTriplet(hex) : null;
  if (hsl) root.style.setProperty('--primary', hsl);
  else root.style.removeProperty('--primary');
}
