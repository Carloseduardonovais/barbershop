import { useState } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  ArrowLeft, User, Phone, MessageCircle, Mail, Calendar,
  Scissors, TrendingUp, Clock, Star, AlertCircle,
  CheckCircle2, XCircle, Loader2, Edit3, Save, X,
  Lock, RotateCcw, ChevronRight, Banknote,
} from 'lucide-react';
import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ─── Types ───────────────────────────────────────────────────────────────────

interface ApptService { serviceName: string; priceAtTime: string; durationMinutes: number; }
interface Appointment {
  id: string; scheduledAt: string; endsAt: string; status: string;
  totalPrice: string; paymentMethod: string; notes?: string | null;
  services: ApptService[];
}
interface ClientProfile {
  id: string; userId: string; name: string; email: string; phone: string;
  whatsapp: string | null; avatarUrl: string | null; birthDate: string | null;
  notes: string | null; privateNotes: string | null; isActive: boolean;
  createdAt: string; totalVisits: number; lastVisitAt: string | null;
  totalSpent: number; averageTicket: number; returnFrequencyDays: number | null;
  nextAppointment: (Appointment & { services: { serviceName: string; durationMinutes: number }[] }) | null;
  appointmentHistory: Appointment[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const statusColors: Record<string, string> = {
  pending:     'bg-amber-500/10 text-amber-400 border-amber-500/20',
  confirmed:   'bg-blue-500/10 text-blue-400 border-blue-500/20',
  in_progress: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  completed:   'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  cancelled:   'bg-red-500/10 text-red-400 border-red-500/20',
  no_show:     'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
};
const statusLabels: Record<string, string> = {
  pending: 'Pendente', confirmed: 'Confirmado', in_progress: 'Em andamento',
  completed: 'Concluído', cancelled: 'Cancelado', no_show: 'Não compareceu',
};
const paymentLabels: Record<string, string> = { pix: 'PIX', card: 'Cartão', cash: 'Dinheiro' };

function fmt(val: number) {
  return val.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ─── Stat Card ───────────────────────────────────────────────────────────────

function StatCard({ icon: Icon, label, value, sub, color = 'text-primary' }: {
  icon: React.ElementType; label: string; value: string; sub?: string; color?: string;
}) {
  return (
    <div className="bg-card border border-border rounded-xl p-4 flex items-start gap-3">
      <div className={`h-9 w-9 rounded-lg flex items-center justify-center bg-primary/10 shrink-0`}>
        <Icon className={`h-4 w-4 ${color}`} />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">{label}</p>
        <p className="text-xl font-bold text-foreground mt-0.5 leading-tight">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Appointment Row ─────────────────────────────────────────────────────────

function AppointmentRow({ appt }: { appt: Appointment }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border border-border/60 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center gap-3 p-3 hover:bg-muted/40 transition-colors text-left"
      >
        <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
          <Scissors className="h-4 w-4 text-muted-foreground" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">
            {appt.services.map((s) => s.serviceName).join(', ') || 'Serviço'}
          </p>
          <p className="text-xs text-muted-foreground">
            {format(parseISO(appt.scheduledAt as string), "dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${statusColors[appt.status] ?? ''}`}>
            {statusLabels[appt.status] ?? appt.status}
          </span>
          <span className="text-sm font-semibold">{fmt(parseFloat(appt.totalPrice ?? '0'))}</span>
          <ChevronRight className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-90' : ''}`} />
        </div>
      </button>
      {open && (
        <div className="px-3 pb-3 pt-0 border-t border-border/40 bg-muted/20 space-y-1.5">
          {appt.services.map((s, i) => (
            <div key={i} className="flex justify-between text-sm py-1">
              <span className="text-muted-foreground">{s.serviceName} ({s.durationMinutes}min)</span>
              <span className="font-medium">{fmt(parseFloat(s.priceAtTime ?? '0'))}</span>
            </div>
          ))}
          <div className="flex justify-between text-xs text-muted-foreground pt-1 border-t border-border/40">
            <span>Pagamento: {paymentLabels[appt.paymentMethod] ?? appt.paymentMethod}</span>
            {appt.notes && <span className="truncate ml-2 max-w-[180px]">Obs: {appt.notes}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ClientProfile() {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [activeTab, setActiveTab] = useState<'info' | 'history'>('info');

  // Form state (populated when editing starts)
  const [form, setForm] = useState({
    name: '', phone: '', whatsapp: '', birthDate: '',
    notes: '', privateNotes: '', isActive: true,
  });

  const clientId = params.id;

  const { data: profile, isLoading, error } = useQuery<ClientProfile>({
    queryKey: ['client-profile', clientId],
    queryFn: () => customFetch<ClientProfile>(`/api/clients/${clientId}/profile`),
    enabled: !!clientId,
  });

  const updateMutation = useMutation({
    mutationFn: (body: typeof form) =>
      customFetch(`/api/clients/${clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['client-profile', clientId] });
      setEditing(false);
      toast({ title: 'Salvo!', description: 'Perfil do cliente atualizado.' });
    },
    onError: () => toast({ title: 'Erro', description: 'Não foi possível salvar.', variant: 'destructive' }),
  });

  const toggleActive = async () => {
    if (!profile) return;
    try {
      await customFetch(`/api/clients/${clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !profile.isActive }),
      });
      queryClient.invalidateQueries({ queryKey: ['client-profile', clientId] });
      toast({
        title: profile.isActive ? 'Cliente inativado' : 'Cliente ativado',
        description: profile.isActive
          ? 'O cliente foi marcado como inativo.'
          : 'O cliente foi reativado com sucesso.',
      });
    } catch {
      toast({ title: 'Erro', description: 'Não foi possível atualizar o status.', variant: 'destructive' });
    }
  };

  function startEditing() {
    if (!profile) return;
    setForm({
      name: profile.name,
      phone: profile.phone ?? '',
      whatsapp: profile.whatsapp ?? '',
      birthDate: profile.birthDate ?? '',
      notes: profile.notes ?? '',
      privateNotes: profile.privateNotes ?? '',
      isActive: profile.isActive,
    });
    setEditing(true);
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle className="h-12 w-12 text-destructive" />
        <p className="text-muted-foreground">Não foi possível carregar o perfil.</p>
        <Button variant="outline" onClick={() => navigate('/admin/clientes')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Voltar
        </Button>
      </div>
    );
  }

  const initials = profile.name?.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
      {/* Back */}
      <Button variant="ghost" size="sm" onClick={() => navigate('/admin/clientes')} className="-ml-2">
        <ArrowLeft className="h-4 w-4 mr-1" /> Clientes
      </Button>

      {/* Hero Card */}
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {/* Top accent bar */}
          <div className={`h-1.5 w-full ${profile.isActive ? 'bg-emerald-500' : 'bg-zinc-600'}`} />

          <div className="p-5 md:p-6">
            <div className="flex flex-col sm:flex-row items-start gap-4">
              {/* Avatar */}
              <div className="h-20 w-20 rounded-2xl bg-primary/10 border-2 border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                {profile.avatarUrl ? (
                  <img src={profile.avatarUrl} alt={profile.name} className="h-full w-full object-cover" />
                ) : (
                  <span className="text-2xl font-bold text-primary">{initials}</span>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-2xl font-bold text-foreground">{profile.name}</h1>
                  <Badge variant={profile.isActive ? 'default' : 'secondary'} className="text-xs">
                    {profile.isActive ? 'Ativo' : 'Inativo'}
                  </Badge>
                </div>
                <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {profile.email}</span>
                  {profile.phone && <span className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {profile.phone}</span>}
                  {profile.whatsapp && (
                    <span className="flex items-center gap-1.5">
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-500" /> {profile.whatsapp}
                      <span className="text-[10px] text-emerald-500 font-medium">WhatsApp</span>
                    </span>
                  )}
                  {profile.birthDate && (
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {format(parseISO(profile.birthDate), "dd 'de' MMMM", { locale: ptBR })}
                    </span>
                  )}
                  <span className="flex items-center gap-1.5 text-xs">
                    <Clock className="h-3 w-3" />
                    Cliente desde {format(parseISO(profile.createdAt), "MMM 'de' yyyy", { locale: ptBR })}
                  </span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 shrink-0 self-start">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={toggleActive}
                  className={profile.isActive ? 'text-destructive border-destructive/30 hover:bg-destructive/10' : 'text-emerald-500 border-emerald-500/30 hover:bg-emerald-500/10'}
                >
                  {profile.isActive ? <XCircle className="h-4 w-4 mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                  {profile.isActive ? 'Inativar' : 'Reativar'}
                </Button>
                <Button size="sm" onClick={startEditing} className="gap-1.5">
                  <Edit3 className="h-4 w-4" /> Editar
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CRM Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={Scissors}
          label="Visitas"
          value={String(profile.totalVisits)}
          sub={profile.lastVisitAt ? `Última: ${formatDistanceToNow(parseISO(profile.lastVisitAt), { locale: ptBR, addSuffix: true })}` : 'Sem visitas'}
        />
        <StatCard
          icon={Banknote}
          label="Total gasto"
          value={fmt(profile.totalSpent)}
          color="text-emerald-500"
        />
        <StatCard
          icon={TrendingUp}
          label="Ticket médio"
          value={fmt(profile.averageTicket)}
          color="text-blue-400"
        />
        <StatCard
          icon={RotateCcw}
          label="Frequência"
          value={profile.returnFrequencyDays ? `${profile.returnFrequencyDays}d` : '—'}
          sub={profile.returnFrequencyDays ? 'entre visitas' : 'dados insuficientes'}
          color="text-violet-400"
        />
      </div>

      {/* Next Appointment */}
      {profile.nextAppointment && (
        <Card className="border-blue-500/30 bg-blue-500/5">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="h-10 w-10 rounded-xl bg-blue-500/10 flex items-center justify-center shrink-0">
              <Calendar className="h-5 w-5 text-blue-400" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-blue-400 font-semibold uppercase tracking-wide mb-0.5">Próximo agendamento</p>
              <p className="font-semibold text-foreground">
                {format(parseISO(profile.nextAppointment.scheduledAt as string), "EEEE, dd 'de' MMMM 'às' HH:mm", { locale: ptBR })}
              </p>
              <p className="text-sm text-muted-foreground">
                {profile.nextAppointment.services.map((s) => s.serviceName).join(', ')}
              </p>
            </div>
            <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30 shrink-0">
              {statusLabels[profile.nextAppointment.status]}
            </Badge>
          </CardContent>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-border">
        {(['info', 'history'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {tab === 'info' ? 'Informações' : `Histórico (${profile.appointmentHistory.length})`}
          </button>
        ))}
      </div>

      {/* Tab: Informações */}
      {activeTab === 'info' && (
        <div className="space-y-4">
          {/* Public Notes */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-400" /> Preferências do cliente
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profile.notes ? (
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{profile.notes}</p>
              ) : (
                <p className="text-sm text-muted-foreground italic">Nenhuma observação registrada.</p>
              )}
            </CardContent>
          </Card>

          {/* Private Notes */}
          <Card className="border-amber-500/20">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2 text-amber-400">
                <Lock className="h-4 w-4" /> Observações privadas
                <Badge variant="outline" className="text-[10px] text-amber-500/70 border-amber-500/30 ml-auto font-normal">
                  Só você vê
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {profile.privateNotes ? (
                <p className="text-sm text-foreground leading-relaxed whitespace-pre-wrap">{profile.privateNotes}</p>
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  Nenhuma observação privada. Ex: "Prefere degradê baixo", "Barba na navalha".
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tab: Histórico */}
      {activeTab === 'history' && (
        <div className="space-y-2">
          {profile.appointmentHistory.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-dashed border-border">
              <Calendar className="h-10 w-10 text-muted-foreground mx-auto mb-3 opacity-40" />
              <p className="text-muted-foreground text-sm">Nenhum agendamento encontrado.</p>
            </div>
          ) : (
            profile.appointmentHistory.map((appt) => (
              <AppointmentRow key={appt.id} appt={appt} />
            ))
          )}
        </div>
      )}

      {/* ─── Edit Drawer ─── */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/80 backdrop-blur-sm p-4">
          <Card className="w-full max-w-lg max-h-[90dvh] overflow-y-auto shadow-2xl">
            <CardHeader className="pb-4 flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Editar cliente</CardTitle>
              <Button variant="ghost" size="icon" onClick={() => setEditing(false)}>
                <X className="h-4 w-4" />
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Nome completo</Label>
                  <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Telefone</Label>
                  <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} placeholder="(11) 99999-9999" />
                </div>
                <div className="space-y-1.5">
                  <Label className="flex items-center gap-1.5">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-500" /> WhatsApp
                  </Label>
                  <Input value={form.whatsapp} onChange={(e) => setForm((f) => ({ ...f, whatsapp: e.target.value }))} placeholder="(11) 99999-9999" />
                </div>
                <div className="space-y-1.5">
                  <Label>Data de nascimento</Label>
                  <Input type="date" value={form.birthDate} onChange={(e) => setForm((f) => ({ ...f, birthDate: e.target.value }))} />
                </div>
              </div>

              <Separator />

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5">
                  <Star className="h-3.5 w-3.5 text-amber-400" /> Preferências do cliente
                </Label>
                <Textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Ex: Prefere horários de manhã, gosta de revista enquanto espera..."
                  className="resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="flex items-center gap-1.5 text-amber-400">
                  <Lock className="h-3.5 w-3.5" /> Observações privadas
                  <span className="text-[10px] text-muted-foreground font-normal ml-1">(só você vê)</span>
                </Label>
                <Textarea
                  rows={3}
                  value={form.privateNotes}
                  onChange={(e) => setForm((f) => ({ ...f, privateNotes: e.target.value }))}
                  placeholder="Ex: Prefere degradê baixo. Barba na navalha. Usa pomada. Atendimento rápido."
                  className="resize-none border-amber-500/20 focus-visible:ring-amber-500/30"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-3">
                  <Label className="text-sm">Status</Label>
                  <button
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, isActive: !f.isActive }))}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      form.isActive ? 'bg-emerald-500' : 'bg-muted-foreground/30'
                    }`}
                  >
                    <span className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${form.isActive ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                  <span className="text-sm text-muted-foreground">{form.isActive ? 'Ativo' : 'Inativo'}</span>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button variant="outline" className="flex-1" onClick={() => setEditing(false)}>
                  Cancelar
                </Button>
                <Button
                  className="flex-1"
                  disabled={updateMutation.isPending}
                  onClick={() => updateMutation.mutate(form)}
                >
                  {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                  Salvar
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
