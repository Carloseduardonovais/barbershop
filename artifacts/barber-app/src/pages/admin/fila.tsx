import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customFetch, useListProfessionals, useListServices } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, UserPlus, Phone, Scissors, X,
  ChevronRight, Bell, CheckCircle2, Users, Clock,
  RefreshCw,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ─── Types ───────────────────────────────────────────────────────────────────

interface WaitingEntry {
  id: string; name: string; phone: string | null;
  notes: string | null; professionalId: string | null;
  professionalName: string | null; serviceId: string | null;
  serviceName: string | null; position: number; status: string;
  calledAt: string | null; servedAt: string | null; createdAt: string;
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  waiting: { label: 'Aguardando', color: 'bg-amber-500/10 text-amber-400 border-amber-500/30' },
  called:  { label: 'Chamado',    color: 'bg-blue-500/10 text-blue-400 border-blue-500/30' },
  serving: { label: 'Em atendimento', color: 'bg-violet-500/10 text-violet-400 border-violet-500/30' },
  served:  { label: 'Atendido',   color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' },
  cancelled: { label: 'Cancelado', color: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/30' },
};

function minutesWaiting(createdAt: string) {
  const diff = (Date.now() - new Date(createdAt).getTime()) / 60000;
  if (diff < 1) return '<1 min';
  return `${Math.round(diff)} min`;
}

// ─── Add to Queue Dialog ──────────────────────────────────────────────────────

function AddToQueueDialog({ onClose, onAdd }: { onClose: () => void; onAdd: (data: any) => Promise<void> }) {
  const [form, setForm] = useState({ name: '', phone: '', professionalId: '', serviceId: '', notes: '' });
  const [saving, setSaving] = useState(false);

  const { data: profsData } = useListProfessionals({ active: true });
  const profs = (profsData as any)?.data ?? profsData ?? [];
  const { data: servicesData } = useListServices({ active: true });
  const services = (servicesData as any)?.data ?? servicesData ?? [];

  const handleAdd = async () => {
    if (!form.name) return;
    setSaving(true);
    try {
      await onAdd({
        name: form.name,
        phone: form.phone || undefined,
        professionalId: form.professionalId || undefined,
        serviceId: form.serviceId || undefined,
        notes: form.notes || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-lg flex items-center gap-2">
            <UserPlus className="h-5 w-5 text-primary" /> Adicionar à Fila
          </CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Nome *</Label>
            <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Nome do cliente" autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Telefone</Label>
            <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="(11) 99999-9999" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Profissional</Label>
              <select
                value={form.professionalId}
                onChange={(e) => setForm((f) => ({ ...f, professionalId: e.target.value }))}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Qualquer</option>
                {(Array.isArray(profs) ? profs : []).map((p: any) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Serviço</Label>
              <select
                value={form.serviceId}
                onChange={(e) => setForm((f) => ({ ...f, serviceId: e.target.value }))}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Qualquer</option>
                {(Array.isArray(services) ? services : []).map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Observações</Label>
            <Input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Ex: cliente VIP, urgente..." />
          </div>
          <div className="flex gap-3 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
            <Button className="flex-1" disabled={!form.name || saving} onClick={handleAdd}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <UserPlus className="h-4 w-4 mr-2" />}
              Adicionar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Queue Card ───────────────────────────────────────────────────────────────

function QueueCard({ entry, onAction }: { entry: WaitingEntry; onAction: (id: string, action: string) => Promise<void> }) {
  const [loading, setLoading] = useState<string | null>(null);
  const cfg = STATUS_CFG[entry.status] ?? STATUS_CFG.waiting;

  const act = async (action: string) => {
    setLoading(action);
    try { await onAction(entry.id, action); } finally { setLoading(null); }
  };

  return (
    <Card className={`overflow-hidden transition-all ${entry.status === 'served' || entry.status === 'cancelled' ? 'opacity-55' : ''}`}>
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center font-bold text-primary text-sm shrink-0">
            #{entry.position}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="font-semibold">{entry.name}</p>
              <Badge variant="outline" className={`text-[10px] px-1.5 py-0 h-4 ${cfg.color}`}>{cfg.label}</Badge>
            </div>
            <div className="flex flex-wrap gap-3 mt-1 text-xs text-muted-foreground">
              {entry.phone && <span className="flex items-center gap-1"><Phone className="h-3 w-3" />{entry.phone}</span>}
              {entry.serviceName && <span className="flex items-center gap-1"><Scissors className="h-3 w-3" />{entry.serviceName}</span>}
              {entry.professionalName && <span className="flex items-center gap-1"><Scissors className="h-3 w-3" />{entry.professionalName}</span>}
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{minutesWaiting(entry.createdAt)} esperando</span>
            </div>
            {entry.notes && <p className="text-xs text-muted-foreground mt-1 italic">"{entry.notes}"</p>}
          </div>
        </div>

        {/* Actions */}
        {entry.status === 'waiting' && (
          <div className="flex gap-2 mt-3">
            <Button size="sm" className="flex-1" onClick={() => act('call')} disabled={!!loading}>
              {loading === 'call' ? <Loader2 className="h-3 w-3 animate-spin" /> : <Bell className="h-3 w-3 mr-1" />}
              Chamar
            </Button>
            <Button size="sm" variant="outline" className="text-destructive border-destructive/30 hover:bg-destructive/10" onClick={() => act('cancel')} disabled={!!loading}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        )}
        {entry.status === 'called' && (
          <div className="flex gap-2 mt-3">
            <Button size="sm" className="flex-1 bg-violet-600 hover:bg-violet-700" onClick={() => act('serve')} disabled={!!loading}>
              {loading === 'serve' ? <Loader2 className="h-3 w-3 animate-spin" /> : <ChevronRight className="h-3 w-3 mr-1" />}
              Iniciar
            </Button>
            <Button size="sm" variant="outline" className="text-destructive border-destructive/30" onClick={() => act('cancel')} disabled={!!loading}>
              <X className="h-3 w-3" />
            </Button>
          </div>
        )}
        {entry.status === 'serving' && (
          <Button size="sm" className="w-full mt-3 bg-emerald-600 hover:bg-emerald-700" onClick={() => act('done')} disabled={!!loading}>
            {loading === 'done' ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3 mr-1" />}
            Atendido
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminFila() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [showAll, setShowAll] = useState(false);

  // Always fetch all items — we filter client-side for display
  const { data: queue, isLoading } = useQuery<WaitingEntry[]>({
    queryKey: ['waiting-list'],
    queryFn: () => customFetch<WaitingEntry[]>('/api/waiting-list?all=true'),
    refetchInterval: 10000,
  });

  const active = (queue ?? []).filter((e) => ['waiting', 'called', 'serving'].includes(e.status));
  const finished = (queue ?? []).filter((e) => ['served', 'cancelled'].includes(e.status));

  const handleAction = async (id: string, action: string) => {
    try {
      await customFetch(`/api/waiting-list/${id}/${action}`, { method: 'PATCH' });
      queryClient.invalidateQueries({ queryKey: ['waiting-list'] });
      const labels: Record<string, string> = { call: 'Cliente chamado', serve: 'Atendimento iniciado', done: 'Marcado como atendido', cancel: 'Removido da fila' };
      toast({ title: labels[action] ?? 'Atualizado' });
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    }
  };

  const handleAdd = async (data: any) => {
    await customFetch('/api/waiting-list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    queryClient.invalidateQueries({ queryKey: ['waiting-list'] });
    toast({ title: 'Adicionado à fila!' });
  };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold">Fila de Espera</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {active.length} pessoa{active.length !== 1 ? 's' : ''} aguardando
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ['waiting-list'] })}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button size="sm" onClick={() => setShowAdd(true)} className="gap-1.5">
            <UserPlus className="h-4 w-4" /> Adicionar
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Aguardando', value: active.filter((e) => e.status === 'waiting').length, color: 'text-amber-400' },
          { label: 'Em atendimento', value: active.filter((e) => e.status === 'serving').length, color: 'text-violet-400' },
          { label: 'Atendidos hoje', value: finished.filter((e) => e.status === 'served').length, color: 'text-emerald-500' },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-3 text-center">
            <p className={`text-2xl font-bold ${color}`}>{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Queue */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : active.length === 0 && !showAll ? (
        <div className="text-center py-16 bg-card rounded-xl border border-dashed border-border">
          <Users className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-40" />
          <p className="font-semibold text-lg">Fila vazia</p>
          <p className="text-muted-foreground text-sm mt-1">Clique em "Adicionar" para incluir um walk-in na fila.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {active.map((entry) => (
            <QueueCard key={entry.id} entry={entry} onAction={handleAction} />
          ))}

          {/* Finished section */}
          {(showAll || finished.length > 0) && (
            <>
              <button
                onClick={() => setShowAll(!showAll)}
                className="w-full text-xs text-muted-foreground flex items-center justify-center gap-1.5 py-2 hover:text-foreground"
              >
                <ChevronRight className={`h-3.5 w-3.5 transition-transform ${showAll ? 'rotate-90' : ''}`} />
                {showAll ? 'Ocultar encerrados' : `Ver encerrados (${finished.length})`}
              </button>
              {showAll && finished.map((entry) => (
                <QueueCard key={entry.id} entry={entry} onAction={handleAction} />
              ))}
            </>
          )}
        </div>
      )}

      {showAdd && <AddToQueueDialog onClose={() => setShowAdd(false)} onAdd={handleAdd} />}
    </div>
  );
}
