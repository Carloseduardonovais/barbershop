import { useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import {
  format, addDays, startOfMonth, endOfMonth, eachDayOfInterval,
  getDay, isSameDay, isBefore, startOfDay, addMonths, subMonths,
} from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '@/hooks/useAuth';
import {
  useListProfessionals, getListProfessionalsQueryKey,
  useListServices, getListServicesQueryKey,
  customFetch,
} from '@workspace/api-client-react';
import { useCreateAppointment } from '@workspace/api-client-react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, Scissors, User, Calendar, CheckCircle2, ChevronLeft,
  ChevronRight, Clock, Paintbrush, CreditCard, Banknote, QrCode,
  ShoppingBag, Plus, Minus, Package,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/use-t';

type Specialty = 'barber' | 'manicure';
type Step = 0 | 1 | 2 | 3 | 4 | 5;
type PaymentMethod = 'pix' | 'card' | 'cash';

interface TimeSlot { time: string; available: boolean; }
interface AvailabilityResponse { date: string; professionalId: string; totalDurationMinutes: number; slots: TimeSlot[]; }

const STEP_LABELS = ['Especialidade', 'Profissional', 'Serviço', 'Data & Hora', 'Confirmar'];

function isManicureSpecialty(specialty?: string | null): boolean {
  if (!specialty) return false;
  return specialty === 'manicurist' || specialty === 'both';
}

/* ─── Calendar custom ──────────────────────────────────────────────── */
function MiniCalendar({
  selected, onSelect, viewDate, onViewDateChange,
}: {
  selected: Date | null;
  onSelect: (d: Date) => void;
  viewDate: Date;
  onViewDateChange: (d: Date) => void;
}) {
  const { t, locale } = useT();
  const today = startOfDay(new Date());
  const maxDate = addDays(today, 60);
  const days = eachDayOfInterval({ start: startOfMonth(viewDate), end: endOfMonth(viewDate) });
  const startPad = getDay(startOfMonth(viewDate)); // 0=Sun

  return (
    <div className="select-none">
      {/* Month nav */}
      <div className="flex items-center justify-between mb-3">
        <Button variant="ghost" size="icon" className="h-8 w-8"
          onClick={() => onViewDateChange(subMonths(viewDate, 1))}>
          <ChevronLeft className="h-4 w-4" />
        </Button>
        <span className="font-semibold text-sm capitalize">
          {format(viewDate, 'MMMM yyyy', { locale })}
        </span>
        <Button variant="ghost" size="icon" className="h-8 w-8"
          onClick={() => onViewDateChange(addMonths(viewDate, 1))}>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 mb-1">
        {['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(d => (
          <div key={d} className="text-center text-[10px] font-bold text-muted-foreground py-1">{t(d)}</div>
        ))}
      </div>

      {/* Day grid */}
      <div className="grid grid-cols-7 gap-y-1">
        {Array.from({ length: startPad }).map((_, i) => <div key={`pad-${i}`} />)}
        {days.map(day => {
          const disabled = isBefore(startOfDay(day), today) || isBefore(maxDate, startOfDay(day));
          const isSelected = selected ? isSameDay(day, selected) : false;
          const isToday = isSameDay(day, today);
          return (
            <button
              key={day.toISOString()}
              disabled={disabled}
              onClick={() => !disabled && onSelect(day)}
              className={cn(
                'h-8 w-8 mx-auto rounded-full text-sm font-medium transition-colors flex items-center justify-center',
                disabled && 'text-muted-foreground/40 cursor-not-allowed',
                !disabled && !isSelected && 'hover:bg-primary/20',
                isToday && !isSelected && 'border border-primary text-primary',
                isSelected && 'bg-primary text-primary-foreground font-bold',
              )}
            >
              {format(day, 'd')}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Main Component ────────────────────────────────────────────────── */
export default function BookingPage() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  const { t, tr, locale } = useT();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>(0);
  const [specialty, setSpecialty] = useState<Specialty | null>(null);
  const [selectedProfessionalId, setSelectedProfessionalId] = useState('');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [calViewDate, setCalViewDate] = useState(new Date());
  const [selectedTime, setSelectedTime] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('pix');
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [productQtys, setProductQtys] = useState<Record<string, number>>({});

  const createAppointment = useCreateAppointment();

  // Fetch products available for client reservation — exclude food/beverage (those go through the food section, not booking picker)
  const { data: _rawSaleProducts = [] } = useQuery<{ id: string; name: string; imageUrl: string | null; salePrice: number; unit: string; availableQuantity: number; category: string; type?: string }[]>({
    queryKey: ['booking-products'],
    queryFn: () => customFetch('/api/inventory?forSale=true&active=true'),
    staleTime: 5 * 60 * 1000,
  });
  const saleProducts = _rawSaleProducts.filter(p => p.type !== 'food' && p.type !== 'beverage');

  const reservationItems = Object.entries(productQtys).filter(([, q]) => q > 0);
  const reservationTotal = reservationItems.reduce((s, [id, q]) => {
    const p = saleProducts.find(p => p.id === id);
    return s + (p?.salePrice ?? 0) * q;
  }, 0);

  const professionalsQuery = useListProfessionals(
    { active: true },
    { query: { enabled: true, queryKey: getListProfessionalsQueryKey({ active: true }) } },
  );
  const servicesQuery = useListServices(
    undefined,
    { query: { enabled: true, queryKey: getListServicesQueryKey() } },
  );

  const filteredProfessionals = useMemo(() => {
    if (!professionalsQuery.data || !specialty) return [];
    return professionalsQuery.data.filter(p => {
      const isManic = isManicureSpecialty(p.specialty);
      return specialty === 'manicure' ? isManic : !isManic;
    });
  }, [professionalsQuery.data, specialty]);

  // Only services relevant to the specialty (heuristic by name)
  const filteredServices = useMemo(() => {
    if (!servicesQuery.data || !specialty) return [];
    if (specialty === 'manicure') {
      return servicesQuery.data.filter(s => {
        const n = s.name.toLowerCase();
        return n.includes('manicure') || n.includes('pedicure') || n.includes('nail') || n.includes('esmalte');
      });
    }
    return servicesQuery.data.filter(s => {
      const n = s.name.toLowerCase();
      return !n.includes('manicure') && !n.includes('pedicure') && !n.includes('nail') && !n.includes('esmalte');
    });
  }, [servicesQuery.data, specialty]);

  const selectedProfessional = professionalsQuery.data?.find(p => p.id === selectedProfessionalId);
  const selectedService = servicesQuery.data?.find(s => s.id === selectedServiceId);

  const availabilityEnabled = step === 3 && !!selectedProfessionalId && !!selectedServiceId && !!selectedDate;
  const availabilityQueryKey = ['availability', selectedProfessionalId, selectedServiceId, selectedDate ? format(selectedDate, 'yyyy-MM-dd') : ''];
  const availabilityQuery = useQuery<AvailabilityResponse>({
    queryKey: availabilityQueryKey,
    queryFn: () => customFetch<AvailabilityResponse>(
      `/api/availability?professionalId=${selectedProfessionalId}&date=${format(selectedDate!, 'yyyy-MM-dd')}&serviceIds=${selectedServiceId}`
    ),
    enabled: availabilityEnabled,
  });

  const availableSlots = useMemo(
    () => (availabilityQuery.data?.slots ?? []).filter(s => s.available),
    [availabilityQuery.data],
  );

  const go = (s: Step) => setStep(s);
  const back = () => setStep(s => Math.max(0, s - 1) as Step);

  const handleConfirm = async () => {
    if (!isAuthenticated && (!guestName.trim() || !guestPhone.trim())) {
      toast({ title: t('Campos obrigatórios'), description: t('Preencha nome e telefone.'), variant: 'destructive' });
      return;
    }
    if (!selectedDate || !selectedTime) return;

    const [h, m] = selectedTime.split(':').map(Number);
    const scheduledAt = new Date(selectedDate);
    scheduledAt.setHours(h, m, 0, 0);

    const guestNote = isAuthenticated ? notes : `Convidado: ${guestName} | Tel: ${guestPhone} | Email: ${guestEmail}${notes ? `\nObs: ${notes}` : ''}`;

    try {
      const appt = await createAppointment.mutateAsync({
        data: {
          professionalId: selectedProfessionalId,
          scheduledAt: scheduledAt.toISOString(),
          serviceIds: [selectedServiceId],
          paymentMethod,
          notes: guestNote || undefined,
        },
      });

      // Submit product reservations (best-effort)
      const items = Object.entries(productQtys).filter(([, q]) => q > 0).map(([productId, quantity]) => ({ productId, quantity }));
      if (items.length > 0 && (appt as any)?.id) {
        try {
          await customFetch('/api/inventory/reserve', {
            method: 'POST',
            body: JSON.stringify({ appointmentId: (appt as any).id, items }),
          });
        } catch (_) { /* best-effort — reservation failure doesn't block booking */ }
      }

      queryClient.invalidateQueries({ queryKey: ['appointments'] });
      go(5);
    } catch (err: any) {
      toast({ variant: 'destructive', title: t('Erro ao agendar'), description: err.message || t('Tente novamente.') });
    }
  };

  const slide = {
    initial: { opacity: 0, x: 40 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -40 },
    transition: { duration: 0.22 },
  };

  if (professionalsQuery.isLoading || servicesQuery.isLoading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  /* ── Step 5 — Success ─────────────────────────────── */
  if (step === 5) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] px-4 text-center">
        <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 200 }}>
          <CheckCircle2 className="h-24 w-24 text-emerald-500 mb-6" />
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
          <h1 className="text-3xl font-bold mb-2">{t('Agendamento Confirmado!')}</h1>
          <p className="text-muted-foreground mb-1">
            {tr(selectedService?.name)} {t('com')} {selectedProfessional?.name}
          </p>
          <p className="text-lg font-semibold text-primary mb-8">
            {selectedDate && format(selectedDate, "EEEE, dd 'de' MMMM", { locale })} {t('às')} {selectedTime}
          </p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Button variant="outline" onClick={() => { setStep(0); setSpecialty(null); setSelectedProfessionalId(''); setSelectedServiceId(''); setSelectedDate(null); setSelectedTime(''); }}>
              {t('Agendar outro')}
            </Button>
            <Button onClick={() => setLocation('/')}>{t('Ir para o Início')}</Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-2xl mx-auto px-4 py-10">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-6">{t('Novo Agendamento')}</h1>

          {/* Progress */}
          {step > 0 && (
            <div className="relative">
              <div className="absolute top-4 left-0 right-0 h-0.5 bg-border z-0">
                <div
                  className="h-full bg-primary transition-all duration-500"
                  style={{ width: `${((step - 1) / 4) * 100}%` }}
                />
              </div>
              <div className="relative z-10 flex justify-between">
                {STEP_LABELS.map((label, i) => {
                  const stepNum = (i + 1) as Step;
                  const done = step > stepNum;
                  const active = step === stepNum;
                  return (
                    <div key={label} className="flex flex-col items-center gap-1.5 w-16">
                      <div className={cn(
                        'w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all',
                        done ? 'bg-primary border-primary text-primary-foreground' :
                        active ? 'bg-background border-primary text-primary' :
                        'bg-background border-muted text-muted-foreground',
                      )}>
                        {done ? <CheckCircle2 className="h-4 w-4" /> : stepNum}
                      </div>
                      <span className={cn('text-[10px] font-medium text-center leading-tight', active ? 'text-primary' : 'text-muted-foreground')}>
                        {t(label)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Steps */}
        <AnimatePresence mode="wait">

          {/* ── Step 0: Specialty ──────────────────────── */}
          {step === 0 && (
            <motion.div key="step0" {...slide}>
              <h2 className="text-xl font-semibold mb-6">{t('O que você quer fazer hoje?')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  onClick={() => { setSpecialty('barber'); go(1); }}
                  className="group relative overflow-hidden rounded-2xl border-2 border-border bg-card p-8 text-left hover:border-primary transition-all hover:shadow-lg hover:shadow-primary/10"
                >
                  <div className="mb-4">
                    <div className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Scissors className="h-7 w-7" />
                    </div>
                  </div>
                  <h3 className="text-xl font-bold mb-1">{t('Barbeiro')}</h3>
                  <p className="text-sm text-muted-foreground">{t('Corte, barba e tratamentos capilares')}</p>
                </button>

                <button
                  onClick={() => { setSpecialty('manicure'); go(1); }}
                  className="group relative overflow-hidden rounded-2xl border-2 border-border bg-card p-8 text-left hover:border-primary transition-all hover:shadow-lg hover:shadow-primary/10"
                >
                  <div className="mb-4">
                    <div className="inline-flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Paintbrush className="h-7 w-7" />
                    </div>
                  </div>
                  <h3 className="text-xl font-bold mb-1">{t('Manicure')}</h3>
                  <p className="text-sm text-muted-foreground">{t('Manicure, pedicure e nail art')}</p>
                </button>
              </div>
            </motion.div>
          )}

          {/* ── Step 1: Professional ───────────────────── */}
          {step === 1 && (
            <motion.div key="step1" {...slide}>
              <div className="flex items-center gap-3 mb-6">
                <button onClick={back} className="text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h2 className="text-xl font-semibold">{t('Escolha o profissional')}</h2>
              </div>
              {filteredProfessionals.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <User className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>{t('Nenhum profissional disponível para esta especialidade.')}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                  {filteredProfessionals.map(prof => (
                    <button
                      key={prof.id}
                      onClick={() => { setSelectedProfessionalId(prof.id); go(2); }}
                      className={cn(
                        'flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all hover:border-primary',
                        selectedProfessionalId === prof.id ? 'border-primary bg-primary/5' : 'border-border bg-card',
                      )}
                    >
                      <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center shrink-0 overflow-hidden border-2 border-background">
                        {(prof as any).avatarUrl
                          ? <img src={(prof as any).avatarUrl} alt={prof.name} className="h-full w-full object-cover" />
                          : <span className="text-xl font-bold text-muted-foreground">{prof.name.charAt(0)}</span>
                        }
                      </div>
                      <div>
                        <p className="font-bold">{prof.name}</p>
                        <p className="text-sm text-primary capitalize">{prof.specialty === 'manicurist' ? t('Manicure') : prof.specialty === 'both' ? t('Barbeiro & Manicure') : t('Barbeiro')}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Step 2: Service ────────────────────────── */}
          {step === 2 && (
            <motion.div key="step2" {...slide}>
              <div className="flex items-center gap-3 mb-6">
                <button onClick={back} className="text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h2 className="text-xl font-semibold">{t('Escolha o serviço')}</h2>
              </div>
              {filteredServices.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Scissors className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p>{t('Nenhum serviço disponível.')}</p>
                </div>
              ) : (
                <div className="space-y-3 mb-8">
                  {filteredServices.map(service => (
                    <button
                      key={service.id}
                      onClick={() => { setSelectedServiceId(service.id); go(3); }}
                      className={cn(
                        'w-full flex items-center justify-between p-4 rounded-xl border-2 text-left transition-all hover:border-primary',
                        selectedServiceId === service.id ? 'border-primary bg-primary/5' : 'border-border bg-card',
                      )}
                    >
                      <div>
                        <p className="font-bold">{tr(service.name)}</p>
                        <p className="text-sm text-muted-foreground flex items-center gap-1 mt-0.5">
                          <Clock className="h-3.5 w-3.5" /> {service.durationMinutes} min
                        </p>
                      </div>
                      <span className="font-bold text-primary text-lg">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(service.price)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ── Step 3: Date & Time ────────────────────── */}
          {step === 3 && (
            <motion.div key="step3" {...slide}>
              <div className="flex items-center gap-3 mb-6">
                <button onClick={back} className="text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h2 className="text-xl font-semibold">{t('Escolha data e horário')}</h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                {/* Calendar */}
                <Card>
                  <CardContent className="p-4">
                    <MiniCalendar
                      selected={selectedDate}
                      onSelect={(d) => { setSelectedDate(d); setSelectedTime(''); }}
                      viewDate={calViewDate}
                      onViewDateChange={setCalViewDate}
                    />
                  </CardContent>
                </Card>

                {/* Time slots */}
                <div>
                  <h3 className="font-semibold mb-3 text-sm text-muted-foreground uppercase tracking-wider">
                    {selectedDate
                      ? `${t('Horários')} — ${format(selectedDate, "dd 'de' MMM", { locale })}`
                      : t('Selecione uma data')}
                  </h3>

                  {!selectedDate ? (
                    <div className="flex flex-col items-center justify-center h-48 text-muted-foreground">
                      <Calendar className="h-10 w-10 mb-2 opacity-30" />
                      <p className="text-sm">{t('Escolha uma data no calendário')}</p>
                    </div>
                  ) : availabilityQuery.isLoading ? (
                    <div className="flex items-center justify-center h-48">
                      <Loader2 className="h-6 w-6 animate-spin text-primary" />
                    </div>
                  ) : availableSlots.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-48 text-muted-foreground text-center">
                      <Clock className="h-10 w-10 mb-2 opacity-30" />
                      <p className="text-sm font-medium">{t('Sem horários disponíveis')}</p>
                      <p className="text-xs mt-1">{t('Tente outra data')}</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                      {availableSlots.map(slot => (
                        <button
                          key={slot.time}
                          onClick={() => setSelectedTime(slot.time)}
                          className={cn(
                            'rounded-lg py-2.5 text-sm font-semibold border-2 transition-all',
                            selectedTime === slot.time
                              ? 'bg-primary border-primary text-primary-foreground'
                              : 'bg-card border-border hover:border-primary',
                          )}
                        >
                          {slot.time}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <Button
                  disabled={!selectedDate || !selectedTime}
                  onClick={() => go(4)}
                >
                  {t('Próximo')}
                </Button>
              </div>
            </motion.div>
          )}

          {/* ── Step 4: Confirm ────────────────────────── */}
          {step === 4 && (
            <motion.div key="step4" {...slide}>
              <div className="flex items-center gap-3 mb-6">
                <button onClick={back} className="text-muted-foreground hover:text-foreground">
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <h2 className="text-xl font-semibold">{t('Confirmar agendamento')}</h2>
              </div>

              <div className="space-y-5 mb-8">
                {/* Summary */}
                <Card>
                  <CardContent className="p-5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-4">{t('Resumo')}</h3>
                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('Profissional')}</span>
                        <span className="font-medium">{selectedProfessional?.name}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('Serviço')}</span>
                        <span className="font-medium">{tr(selectedService?.name)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('Data')}</span>
                        <span className="font-medium">
                          {selectedDate && format(selectedDate, "dd/MM/yyyy")} {t('às')} {selectedTime}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">{t('Duração')}</span>
                        <span className="font-medium">{selectedService?.durationMinutes} min</span>
                      </div>
                      <div className="flex justify-between border-t pt-3">
                        <span className="font-bold">{t('Total')}</span>
                        <span className="font-bold text-primary text-base">
                          {selectedService && new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(selectedService.price)}
                        </span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Product Reservation — optional */}
                {saleProducts.length > 0 && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 flex items-center gap-2">
                      <ShoppingBag className="h-3.5 w-3.5" /> {t('Produtos para retirada')} <span className="font-normal text-muted-foreground/60 normal-case tracking-normal">{t('(opcional)')}</span>
                    </h3>
                    <div className="space-y-2">
                      {saleProducts.map(p => {
                        const qty = productQtys[p.id] ?? 0;
                        const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
                        return (
                          <div key={p.id} className={cn('flex items-center gap-3 p-3 rounded-xl border-2 transition-all', qty > 0 ? 'border-primary bg-primary/5' : 'border-border bg-card')}>
                            {p.imageUrl
                              ? <img src={p.imageUrl} alt={tr(p.name)} className="h-10 w-10 rounded-lg object-cover shrink-0" />
                              : <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0"><Package className="h-4 w-4 text-muted-foreground/40" /></div>}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold truncate">{tr(p.name)}</p>
                              <p className="text-xs text-primary">{fmt(p.salePrice)}/{tr(p.unit)}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setProductQtys(q => ({ ...q, [p.id]: Math.max(0, (q[p.id] ?? 0) - 1) }))}
                                disabled={!qty}
                                className={cn('h-7 w-7 rounded-full border-2 flex items-center justify-center transition-all', qty > 0 ? 'border-primary text-primary hover:bg-primary hover:text-primary-foreground' : 'border-muted text-muted-foreground/40 cursor-not-allowed')}
                              ><Minus className="h-3 w-3" /></button>
                              <span className="text-sm font-bold w-5 text-center">{qty}</span>
                              <button
                                type="button"
                                onClick={() => setProductQtys(q => ({ ...q, [p.id]: Math.min(p.availableQuantity, (q[p.id] ?? 0) + 1) }))}
                                disabled={qty >= p.availableQuantity}
                                className="h-7 w-7 rounded-full border-2 border-primary text-primary flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                              ><Plus className="h-3 w-3" /></button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    {reservationItems.length > 0 && (
                      <div className="mt-3 p-3 bg-primary/5 border border-primary/20 rounded-xl">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">{reservationItems.length} {reservationItems.length !== 1 ? t('produtos reservados') : t('produto reservado')}</span>
                          <span className="font-bold text-primary">{reservationTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Payment */}
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">{t('Forma de Pagamento')}</h3>
                  <div className="grid grid-cols-3 gap-3">
                    {([
                      { id: 'pix', label: 'PIX', Icon: QrCode },
                      { id: 'card', label: t('Cartão'), Icon: CreditCard },
                      { id: 'cash', label: t('Dinheiro'), Icon: Banknote },
                    ] as const).map(({ id, label, Icon }) => (
                      <button
                        key={id}
                        onClick={() => setPaymentMethod(id)}
                        className={cn(
                          'flex flex-col items-center justify-center gap-2 p-4 rounded-xl border-2 transition-all',
                          paymentMethod === id ? 'border-primary bg-primary/5 text-primary' : 'border-border bg-card text-muted-foreground hover:border-primary/50',
                        )}
                      >
                        <Icon className="h-6 w-6" />
                        <span className="text-sm font-semibold">{label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Guest data */}
                {!isAuthenticated && (
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">{t('Seus dados')}</h3>
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="guestName">{t('Nome completo *')}</Label>
                        <Input id="guestName" value={guestName} onChange={e => setGuestName(e.target.value)} placeholder={t('Como prefere ser chamado?')} />
                      </div>
                      <div>
                        <Label htmlFor="guestPhone">{t('Telefone / WhatsApp *')}</Label>
                        <Input id="guestPhone" value={guestPhone} onChange={e => setGuestPhone(e.target.value)} placeholder="(11) 99999-9999" />
                      </div>
                      <div>
                        <Label htmlFor="guestEmail">{t('E-mail (opcional)')}</Label>
                        <Input id="guestEmail" type="email" value={guestEmail} onChange={e => setGuestEmail(e.target.value)} placeholder={t('seu@email.com')} />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Button
                className="w-full h-12 text-base font-bold"
                disabled={createAppointment.isPending || (!isAuthenticated && (!guestName.trim() || !guestPhone.trim()))}
                onClick={handleConfirm}
              >
                {createAppointment.isPending && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
                {t('Confirmar Agendamento')}
              </Button>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
