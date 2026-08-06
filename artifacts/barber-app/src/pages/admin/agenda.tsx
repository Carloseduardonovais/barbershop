import { useState, useRef, useEffect, useMemo } from 'react';
import {
  format, startOfWeek, endOfWeek, addDays, subDays, addWeeks, subWeeks,
  isSameDay, isToday, parseISO, differenceInMinutes, setHours, setMinutes,
  startOfDay,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  useListAppointments, getListAppointmentsQueryKey,
  useUpdateAppointmentStatus,
  useCancelAppointment,
  useListProfessionals, getListProfessionalsQueryKey,
  useListServices, getListServicesQueryKey,
  useListClients, getListClientsQueryKey,
  useGetAvailability,
  useCreateAppointment,
  customFetch,
} from '@workspace/api-client-react';
import { useQueryClient, useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import {
  ChevronLeft, ChevronRight, Plus, Loader2, User, Clock, Calendar,
  CheckCircle2, XCircle, PlayCircle, RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ─── Constants ─────────────────────────────────────── */
const HOUR_START = 8;
const HOUR_END = 21;
const TOTAL_HOURS = HOUR_END - HOUR_START;
const SLOT_HEIGHT = 64; // px per hour

const STATUS_META: Record<string, { label: string; color: string; bg: string; border: string }> = {
  pending:     { label: 'Pendente',      color: 'text-amber-600 dark:text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-l-amber-500' },
  confirmed:   { label: 'Confirmado',    color: 'text-blue-600 dark:text-blue-400',     bg: 'bg-blue-500/10',    border: 'border-l-blue-500' },
  in_progress: { label: 'Em Andamento',  color: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/15', border: 'border-l-emerald-500' },
  completed:   { label: 'Concluído',     color: 'text-emerald-600/60',                  bg: 'bg-emerald-500/5',  border: 'border-l-emerald-400' },
  cancelled:   { label: 'Cancelado',     color: 'text-muted-foreground',                bg: 'bg-muted/50',       border: 'border-l-muted-foreground' },
  no_show:     { label: 'Faltou',        color: 'text-destructive/70',                  bg: 'bg-destructive/5',  border: 'border-l-destructive' },
};

type ViewMode = 'week' | 'day';
type TimeSlot = { time: string; available: boolean };
type AvailabilityResponse = { date: string; professionalId: string; totalDurationMinutes: number; slots: TimeSlot[] };

/* ─── Helpers ───────────────────────────────────────── */
function getWeekDays(anchor: Date): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn: 1 }); // Mon
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function apptTopPx(scheduledAt: string): number {
  const d = parseISO(scheduledAt);
  const mins = d.getHours() * 60 + d.getMinutes() - HOUR_START * 60;
  return Math.max(0, (mins / 60) * SLOT_HEIGHT);
}

function apptHeightPx(scheduledAt: string, endsAt: string): number {
  const mins = differenceInMinutes(parseISO(endsAt), parseISO(scheduledAt));
  return Math.max(24, (mins / 60) * SLOT_HEIGHT);
}

function currentTimeTopPx(): number {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes() - HOUR_START * 60;
  return (mins / 60) * SLOT_HEIGHT;
}

/* ─── New Appointment Dialog ────────────────────────── */
function NewAppointmentDialog({
  open, onClose,
}: { open: boolean; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [profId, setProfId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [clientId, setClientId] = useState('');
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [time, setTime] = useState('');
  const [payment, setPayment] = useState('pix');

  const { data: professionals } = useListProfessionals({ active: true }, { query: { queryKey: getListProfessionalsQueryKey({ active: true }) } });
  const { data: services } = useListServices(undefined, { query: { queryKey: getListServicesQueryKey() } });
  const { data: clients } = useListClients(undefined, { query: { queryKey: getListClientsQueryKey() } });

  const availEnabled = !!(profId && serviceId && date);
  const { data: slotsData, isLoading: slotsLoading } = useQuery<AvailabilityResponse>({
    queryKey: ['availability-admin', profId, serviceId, date],
    queryFn: () => customFetch<AvailabilityResponse>(`/api/availability?professionalId=${profId}&date=${date}&serviceIds=${serviceId}`),
    enabled: availEnabled,
  });
  const availableSlots = useMemo(() => (slotsData?.slots ?? []).filter(s => s.available), [slotsData]);

  const create = useCreateAppointment();

  const handleCreate = async () => {
    if (!profId || !serviceId || !date || !time) {
      toast({ variant: 'destructive', title: 'Preencha todos os campos obrigatórios' });
      return;
    }
    const [h, m] = time.split(':').map(Number);
    const scheduledAt = new Date(`${date}T00:00:00`);
    scheduledAt.setHours(h, m, 0, 0);

    try {
      await create.mutateAsync({
        data: {
          professionalId: profId,
          clientId: clientId || undefined,
          scheduledAt: scheduledAt.toISOString(),
          serviceIds: [serviceId],
          paymentMethod: payment as any,
        },
      });
      toast({ title: 'Agendamento criado' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
      onClose();
      setProfId(''); setServiceId(''); setClientId(''); setTime('');
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro', description: err.message });
    }
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Novo Agendamento</DialogTitle>
          <DialogDescription>Crie um agendamento manualmente pelo painel.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Profissional *</Label>
            <Select value={profId} onValueChange={v => { setProfId(v); setTime(''); }}>
              <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                {professionals?.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Serviço *</Label>
            <Select value={serviceId} onValueChange={v => { setServiceId(v); setTime(''); }}>
              <SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger>
              <SelectContent>
                {services?.map(s => <SelectItem key={s.id} value={s.id}>{s.name} ({s.durationMinutes}min)</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Cliente</Label>
            <Select value={clientId} onValueChange={setClientId}>
              <SelectTrigger><SelectValue placeholder="Sem vínculo (walk-in)" /></SelectTrigger>
              <SelectContent>
                {clients?.data?.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label>Data *</Label>
            <Input type="date" value={date} min={format(new Date(), 'yyyy-MM-dd')} onChange={e => { setDate(e.target.value); setTime(''); }} />
          </div>

          <div className="space-y-1">
            <Label>Horário *</Label>
            {slotsLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground py-2">
                <Loader2 className="h-4 w-4 animate-spin" /> Carregando horários...
              </div>
            ) : availableSlots.length === 0 && availEnabled ? (
              <p className="text-sm text-muted-foreground py-2">Sem horários disponíveis nesta data.</p>
            ) : (
              <div className="grid grid-cols-4 gap-2 max-h-32 overflow-y-auto">
                {availableSlots.map(slot => (
                  <button
                    key={slot.time}
                    onClick={() => setTime(slot.time)}
                    className={cn(
                      'py-1.5 text-xs font-semibold rounded-lg border-2 transition-all',
                      time === slot.time ? 'bg-primary border-primary text-primary-foreground' : 'border-border hover:border-primary',
                    )}
                  >
                    {slot.time}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1">
            <Label>Pagamento</Label>
            <Select value={payment} onValueChange={setPayment}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="pix">PIX</SelectItem>
                <SelectItem value="card">Cartão</SelectItem>
                <SelectItem value="cash">Dinheiro</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleCreate} disabled={create.isPending}>
            {create.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Criar Agendamento
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ─── Appointment Detail Sheet ──────────────────────── */
function AppointmentSheet({
  appointment, onClose,
}: { appointment: any | null; onClose: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelDialog, setShowCancelDialog] = useState(false);

  const updateStatus = useUpdateAppointmentStatus();
  const cancelAppt = useCancelAppointment();

  const handleStatus = async (status: string) => {
    try {
      await updateStatus.mutateAsync({ id: appointment.id, data: { status: status as any } });
      toast({ title: 'Status atualizado' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
      onClose();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro', description: err.message });
    }
  };

  const handleCancel = async () => {
    try {
      await cancelAppt.mutateAsync({ id: appointment.id, data: { reason: cancelReason } });
      toast({ title: 'Agendamento cancelado' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
      setShowCancelDialog(false);
      onClose();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro', description: err.message });
    }
  };

  if (!appointment) return null;
  const meta = STATUS_META[appointment.status] ?? STATUS_META['pending'];
  const start = parseISO(appointment.scheduledAt);
  const end = parseISO(appointment.endsAt);

  return (
    <>
      <Sheet open={!!appointment} onOpenChange={v => !v && onClose()}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader className="mb-6">
            <div className="flex items-center gap-2 mb-1">
              <Badge className={cn('font-semibold', meta.color, meta.bg, 'border-0')}>
                {meta.label}
              </Badge>
            </div>
            <SheetTitle className="text-xl">
              {appointment.client?.name || (appointment as any).guestName || 'Cliente Avulso'}
            </SheetTitle>
            <SheetDescription>
              {appointment.services?.map((s: any) => s.serviceName).join(', ')}
            </SheetDescription>
          </SheetHeader>

          {/* Details */}
          <div className="space-y-4 text-sm mb-6">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Data</p>
                <p className="font-semibold">{format(start, "dd/MM/yyyy", { locale: ptBR })}</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Horário</p>
                <p className="font-semibold">{format(start, 'HH:mm')} – {format(end, 'HH:mm')}</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Profissional</p>
                <p className="font-semibold">{appointment.professional?.name}</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Pagamento</p>
                <p className="font-semibold capitalize">{appointment.paymentMethod?.replace('_', ' ') ?? '—'}</p>
              </div>
            </div>
            <div className="bg-muted/30 rounded-lg p-3">
              <p className="text-xs text-muted-foreground mb-1">Valor Total</p>
              <p className="font-bold text-primary text-lg">
                {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(appointment.totalPrice)}
              </p>
            </div>
            {appointment.notes && (
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Observações</p>
                <p className="text-sm whitespace-pre-wrap">{appointment.notes}</p>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="space-y-2">
            {appointment.status === 'pending' && (
              <>
                <Button className="w-full" onClick={() => handleStatus('confirmed')} disabled={updateStatus.isPending}>
                  <CheckCircle2 className="mr-2 h-4 w-4" /> Confirmar
                </Button>
                <Button variant="destructive" className="w-full" onClick={() => setShowCancelDialog(true)}>
                  <XCircle className="mr-2 h-4 w-4" /> Cancelar
                </Button>
              </>
            )}
            {appointment.status === 'confirmed' && (
              <>
                <Button className="w-full" onClick={() => handleStatus('in_progress')} disabled={updateStatus.isPending}>
                  <PlayCircle className="mr-2 h-4 w-4" /> Iniciar Atendimento
                </Button>
                <Button variant="destructive" className="w-full" onClick={() => setShowCancelDialog(true)}>
                  <XCircle className="mr-2 h-4 w-4" /> Cancelar
                </Button>
              </>
            )}
            {appointment.status === 'in_progress' && (
              <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => handleStatus('completed')} disabled={updateStatus.isPending}>
                <CheckCircle2 className="mr-2 h-4 w-4" /> Concluir Atendimento
              </Button>
            )}
            {appointment.status === 'confirmed' && (
              <Button variant="outline" className="w-full" onClick={() => handleStatus('no_show')} disabled={updateStatus.isPending}>
                <RotateCcw className="mr-2 h-4 w-4" /> Marcar como Faltou
              </Button>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Cancel sub-dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar Agendamento</DialogTitle>
            <DialogDescription>Informe o motivo do cancelamento (opcional).</DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Ex: Cliente remarcou, profissional indisponível..."
            value={cancelReason}
            onChange={e => setCancelReason(e.target.value)}
            className="resize-none h-24"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>Voltar</Button>
            <Button variant="destructive" onClick={handleCancel} disabled={cancelAppt.isPending}>
              {cancelAppt.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirmar Cancelamento
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/* ─── Main Component ────────────────────────────────── */
export default function AdminAgenda() {
  const [anchor, setAnchor] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [profFilter, setProfFilter] = useState('all');
  const [selectedAppt, setSelectedAppt] = useState<any | null>(null);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const [nowTop, setNowTop] = useState(currentTimeTopPx());

  // Scroll to current time on mount
  useEffect(() => {
    const t = setInterval(() => setNowTop(currentTimeTopPx()), 60000);
    const top = currentTimeTopPx();
    if (gridRef.current) {
      gridRef.current.scrollTop = Math.max(0, top - 120);
    }
    return () => clearInterval(t);
  }, []);

  const weekDays = getWeekDays(anchor);
  const dayView = [anchor];
  const days = viewMode === 'week' ? weekDays : dayView;

  const from = format(weekDays[0], 'yyyy-MM-dd');
  const to = format(weekDays[6], 'yyyy-MM-dd');

  const { data: professionals } = useListProfessionals(
    { active: true },
    { query: { queryKey: getListProfessionalsQueryKey({ active: true }) } },
  );

  const { data: appointments, isLoading } = useListAppointments(
    {
      from,
      to,
      professionalId: profFilter !== 'all' ? profFilter : undefined,
    },
    {
      query: {
        queryKey: getListAppointmentsQueryKey({ from, to, professionalId: profFilter !== 'all' ? profFilter : undefined }),
        refetchInterval: 30000,
      },
    },
  );

  const activeAppointments = useMemo(
    () => (appointments ?? []).filter(a => a.status !== 'cancelled'),
    [appointments],
  );

  // Hours column
  const hours = Array.from({ length: TOTAL_HOURS * 2 }, (_, i) => {
    const totalMins = HOUR_START * 60 + i * 30;
    return `${String(Math.floor(totalMins / 60)).padStart(2, '0')}:${String(totalMins % 60).padStart(2, '0')}`;
  });

  const isThisWeek = weekDays.some(d => isToday(d));

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)] overflow-hidden">

      {/* ── Top Bar ──────────────────────────── */}
      <div className="shrink-0 border-b border-border bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          {/* Today */}
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())}>
            Hoje
          </Button>

          {/* Nav */}
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="h-8 w-8"
              onClick={() => setAnchor(viewMode === 'week' ? subWeeks(anchor, 1) : subDays(anchor, 1))}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8"
              onClick={() => setAnchor(viewMode === 'week' ? addWeeks(anchor, 1) : addDays(anchor, 1))}>
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Period label */}
          <span className="font-semibold text-sm min-w-[180px]">
            {viewMode === 'week'
              ? `${format(weekDays[0], "d 'de' MMM", { locale: ptBR })} – ${format(weekDays[6], "d 'de' MMM, yyyy", { locale: ptBR })}`
              : format(anchor, "EEEE, d 'de' MMMM yyyy", { locale: ptBR })}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View toggle */}
          <div className="flex border border-border rounded-lg overflow-hidden">
            {(['week', 'day'] as const).map(v => (
              <button
                key={v}
                onClick={() => setViewMode(v)}
                className={cn(
                  'px-3 py-1.5 text-sm font-medium transition-colors',
                  viewMode === v ? 'bg-primary text-primary-foreground' : 'hover:bg-muted',
                )}
              >
                {v === 'week' ? 'Semana' : 'Dia'}
              </button>
            ))}
          </div>

          {/* Professional filter */}
          <Select value={profFilter} onValueChange={setProfFilter}>
            <SelectTrigger className="w-[180px] h-9 text-sm">
              <SelectValue placeholder="Todos" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os profissionais</SelectItem>
              {professionals?.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* ── Calendar Grid ──────────────────────── */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Day headers */}
        <div className="shrink-0 flex border-b border-border bg-card">
          <div className="w-14 shrink-0" /> {/* gutter */}
          {days.map(day => (
            <div
              key={day.toISOString()}
              className={cn(
                'flex-1 py-2 text-center border-l border-border',
                isToday(day) && 'bg-primary/5',
              )}
            >
              <p className={cn('text-xs text-muted-foreground uppercase font-medium', isToday(day) && 'text-primary')}>
                {format(day, 'EEE', { locale: ptBR })}
              </p>
              <p className={cn(
                'text-lg font-bold leading-none mt-0.5',
                isToday(day) && 'text-primary',
              )}>
                {format(day, 'd')}
              </p>
            </div>
          ))}
        </div>

        {/* Scrollable time grid */}
        <div ref={gridRef} className="flex-1 overflow-y-auto overflow-x-hidden">
          {isLoading && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-10">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          )}

          <div className="flex" style={{ minHeight: `${TOTAL_HOURS * SLOT_HEIGHT}px` }}>
            {/* Time gutter */}
            <div className="w-14 shrink-0 relative">
              {hours.filter((_, i) => i % 2 === 0).map(h => (
                <div
                  key={h}
                  className="absolute right-2 text-[10px] text-muted-foreground font-medium leading-none"
                  style={{ top: `${timeToMinutes(h) / 60 * SLOT_HEIGHT - HOUR_START * SLOT_HEIGHT - 6}px` }}
                >
                  {h}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {days.map(day => {
              const dayAppts = activeAppointments.filter(a => isSameDay(parseISO(a.scheduledAt), day));
              return (
                <div
                  key={day.toISOString()}
                  className={cn(
                    'flex-1 relative border-l border-border',
                    isToday(day) && 'bg-primary/[0.02]',
                  )}
                  style={{ height: `${TOTAL_HOURS * SLOT_HEIGHT}px` }}
                >
                  {/* Hour lines */}
                  {Array.from({ length: TOTAL_HOURS }).map((_, i) => (
                    <div
                      key={i}
                      className="absolute left-0 right-0 border-t border-border/50"
                      style={{ top: `${i * SLOT_HEIGHT}px` }}
                    />
                  ))}
                  {/* Half-hour lines */}
                  {Array.from({ length: TOTAL_HOURS }).map((_, i) => (
                    <div
                      key={`h${i}`}
                      className="absolute left-0 right-0 border-t border-border/30 border-dashed"
                      style={{ top: `${i * SLOT_HEIGHT + SLOT_HEIGHT / 2}px` }}
                    />
                  ))}

                  {/* Current time indicator */}
                  {isToday(day) && isThisWeek && nowTop >= 0 && nowTop <= TOTAL_HOURS * SLOT_HEIGHT && (
                    <div
                      className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                      style={{ top: `${nowTop}px` }}
                    >
                      <div className="h-2 w-2 rounded-full bg-red-500 -ml-1 shrink-0" />
                      <div className="flex-1 h-px bg-red-500" />
                    </div>
                  )}

                  {/* Appointments */}
                  {dayAppts.map(appt => {
                    const meta = STATUS_META[appt.status] ?? STATUS_META['pending'];
                    const top = apptTopPx(appt.scheduledAt);
                    const height = apptHeightPx(appt.scheduledAt, appt.endsAt);
                    if (top > TOTAL_HOURS * SLOT_HEIGHT) return null;

                    return (
                      <button
                        key={appt.id}
                        onClick={() => setSelectedAppt(appt)}
                        className={cn(
                          'absolute left-1 right-1 rounded-md border-l-4 px-2 py-1 text-left overflow-hidden',
                          'transition-all hover:brightness-110 hover:shadow-md hover:z-10',
                          'focus:outline-none focus:ring-2 focus:ring-primary',
                          meta.bg, meta.border, meta.color,
                        )}
                        style={{ top: `${top}px`, height: `${height}px`, minHeight: '24px' }}
                      >
                        <p className="text-[11px] font-bold leading-tight truncate">
                          {format(parseISO(appt.scheduledAt), 'HH:mm')} {appt.client?.name ?? 'Avulso'}
                        </p>
                        {height > 36 && (
                          <p className="text-[10px] opacity-80 truncate">
                            {appt.services?.map((s: any) => s.serviceName).join(', ')}
                          </p>
                        )}
                        {height > 52 && (
                          <p className="text-[10px] opacity-60">{appt.professional?.name}</p>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── FAB ──────────────────────────────── */}
      <button
        onClick={() => setShowNewDialog(true)}
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 flex items-center justify-center hover:bg-primary/90 transition-all hover:scale-105 z-30"
        aria-label="Novo agendamento"
      >
        <Plus className="h-6 w-6" />
      </button>

      {/* Appointment detail sheet */}
      <AppointmentSheet appointment={selectedAppt} onClose={() => setSelectedAppt(null)} />

      {/* New appointment dialog */}
      <NewAppointmentDialog open={showNewDialog} onClose={() => setShowNewDialog(false)} />
    </div>
  );
}
