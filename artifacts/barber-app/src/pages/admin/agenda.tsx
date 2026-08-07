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
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from '@/components/ui/sheet';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useListProducts } from '@workspace/api-client-react';
import {
  ChevronLeft, ChevronRight, Plus, Loader2, User, Clock, Calendar,
  CheckCircle2, XCircle, PlayCircle, RotateCcw, Phone, MessageCircle,
  Lock, History, UserCheck, CreditCard, Banknote, Smartphone, Package,
  RefreshCw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

/* ─── Constants ─────────────────────────────────────── */
const HOUR_START = 8;
const HOUR_END = 21;
const TOTAL_HOURS = HOUR_END - HOUR_START;
const SLOT_HEIGHT = 64; // px per hour

const STATUS_META: Record<string, { label: string; color: string; bg: string; border: string }> = {
  pending:     { label: 'Pendente',       color: 'text-amber-600 dark:text-amber-400',    bg: 'bg-amber-500/10',    border: 'border-l-amber-500' },
  confirmed:   { label: 'Confirmado',     color: 'text-blue-600 dark:text-blue-400',      bg: 'bg-blue-500/10',     border: 'border-l-blue-500' },
  arrived:     { label: 'Cliente chegou', color: 'text-green-600 dark:text-green-400',    bg: 'bg-green-500/10',    border: 'border-l-green-500' },
  in_progress: { label: 'Em Andamento',   color: 'text-violet-600 dark:text-violet-400',  bg: 'bg-violet-500/15',   border: 'border-l-violet-500' },
  completed:   { label: 'Concluído',      color: 'text-emerald-600/60',                   bg: 'bg-emerald-500/5',   border: 'border-l-emerald-400' },
  cancelled:   { label: 'Cancelado',      color: 'text-muted-foreground',                 bg: 'bg-muted/50',        border: 'border-l-muted-foreground' },
  no_show:     { label: 'Faltou',         color: 'text-destructive/70',                   bg: 'bg-destructive/5',   border: 'border-l-destructive' },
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

/* ─── Finalize Modal (inside agenda sheet) ──────────── */
function AgendaFinalizeModal({
  appointment,
  onClose,
  onConfirm,
}: {
  appointment: any;
  onClose: () => void;
  onConfirm: (payment: { method: string; amount: number }, products: { productId: string; quantity: number }[]) => Promise<void>;
}) {
  const [payMethod, setPayMethod] = useState<'pix' | 'card' | 'cash'>('pix');
  const [amount, setAmount] = useState(Number(appointment.totalPrice));
  const [selectedProducts, setSelectedProducts] = useState<{ productId: string; productName: string; quantity: number }[]>([]);
  const [saving, setSaving] = useState(false);
  const { data: products = [] } = useQuery<{ id: string; name: string; unit: string; salePrice: number | null; availableQuantity: number; type?: string }[]>({ queryKey: ['products-completion'], queryFn: () => customFetch('/api/inventory?active=true&forSale=true') });

  const addProduct = (productId: string, productName: string) => {
    setSelectedProducts(prev => {
      const ex = prev.find(p => p.productId === productId);
      if (ex) return prev.map(p => p.productId === productId ? { ...p, quantity: p.quantity + 1 } : p);
      return [...prev, { productId, productName, quantity: 1 }];
    });
  };
  const updateQty = (productId: string, qty: number) => {
    if (qty <= 0) setSelectedProducts(prev => prev.filter(p => p.productId !== productId));
    else setSelectedProducts(prev => prev.map(p => p.productId === productId ? { ...p, quantity: qty } : p));
  };

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await onConfirm({ method: payMethod, amount }, selectedProducts.map(({ productId, quantity }) => ({ productId, quantity })));
    } finally { setSaving(false); }
  };

  const payButtons = [
    { id: 'pix' as const, label: 'PIX', icon: Smartphone },
    { id: 'card' as const, label: 'Cartão', icon: CreditCard },
    { id: 'cash' as const, label: 'Dinheiro', icon: Banknote },
  ];

  return (
    <div className="mt-4 space-y-4 border-t border-border pt-4">
      <p className="font-semibold flex items-center gap-2 text-sm">
        <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Registrar Pagamento
      </p>
      <div className="grid grid-cols-3 gap-2">
        {payButtons.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setPayMethod(id)}
            className={cn('flex flex-col items-center gap-1 p-2.5 rounded-xl border-2 transition-all text-xs font-medium',
              payMethod === id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40')}>
            <Icon className="h-4 w-4" />{label}
          </button>
        ))}
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Valor (R$)</Label>
        <Input type="number" step="0.01" min="0" value={amount}
          onChange={e => setAmount(parseFloat(e.target.value) || 0)} className="h-9" />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs flex items-center gap-1"><Package className="h-3 w-3" /> Produtos utilizados</Label>
        {selectedProducts.length > 0 && (
          <div className="space-y-1 mb-1">
            {selectedProducts.map(p => (
              <div key={p.productId} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-1.5 text-xs">
                <span>{p.productName}</span>
                <div className="flex items-center gap-2">
                  <button onClick={() => updateQty(p.productId, p.quantity - 1)} className="h-5 w-5 rounded border flex items-center justify-center">−</button>
                  <span className="w-4 text-center">{p.quantity}</span>
                  <button onClick={() => updateQty(p.productId, p.quantity + 1)} className="h-5 w-5 rounded border flex items-center justify-center">+</button>
                </div>
              </div>
            ))}
          </div>
        )}
        <div className="max-h-28 overflow-y-auto border border-border/50 rounded-lg p-1.5 bg-muted/10 space-y-0.5">
          {Array.isArray(products) && products.length > 0
            ? products.filter((p: any) => !selectedProducts.some(s => s.productId === p.id)).map((p: any) => (
              <button key={p.id} onClick={() => addProduct(p.id, p.name)}
                className="w-full flex items-center justify-between px-2 py-1 rounded hover:bg-muted/60 text-xs text-left">
                <span>{p.name}</span><span className="text-muted-foreground">est: {p.stockQuantity}</span>
              </button>
            ))
            : <p className="text-xs text-muted-foreground text-center py-2">Sem produtos</p>
          }
        </div>
      </div>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" className="flex-1" onClick={onClose}>Cancelar</Button>
        <Button size="sm" className="flex-1 bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={handleConfirm}>
          {saving ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <CheckCircle2 className="h-3 w-3 mr-1" />} Confirmar
        </Button>
      </div>
    </div>
  );
}

/* ─── Reschedule Dialog ─────────────────────────────── */
function RescheduleDialog({
  appointment, open, onClose, onRescheduled,
}: { appointment: any; open: boolean; onClose: () => void; onRescheduled: () => void }) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [date, setDate] = useState(format(parseISO(appointment.scheduledAt), 'yyyy-MM-dd'));
  const [time, setTime] = useState('');
  const [saving, setSaving] = useState(false);

  const serviceIds = (appointment.services ?? []).map((s: any) => s.serviceId).join(',');
  const profId = appointment.professionalId;
  type AvailabilityResp = { date: string; professionalId: string; totalDurationMinutes: number; slots: { time: string; available: boolean }[] };
  const { data: slotsData, isLoading: slotsLoading } = useQuery<AvailabilityResp>({
    queryKey: ['avail-reschedule', profId, date, serviceIds],
    queryFn: () => customFetch<AvailabilityResp>(`/api/availability?professionalId=${profId}&date=${date}&serviceIds=${serviceIds}`),
    enabled: !!(profId && date && serviceIds),
  });
  const slots = (slotsData?.slots ?? []).filter(s => s.available);
  const totalMins = slotsData?.totalDurationMinutes ?? 0;

  const handleReschedule = async () => {
    if (!time) { toast({ variant: 'destructive', title: 'Selecione um horário' }); return; }
    setSaving(true);
    try {
      const [h, m] = time.split(':').map(Number);
      const start = new Date(`${date}T00:00:00`);
      start.setHours(h, m, 0, 0);
      const end = new Date(start.getTime() + totalMins * 60000);
      await customFetch(`/api/appointments/${appointment.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduledAt: start.toISOString(), endsAt: end.toISOString() }),
      });
      toast({ title: 'Reagendado com sucesso' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
      onRescheduled();
      onClose();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro', description: err.message });
    } finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={v => !v && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Reagendar</DialogTitle>
          <DialogDescription>Escolha uma nova data e horário para este atendimento.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1">
            <Label>Nova data</Label>
            <Input type="date" value={date} min={format(new Date(), 'yyyy-MM-dd')}
              onChange={e => { setDate(e.target.value); setTime(''); }} />
          </div>
          <div className="space-y-1">
            <Label>Horário</Label>
            {slotsLoading
              ? <div className="flex items-center gap-2 text-sm text-muted-foreground py-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando...</div>
              : slots.length === 0
                ? <p className="text-sm text-muted-foreground py-2">Sem horários disponíveis nesta data.</p>
                : (
                  <div className="grid grid-cols-4 gap-2 max-h-36 overflow-y-auto">
                    {slots.map(slot => (
                      <button key={slot.time} onClick={() => setTime(slot.time)}
                        className={cn('py-1.5 text-xs font-semibold rounded-lg border-2 transition-all',
                          time === slot.time ? 'bg-primary border-primary text-primary-foreground' : 'border-border hover:border-primary')}>
                        {slot.time}
                      </button>
                    ))}
                  </div>
                )
            }
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={handleReschedule} disabled={saving || !time}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Reagendar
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
  const [showFinalize, setShowFinalize] = useState(false);
  const [showReschedule, setShowReschedule] = useState(false);
  const [liveAppt, setLiveAppt] = useState<any | null>(null);

  // Keep live copy so status updates reflect immediately without closing sheet
  useEffect(() => { setLiveAppt(appointment); }, [appointment]);
  // Reset sub-panels when appointment changes
  useEffect(() => { setShowFinalize(false); setShowReschedule(false); setCancelReason(''); }, [appointment?.id]);

  const appt = liveAppt;

  // Fetch client profile (for last visit, history count, private notes)
  const { data: clientProfile } = useQuery<any>({
    queryKey: ['client-profile-sheet', appt?.client?.id],
    queryFn: () => customFetch<any>(`/api/clients/${appt.client.id}/profile`),
    enabled: !!appt?.client?.id,
    staleTime: 60000,
  });

  const handleStatus = async (status: string) => {
    try {
      const updated = await customFetch<any>(`/api/appointments/${appt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      setLiveAppt(updated);
      toast({ title: STATUS_META[status]?.label ?? 'Status atualizado' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro', description: err.message });
    }
  };

  const handleCancel = async () => {
    try {
      await customFetch(`/api/appointments/${appt.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason }),
      });
      toast({ title: 'Agendamento cancelado' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
      setShowCancelDialog(false);
      onClose();
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro', description: err.message });
    }
  };

  const handleFinalize = async (
    payment: { method: string; amount: number },
    products: { productId: string; quantity: number }[],
  ) => {
    // Status already in_progress, so just record payment + products
    await customFetch(`/api/appointments/${appt.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    });
    await customFetch(`/api/appointments/${appt.id}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payment),
    });
    if (products.length > 0) {
      await customFetch(`/api/appointments/${appt.id}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products }),
      });
    }
    toast({ title: '✅ Atendimento concluído!' });
    queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
    setShowFinalize(false);
    onClose();
  };

  if (!appt) return null;
  const meta = STATUS_META[appt.status] ?? STATUS_META['pending'];
  const start = parseISO(appt.scheduledAt);
  const end = parseISO(appt.endsAt);
  const totalDuration = appt.services?.reduce((s: number, sv: any) => s + sv.durationMinutes, 0) ?? 0;
  const clientInitials = (appt.client?.name ?? 'A').split(' ').map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();
  const isFinished = ['completed', 'cancelled', 'no_show'].includes(appt.status);

  const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  return (
    <>
      <Sheet open={!!appointment} onOpenChange={v => !v && onClose()}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-0">
          {/* Status bar */}
          <div className={cn('h-1.5 w-full', {
            'bg-amber-500': appt.status === 'pending',
            'bg-blue-500': appt.status === 'confirmed',
            'bg-green-500': appt.status === 'arrived',
            'bg-violet-500': appt.status === 'in_progress',
            'bg-emerald-500': appt.status === 'completed',
            'bg-muted-foreground': appt.status === 'cancelled',
            'bg-destructive': appt.status === 'no_show',
          })} />

          <div className="p-5 space-y-5">
            <SheetHeader className="space-y-0 text-left">
              <Badge className={cn('self-start font-semibold text-xs mb-2', meta.color, meta.bg, 'border-0')}>
                {meta.label}
              </Badge>

              {/* Client hero */}
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xl shrink-0 overflow-hidden">
                  {appt.client?.avatarUrl
                    ? <img src={appt.client.avatarUrl} alt="" className="h-full w-full object-cover" />
                    : <span>{appt.client ? clientInitials : <User className="h-7 w-7" />}</span>
                  }
                </div>
                <div className="flex-1 min-w-0">
                  <SheetTitle className="text-xl leading-tight">
                    {appt.client?.name ?? appt.notes?.match(/Convidado: ([^|]+)/)?.[1]?.trim() ?? 'Cliente Avulso'}
                  </SheetTitle>
                  {appt.client?.phone && (
                    <a href={`tel:${appt.client.phone}`} className="flex items-center gap-1 text-sm text-muted-foreground mt-0.5 hover:text-foreground transition-colors">
                      <Phone className="h-3 w-3" /> {appt.client.phone}
                    </a>
                  )}
                  {appt.client?.whatsapp && (
                    <a href={`https://wa.me/55${appt.client.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"
                      className="flex items-center gap-1 text-sm text-green-500 hover:text-green-400 transition-colors mt-0.5">
                      <MessageCircle className="h-3 w-3" /> WhatsApp
                    </a>
                  )}
                  {clientProfile && (
                    <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <History className="h-3 w-3" />
                      {clientProfile.totalVisits ?? 0} visitas · ticket médio {fmt(clientProfile.averageTicket ?? 0)}
                    </p>
                  )}
                </div>
              </div>
            </SheetHeader>

            {/* Services */}
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground uppercase tracking-wide font-semibold">Serviços</p>
              {appt.services?.map((s: any) => (
                <div key={s.id} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2 text-sm">
                  <span className="font-medium">{s.serviceName}</span>
                  <div className="flex items-center gap-3 text-muted-foreground text-xs">
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{s.durationMinutes}min</span>
                    <span className="font-semibold text-foreground">{fmt(Number(s.priceAtTime))}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Details grid */}
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-0.5">Data</p>
                <p className="font-semibold">{format(start, "dd/MM/yyyy", { locale: ptBR })}</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-0.5">Horário</p>
                <p className="font-semibold">{format(start, 'HH:mm')} – {format(end, 'HH:mm')}</p>
                <p className="text-[10px] text-muted-foreground">{totalDuration}min</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-0.5">Profissional</p>
                <p className="font-semibold text-sm truncate">{appt.professional?.name}</p>
              </div>
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-0.5">Pagamento</p>
                <p className="font-semibold capitalize">{appt.paymentMethod?.replace('_', ' ') ?? '—'}</p>
              </div>
            </div>

            <div className="bg-primary/5 border border-primary/20 rounded-lg px-4 py-3 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Total</span>
              <span className="text-xl font-bold text-primary">{fmt(Number(appt.totalPrice))}</span>
            </div>

            {/* Observações */}
            {appt.notes && !appt.notes.startsWith('Convidado:') && (
              <div className="bg-muted/30 rounded-lg p-3">
                <p className="text-xs text-muted-foreground mb-1">Observações</p>
                <p className="text-sm whitespace-pre-wrap">{appt.notes}</p>
              </div>
            )}

            {/* Private notes */}
            {appt.client?.privateNotes && (
              <div className="bg-amber-500/5 border border-amber-500/20 rounded-lg p-3">
                <p className="text-xs text-amber-500 mb-1 flex items-center gap-1">
                  <Lock className="h-3 w-3" /> Notas privadas
                </p>
                <p className="text-sm whitespace-pre-wrap">{appt.client.privateNotes}</p>
              </div>
            )}

            {/* Last visit */}
            {clientProfile?.lastVisit && (
              <div className="bg-muted/20 rounded-lg p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground mb-0.5 flex items-center gap-1">
                  <History className="h-3 w-3" /> Último atendimento
                </p>
                <p>{format(parseISO(clientProfile.lastVisit.date), "dd/MM/yyyy", { locale: ptBR })} — {clientProfile.lastVisit.services?.join(', ')}</p>
              </div>
            )}

            {/* Payments recorded */}
            {appt.payments?.length > 0 && (
              <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-lg p-3">
                <p className="text-xs text-emerald-500 mb-1 flex items-center gap-1">
                  <CheckCircle2 className="h-3 w-3" /> Pagamento registrado
                </p>
                {appt.payments.map((p: any) => (
                  <p key={p.id} className="text-sm font-semibold">
                    {fmt(Number(p.amount))} · {p.method?.toUpperCase()}
                  </p>
                ))}
              </div>
            )}

            {/* ── Action buttons ── */}
            {!isFinished && (
              <div className="space-y-2 pt-1">
                {appt.status === 'pending' && (
                  <Button className="w-full" onClick={() => handleStatus('confirmed')}>
                    <CheckCircle2 className="mr-2 h-4 w-4" /> ✔ Confirmar
                  </Button>
                )}
                {(appt.status === 'pending' || appt.status === 'confirmed') && (
                  <Button className="w-full bg-green-600 hover:bg-green-700" onClick={() => handleStatus('arrived')}>
                    <UserCheck className="mr-2 h-4 w-4" /> 👤 Cliente chegou
                  </Button>
                )}
                {(appt.status === 'confirmed' || appt.status === 'arrived') && (
                  <Button className="w-full bg-violet-600 hover:bg-violet-700" onClick={() => handleStatus('in_progress')}>
                    <PlayCircle className="mr-2 h-4 w-4" /> ✂ Iniciar atendimento
                  </Button>
                )}
                {appt.status === 'in_progress' && !showFinalize && (
                  <Button className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => setShowFinalize(true)}>
                    <CheckCircle2 className="mr-2 h-4 w-4" /> ✅ Finalizar
                  </Button>
                )}
                {showFinalize && appt.status === 'in_progress' && (
                  <AgendaFinalizeModal
                    appointment={appt}
                    onClose={() => setShowFinalize(false)}
                    onConfirm={handleFinalize}
                  />
                )}
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setShowReschedule(true)}>
                    <RefreshCw className="mr-2 h-4 w-4" /> 🔄 Reagendar
                  </Button>
                  {!['in_progress', 'arrived'].includes(appt.status) && (
                    <Button variant="outline" className="text-muted-foreground" onClick={() => handleStatus('no_show')}>
                      <RotateCcw className="h-4 w-4 mr-1" /> Faltou
                    </Button>
                  )}
                  <Button variant="destructive" size="icon" onClick={() => setShowCancelDialog(true)}>
                    <XCircle className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </SheetContent>
      </Sheet>

      {/* Reschedule dialog */}
      {appointment && showReschedule && (
        <RescheduleDialog
          appointment={appt}
          open={showReschedule}
          onClose={() => setShowReschedule(false)}
          onRescheduled={() => {
            queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
            onClose();
          }}
        />
      )}

      {/* Cancel dialog */}
      <Dialog open={showCancelDialog} onOpenChange={setShowCancelDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancelar Agendamento</DialogTitle>
            <DialogDescription>Informe o motivo (opcional).</DialogDescription>
          </DialogHeader>
          <Textarea placeholder="Ex: Cliente remarcou, profissional indisponível..."
            value={cancelReason} onChange={e => setCancelReason(e.target.value)} className="resize-none h-20" />
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCancelDialog(false)}>Voltar</Button>
            <Button variant="destructive" onClick={handleCancel}>
              <XCircle className="mr-2 h-4 w-4" /> Cancelar Agendamento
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
