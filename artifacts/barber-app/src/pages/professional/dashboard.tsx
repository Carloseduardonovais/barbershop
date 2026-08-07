import { useState, useMemo, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { format, parseISO, differenceInMinutes, isPast } from 'date-fns';
import { cn } from '@/lib/utils';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, CheckCircle2, Play, X, Package, CreditCard, Banknote,
  Smartphone, Calendar, UserCheck, Timer, Scissors, Clock, AlertTriangle,
  Users, ChevronDown, ChevronUp, Phone,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ApptService { serviceName: string; priceAtTime: string; durationMinutes: number; }
interface Appointment {
  id: string; clientId: string | null; professionalId: string;
  status: string; scheduledAt: string; endsAt: string;
  notes: string | null; paymentMethod: string | null;
  totalPrice: string;
  client?: { name: string; phone: string; avatarUrl?: string | null } | null;
  services: ApptService[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmt(val: string | number) {
  return Number(val).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function clientName(appt: Appointment) {
  if (appt.client?.name) return appt.client.name;
  const m = appt.notes?.match(/Convidado: ([^|]+)/);
  return m ? m[1].trim() : 'Cliente Avulso';
}

function clientPhone(appt: Appointment): string | null {
  if (appt.client?.phone) return appt.client.phone;
  const m = appt.notes?.match(/Tel: ([^|]+)/);
  return m ? m[1].trim() : null;
}

function elapsedLabel(start: string): string {
  const mins = differenceInMinutes(new Date(), parseISO(start));
  if (mins < 60) return `${mins}min em atend.`;
  return `${Math.floor(mins / 60)}h${mins % 60 ? String(mins % 60).padStart(2, '0') : ''}`;
}

function delayLabel(scheduledAt: string): string {
  const mins = differenceInMinutes(new Date(), parseISO(scheduledAt));
  if (mins < 1) return '';
  if (mins < 60) return `${mins}min atraso`;
  return `${Math.floor(mins / 60)}h atraso`;
}

const STATUS_BAR: Record<string, string> = {
  pending:     'bg-amber-500',
  confirmed:   'bg-blue-500',
  arrived:     'bg-green-500',
  in_progress: 'bg-violet-500',
  completed:   'bg-emerald-400',
  cancelled:   'bg-red-500',
  no_show:     'bg-zinc-500',
};
const STATUS_LABEL: Record<string, string> = {
  pending: 'Aguardando', confirmed: 'Confirmado', arrived: 'Chegou',
  in_progress: 'Em Atendimento', completed: 'Concluído',
  cancelled: 'Cancelado', no_show: 'Não Veio',
};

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

  const { data: products = [] } = useQuery<{ id: string; name: string; unit: string; salePrice: number | null; availableQuantity: number; type?: string }[]>({ queryKey: ['products-completion'], queryFn: () => customFetch('/api/inventory?active=true&forSale=true') });

  const addProduct = (productId: string, productName: string) => {
    setSelectedProducts(prev => {
      const existing = prev.find(p => p.productId === productId);
      if (existing) return prev.map(p => p.productId === productId ? { ...p, quantity: p.quantity + 1 } : p);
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
      <Card className="w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-2xl border">
        <div className="flex items-center justify-between p-4 pb-3 border-b">
          <p className="font-bold text-lg flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Finalizar Atendimento
          </p>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
        </div>
        <div className="p-4 space-y-5">
          {/* Summary */}
          <div className="bg-muted/40 rounded-xl p-3 text-sm space-y-1">
            <p className="font-semibold text-base">{clientName(appt)}</p>
            <p className="text-muted-foreground">
              {appt.services.map(s => `${s.serviceName} (${s.durationMinutes}min)`).join(' + ')}
            </p>
            <p className="font-bold text-base mt-1">{fmt(appt.totalPrice)}</p>
          </div>

          {/* Payment */}
          <div className="space-y-2">
            <Label>Forma de pagamento</Label>
            <div className="grid grid-cols-3 gap-2">
              {payButtons.map(({ id, label, icon: Icon }) => (
                <button key={id} onClick={() => setPayMethod(id)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all text-sm font-medium ${
                    payMethod === id ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:border-primary/40'
                  }`}>
                  <Icon className="h-5 w-5" />{label}
                </button>
              ))}
            </div>
          </div>

          {/* Amount */}
          <div className="space-y-1.5">
            <Label>Valor cobrado (R$)</Label>
            <Input type="number" step="0.01" min="0" value={amount}
              onChange={e => setAmount(parseFloat(e.target.value) || 0)} />
          </div>

          {/* Products */}
          <div className="space-y-2">
            <Label className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5" /> Produtos utilizados (opcional)</Label>
            {selectedProducts.length > 0 && (
              <div className="space-y-1.5 mb-2">
                {selectedProducts.map(p => (
                  <div key={p.productId} className="flex items-center justify-between bg-muted/30 rounded-lg px-3 py-2">
                    <span className="text-sm">{p.productName}</span>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQty(p.productId, p.quantity - 1)} className="h-6 w-6 rounded border flex items-center justify-center text-muted-foreground hover:text-foreground">−</button>
                      <span className="text-sm font-medium w-4 text-center">{p.quantity}</span>
                      <button onClick={() => updateQty(p.productId, p.quantity + 1)} className="h-6 w-6 rounded border flex items-center justify-center text-muted-foreground hover:text-foreground">+</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="max-h-32 overflow-y-auto space-y-1 border border-border/50 rounded-lg p-2 bg-muted/10">
              {Array.isArray(products) && products.length > 0
                ? products.filter((p: any) => !selectedProducts.some(s => s.productId === p.id)).map((p: any) => (
                  <button key={p.id} onClick={() => addProduct(p.id, p.name)}
                    className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-muted/60 text-sm text-left">
                    <span>{p.name}</span>
                    <span className="text-xs text-muted-foreground">Est: {p.stockQuantity}</span>
                  </button>
                ))
                : <p className="text-xs text-muted-foreground text-center py-2">Nenhum produto cadastrado</p>
              }
            </div>
          </div>

          <div className="flex gap-3 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1 bg-emerald-600 hover:bg-emerald-700" disabled={saving} onClick={handleConfirm}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
              Confirmar
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

// ─── Appointment Card ─────────────────────────────────────────────────────────
function ApptCard({
  appt, now, onStatus, onFinalize,
}: {
  appt: Appointment;
  now: Date;
  onStatus: (id: string, status: string) => Promise<void>;
  onFinalize: (appt: Appointment) => void;
}) {
  const [loading, setLoading] = useState(false);
  const start = parseISO(appt.scheduledAt);
  const totalDuration = appt.services.reduce((s, sv) => s + sv.durationMinutes, 0);
  const isLate = isPast(start) && !['in_progress', 'completed', 'cancelled', 'no_show'].includes(appt.status);
  const delay = isLate ? differenceInMinutes(now, start) : 0;

  const act = async (status: string) => {
    setLoading(true);
    try { await onStatus(appt.id, status); } finally { setLoading(false); }
  };

  const elapsed = appt.status === 'in_progress' ? differenceInMinutes(now, start) : 0;

  const barColor = STATUS_BAR[appt.status] ?? 'bg-muted';
  const isDim = ['completed', 'cancelled', 'no_show'].includes(appt.status);

  return (
    <Card className={cn('overflow-hidden transition-all', isDim && 'opacity-60')}>
      <div className={cn('h-1 w-full', barColor)} />
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          {/* Time + duration */}
          <div className="text-center shrink-0 min-w-[52px]">
            <p className="text-lg font-bold leading-tight">{format(start, 'HH:mm')}</p>
            <p className="text-[10px] text-muted-foreground">{totalDuration}min</p>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-0.5">
              <p className="font-semibold text-sm">{clientName(appt)}</p>
              <Badge variant="outline" className={cn('text-[10px] px-1.5 py-0 h-4', {
                'text-amber-400 border-amber-500/30': appt.status === 'pending',
                'text-blue-400 border-blue-500/30': appt.status === 'confirmed',
                'text-green-400 border-green-500/30': appt.status === 'arrived',
                'text-violet-400 border-violet-500/30': appt.status === 'in_progress',
                'text-emerald-500 border-emerald-500/30': appt.status === 'completed',
                'text-red-400 border-red-500/30': appt.status === 'cancelled',
                'text-zinc-400 border-zinc-500/30': appt.status === 'no_show',
              })}>
                {STATUS_LABEL[appt.status] ?? appt.status}
              </Badge>
              {delay > 0 && (
                <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-red-400 border-red-500/30">
                  <AlertTriangle className="h-2.5 w-2.5 mr-0.5" />
                  {delay < 60 ? `${delay}min` : `${Math.floor(delay/60)}h`} atraso
                </Badge>
              )}
              {appt.status === 'in_progress' && elapsed > 0 && (
                <span className="text-[10px] text-violet-400 font-medium">{elapsedLabel(appt.scheduledAt)}</span>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{appt.services.map(s => s.serviceName).join(' · ')}</p>
            {clientPhone(appt) && <p className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1"><Phone className="h-3 w-3" />{clientPhone(appt)}</p>}
            <p className="text-sm font-semibold mt-1">{fmt(appt.totalPrice)}</p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="mt-3 space-y-2">
          {appt.status === 'pending' && (
            <div className="flex gap-2">
              <Button size="sm" className="flex-1" onClick={() => act('confirmed')} disabled={loading}>
                {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 mr-1" />} Confirmar
              </Button>
              <Button size="sm" variant="outline" className="text-muted-foreground text-xs px-2" onClick={() => act('no_show')} disabled={loading}>
                Faltou
              </Button>
            </div>
          )}
          {appt.status === 'confirmed' && (
            <div className="flex gap-2">
              <Button size="sm" className="flex-1 bg-green-600 hover:bg-green-700" onClick={() => act('arrived')} disabled={loading}>
                {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <UserCheck className="h-3 w-3 mr-1" />} Cliente Chegou
              </Button>
              <Button size="sm" variant="outline" className="text-xs px-2" onClick={() => act('in_progress')} disabled={loading}>
                <Play className="h-3 w-3" />
              </Button>
            </div>
          )}
          {appt.status === 'arrived' && (
            <Button size="sm" className="w-full bg-violet-600 hover:bg-violet-700" onClick={() => act('in_progress')} disabled={loading}>
              {loading ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : <Play className="h-3 w-3 mr-1" />} Iniciar Atendimento
            </Button>
          )}
          {appt.status === 'in_progress' && (
            <Button size="sm" className="w-full bg-emerald-600 hover:bg-emerald-700" onClick={() => onFinalize(appt)}>
              <CheckCircle2 className="h-3 w-3 mr-1" /> Finalizar e Cobrar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Walk-in Queue Card ───────────────────────────────────────────────────────
function WaitingCard({ entry }: { entry: any }) {
  const statusBadge = {
    waiting: { label: 'Esperando', cls: 'text-amber-400 border-amber-500/30' },
    called:  { label: 'Chamado',   cls: 'text-blue-400 border-blue-500/30'  },
    serving: { label: 'Servindo',  cls: 'text-violet-400 border-violet-500/30' },
  }[entry.status as string] ?? { label: entry.status, cls: '' };

  return (
    <div className="flex items-center gap-3 bg-card border rounded-xl px-4 py-3">
      <div className="h-8 w-8 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold text-sm shrink-0">
        #{entry.position ?? '?'}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-semibold text-sm truncate">{entry.name}</p>
        {entry.serviceName && <p className="text-xs text-muted-foreground">{entry.serviceName}</p>}
      </div>
      <Badge variant="outline" className={cn('text-[10px] px-1.5 h-5', statusBadge.cls)}>
        {statusBadge.label}
      </Badge>
    </div>
  );
}

// ─── Section Header ───────────────────────────────────────────────────────────
function Section({ title, count, color, children }: { title: string; count: number; color: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className={cn('text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-2', color)}>
        {title}
        <span className="bg-current/10 text-current rounded-full px-2 py-0.5 text-[10px]">{count}</span>
      </h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function ProfessionalHoje() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [finalizeAppt, setFinalizeAppt] = useState<Appointment | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [now, setNow] = useState(new Date());

  // Tick every 30s for timers
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  const today = format(new Date(), 'yyyy-MM-dd');

  // Resolve professional record (professional.id ≠ user.id)
  const { data: profRecord } = useQuery<{ id: string }>({
    queryKey: ['my-professional-record', user?.id],
    queryFn: () => customFetch<{ id: string }>('/api/professionals/me'),
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
  });
  const profId = profRecord?.id;

  const { data: appointments, isLoading } = useQuery<Appointment[]>({
    queryKey: ['professional-hoje', profId, today],
    queryFn: () => customFetch<Appointment[]>(`/api/appointments?professionalId=${profId}&from=${today}&to=${today}`),
    enabled: !!profId,
    refetchInterval: 20000,
  });

  const { data: waitingList } = useQuery<any[]>({
    queryKey: ['waiting-list'],
    queryFn: () => customFetch<any[]>('/api/waiting-list?all=false'),
    refetchInterval: 15000,
  });

  const sorted = useMemo(() => {
    if (!appointments) return [];
    return [...appointments].sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [appointments]);

  // Status groups
  const inProgress  = sorted.filter(a => a.status === 'in_progress');
  const arrived     = sorted.filter(a => a.status === 'arrived');
  const confirmed   = sorted.filter(a => a.status === 'confirmed');
  const pending     = sorted.filter(a => a.status === 'pending');
  const done        = sorted.filter(a => ['completed', 'cancelled', 'no_show'].includes(a.status));
  const upcoming    = sorted.filter(a => !['completed', 'cancelled', 'no_show', 'in_progress', 'arrived'].includes(a.status));

  const activeWaiting = (waitingList ?? []).filter(w => ['waiting', 'called', 'serving'].includes(w.status));

  const stats = {
    total:   sorted.length,
    done:    done.filter(a => a.status === 'completed').length,
    waiting: upcoming.length + arrived.length + inProgress.length,
    revenue: done.filter(a => a.status === 'completed').reduce((s, a) => s + parseFloat(a.totalPrice ?? '0'), 0),
  };

  const handleStatusChange = async (id: string, status: string) => {
    await customFetch(`/api/appointments/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    queryClient.invalidateQueries({ queryKey: ['professional-hoje'] });
    toast({ title: STATUS_LABEL[status] ?? 'Status atualizado' });
  };

  const handleFinalize = async (
    payment: { method: string; amount: number },
    products: { productId: string; quantity: number }[],
  ) => {
    if (!finalizeAppt) return;
    await customFetch(`/api/appointments/${finalizeAppt.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    });
    await customFetch(`/api/appointments/${finalizeAppt.id}/payment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payment),
    });
    if (products.length > 0) {
      await customFetch(`/api/appointments/${finalizeAppt.id}/products`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ products }),
      });
    }
    queryClient.invalidateQueries({ queryKey: ['professional-hoje'] });
    setFinalizeAppt(null);
    toast({ title: '✅ Atendimento finalizado!', description: `Pagamento de R$ ${payment.amount.toFixed(2)} registrado.` });
  };

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-6 pb-24">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold">Hoje</h1>
        <p className="text-muted-foreground text-sm mt-0.5 capitalize">
          {format(new Date(), "EEEE, dd 'de' MMMM", { locale: ptBR })}
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-2">
        {[
          { label: 'Agendados',  value: stats.total,          icon: Calendar,    color: 'text-foreground' },
          { label: 'Na fila',   value: stats.waiting,         icon: Timer,       color: 'text-amber-400' },
          { label: 'Concluídos', value: stats.done,           icon: CheckCircle2, color: 'text-emerald-500' },
          { label: 'Receita',   value: fmt(stats.revenue),    icon: Banknote,    color: 'text-blue-400' },
        ].map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-3 text-center">
            <Icon className={cn('h-4 w-4 mx-auto mb-1', color)} />
            <p className="text-sm font-bold leading-tight">{value}</p>
            <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {isLoading && (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      )}

      {!isLoading && sorted.length === 0 && activeWaiting.length === 0 && (
        <div className="text-center py-16 bg-card rounded-xl border border-dashed border-border">
          <Scissors className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-30" />
          <p className="font-semibold text-lg">Nenhum atendimento hoje</p>
          <p className="text-muted-foreground text-sm mt-1">Aproveite para descansar!</p>
        </div>
      )}

      {/* EM ATENDIMENTO */}
      {inProgress.length > 0 && (
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-2 text-violet-400">
            <Scissors className="h-3.5 w-3.5" /> Em Atendimento
            <span className="ml-auto text-violet-400/60 text-[10px] normal-case font-normal">
              {elapsedLabel(inProgress[0].scheduledAt)}
            </span>
          </h2>
          <div className="space-y-3">
            {inProgress.map(appt => (
              <div key={appt.id} className="rounded-xl border-2 border-violet-500/40 bg-violet-500/5 overflow-hidden">
                <ApptCard appt={appt} now={now} onStatus={handleStatusChange} onFinalize={setFinalizeAppt} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* CHEGARAM */}
      {arrived.length > 0 && (
        <Section title="Chegaram" count={arrived.length} color="text-green-500">
          {arrived.map(appt => (
            <div key={appt.id} className="rounded-xl border-2 border-green-500/40 bg-green-500/5 overflow-hidden">
              <ApptCard appt={appt} now={now} onStatus={handleStatusChange} onFinalize={setFinalizeAppt} />
            </div>
          ))}
        </Section>
      )}

      {/* CONFIRMADOS */}
      {confirmed.length > 0 && (
        <Section title="Confirmados" count={confirmed.length} color="text-blue-400">
          {confirmed.map(appt => (
            <ApptCard key={appt.id} appt={appt} now={now} onStatus={handleStatusChange} onFinalize={setFinalizeAppt} />
          ))}
        </Section>
      )}

      {/* AGUARDANDO */}
      {pending.length > 0 && (
        <Section title="Aguardando confirmação" count={pending.length} color="text-amber-400">
          {pending.map(appt => (
            <ApptCard key={appt.id} appt={appt} now={now} onStatus={handleStatusChange} onFinalize={setFinalizeAppt} />
          ))}
        </Section>
      )}

      {/* FILA DE ESPERA */}
      {activeWaiting.length > 0 && (
        <section>
          <h2 className="text-xs font-bold uppercase tracking-wider mb-3 flex items-center gap-2 text-amber-500">
            <Users className="h-3.5 w-3.5" /> Fila Walk-in
            <span className="bg-amber-500/10 text-amber-400 rounded-full px-2 py-0.5 text-[10px]">{activeWaiting.length}</span>
          </h2>
          <div className="space-y-2">
            {activeWaiting.map((entry, i) => (
              <WaitingCard key={entry.id} entry={{ ...entry, position: i + 1 }} />
            ))}
          </div>
        </section>
      )}

      {/* CONCLUÍDOS */}
      {done.length > 0 && (
        <section>
          <button
            onClick={() => setShowDone(v => !v)}
            className="w-full flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3 hover:text-foreground transition-colors"
          >
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5" /> Encerrados ({done.length})
            </span>
            {showDone ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showDone && (
            <div className="space-y-3">
              {done.map(appt => (
                <ApptCard key={appt.id} appt={appt} now={now} onStatus={handleStatusChange} onFinalize={setFinalizeAppt} />
              ))}
            </div>
          )}
        </section>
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
