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
  const { data: services } = useListServices(undefined, {
    query: { enabled: true, queryKey: getListServicesQueryKey() },
  });
  
  const { data: products } = useListProducts(undefined, {
    query: { enabled: true, queryKey: getListProductsQueryKey() },
  });
  
  const { data: settings } = useGetSettings({
    query: { enabled: true, queryKey: getGetSettingsQueryKey() },
  });

  const { data: gallery = [] } = useQuery({
    queryKey: ['gallery', 'active'],
    queryFn: () => customFetch<GalleryItem[]>('/api/gallery')
  });

  // Dynamic Product Grouping
  const foodCategories = ['venezuelan', 'colombian', 'doce', 'alimento', 'comida', 'bebida', 'salgado', 'venezuelanos', 'colombianos'];
  const productsActive = products?.filter(p => p.active) || [];
  
  const foodProducts = productsActive.filter(p => foodCategories.some(c => p.category.toLowerCase().includes(c)));
  const regularProducts = productsActive.filter(p => !foodCategories.some(c => p.category.toLowerCase().includes(c)));

  const regularGroups = regularProducts.reduce((acc, p) => {
    const cat = p.category || 'Outros';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {} as Record<string, typeof productsActive>);

  const foodGroups = foodProducts.reduce((acc, p) => {
    const cat = p.category || 'Outros';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(p);
    return acc;
  }, {} as Record<string, typeof productsActive>);

  const regularGroupsKeys = Object.keys(regularGroups);
  const foodGroupsKeys = Object.keys(foodGroups);

  // Settings Parsing
  const businessDaysStr = (settings as any)?.businessDays || 'seg,ter,qua,qui,sex,sab';
  const openTime = (settings as any)?.openTime || '09:00';
  const closeTime = (settings as any)?.closeTime || '20:00';
  const businessDaysList = businessDaysStr.split(',').filter(Boolean);

  return (
    <div className="flex flex-col min-h-screen bg-background">

      {/* ── 1. HERO ─────────────────────────────────────────────────────────── */}
      <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden">
        {/* background image */}
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1920&q=80")' }}
        />
        {/* dark gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/70 to-[#123A72]/60" />
        
        {/* subtle diagonal lines */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{ backgroundImage: 'repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 50%)', backgroundSize: '20px 20px' }}
        />

        <div className="container relative z-10 px-4 mx-auto flex flex-col items-center text-center gap-8">
          {/* logo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6 }}
          >
            <img
              src="/logo.jpg"
              alt={settings?.shopName || "Mk Barbershop Unissex"}
              className="h-28 w-28 md:h-36 md:w-36 rounded-2xl object-cover shadow-2xl shadow-primary/30 ring-2 ring-primary/20"
            />
          </motion.div>

          {/* name */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="space-y-2"
          >
            <p className="text-primary font-bold tracking-[0.3em] uppercase text-xs md:text-sm drop-shadow-md">
              Barbearia &amp; Estética Unissex
            </p>
            <h1 className="font-serif text-4xl md:text-6xl lg:text-7xl font-bold text-white tracking-tight leading-tight drop-shadow-xl">
              {settings?.shopName || "Mk Barbershop"}<br className="hidden md:block" />{' '}
            </h1>
          </motion.div>

          {/* tagline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-lg md:text-xl text-white max-w-xl leading-relaxed font-light drop-shadow-md"
          >
            O corte perfeito não é por acaso
          </motion.p>

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.45 }}
            className="flex flex-col sm:flex-row gap-4"
          >
            <Button
              asChild
              size="lg"
              className="h-14 px-10 text-base font-bold shadow-xl shadow-primary/30 hover:shadow-primary/50 transition-all hover:scale-105"
            >
              <Link href="/booking">
                <Calendar className="mr-2 h-5 w-5" /> Agendar Agora
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="h-14 px-8 text-base border-white/20 hover:bg-white/10 text-white bg-black/20 backdrop-blur-sm"
            >
              <a href="#services">
                Ver Serviços <ChevronRight className="ml-1 h-4 w-4" />
              </a>
            </Button>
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

      {/* ── 2. SERVIÇOS ─────────────────────────────────────────────────────── */}
      <section id="services" className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <motion.div {...fadeUp()} className="text-center mb-14">
            <p className="text-primary font-bold tracking-widest uppercase text-xs mb-3">O que oferecemos</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-4">Nossos Serviços</h2>
            <div className="w-16 h-0.5 bg-primary mx-auto" />
          </motion.div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {(services ?? []).map((service, i) => (
              <motion.div
                key={service.id}
                {...fadeUp(i * 0.07)}
                className="group relative p-6 rounded-2xl border border-border bg-card hover:border-primary/50 hover:bg-card/80 transition-all duration-300 flex flex-col"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="p-2.5 rounded-xl bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <ServiceIcon name={service.name} />
                  </div>
                  <span className="text-primary font-bold text-lg">
                    {fmt(service.price)}
                  </span>
                </div>

                <h3 className="font-bold text-lg mb-1">{service.name}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed flex-1 mb-4">
                  {service.description || 'Serviço de alta qualidade com produtos premium.'}
                </p>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {service.durationMinutes} min
                  </span>
                  <Button asChild variant="ghost" size="sm" className="h-8 text-xs hover:text-primary px-3">
                    <Link href={`/booking?service=${service.id}`}>
                      Agendar <ChevronRight className="ml-0.5 h-3 w-3" />
                    </Link>
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 3. GALERIA ──────────────────────────────────────────────────────── */}
      <section id="gallery" className="py-24 bg-card border-y border-border">
        <div className="container mx-auto px-4">
          <motion.div {...fadeUp()} className="text-center mb-14">
            <p className="text-primary font-bold tracking-widest uppercase text-xs mb-3">Nosso trabalho</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-4">Galeria</h2>
            <div className="w-16 h-0.5 bg-primary mx-auto" />
          </motion.div>

          {gallery.length > 0 ? (
            <motion.div
              {...fadeUp(0.1)}
              className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-5xl mx-auto auto-rows-[200px]"
            >
              {gallery.map((item, i) => (
                <div key={item.id} className={`rounded-2xl overflow-hidden bg-muted group relative border border-border ${i === 0 ? 'col-span-2 row-span-2' : ''}`}>
                  <img src={item.url} alt={item.caption || 'Galeria'} loading="lazy" className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end p-4">
                    {item.caption && <p className="text-white font-medium text-sm">{item.caption}</p>}
                  </div>
                </div>
              ))}
            </motion.div>
          ) : (
            <motion.div
              {...fadeUp(0.1)}
              className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-5xl mx-auto auto-rows-[200px]"
            >
              {[1, 2, 3, 4, 5].map((item, i) => (
                <div key={item} className={`rounded-2xl border-2 border-dashed border-border bg-[#111] flex flex-col items-center justify-center p-6 text-center group ${i === 0 ? 'col-span-2 row-span-2' : ''}`}>
                  <ImageIcon className="h-10 w-10 text-muted-foreground opacity-30 mb-3" />
                  <p className="text-muted-foreground text-xs font-mono opacity-60 group-hover:opacity-100 transition-opacity">
                    [ Adicione fotos pelo painel administrativo ]
                  </p>
                </div>
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* ── 4. PRODUTOS ─────────────────────────────────────────────────────── */}
      <section id="products" className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <motion.div {...fadeUp()} className="text-center mb-14">
            <p className="text-primary font-bold tracking-widest uppercase text-xs mb-3">Loja</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-4">Produtos</h2>
            <div className="w-16 h-0.5 bg-primary mx-auto mb-4" />
            <p className="text-muted-foreground max-w-md mx-auto text-sm">
              Produtos profissionais para manter o visual impecável em casa.
            </p>
          </motion.div>

          <div className="space-y-12">
            {regularGroupsKeys.length > 0 ? (
              regularGroupsKeys.map((category) => (
                <div key={category} className="max-w-5xl mx-auto">
                  <h3 className="font-bold text-sm uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                    <span className="w-6 h-px bg-border" /> {category} <span className="flex-1 h-px bg-border" />
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {regularGroups[category].map((p, i) => (
                      <motion.div key={p.id} {...fadeUp(i * 0.06)}
                        className="p-5 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all group flex flex-col h-full"
                      >
                        <div className="h-32 w-full rounded-xl bg-muted mb-4 overflow-hidden flex items-center justify-center relative">
                          {(p as any).imageUrl ? (
                            <img src={(p as any).imageUrl} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          ) : (
                            <Package className="h-8 w-8 text-primary/40" />
                          )}
                        </div>
                        <p className="font-semibold text-sm mb-1 leading-tight flex-1">{p.name}</p>
                        <p className="text-primary text-sm font-bold">{fmt(p.salePrice ?? p.costPrice)}</p>
                        {(p as any).description && <p className="text-muted-foreground text-xs mt-2 line-clamp-2">{(p as any).description}</p>}
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="max-w-4xl mx-auto rounded-2xl border border-dashed border-border p-12 text-center bg-card/50">
                <Package className="h-10 w-10 text-muted-foreground mx-auto mb-4 opacity-50" />
                <p className="text-muted-foreground text-sm">Nenhum produto cadastrado no momento.</p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ── 5. DOCES & ALIMENTOS TÍPICOS ────────────────────────────────────── */}
      <section id="sweets" className="py-24 bg-card border-y border-border">
        <div className="container mx-auto px-4">
          <motion.div {...fadeUp()} className="text-center mb-14">
            <p className="text-primary font-bold tracking-widest uppercase text-xs mb-3">Sabores da América</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-4">Doces &amp; Alimentos Típicos</h2>
            <div className="w-16 h-0.5 bg-primary mx-auto mb-4" />
            <p className="text-muted-foreground max-w-lg mx-auto text-sm leading-relaxed">
              Produtos autênticos disponíveis para retirada na loja.
              <br />
              <span className="text-primary font-medium">Reserve junto com o seu agendamento!</span>
            </p>
          </motion.div>

          {foodGroupsKeys.length > 0 ? (
            <div className="space-y-12">
              {foodGroupsKeys.map((category) => (
                <div key={category} className="max-w-5xl mx-auto">
                  <h3 className="font-bold text-sm uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                    <span className="w-6 h-px bg-border" /> {category} <span className="flex-1 h-px bg-border" />
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {foodGroups[category].map((p, i) => (
                      <motion.div key={p.id} {...fadeUp(i * 0.06)}
                        className="p-5 rounded-2xl border border-border bg-background hover:border-primary/40 transition-all group flex flex-col h-full"
                      >
                        <div className="h-32 w-full rounded-xl bg-muted mb-4 overflow-hidden flex items-center justify-center">
                          {(p as any).imageUrl ? (
                            <img src={(p as any).imageUrl} alt={p.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                          ) : (
                            <Cake className="h-8 w-8 text-primary/40" />
                          )}
                        </div>
                        <p className="font-semibold text-sm mb-1 leading-tight">{p.name}</p>
                        <p className="text-primary text-sm font-bold">{fmt(p.salePrice ?? p.costPrice)}</p>
                        {(p as any).description && <p className="text-muted-foreground text-xs mt-1 line-clamp-2">{(p as any).description}</p>}
                      </motion.div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="max-w-4xl mx-auto rounded-2xl border border-dashed border-border p-12 text-center bg-card/50">
              <Cake className="h-10 w-10 text-muted-foreground mx-auto mb-4 opacity-50" />
              <p className="font-medium text-lg mb-2">Novidades em breve!</p>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Em breve ofereceremos doces e alimentos típicos da Venezuela e Colômbia.
                Fique de olho ou pergunte à nossa equipe na sua próxima visita.
              </p>
            </div>
          )}

          {foodGroupsKeys.length > 0 && (
            <motion.div {...fadeUp(0.3)} className="mt-14 max-w-4xl mx-auto">
              <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                <div className="h-12 w-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center flex-shrink-0">
                  <Cake className="h-6 w-6" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold mb-1">Encomende com antecedência</p>
                  <p className="text-muted-foreground text-sm">
                    Ao agendar seu horário, informe no campo de observações quais produtos típicos deseja reservar.
                    Teremos tudo separado para você retirar na loja no dia do atendimento.
                  </p>
                </div>
                <Button asChild size="sm" className="flex-shrink-0">
                  <Link href="/booking">Agendar e Reservar</Link>
                </Button>
              </div>
            </motion.div>
          )}
        </div>
      </section>

      {/* ── 6. HORÁRIO & CONTATO ────────────────────────────────────────────── */}
      <section id="contact" className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <motion.div {...fadeUp()} className="text-center mb-14">
            <p className="text-primary font-bold tracking-widest uppercase text-xs mb-3">Venha nos visitar</p>
            <h2 className="font-serif text-4xl md:text-5xl font-bold mb-4">Horários &amp; Contato</h2>
            <div className="w-16 h-0.5 bg-primary mx-auto" />
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto">
            {/* Horários */}
            <motion.div {...fadeUp(0.1)}
              className="md:col-span-1 rounded-2xl border border-border bg-card p-7"
            >
              <div className="flex items-center gap-2 mb-5">
                <Clock className="h-5 w-5 text-primary" />
                <h3 className="font-bold">Horário de Funcionamento</h3>
              </div>
              <div className="space-y-3">
                {[
                  { id: 'seg', label: 'Segunda-feira' },
                  { id: 'ter', label: 'Terça-feira' },
                  { id: 'qua', label: 'Quarta-feira' },
                  { id: 'qui', label: 'Quinta-feira' },
                  { id: 'sex', label: 'Sexta-feira' },
                  { id: 'sab', label: 'Sábado' },
                  { id: 'dom', label: 'Domingo' },
                ].map(day => {
                  const isOpen = businessDaysList.includes(day.id);
                  return (
                    <div key={day.id} className="flex justify-between text-sm items-center">
                      <span className="text-muted-foreground">{day.label}</span>
                      <span className={!isOpen ? 'text-destructive font-medium' : 'font-medium'}>
                        {isOpen ? `${openTime} – ${closeTime}` : 'Fechado'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            {/* Endereço + Contato */}
            <motion.div {...fadeUp(0.2)}
              className="md:col-span-2 rounded-2xl border border-border bg-card p-7 flex flex-col gap-6"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* endereço */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <MapPin className="h-4 w-4 text-primary" />
                    <h3 className="font-bold text-sm">Endereço</h3>
                  </div>
                  <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
                    {settings?.address || 'Rua da Barbearia, 123\nBairro Centro, Cidade – UF'}
                  </p>
                </div>
                {/* whatsapp / telefone */}
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <Phone className="h-4 w-4 text-primary" />
                    <h3 className="font-bold text-sm">WhatsApp / Telefone</h3>
                  </div>
                  <a
                    href={`https://wa.me/${((settings as any)?.whatsappNumber || settings?.phone || '').replace(/\D/g, '')}`}
                    className="text-primary hover:underline text-sm font-medium"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {(settings as any)?.whatsappNumber || settings?.phone || '(00) 00000-0000'}
                  </a>
                </div>
              </div>

              {/* redes sociais */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Wifi className="h-4 w-4 text-primary" />
                  <h3 className="font-bold text-sm">Redes Sociais</h3>
                </div>
                <div className="flex gap-3 flex-wrap">
                  {settings?.instagramUrl && (
                    <a
                      href={settings.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-medium"
                    >
                      <Instagram className="h-4 w-4 text-primary" /> Instagram
                    </a>
                  )}
                  {settings?.facebookUrl && (
                    <a
                      href={settings.facebookUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-medium"
                    >
                      <Facebook className="h-4 w-4 text-primary" /> Facebook
                    </a>
                  )}
                  {!settings?.instagramUrl && !settings?.facebookUrl && (
                    <span className="text-muted-foreground text-sm">Nenhuma rede social configurada.</span>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── 7. CTA FINAL ────────────────────────────────────────────────────── */}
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
            <img src="/logo.jpg" alt="Logo" className="h-16 w-16 rounded-xl object-cover mx-auto mb-6 ring-2 ring-white/20 shadow-xl" />
            <h2 className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-5 leading-tight">
              Pronto para o seu<br />melhor visual?
            </h2>
            <p className="text-white/80 text-lg mb-10 max-w-md mx-auto font-light">
              Agende agora e garanta seu horário. Rápido, fácil e sem precisar ligar.
            </p>
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="h-14 px-12 text-base font-bold bg-white text-primary hover:bg-white/90 shadow-2xl hover:scale-105 transition-all"
            >
              <Link href="/booking">
                <Calendar className="mr-2 h-5 w-5" /> Agendar Agora
              </Link>
            </Button>
          </motion.div>
        </div>
      </section>

    </div>
  );
}
