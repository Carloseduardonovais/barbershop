import { Link } from 'wouter';
import { motion } from 'framer-motion';
import {
  Scissors, Clock, ChevronRight, Phone, MapPin, Instagram, Facebook,
  Wifi, Package, Cake, Calendar, Star, Sparkles, ImageIcon
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useListServices, getListServicesQueryKey,
  useListProducts, getListProductsQueryKey,
  useGetSettings, getGetSettingsQueryKey,
} from '@workspace/api-client-react';
import { useQuery } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { useEffect, Fragment, type ReactNode } from 'react';
import { useSiteContent, applyPrimaryColor, type CustomSection } from '@/lib/site-content';
import { useT } from '@/lib/use-t';

type GalleryItem = { id: string; url: string; caption: string | null; sortOrder: number; active: boolean; createdAt: string };

const fmt = (v: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 28 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5, delay },
});

// ── service icon by keyword ──────────────────────────────────────────────────
function ServiceIcon({ name }: { name: string }) {
  const n = name.toLowerCase();
  if (n.includes('barba')) return <Scissors className="h-5 w-5" />;
  if (n.includes('manic') || n.includes('pedi')) return <Sparkles className="h-5 w-5" />;
  if (n.includes('pigment')) return <Star className="h-5 w-5" />;
  return <Scissors className="h-5 w-5" />;
}

export default function HomePage() {
  const { data: services } = useListServices({ active: true } as any, {
    query: { enabled: true, queryKey: getListServicesQueryKey() },
  });
  
  const { data: allProducts } = useListProducts(undefined, {
    query: { enabled: true, queryKey: getListProductsQueryKey() },
  });
  
  const { data: settings } = useGetSettings({
    query: { enabled: true, queryKey: getGetSettingsQueryKey() },
  });

  const { data: gallery = [] } = useQuery({
    queryKey: ['gallery', 'active'],
    queryFn: () => customFetch<GalleryItem[]>('/api/gallery')
  });

  const { content: c } = useSiteContent();
  const { content: rawC } = useSiteContent(true);
  const { t, tr, lang } = useT();
  useEffect(() => { applyPrimaryColor(c.theme.primaryColor); }, [c.theme.primaryColor]);
  const sec = c.sections;

  // Split by product type — 'food' goes to food section, everything else to products
  const activeProducts = (allProducts ?? []).filter(p => p.active);
  const regularProducts = activeProducts.filter(p => (p as any).type !== 'food' && (p as any).type !== 'beverage');
  const foodProducts    = activeProducts.filter(p => (p as any).type === 'food' || (p as any).type === 'beverage');

  // Group by category for display
  const groupBy = (items: typeof activeProducts) =>
    items.reduce((acc, p) => {
      const cat = p.category || 'Outros';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(p);
      return acc;
    }, {} as Record<string, typeof activeProducts>);

  const regularGroups = groupBy(regularProducts);
  const foodGroups    = groupBy(foodProducts);

  // Settings helpers (fully from API — no hardcoded fallbacks)
  const s = settings as any;
  const shopName       = s?.shopName || '';
  const slogan         = lang === 'es' ? (rawC.es.hero.slogan || tr(s?.slogan)) : (s?.slogan || '');
  const brandTagline   = lang === 'es' ? (rawC.es.hero.brandTagline || tr(s?.brandTagline)) : (s?.brandTagline || '');
  const logoUrl        = s?.logoUrl || null;
  const heroImageUrl   = s?.heroImageUrl || null;
  const address        = s?.address || '';
  const phone          = s?.phone || '';
  const whatsappNumber = s?.whatsappNumber || phone || '';
  const instagramUrl   = s?.instagramUrl || null;
  const facebookUrl    = s?.facebookUrl || null;
  const openTime       = s?.openTime || '09:00';
  const closeTime      = s?.closeTime || '20:00';
  const businessDaysList: string[] = s?.businessDays ? s.businessDays.split(',').filter(Boolean) : [];

  const dayLabels: Record<string, string> = {
    seg: t('Segunda-feira'), ter: t('Terça-feira'), qua: t('Quarta-feira'),
    qui: t('Quinta-feira'),  sex: t('Sexta-feira'), sab: t('Sábado'), dom: t('Domingo'),
  };

  const builtin: Record<string, ReactNode> = {
    services: (services ?? []).length > 0 && (
        <section id="services" className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <motion.div {...fadeUp()} className="text-center mb-14">
              <SectionHeading s={sec.services} />
            </motion.div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
              {(services ?? []).map((service, i) => (
                <motion.div
                  key={service.id}
                  {...fadeUp(i * 0.07)}
                  className="group relative rounded-2xl border border-border bg-card hover:border-primary/50 hover:bg-card/80 transition-all duration-300 flex flex-col overflow-hidden"
                >
                  {/* service image */}
                  {(service as any).imageUrl ? (
                    <div className="h-40 overflow-hidden bg-muted">
                      <img src={(service as any).imageUrl} alt={tr(service.name)} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    </div>
                  ) : null}
                  <div className="p-6 flex flex-col flex-1">
                    <div className="flex items-start justify-between mb-4">
                      <div className="p-2.5 rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                        <ServiceIcon name={service.name} />
                      </div>
                      <span className="text-primary font-bold text-lg">{fmt(service.price)}</span>
                    </div>
                    <h3 className="font-bold text-lg mb-1">{tr(service.name)}</h3>
                    {service.description && (
                      <p className="text-muted-foreground text-sm leading-relaxed flex-1 mb-4">{tr(service.description)}</p>
                    )}
                    <div className="flex items-center justify-between mt-auto pt-3 border-t border-border">
                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" /> {service.durationMinutes} min
                      </span>
                      <Button asChild variant="ghost" size="sm" className="h-8 text-xs hover:text-primary px-3">
                        <Link href={`/booking?service=${service.id}`}>
                          {t('Agendar')} <ChevronRight className="ml-0.5 h-3 w-3" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>
      ),
    gallery: (
<section id="gallery" className="py-24 bg-card border-y border-border">
        <div className="container mx-auto px-4">
          <motion.div {...fadeUp()} className="text-center mb-14">
            <SectionHeading s={sec.gallery} />
          </motion.div>

          {gallery.length > 0 ? (
            <motion.div
              {...fadeUp(0.1)}
              className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-5xl mx-auto auto-rows-[200px]"
            >
              {gallery.map((item, i) => (
                <div key={item.id} className={`rounded-2xl overflow-hidden bg-muted group relative border border-border ${i === 0 ? 'col-span-2 row-span-2' : ''}`}>
                  <img src={item.url} alt={item.caption || ''} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  {item.caption && (
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
                      <p className="text-white font-medium text-sm">{item.caption}</p>
                    </div>
                  )}
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div {...fadeUp(0.1)} className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-5xl mx-auto auto-rows-[200px]">
              {[1, 2, 3, 4, 5].map((item, i) => (
                <div key={item} className={`rounded-2xl border-2 border-dashed border-border bg-[#111] flex flex-col items-center justify-center p-6 text-center group ${i === 0 ? 'col-span-2 row-span-2' : ''}`}>
                  <ImageIcon className="h-10 w-10 text-muted-foreground opacity-30 mb-3" />
                  <p className="text-muted-foreground text-xs font-mono opacity-60 group-hover:opacity-100 transition-opacity">
                    {t('[ Adicione fotos pelo painel administrativo ]')}
                  </p>
                </div>
              ))}
            </motion.div>
          )}
        </div>
      </section>
),
    products: regularProducts.length > 0 && (
        <section id="products" className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <motion.div {...fadeUp()} className="text-center mb-14">
              <SectionHeading s={sec.products} />
            </motion.div>

            <div className="space-y-12">
              {Object.entries(regularGroups).map(([category, items]) => (
                <div key={category} className="max-w-5xl mx-auto">
                  <h3 className="font-bold text-sm uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                    <span className="w-6 h-px bg-border" /> {tr(category)} <span className="flex-1 h-px bg-border" />
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {items.map((p, i) => (
                      <motion.div key={p.id} {...fadeUp(i * 0.06)}
                        className="p-5 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all group flex flex-col h-full"
                      >
                        <div className="h-32 w-full rounded-xl bg-muted mb-4 overflow-hidden flex items-center justify-center">
                          {(p as any).imageUrl ? (
                            <img src={(p as any).imageUrl} alt={tr(p.name)} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          ) : (
                            <Package className="h-8 w-8 text-primary/40" />
                          )}
                        </div>
                        <p className="font-semibold text-sm mb-1 leading-tight flex-1">{tr(p.name)}</p>
                        {p.salePrice != null && <p className="text-primary text-sm font-bold">{fmt(p.salePrice)}</p>}
                        {(p as any).description && <p className="text-muted-foreground text-xs mt-2 line-clamp-2">{tr((p as any).description)}</p>}
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      ),
    food: foodProducts.length > 0 && (
        <section id="sweets" className="py-24 bg-card border-y border-border">
          <div className="container mx-auto px-4">
            <motion.div {...fadeUp()} className="text-center mb-14">
              <SectionHeading s={sec.food} />
            </motion.div>

            <div className="space-y-12">
              {Object.entries(foodGroups).map(([category, items]) => (
                <div key={category} className="max-w-5xl mx-auto">
                  <h3 className="font-bold text-sm uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                    <span className="w-6 h-px bg-border" /> {tr(category)} <span className="flex-1 h-px bg-border" />
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {items.map((p, i) => (
                      <motion.div key={p.id} {...fadeUp(i * 0.06)}
                        className="p-5 rounded-2xl border border-border bg-background hover:border-primary/40 transition-all group flex flex-col h-full"
                      >
                        <div className="h-32 w-full rounded-xl bg-muted mb-4 overflow-hidden flex items-center justify-center">
                          {(p as any).imageUrl ? (
                            <img src={(p as any).imageUrl} alt={tr(p.name)} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          ) : (
                            <Cake className="h-8 w-8 text-primary/40" />
                          )}
                        </div>
                        <p className="font-semibold text-sm mb-1 leading-tight">{tr(p.name)}</p>
                        {p.salePrice != null && <p className="text-primary text-sm font-bold">{fmt(p.salePrice)}</p>}
                        {(p as any).description && <p className="text-muted-foreground text-xs mt-1 line-clamp-2">{tr((p as any).description)}</p>}
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <motion.div {...fadeUp(0.3)} className="mt-14 max-w-4xl mx-auto">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                  <Cake className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold mb-1">{c.food.noticeTitle}</p>
                  <p className="text-muted-foreground text-sm whitespace-pre-line">{c.food.noticeText}</p>
                </div>
                <Button asChild size="sm" className="flex-shrink-0">
                  <Link href="/booking">{c.food.noticeButton}</Link>
                </Button>
              </div>
            </motion.div>
          </div>
        </section>
      ),
    contact: (address || phone || whatsappNumber || instagramUrl || facebookUrl || businessDaysList.length > 0) && (
        <section id="contact" className="py-24 bg-background">
          <div className="container mx-auto px-4">
            <motion.div {...fadeUp()} className="text-center mb-14">
              <SectionHeading s={sec.contact} />
            </motion.div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
              {/* Horários */}
              {businessDaysList.length > 0 && (
                <motion.div {...fadeUp(0.1)} className="md:col-span-1 rounded-2xl border border-border bg-card p-7">
                  <div className="flex items-center gap-2 mb-5">
                    <Clock className="h-5 w-5 text-primary" />
                    <h3 className="font-bold">{c.contact.hoursTitle}</h3>
                  </div>
                  <div className="space-y-3">
                    {Object.entries(dayLabels).map(([id, label]) => {
                      const isOpen = businessDaysList.includes(id);
                      return (
                        <div key={id} className="flex justify-between text-sm items-center">
                          <span className="text-muted-foreground">{label}</span>
                          <span className={!isOpen ? 'text-destructive font-medium' : 'font-medium'}>
                            {isOpen ? `${openTime} – ${closeTime}` : t('Fechado')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {/* Endereço + Contato */}
              <motion.div
                {...fadeUp(0.2)}
                className={`${businessDaysList.length > 0 ? 'md:col-span-2' : 'md:col-span-3'} rounded-2xl border border-border bg-card p-7 flex flex-col gap-6`}
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {address && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <MapPin className="h-4 w-4 text-primary" />
                        <h3 className="font-bold text-sm">{c.contact.addressTitle}</h3>
                      </div>
                      <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">{address}</p>
                    </div>
                  )}
                  {(whatsappNumber || phone) && (
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <Phone className="h-4 w-4 text-primary" />
                        <h3 className="font-bold text-sm">{c.contact.phoneTitle}</h3>
                      </div>
                      <a
                        href={`https://wa.me/${(whatsappNumber || phone).replace(/\D/g, '')}`}
                        className="text-primary hover:underline text-sm font-medium"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {whatsappNumber || phone}
                      </a>
                    </div>
                  )}
                </div>

                {(instagramUrl || facebookUrl) && (
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <Wifi className="h-4 w-4 text-primary" />
                      <h3 className="font-bold text-sm">{c.contact.socialTitle}</h3>
                    </div>
                    <div className="flex gap-3 flex-wrap">
                      {instagramUrl && (
                        <a href={instagramUrl} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-medium">
                          <Instagram className="h-4 w-4 text-primary" /> Instagram
                        </a>
                      )}
                      {facebookUrl && (
                        <a href={facebookUrl} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-medium">
                          <Facebook className="h-4 w-4 text-primary" /> Facebook
                        </a>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            </div>
          </div>
        </section>
      ),
    cta: (
<section className="py-28 relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary via-[#1a3a7a] to-[#123A72]" />
        <div
          className="absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 50%)', backgroundSize: '24px 24px' }}
        />
        <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-white/5 rounded-full blur-3xl" />

        <div className="container mx-auto px-4 text-center relative z-10">
          <motion.div {...fadeUp()}>
            {logoUrl && (
              <img src={logoUrl} alt={shopName} className="h-16 w-16 rounded-xl object-cover mx-auto mb-6 ring-2 ring-white/20 shadow-xl" />
            )}
            <h2 className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-5 leading-tight">
              {sec.cta.title || slogan || t('Pronto para o seu melhor visual?')}
            </h2>
            {(sec.cta.subtitle || brandTagline) && (
              <p className="text-white/80 text-lg mb-10 max-w-md mx-auto font-light whitespace-pre-line">{sec.cta.subtitle || brandTagline}</p>
            )}
            <Button asChild size="lg" variant="secondary"
              className="h-14 px-12 text-base font-bold bg-white text-primary hover:bg-white/90 shadow-2xl hover:scale-105 transition-all">
              <Link href="/booking">
                <Calendar className="mr-2 h-5 w-5" /> {c.cta.button}
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>
),
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">

      {/* ── 1. HERO ─────────────────────────────────────────────────────────── */}
      <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden">
        {/* background image — from settings or solid gradient fallback */}
        {heroImageUrl ? (
          <div className="absolute inset-0 bg-cover bg-center" style={{ backgroundImage: `url("${heroImageUrl}")` }} />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#0a1628] via-[#0d2040] to-[#123A72]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/70 to-[#123A72]/60" />
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 50%)', backgroundSize: '20px 20px' }}
        />

        <div className="container relative z-10 px-4 mx-auto flex flex-col items-center text-center gap-8">
          {/* logo */}
          {logoUrl && c.hero.showLogo && (
            <motion.div initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6 }}>
              <img
                src={logoUrl}
                alt={shopName}
                className="h-28 w-28 md:h-36 md:w-36 rounded-2xl object-cover shadow-2xl shadow-primary/30 ring-2 ring-primary/20"
              />
            </motion.div>
          )}

          {/* name + tagline */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="space-y-2"
          >
            {brandTagline && (
              <p className="text-primary font-bold tracking-[0.3em] uppercase text-xs md:text-sm drop-shadow-md">
                {brandTagline}
              </p>
            )}
            {shopName && (
              <h1 className="font-serif text-4xl md:text-6xl lg:text-7xl font-bold text-white tracking-tight leading-tight drop-shadow-xl">
                {shopName}
              </h1>
            )}
          </motion.div>

          {/* slogan */}
          {slogan && (
            <motion.p
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.3 }}
              className="text-lg md:text-xl text-white max-w-xl leading-relaxed font-light drop-shadow-md"
            >
              {slogan}
            </motion.p>
          )}

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45 }}
            className="flex flex-col sm:flex-row gap-4"
          >
            <Button asChild size="lg" className="h-14 px-10 text-base font-bold shadow-xl shadow-primary/30 hover:shadow-primary/50 transition-all hover:scale-105">
              <Link href="/booking">
                <Calendar className="mr-2 h-5 w-5" /> {c.hero.primaryButton}
              </Link>
            </Button>
            {c.hero.secondaryButton && (services ?? []).length > 0 && (
              <Button asChild variant="outline" size="lg" className="h-14 px-8 text-base border-white/20 hover:bg-white/10 text-white bg-black/20 backdrop-blur-sm">
                <a href="#services">
                  {c.hero.secondaryButton} <ChevronRight className="ml-1 h-4 w-4" />
                </a>
              </Button>
            )}
          </motion.div>
        </div>

        {/* scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-white/50">
          <motion.div
            animate={{ y: [0, 6, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="w-px h-10 bg-gradient-to-b from-white/50 to-transparent"
          />
        </div>
      </section>

      {c.order.map((id) => {
        if (id.startsWith('custom-')) {
          const cs = c.customSections.find((x) => x.id === id);
          return cs && cs.visible ? <CustomBlock key={id} s={cs} /> : null;
        }
        const vis = (sec as Record<string, { visible: boolean }>)[id]?.visible;
        return vis ? <Fragment key={id}>{builtin[id]}</Fragment> : null;
      })}

    </div>
  );
}


// ── Editable section heading ─────────────────────────────────────────────────
function SectionHeading({ s }: { s: { eyebrow: string; title: string; subtitle: string } }) {
  return (
    <>
      {s.eyebrow && <p className="text-primary font-bold tracking-widest uppercase text-xs mb-3">{s.eyebrow}</p>}
      {s.title && <h2 className="font-serif text-4xl md:text-5xl font-bold mb-4">{s.title}</h2>}
      <div className={`w-16 h-0.5 bg-primary mx-auto ${s.subtitle ? 'mb-4' : ''}`} />
      {s.subtitle && (
        <p className="text-muted-foreground max-w-lg mx-auto text-sm leading-relaxed whitespace-pre-line">{s.subtitle}</p>
      )}
    </>
  );
}

// ── Custom section created in Editor do Site ─────────────────────────────────
export function CustomBlock({ s }: { s: CustomSection }) {
  const bg =
    s.background === 'card' ? 'bg-card border-y border-border'
    : s.background === 'primary' ? 'bg-primary text-primary-foreground'
    : 'bg-background';
  const onPrimary = s.background === 'primary';
  const isExternal = /^https?:\/\//.test(s.buttonLink);
  const button = s.buttonLabel ? (
    <Button asChild size="lg" variant={onPrimary ? 'secondary' : 'default'} className="mt-6">
      {isExternal
        ? <a href={s.buttonLink} target="_blank" rel="noopener noreferrer">{s.buttonLabel}</a>
        : <Link href={s.buttonLink || '/'}>{s.buttonLabel}</Link>}
    </Button>
  ) : null;
  const text = (
    <div className={s.imageUrl && s.imagePosition !== 'top' ? '' : 'text-center max-w-2xl mx-auto'}>
      {s.eyebrow && <p className={`${onPrimary ? 'text-primary-foreground/80' : 'text-primary'} font-bold tracking-widest uppercase text-xs mb-3`}>{s.eyebrow}</p>}
      {s.title && <h2 className="font-serif text-3xl md:text-5xl font-bold mb-4">{s.title}</h2>}
      {s.text && <p className={`${onPrimary ? 'text-primary-foreground/90' : 'text-muted-foreground'} leading-relaxed whitespace-pre-line`}>{s.text}</p>}
      {button}
    </div>
  );
  const img = s.imageUrl ? (
    <img src={s.imageUrl} alt={s.title} loading="lazy" className="w-full rounded-2xl object-cover shadow-xl max-h-[420px]" />
  ) : null;

  return (
    <section id={s.id} className={`py-24 ${bg}`}>
      <motion.div {...fadeUp()} className="container mx-auto px-4 max-w-5xl">
        {!img ? text : s.imagePosition === 'top' ? (
          <div className="space-y-10">{img}{text}</div>
        ) : (
          <div className="grid md:grid-cols-2 gap-10 items-center">
            {s.imagePosition === 'left' ? <>{img}{text}</> : <>{text}{img}</>}
          </div>
        )}
      </motion.div>
    </section>
  );
}
