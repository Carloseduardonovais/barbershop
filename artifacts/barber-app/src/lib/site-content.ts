/**
 * Editable content of the public site (Admin → Editor do Site).
 * Stored as JSON via /api/site-content and merged over DEFAULT_SITE_CONTENT,
 * so new fields added here work even if the saved document is older.
 */
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { useLang, type Lang } from '@/lib/i18n';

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

/** Traduções para espanhol dos textos editáveis (vazio = usa o texto em português). */
export interface SpanishLayer {
  hero: { primaryButton: string; secondaryButton: string; slogan: string; brandTagline: string };
  sections: Record<BuiltinSectionId, { eyebrow: string; title: string; subtitle: string }>;
  food: { noticeTitle: string; noticeText: string; noticeButton: string };
  contact: { hoursTitle: string; addressTitle: string; phoneTitle: string; socialTitle: string };
  cta: { button: string };
  footer: { description: string; contactText: string; hoursText: string; copyright: string };
  custom: Record<string, { eyebrow: string; title: string; text: string; buttonLabel: string }>;
  /** Texto em português (serviços, produtos, categorias…) → espanhol. */
  dict: Record<string, string>;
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
  es: SpanishLayer;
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
  es: {
    hero: { primaryButton: 'Reservar cita ahora', secondaryButton: 'Ver servicios', slogan: '', brandTagline: '' },
    sections: {
      services: { eyebrow: 'Lo que ofrecemos', title: 'Nuestros servicios', subtitle: '' },
      gallery: { eyebrow: 'Nuestro trabajo', title: 'Galería', subtitle: '' },
      products: { eyebrow: 'Tienda', title: 'Productos', subtitle: '' },
      food: {
        eyebrow: 'Sabores de América',
        title: 'Alimentos y bebidas',
        subtitle: 'Productos auténticos disponibles para retirar en la tienda. ¡Resérvalos junto con tu cita!',
      },
      contact: { eyebrow: 'Ven a visitarnos', title: 'Horarios y contacto', subtitle: '' },
      cta: { eyebrow: '', title: '', subtitle: '' },
    },
    food: {
      noticeTitle: 'Encarga con anticipación',
      noticeText:
        'Al reservar tu cita, indica en el campo de observaciones qué productos deseas apartar. Los tendremos separados para que los retires en la tienda el día de tu atención.',
      noticeButton: 'Reservar cita y apartar',
    },
    contact: {
      hoursTitle: 'Horario de atención',
      addressTitle: 'Dirección',
      phoneTitle: 'WhatsApp / Teléfono',
      socialTitle: 'Redes sociales',
    },
    cta: { button: 'Reservar cita ahora' },
    footer: {
      description: 'La experiencia premium de barbería y cuidado personal, ahora en la palma de tu mano.',
      contactText: '',
      hoursText: '',
      copyright: '',
    },
    custom: {},
    dict: {},
  },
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
  if (!isObj(c.es.custom)) c.es.custom = {};
  if (!isObj(c.es.dict)) c.es.dict = {};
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

/** Aplica as traduções em espanhol por cima do conteúdo em português (campo vazio = mantém o português). */
export function localizeContent(c: SiteContent, lang: Lang): SiteContent {
  if (lang !== 'es') return c;
  const e = c.es;
  const pick = (es: string | undefined, pt: string) => (es && es.trim() ? es : pt);
  const out: SiteContent = JSON.parse(JSON.stringify(c));
  out.hero.primaryButton = pick(e.hero.primaryButton, c.hero.primaryButton);
  out.hero.secondaryButton = pick(e.hero.secondaryButton, c.hero.secondaryButton);
  for (const id of Object.keys(c.sections) as BuiltinSectionId[]) {
    out.sections[id].eyebrow = pick(e.sections[id]?.eyebrow, c.sections[id].eyebrow);
    out.sections[id].title = pick(e.sections[id]?.title, c.sections[id].title);
    out.sections[id].subtitle = pick(e.sections[id]?.subtitle, c.sections[id].subtitle);
  }
  for (const k of Object.keys(c.food) as (keyof SiteContent['food'])[]) out.food[k] = pick(e.food[k], c.food[k]);
  for (const k of Object.keys(c.contact) as (keyof SiteContent['contact'])[]) out.contact[k] = pick(e.contact[k], c.contact[k]);
  out.cta.button = pick(e.cta.button, c.cta.button);
  for (const k of Object.keys(c.footer) as (keyof SiteContent['footer'])[]) out.footer[k] = pick(e.footer[k], c.footer[k]);
  out.customSections = c.customSections.map((s) => {
    const t = e.custom[s.id];
    return t
      ? { ...s, eyebrow: pick(t.eyebrow, s.eyebrow), title: pick(t.title, s.title), text: pick(t.text, s.text), buttonLabel: pick(t.buttonLabel, s.buttonLabel) }
      : s;
  });
  return out;
}

/** raw=true devolve o conteúdo em português + camada es (usado pelo editor); senão já vem traduzido. */
export function useSiteContent(raw = false) {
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
  const { lang } = useLang();
  const normalized = normalizeSiteContent(draft ?? q.data);
  return { ...q, content: raw ? normalized : localizeContent(normalized, lang) };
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
