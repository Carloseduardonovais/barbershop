import { Link } from 'wouter';
import { motion } from 'framer-motion';
import {
  Scissors, Clock, ChevronRight, Phone, MapPin, Instagram, Facebook,
  Wifi, Package, Cake, Calendar, Star, Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  useListServices, getListServicesQueryKey,
  useListProducts, getListProductsQueryKey,
  useGetSettings, getGetSettingsQueryKey,
} from '@workspace/api-client-react';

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

// ── gallery placeholder grid ─────────────────────────────────────────────────
const GALLERY = [
  { label: 'Corte clássico', bg: 'from-primary/30 to-background', cols: 'col-span-2 row-span-2' },
  { label: 'Barba modelada', bg: 'from-primary/20 to-muted', cols: '' },
  { label: 'Manicure', bg: 'from-destructive/20 to-muted', cols: '' },
  { label: 'Pigmentação', bg: 'from-primary/25 to-background', cols: '' },
  { label: 'Acabamento', bg: 'from-primary/15 to-muted', cols: '' },
];

// ── Venezuelan / Colombian sweets ────────────────────────────────────────────
const SWEETS = [
  { country: '🇻🇪', label: 'Venezuelanos', items: ['Tequeños', 'Pabellón criollo', 'Hallacas', 'Cachitos', 'Mandocas', 'Bienmesabe'] },
  { country: '🇨🇴', label: 'Colombianos', items: ['Pandebono', 'Buñuelos', 'Empanadas', 'Obleas', 'Arequipe', 'Bocadillo'] },
];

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

  const hairProducts = products?.filter(p =>
    p.name.toLowerCase().match(/cabelo|shampoo|condi|cera|pomada|óleo|wax/)
  );
  const beardProducts = products?.filter(p =>
    p.name.toLowerCase().match(/barba|beard|bálsamo|loção|pós/)
  );

  return (
    <div className="flex flex-col min-h-screen bg-background">

      {/* ── 1. HERO ─────────────────────────────────────────────────────────── */}
      <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden">
        {/* background gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#111111] via-[#1a1a2e] to-[#111111]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-20%,rgba(31,95,191,0.18),transparent)]" />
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
              alt="Mk Barbershop Unissex"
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
            <p className="text-primary font-bold tracking-[0.3em] uppercase text-xs md:text-sm">
              Barbearia &amp; Estética Unissex
            </p>
            <h1 className="font-serif text-4xl md:text-6xl lg:text-7xl font-bold text-white tracking-tight leading-tight">
              Mk Barbershop<br className="hidden md:block" />{' '}
              <span className="text-primary italic font-light">Unissex</span>
            </h1>
          </motion.div>

          {/* tagline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="text-lg md:text-xl text-white/60 max-w-xl leading-relaxed font-light"
          >
            O corte perfeito não é por acaso — é arte, técnica e dedicação em cada detalhe.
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
              className="h-14 px-8 text-base border-white/20 hover:bg-white/5 text-white/80"
            >
              <a href="#services">
                Ver Serviços <ChevronRight className="ml-1 h-4 w-4" />
              </a>
            </Button>
          </motion.div>
        </div>

        {/* scroll indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 text-white/30">
          <motion.div
            animate={{ y: [0, 6, 0] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="w-px h-10 bg-gradient-to-b from-white/30 to-transparent"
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

          <motion.div
            {...fadeUp(0.1)}
            className="grid grid-cols-2 md:grid-cols-4 gap-3 max-w-5xl mx-auto auto-rows-[180px]"
          >
            {/* large tile */}
            <div className="col-span-2 row-span-2 rounded-2xl overflow-hidden bg-gradient-to-br from-primary/20 via-[#1a1a2e] to-background border border-border flex items-end p-5 relative group">
              <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent group-hover:from-primary/10 transition-all" />
              <div className="relative">
                <Scissors className="h-10 w-10 text-primary mb-2 opacity-60" />
                <p className="font-bold text-lg">Corte Clássico</p>
                <p className="text-muted-foreground text-sm">Arte em cada detalhe</p>
              </div>
            </div>

            {[
              { icon: <Sparkles />, label: 'Manicure', sub: 'Cuidado completo' },
              { icon: <Scissors />, label: 'Barba', sub: 'Modelagem precisa' },
              { icon: <Star />, label: 'Pigmentação', sub: 'Resultados naturais' },
              { icon: <Scissors />, label: 'Acabamento', sub: 'Toque final perfeito' },
            ].map(({ icon, label, sub }) => (
              <div
                key={label}
                className="rounded-2xl overflow-hidden bg-gradient-to-br from-muted to-background border border-border flex items-end p-4 relative group"
              >
                <div className="absolute inset-0 bg-primary/0 group-hover:bg-primary/5 transition-all" />
                <div className="relative">
                  <div className="text-primary mb-1 opacity-50 [&>svg]:h-5 [&>svg]:w-5">{icon}</div>
                  <p className="font-semibold text-sm">{label}</p>
                  <p className="text-muted-foreground text-xs">{sub}</p>
                </div>
              </div>
            ))}
          </motion.div>

          <p className="text-center text-muted-foreground text-sm mt-6">
            Siga no Instagram para ver mais trabalhos:{' '}
            <a href="https://instagram.com" className="text-primary hover:underline">@mkbarbershop</a>
          </p>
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

          {/* Barba */}
          {(beardProducts?.length ?? 0) > 0 && (
            <div className="mb-16 max-w-5xl mx-auto">
              <h3 className="font-bold text-sm uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                <span className="w-6 h-px bg-border" /> Barba <span className="flex-1 h-px bg-border" />
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {beardProducts!.map((p, i) => (
                  <motion.div key={p.id} {...fadeUp(i * 0.06)}
                    className="p-5 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all group"
                  >
                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <Package className="h-5 w-5" />
                    </div>
                    <p className="font-semibold text-sm mb-1 leading-tight">{p.name}</p>
                    {p.price > 0 && <p className="text-primary text-sm font-bold">{fmt(p.price)}</p>}
                    {p.description && <p className="text-muted-foreground text-xs mt-1 line-clamp-2">{p.description}</p>}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Cabelo */}
          {(hairProducts?.length ?? 0) > 0 && (
            <div className="max-w-5xl mx-auto">
              <h3 className="font-bold text-sm uppercase tracking-widest text-muted-foreground mb-6 flex items-center gap-2">
                <span className="w-6 h-px bg-border" /> Cabelo <span className="flex-1 h-px bg-border" />
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {hairProducts!.map((p, i) => (
                  <motion.div key={p.id} {...fadeUp(i * 0.06)}
                    className="p-5 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all group"
                  >
                    <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <Sparkles className="h-5 w-5" />
                    </div>
                    <p className="font-semibold text-sm mb-1 leading-tight">{p.name}</p>
                    {p.price > 0 && <p className="text-primary text-sm font-bold">{fmt(p.price)}</p>}
                    {p.description && <p className="text-muted-foreground text-xs mt-1 line-clamp-2">{p.description}</p>}
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* fallback se API não retornar nada filtrado */}
          {(beardProducts?.length ?? 0) === 0 && (hairProducts?.length ?? 0) === 0 && (products ?? []).length > 0 && (
            <div className="max-w-5xl mx-auto grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {products!.map((p, i) => (
                <motion.div key={p.id} {...fadeUp(i * 0.06)}
                  className="p-5 rounded-2xl border border-border bg-card hover:border-primary/40 transition-all group"
                >
                  <div className="h-10 w-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Package className="h-5 w-5" />
                  </div>
                  <p className="font-semibold text-sm mb-1">{p.name}</p>
                  {p.price > 0 && <p className="text-primary text-sm font-bold">{fmt(p.price)}</p>}
                </motion.div>
              ))}
            </div>
          )}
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
              Produtos autênticos da Venezuela e Colômbia disponíveis para retirada na loja.
              <br />
              <span className="text-primary font-medium">Reserve junto com o seu agendamento!</span>
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {SWEETS.map(({ country, label, items }, si) => (
              <motion.div key={label} {...fadeUp(si * 0.15)}
                className="rounded-2xl border border-border bg-background p-8 hover:border-primary/40 transition-all"
              >
                <div className="flex items-center gap-3 mb-6">
                  <span className="text-3xl">{country}</span>
                  <div>
                    <p className="font-bold text-lg">{label}</p>
                    <p className="text-muted-foreground text-xs">Produtos artesanais e tradicionais</p>
                  </div>
                </div>
                <ul className="grid grid-cols-2 gap-2">
                  {items.map(item => (
                    <li key={item} className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </motion.div>
            ))}
          </div>

          <motion.div {...fadeUp(0.3)} className="mt-10 max-w-4xl mx-auto">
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
              {settings?.openTime && settings?.closeTime ? (
                <div className="space-y-2">
                  {[
                    { day: 'Segunda a Sexta', time: `${settings.openTime} – ${settings.closeTime}` },
                    { day: 'Sábado', time: `${settings.openTime} – ${settings.closeTime}` },
                    { day: 'Domingo', time: 'Fechado' },
                  ].map(({ day, time }) => (
                    <div key={day} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{day}</span>
                      <span className={time === 'Fechado' ? 'text-destructive font-medium' : 'font-medium'}>{time}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-2">
                  {[
                    { day: 'Segunda a Sexta', time: '09:00 – 20:00' },
                    { day: 'Sábado', time: '08:00 – 18:00' },
                    { day: 'Domingo', time: 'Fechado' },
                  ].map(({ day, time }) => (
                    <div key={day} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{day}</span>
                      <span className={time === 'Fechado' ? 'text-destructive font-medium' : 'font-medium'}>{time}</span>
                    </div>
                  ))}
                </div>
              )}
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
                  <p className="text-muted-foreground text-sm leading-relaxed">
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
                    href={`https://wa.me/${(settings?.phone ?? '').replace(/\D/g, '')}`}
                    className="text-primary hover:underline text-sm font-medium"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {settings?.phone || '(00) 00000-0000'}
                  </a>
                </div>
              </div>

              {/* redes sociais */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Wifi className="h-4 w-4 text-primary" />
                  <h3 className="font-bold text-sm">Redes Sociais</h3>
                </div>
                <div className="flex gap-3">
                  <a
                    href="https://instagram.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-medium"
                  >
                    <Instagram className="h-4 w-4 text-primary" /> Instagram
                  </a>
                  <a
                    href="https://facebook.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border hover:border-primary/50 hover:bg-primary/5 transition-all text-sm font-medium"
                  >
                    <Facebook className="h-4 w-4 text-primary" /> Facebook
                  </a>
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
            <img src="/logo.jpg" alt="Logo" className="h-16 w-16 rounded-xl object-cover mx-auto mb-6 ring-2 ring-white/20" />
            <h2 className="font-serif text-4xl md:text-5xl lg:text-6xl font-bold text-white mb-5 leading-tight">
              Pronto para o seu<br />melhor visual?
            </h2>
            <p className="text-white/70 text-lg mb-10 max-w-md mx-auto font-light">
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
