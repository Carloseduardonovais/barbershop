import { useState, useMemo } from 'react';
import { useLocation } from 'wouter';
import { format, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useAuth } from '@/hooks/useAuth';
import { useBookingFlow } from '@/hooks/useBooking';
import { getGetAvailabilityQueryKey, customFetch } from '@workspace/api-client-react';
import { useQuery } from '@tanstack/react-query';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Scissors, User, Calendar as CalendarIcon, CheckCircle2, ChevronLeft } from 'lucide-react';
import { DayPicker } from 'react-day-picker';
import 'react-day-picker/dist/style.css';
import { cn } from '@/lib/utils';

type Step = 1 | 2 | 3 | 4;

export default function BookingPage() {
  const [, setLocation] = useLocation();
  const { isAuthenticated, user } = useAuth();
  const { toast } = useToast();
  
  const { servicesQuery, professionalsQuery, createAppointment } = useBookingFlow();
  
  const [step, setStep] = useState<Step>(1);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [selectedProfessional, setSelectedProfessional] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTime, setSelectedTime] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'card' | 'cash'>('pix');
  const [guestName, setGuestName] = useState<string>('');
  const [guestEmail, setGuestEmail] = useState<string>('');
  const [guestPhone, setGuestPhone] = useState<string>('');

  // Custom fetch for availability since it requires specific params
  const availabilityQuery = useQuery({
    queryKey: getGetAvailabilityQueryKey({
      professionalId: selectedProfessional,
      date: format(selectedDate, 'yyyy-MM-dd'),
      serviceIds: selectedServices.join(',')
    }),
    queryFn: () => customFetch(`/api/availability?professionalId=${selectedProfessional}&date=${format(selectedDate, 'yyyy-MM-dd')}&serviceIds=${selectedServices.join(',')}`),
    enabled: step === 3 && !!selectedProfessional && selectedServices.length > 0,
  });

  const nextStep = () => setStep((s) => Math.min(s + 1, 4) as Step);
  const prevStep = () => setStep((s) => Math.max(s - 1, 1) as Step);

  const selectedServicesDetails = useMemo(() => {
    if (!servicesQuery.data) return [];
    return servicesQuery.data.filter(s => selectedServices.includes(s.id));
  }, [servicesQuery.data, selectedServices]);

  const totalPrice = selectedServicesDetails.reduce((sum, s) => sum + s.price, 0);
  const totalDuration = selectedServicesDetails.reduce((sum, s) => sum + s.durationMinutes, 0);

  const handleConfirm = async () => {
    if (!isAuthenticated && (!guestName || !guestPhone)) {
      toast({ title: 'Campos obrigatórios', description: 'Preencha seu nome e telefone para continuar.', variant: 'destructive' });
      return;
    }

    try {
      // Create date object from selectedDate and selectedTime
      const [hours, minutes] = selectedTime.split(':');
      const scheduledAt = new Date(selectedDate);
      scheduledAt.setHours(parseInt(hours), parseInt(minutes), 0, 0);

      const finalNotes = isAuthenticated ? notes : `[GUEST BOOKING]\nNome: ${guestName}\nEmail: ${guestEmail}\nTelefone: ${guestPhone}\n\n${notes}`;

      await createAppointment.mutateAsync({
        data: {
          professionalId: selectedProfessional,
          scheduledAt: scheduledAt.toISOString(),
          serviceIds: selectedServices,
          notes: finalNotes,
          paymentMethod,
        }
      });
      
      toast({ title: 'Agendamento confirmado!', description: 'Você receberá os detalhes em breve.' });
      if (isAuthenticated) {
        setLocation('/my-appointments');
      } else {
        setLocation('/');
      }
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao agendar',
        description: error.message || 'Tente novamente.',
      });
    }
  };

  const isStepValid = () => {
    if (step === 1) return selectedServices.length > 0;
    if (step === 2) return !!selectedProfessional;
    if (step === 3) return !!selectedDate && !!selectedTime;
    return true;
  };

  if (servicesQuery.isLoading || professionalsQuery.isLoading) {
    return <div className="flex h-[60vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold mb-2">Novo Agendamento</h1>
        
        {/* Progress Bar */}
        <div className="flex items-center justify-between mt-8 relative">
          <div className="absolute top-1/2 left-0 right-0 h-1 -translate-y-1/2 bg-muted z-0">
            <div 
              className="h-full bg-primary transition-all duration-300" 
              style={{ width: `${((step - 1) / 3) * 100}%` }}
            />
          </div>
          
          {[1, 2, 3, 4].map((i) => (
            <div 
              key={i} 
              className={cn(
                "relative z-10 w-10 h-10 rounded-full flex items-center justify-center font-bold border-4 transition-colors",
                step === i ? "bg-primary border-background text-primary-foreground" : 
                step > i ? "bg-primary border-primary text-primary-foreground" : 
                "bg-muted border-background text-muted-foreground"
              )}
            >
              {step > i ? <CheckCircle2 className="h-5 w-5" /> : i}
            </div>
          ))}
        </div>
        <div className="flex justify-between text-sm mt-2 text-muted-foreground font-medium">
          <span>Serviços</span>
          <span className="text-center">Profissional</span>
          <span className="text-center">Horário</span>
          <span className="text-right">Confirmar</span>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
        {/* Step 1: Services */}
        {step === 1 && (
          <div className="p-6">
            <h2 className="text-xl font-bold flex items-center gap-2 mb-6">
              <Scissors className="h-5 w-5 text-primary" />
              Escolha os Serviços
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {servicesQuery.data?.map(service => (
                <div 
                  key={service.id} 
                  className={cn(
                    "flex items-start space-x-3 p-4 rounded-lg border-2 cursor-pointer transition-colors hover:bg-muted/50",
                    selectedServices.includes(service.id) ? "border-primary bg-primary/5" : "border-transparent bg-muted/30"
                  )}
                  onClick={() => {
                    setSelectedServices(prev => 
                      prev.includes(service.id) 
                        ? prev.filter(id => id !== service.id)
                        : [...prev, service.id]
                    );
                  }}
                >
                  <Checkbox 
                    checked={selectedServices.includes(service.id)} 
                    className="mt-1"
                    onCheckedChange={() => {}} 
                  />
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <p className="font-semibold leading-none">{service.name}</p>
                      <p className="font-bold text-primary">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(service.price)}
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2">{service.description}</p>
                    <p className="text-xs font-medium text-muted-foreground flex items-center gap-1 mt-2">
                      <Clock className="h-3 w-3" /> {service.durationMinutes} min
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 2: Professional */}
        {step === 2 && (
          <div className="p-6">
            <h2 className="text-xl font-bold flex items-center gap-2 mb-6">
              <User className="h-5 w-5 text-primary" />
              Escolha o Profissional
            </h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {professionalsQuery.data?.map(prof => (
                <Card 
                  key={prof.id} 
                  className={cn(
                    "cursor-pointer transition-all hover:border-primary/50",
                    selectedProfessional === prof.id ? "border-primary border-2 bg-primary/5 shadow-md" : "border-border"
                  )}
                  onClick={() => setSelectedProfessional(prof.id)}
                >
                  <CardContent className="p-6 flex flex-col items-center text-center">
                    <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4 overflow-hidden border-2 border-background shadow-sm">
                      {prof.avatarUrl ? (
                        <img src={prof.avatarUrl} alt={prof.name} className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-2xl font-serif text-muted-foreground">{prof.name.charAt(0)}</span>
                      )}
                    </div>
                    <h3 className="font-bold">{prof.name}</h3>
                    <p className="text-sm text-primary font-medium">{
                      prof.specialty === 'barber' ? 'Barbeiro' : 
                      prof.specialty === 'manicurist' ? 'Manicure' : 'Barbeiro & Manicure'
                    }</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {/* Step 3: Date & Time */}
        {step === 3 && (
          <div className="p-6">
            <h2 className="text-xl font-bold flex items-center gap-2 mb-6">
              <CalendarIcon className="h-5 w-5 text-primary" />
              Escolha Data e Horário
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <DayPicker
                  mode="single"
                  selected={selectedDate}
                  onSelect={(d) => { if (d) { setSelectedDate(d); setSelectedTime(''); } }}
                  locale={ptBR}
                  disabled={{ before: new Date() }}
                  className="mx-auto border p-4 rounded-xl bg-card"
                  classNames={{
                    day_selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
                    day_today: "bg-accent text-accent-foreground",
                  }}
                />
              </div>
              
              <div className="flex flex-col">
                <h3 className="font-medium mb-4 pb-2 border-b">
                  Horários para {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                </h3>
                
                {availabilityQuery.isLoading ? (
                  <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                ) : availabilityQuery.data && (availabilityQuery.data as any).slots?.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2 overflow-y-auto max-h-[300px] pr-2">
                    {((availabilityQuery.data as any).slots).map((slot: any) => (
                      <Button
                        key={slot.time}
                        type="button"
                        variant={selectedTime === slot.time ? "default" : "outline"}
                        disabled={!slot.available}
                        onClick={() => setSelectedTime(slot.time)}
                        className={cn("w-full", !slot.available && "opacity-50")}
                      >
                        {slot.time}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-muted-foreground text-center">
                    <CalendarIcon className="h-10 w-10 mb-2 opacity-20" />
                    <p>Nenhum horário disponível para esta data.</p>
                    <p className="text-sm">Por favor, escolha outro dia.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Confirmation */}
        {step === 4 && (
          <div className="p-6">
            <h2 className="text-xl font-bold flex items-center gap-2 mb-6">
              <CheckCircle2 className="h-5 w-5 text-primary" />
              Confirme seu Agendamento
            </h2>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Resumo</h3>
                  <div className="bg-muted/30 rounded-lg p-4 space-y-3 border">
                    <div className="flex justify-between items-center pb-3 border-b border-border">
                      <div>
                        <p className="font-medium text-sm">Data</p>
                        <p className="font-bold">{format(selectedDate, "dd/MM/yyyy")} às {selectedTime}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-sm">Profissional</p>
                        <p className="font-bold">{professionalsQuery.data?.find(p => p.id === selectedProfessional)?.name}</p>
                      </div>
                    </div>
                    
                    <div className="space-y-2 pt-2">
                      {selectedServicesDetails.map(service => (
                        <div key={service.id} className="flex justify-between text-sm">
                          <span>{service.name}</span>
                          <span className="font-medium">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(service.price)}</span>
                        </div>
                      ))}
                    </div>
                    
                    <div className="flex justify-between items-center pt-3 border-t border-border">
                      <span className="font-bold">Total ({totalDuration} min)</span>
                      <span className="font-bold text-lg text-primary">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(totalPrice)}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Observações (Opcional)</h3>
                  <Textarea 
                    placeholder="Alguma preferência ou observação para o profissional?"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="resize-none h-24"
                  />
                </div>
              </div>
              
              <div>
                <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-3">Forma de Pagamento</h3>
                <RadioGroup value={paymentMethod} onValueChange={(v: any) => setPaymentMethod(v)} className="space-y-3">
                  <div className="flex items-center space-x-2 border p-4 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                    <RadioGroupItem value="pix" id="pix" />
                    <Label htmlFor="pix" className="flex-1 font-medium cursor-pointer">PIX (Na barbearia)</Label>
                  </div>
                  <div className="flex items-center space-x-2 border p-4 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                    <RadioGroupItem value="card" id="card" />
                    <Label htmlFor="card" className="flex-1 font-medium cursor-pointer">Cartão de Crédito/Débito</Label>
                  </div>
                  <div className="flex items-center space-x-2 border p-4 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
                    <RadioGroupItem value="cash" id="cash" />
                    <Label htmlFor="cash" className="flex-1 font-medium cursor-pointer">Dinheiro</Label>
                  </div>
                </RadioGroup>

                {!isAuthenticated && (
                  <div className="mt-8 bg-muted/30 border p-4 rounded-lg space-y-4">
                    <p className="font-bold text-sm uppercase tracking-wider text-muted-foreground mb-2">Seus Dados</p>
                    <div className="space-y-3">
                      <div>
                        <Label htmlFor="guestName">Nome Completo</Label>
                        <Input id="guestName" value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Como gostaria de ser chamado?" />
                      </div>
                      <div>
                        <Label htmlFor="guestPhone">Telefone / WhatsApp</Label>
                        <Input id="guestPhone" value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="(11) 99999-9999" />
                      </div>
                      <div>
                        <Label htmlFor="guestEmail">E-mail (Opcional)</Label>
                        <Input id="guestEmail" type="email" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} placeholder="seu@email.com" />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        <div className="p-4 border-t border-border bg-muted/20 flex justify-between">
          <Button 
            variant="outline" 
            onClick={prevStep} 
            disabled={step === 1 || createAppointment.isPending}
          >
            <ChevronLeft className="mr-2 h-4 w-4" /> Voltar
          </Button>
          
          {step < 4 ? (
            <Button onClick={nextStep} disabled={!isStepValid()}>
              Próximo Passo
            </Button>
          ) : (
            <Button onClick={handleConfirm} disabled={createAppointment.isPending} className="font-bold">
              {createAppointment.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isAuthenticated ? 'Confirmar Agendamento' : 'Confirmar Reserva (Guest)'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

// Re-export Clock icon locally if it was missing from lucide-react in previous step
function Clock(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>;
}
