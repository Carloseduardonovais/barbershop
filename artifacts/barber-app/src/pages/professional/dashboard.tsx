import { useState, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { useListProducts } from '@workspace/api-client-react';
import { format, isToday, isTomorrow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, Clock, User, Scissors, CheckCircle2, Play, X,
  ChevronRight, Package, CreditCard, Banknote, Smartphone,
  AlertCircle, Calendar, UserCheck, Timer,
} from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

interface ApptService { serviceName: string; priceAtTime: string; durationMinutes: number; }
interface Appointment {
  id: string; clientId: string | null; professionalId: string;
  status: string; scheduledAt: string; endsAt: string;
  notes: string | null; paymentMethod: string | null;
  totalPrice: string; clientName?: string; clientPhone?: string;
  services: ApptService[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<string, { label: string; color: string; bar: string }> = {
  pending:     { label: 'Aguardando',   color: 'bg-amber-500/10 text-amber-400 border-amber-500/30',   bar: 'bg-amber-500' },
  confirmed:   { label: 'Confirmado',   color: 'bg-blue-500/10 text-blue-400 border-blue-500/30',     bar: 'bg-blue-500' },
  in_progress: { label: 'Em Atendimento', color: 'bg-violet-500/10 text-violet-400 border-violet-500/30', bar: 'bg-violet-500' },
  completed:   { label: 'Concluído',    color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30', bar: 'bg-emerald-500' },
  cancelled:   { label: 'Cancelado',    color: 'bg-red-500/10 text-red-400 border-red-500/30',        bar: 'bg-red-600' },
  no_show:     { label: 'Não Veio',     color: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/30',     bar: 'bg-zinc-600' },
};

function fmt(val: string | number) {
  return Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ─── Finalize Modal ───────────────────────────────────────────────────────────

function FinalizeModal({
  appt, onClose, onConfirm,
}: {
  appt: Appointment;
  onClose: () => void;
  onConfirm: (payment: { method: string; amount: number }, products: { productId: string; quantity: number }[]) => Promise<void>;
}) {
  const [payMethod, setPayMethod] = useState<'pix' | 'card' | 'cash'>('pix');
  const [amount, setAmount] = useState(parseFloat(appt.totalPrice));
  const [selectedProducts, setSelectedProducts] = useState<{ productId: string; productName: string; quantity: number }[]>([]);
  const [saving, setSaving] = useState(false);

  const { data: productsData } = useListProducts({ limit: 100, active: true });
  const products = productsData?.data ?? (productsData as any) ?? [];

  const addProduct = (productId: string, productName: string) => {
    setSelectedProducts((prev) => {
      const existing = prev.find((p) => p.productId === productId);
      if (existing) return prev.map((p) => p.productId === productId ? { ...p, quantity: p.quantity + 1 } : p);
      return [...prev, { productId, productName, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, qty: number) => {
    if (qty <= 0) setSelectedProducts((prev) => prev.filter((p) => p.productId !== productId));
    else setSelectedProducts((prev) => prev.map((p) => p.productId === productId ? { ...p, quantity: qty } : p));
  };

  const handleConfirm = async () => {
    setSaving(true);
    try {
      await onConfirm({ method: payMethod, amount }, selectedProducts.map(({ productId, quantity }) => ({ productId, quantity })));
    } finally {
      setSaving(false);
    }
  };

  const payButtons = [
    { id: 'pix' as const, label: 'PIX', icon: Smartphone },
    { id: 'card' as const, label: 'Cartão', icon: CreditCard },
    { id: 'cash' as const, label: 'Dinheiro', icon: Banknote },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <Card className="w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-2xl">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Finalizar Atendimento
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Summary */}
          <div className="bg-muted/40 rounded-lg p-3 text-sm space-y-1">
            <p className="font-semibold">{appt.clientName ?? 'Cliente Avulso'}</p>
            <p className="text-muted-foreground">
              {appt.services.map((s) => `${s.serviceName} (${s.durationMinutes}min)`).join(' + ')}
            </p>
            <p className="font-bold text-base mt-1">{fmt(appt.totalPrice)}</p>
          </div>

          {/* Payment method */}
          <div className="space-y-2">
            <Label>Forma de pagamento</Label>
            <div className="grid grid-cols-3 gap-2">
              {payButtons.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setPayMethod(id)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-sm font-medium ${
                    payMethod === id
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:border-primary/40'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <Label>Valor cobrado (R$)</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
            />
          </div>

          {/* Products used */}
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5" /> Produtos utilizados (opcional)</Label>

            {selectedProducts.length > 0 && (
              <div className="space-y-1.5 mb-2">
                {selectedProducts.map((p) => (
                  <div key={p.productId} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2">
                    <span className="text-sm">{p.productName}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQty(p.productId, p.quantity - 1)} className="h-6 w-6 rounded border border-border flex items-center justify-center text-muted-foreground hover:text-foreground">−</button>
                      <span className="text-sm font-medium w-4 text-center">{p.quantity}</span>
                      <button onClick={() => updateQty(p.productId, p.quantity + 1)} className="h-6 w-6 rounded border border-border flex items-center justify-center text-muted-foreground hover:text-foreground">+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="max-h-32 overflow-y-auto space-y-1 border border-border/50 rounded-lg p-2 bg-muted/10">
              {Array.isArray(products) && products.length > 0 ? (
                products
                  .filter((p: any) => !selectedProducts.some((s) => s.productId === p.id))
                  .map((p: any) => (
                    <button
                      key={p.id}
                      onClick={() => addProduct(p.id, p.name)}
                      className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-muted/60 text-sm text-left"
                    >
                      <span>{p.name}</span>
                      <span className="text-xs text-muted-foreground">Estoque: {p.stockQuantity}</span>
                    </button>
                  ))
              ) : (
                <p className="text-xs text-muted-foreground text-center py-2">Nenhum produto cadastrado</p>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={handleConfirm}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
              Confirmar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Appointment Card ─────────────────────────────────────────────────────────

function AppointmentCard({
  appt,
  onStatusChange,
  onFinalize,
}: {
  appt: Appointment;
  onStatusChange: (id: string, status: string) => Promise<void>;
  onFinalize: (appt: Appointment) => void;
}) {
  const [loading, setLoading] = useState(false);
  const cfg = STATUS_CONFIG[appt.status] ?? STATUS_CONFIG.pending;

  const act = async (status: string) => {
    setLoading(true);
    try { await onStatusChange(appt.id, status); } finally { setLoading(false); }
  };

  const start = parseISO(appt.scheduledAt);
  const end = parseISO(appt.endsAt);
  const duration = Math.round((end.getTime() - start.getTime()) / 60000);

  return (
    <Card className={`overflow-hidden transition-all ${appt.status === 'completed' || appt.status === 'cancelled' || appt.status === 'no_show' ? 'opacity-60' : ''}`}>
      <div className={`h-1 w-full ${cfg.bar}`} />
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {/* Time */}
          <div className="text-center shrink-0 min-w-[48px]">
            <p className="text-lg font-bold leading-tight">{format(start, 'HH:mm')}</p>
            <p className="text-[10px] text-muted-foreground">{duration}min</p>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <p className="font-semibold text-sm">
                {appt.clientName ?? (appt.notes?.match(/Convidado: ([^|]+)/))?.[1]?.trim() ?? 'Cliente Avulso'}
              </p>
              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 ${cfg.color}`}>{cfg.label}</Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              {appt.services.map((s) => s.serviceName).join(' · ')}
            </p>
            {appt.clientPhone && (
              <p className="text-xs text-muted-foreground mt-0.5">{appt.clientPhone}</p>
            )}
            <p className="text-sm font-semibold mt-1">{fmt(appt.totalPrice)}</p>
          </div>
        </div>

        {/* Action buttons */}
        {appt.status === 'pending' && (
          <div className="flex gap-2 mt-3">
            <Button size="sm" className="flex-1" onClick={() => act('confirmed')} disabled={loading}>
              {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 mr-1" />} Confirmar
            </Button>
            <Button size="sm" variant="outline" className="text-muted-foreground" onClick={() => act('no_show')} disabled={loading}>
              Faltou
            </Button>
          </div>
        )}
        {appt.status === 'confirmed' && (
          <Button size="sm" className="w-full mt-3 bg-violet-600 hover:bg-violet-700" onClick={() => act('in_progress')} disabled={loading}>
            {loading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Play className="h-3 w-3 mr-1" />} Iniciar Atendimento
          </Button>
        )}
        {appt.status === 'in_progress' && (
          <Button size="sm" className="w-full mt-3 bg-emerald-600 hover:bg-emerald-700" onClick={() => onFinalize(appt)}>
            <CheckCircle2 className="h-3 w-3 mr-1" /> Finalizar e Cobrar
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ProfessionalDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [finalizeAppt, setFinalizeAppt] = useState<Appointment | null>(null);

  const today = format(new Date(), 'yyyy-MM-dd');

  // Resolve professional record (professional.id ≠ user.id)
  const { data: profRecord } = useQuery<{ id: string }>({
    queryKey: ['my-professional-record', user?.id],
    queryFn: () => customFetch<{ id: string }>('/api/professionals/me'),
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });

  const profId = profRecord?.id;

  // Fetch today's appointments for this professional
  const { data: appointments, isLoading } = useQuery<any[]>({
    queryKey: ['professional-queue', profId, today],
    queryFn: () => customFetch<any[]>(`/api/appointments?professionalId=${profId}&from=${today}&to=${today}`),
    enabled: !!profId,
    refetchInterval: 30000, // refresh every 30s
  });

  // Waiting list
  const { data: waitingList } = useQuery<any[]>({
    queryKey: ['waiting-list'],
    queryFn: () => customFetch<any[]>('/api/waiting-list'),
    refetchInterval: 15000,
  });

  const sorted = useMemo(() => {
    if (!appointments) return [];
    return [...appointments].sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [appointments]);

  const active = sorted.filter((a) => !['completed', 'cancelled', 'no_show'].includes(a.status));
  const done = sorted.filter((a) => ['completed', 'cancelled', 'no_show'].includes(a.status));

  const nowInProgress = sorted.find((a) => a.status === 'in_progress');

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await customFetch(`/api/appointments/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      queryClient.invalidateQueries({ queryKey: ['professional-queue'] });
      toast({ title: 'Status atualizado' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    }
  };

  const handleFinalize = async (
    payment: { method: string; amount: number },
    products: { productId: string; quantity: number }[],
  ) => {
    if (!finalizeAppt) return;
    try {
      // 1. Mark as completed
      await customFetch(`/api/appointments/${finalizeAppt.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'completed' }),
      });
      // 2. Record payment
      await customFetch(`/api/appointments/${finalizeAppt.id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payment),
      });
      // 3. Record product consumption (if any)
      if (products.length > 0) {
        await customFetch(`/api/appointments/${finalizeAppt.id}/products`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ products }),
        });
      }
      queryClient.invalidateQueries({ queryKey: ['professional-queue'] });
      setFinalizeAppt(null);
      toast({ title: 'Atendimento finalizado!', description: `Pagamento de ${payment.method.toUpperCase()} registrado.` });
    } catch (e: any) {
      toast({ title: 'Erro ao finalizar', description: e.message, variant: 'destructive' });
      throw e;
    }
  };

  const stats = {
    total: sorted.length,
    done: done.filter((a) => a.status === 'completed').length,
    pending: active.filter((a) => a.status === 'pending').length,
    revenue: done.filter((a) => a.status === 'completed').reduce((s, a) => s + parseFloat(a.totalPrice ?? '0'), 0),
  };

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Minha Fila</h1>
        <p className="text-muted-foreground text-sm mt-0.5">
          {format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })}
        </p>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: 'Agendados', value: stats.total, icon: Calendar, color: 'text-foreground' },
          { label: 'Aguardando', value: stats.pending, icon: Timer, color: 'text-amber-400' },
          { label: 'Concluídos', value: stats.done, icon: CheckCircle2, color: 'text-emerald-500' },
          { label: 'Receita', value: fmt(stats.revenue), icon: Banknote, color: 'text-blue-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-3 text-center">
            <Icon className={`h-4 w-4 mx-auto mb-1 ${color}`} />
            <p className="text-base font-bold">{value}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
          </div>
        ))}
      </div>

      {/* Currently in progress highlight */}
      {nowInProgress && (
        <div className="bg-violet-500/10 border border-violet-500/30 rounded-xl p-3 flex items-center gap-3">
          <div className="h-8 w-8 rounded-full bg-violet-500/20 flex items-center justify-center shrink-0">
            <Scissors className="h-4 w-4 text-violet-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs text-violet-400 font-semibold uppercase tracking-wide">Em atendimento agora</p>
            <p className="font-semibold text-sm truncate">
              {nowInProgress.clientName ?? 'Cliente Avulso'} — {nowInProgress.services?.map((s: any) => s.serviceName).join(', ')}
            </p>
          </div>
          <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 shrink-0" onClick={() => setFinalizeAppt(nowInProgress)}>
            Finalizar
          </Button>
        </div>
      )}

      {/* Waiting list sneak */}
      {waitingList && waitingList.length > 0 && (
        <div className="bg-amber-500/5 border border-amber-500/20 rounded-xl p-3">
          <p className="text-xs text-amber-400 font-semibold uppercase tracking-wide mb-2 flex items-center gap-1.5">
            <UserCheck className="h-3.5 w-3.5" /> Fila de espera — {waitingList.length} pessoa{waitingList.length !== 1 ? 's' : ''}
          </p>
          <div className="space-y-1">
            {waitingList.slice(0, 3).map((w: any, i: number) => (
              <div key={w.id} className="flex items-center gap-2 text-sm">
                <span className="text-[10px] font-bold text-amber-500 w-4">#{i + 1}</span>
                <span className="flex-1 truncate">{w.name}</span>
                {w.serviceName && <span className="text-xs text-muted-foreground truncate">{w.serviceName}</span>}
                <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 ${
                  w.status === 'called' ? 'text-blue-400 border-blue-500/30' :
                  w.status === 'serving' ? 'text-violet-400 border-violet-500/30' :
                  'text-amber-400 border-amber-500/30'
                }`}>
                  {w.status === 'called' ? 'Chamado' : w.status === 'serving' ? 'Sendo atendido' : 'Esperando'}
                </Badge>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Appointments */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : sorted.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-dashed border-border">
          <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="font-semibold text-lg">Nenhum agendamento hoje</p>
          <p className="text-muted-foreground text-sm mt-1">Aproveite para descansar ou verificar amanhã.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {active.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Próximos ({active.length})
              </h2>
              <div className="space-y-3">
                {active.map((appt) => (
                  <AppointmentCard
                    key={appt.id}
                    appt={appt}
                    onStatusChange={handleStatusChange}
                    onFinalize={setFinalizeAppt}
                  />
                ))}
              </div>
            </section>
          )}

          {done.length > 0 && (
            <section>
              <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                Encerrados ({done.length})
              </h2>
              <div className="space-y-3">
                {done.map((appt) => (
                  <AppointmentCard
                    key={appt.id}
                    appt={appt}
                    onStatusChange={handleStatusChange}
                    onFinalize={setFinalizeAppt}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Finalize Modal */}
      {finalizeAppt && (
        <FinalizeModal
          appt={finalizeAppt}
          onClose={() => setFinalizeAppt(null)}
          onConfirm={handleFinalize}
        />
      )}
    </div>
  );
}
