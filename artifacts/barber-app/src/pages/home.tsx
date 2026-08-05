import { Link } from 'wouter';
import { motion } from 'framer-motion';
import { Scissors, CheckCircle2, Clock, Star, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useListServices, getListServicesQueryKey, useListProfessionals, getListProfessionalsQueryKey } from '@workspace/api-client-react';

export default function HomePage() {
  const { data: services } = useListServices(undefined, { query: { enabled: true, queryKey: getListServicesQueryKey() } });
  const { data: professionals } = useListProfessionals(
    { active: true },
    { query: { enabled: true, queryKey: getListProfessionalsQueryKey({ active: true }) } }
  );

  return (
    <div className="flex flex-col min-h-screen">
      {/* Hero Section */}
      <section className="relative h-[80vh] min-h-[600px] flex items-center justify-center overflow-hidden">
        {/* Dark overlay */}
        <div className="absolute inset-0 bg-background/90 z-10" />
        
        {/* Background Image (using a subtle gradient mesh as fallback if real img isn't available) */}
        <div className="absolute inset-0 z-0">
          <img src="/hero-bg.jpg" alt="BarberHub Premium" className="w-full h-full object-cover opacity-40 mix-blend-overlay" />
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        </div>
        
        <div className="container relative z-20 px-4 mx-auto text-left flex flex-col items-start max-w-7xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="max-w-3xl"
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="bg-primary text-primary-foreground p-2 rounded-sm">
                <Scissors className="h-6 w-6" />
              </div>
              <span className="text-primary font-bold tracking-widest uppercase text-sm">Tradição & Excelência</span>
            </div>
            <h1 className="font-serif text-5xl md:text-7xl lg:text-8xl font-bold mb-6 text-foreground tracking-tighter leading-tight">
              O corte perfeito <br className="hidden md:block" />
              <span className="text-primary italic font-light">não é por acaso.</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl font-light leading-relaxed">
              Uma barbearia e espaço de cuidados pessoais para quem valoriza a excelência. 
              Tradição, técnica e um ambiente pensado para o seu bem-estar.
            </p>
            <div className="flex flex-col sm:flex-row gap-4">
              <Button asChild size="lg" className="h-14 px-8 text-lg font-bold shadow-lg shadow-primary/20 transition-all hover:scale-105">
                <Link href="/booking">Agende seu horário</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-14 px-8 text-lg border-2 hover:bg-muted">
                <Link href="#services">Ver serviços</Link>
              </Button>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features/Values */}
      <section className="py-24 bg-card border-y border-border">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-12 text-center">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="space-y-4"
            >
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-primary" />
              </div>
              <h3 className="font-serif text-2xl font-bold">Mestria Técnica</h3>
              <p className="text-muted-foreground">Profissionais altamente capacitados e apaixonados pela arte da barbearia clássica e moderna.</p>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="space-y-4"
            >
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Clock className="h-8 w-8 text-primary" />
              </div>
              <h3 className="font-serif text-2xl font-bold">Pontualidade</h3>
              <p className="text-muted-foreground">Seu tempo é valioso. Nosso sistema de agendamento garante atendimento no horário marcado, sem esperas.</p>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="space-y-4"
            >
              <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
                <Star className="h-8 w-8 text-primary" />
              </div>
              <h3 className="font-serif text-2xl font-bold">Experiência Premium</h3>
              <p className="text-muted-foreground">Mais que um corte. Um ambiente climatizado, bebida cortesia e toalha quente para seu total relaxamento.</p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Services Preview */}
      <section id="services" className="py-24 bg-background">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="font-serif text-4xl font-bold mb-4">Nossos Serviços</h2>
            <div className="w-24 h-1 bg-primary mx-auto"></div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {services?.slice(0, 6).map((service, i) => (
              <motion.div 
                key={service.id}
                initial={{ opacity: 0, scale: 0.95 }}
                whileInView={{ opacity: 1, scale: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1 }}
                className="p-6 rounded-xl border border-border bg-card hover:border-primary/50 transition-colors"
              >
                <div className="flex justify-between items-start mb-4">
                  <h3 className="font-bold text-xl">{service.name}</h3>
                  <span className="text-primary font-bold whitespace-nowrap">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(service.price)}
                  </span>
                </div>
                <p className="text-muted-foreground mb-6 h-12 overflow-hidden text-sm">
                  {service.description || "Serviço de alta qualidade com produtos premium."}
                </p>
                <div className="flex justify-between items-center mt-auto">
                  <span className="text-sm font-medium flex items-center gap-1">
                    <Clock className="w-4 h-4 text-muted-foreground" /> {service.durationMinutes} min
                  </span>
                  <Button variant="ghost" size="sm" asChild className="hover:text-primary">
                    <Link href={`/booking?service=${service.id}`}>Agendar</Link>
                  </Button>
                </div>
              </motion.div>
            ))}
          </div>
          
          <div className="text-center mt-12">
            <Button asChild variant="outline" size="lg">
              <Link href="/booking">Ver Todos os Serviços</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 bg-card border-y border-border relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-destructive/5 rounded-full blur-3xl" />
        
        <div className="container mx-auto px-4 text-center relative z-10">
          <h2 className="font-serif text-4xl md:text-5xl font-bold mb-6">Pronto para a sua melhor versão?</h2>
          <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto font-light">
            Junte-se a centenas de clientes satisfeitos e descubra o que é um verdadeiro serviço de excelência.
          </p>
          <Button asChild size="lg" className="h-14 px-10 text-lg font-bold shadow-lg shadow-primary/20 transition-all hover:scale-105">
            <Link href="/booking">Agendar Agora</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
