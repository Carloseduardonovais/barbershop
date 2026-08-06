import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import {
  Loader2, TrendingUp, TrendingDown, Wallet, Plus, X,
  LockOpen, Lock, Banknote, CreditCard, Smartphone,
  RefreshCw, Receipt, ChevronRight,
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// ─── Types ───────────────────────────────────────────────────────────────────

interface CashRegister {
  id: string; date: string; openedAt: string; closedAt: string | null;
  openedBy: string; openingBalance: number; closingBalance: number | null;
  notes: string | null; status: 'open' | 'closed';
}
interface Transaction {
  id: string; registerId: string; type: 'income' | 'expense';
  amount: string; description: string; paymentMethod: string | null;
  appointmentId: string | null; createdAt: string;
}
interface DayData {
  date: string;
  register: CashRegister | null;
  payments: { total: number; byMethod: Record<string, number>; count: number };
  transactions: Transaction[];
  summary?: { totalIncome: number; totalExpenses: number; netBalance: number };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(v: number) {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

const methodIcons: Record<string, React.ElementType> = {
  pix: Smartphone, card: CreditCard, cash: Banknote,
};
const methodLabels: Record<string, string> = {
  pix: 'PIX', card: 'Cartão', cash: 'Dinheiro',
};

// ─── Add Transaction Dialog ───────────────────────────────────────────────────

function AddTransactionDialog({
  registerId,
  onClose,
  onAdd,
}: { registerId: string; onClose: () => void; onAdd: (data: any) => Promise<void> }) {
  const [type, setType] = useState<'income' | 'expense'>('expense');
  const [form, setForm] = useState({ amount: '', description: '', paymentMethod: 'cash' });
  const [saving, setSaving] = useState(false);

  const handleAdd = async () => {
    if (!form.amount || !form.description) return;
    setSaving(true);
    try {
      await onAdd({ type, amount: parseFloat(form.amount), description: form.description, paymentMethod: type === 'income' ? form.paymentMethod : undefined });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-background/80 backdrop-blur-sm p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="pb-3 flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Nova Movimentação</CardTitle>
          <Button variant="ghost" size="icon" onClick={onClose}><X className="h-4 w-4" /></Button>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(['income', 'expense'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl border-2 text-sm font-medium transition-all ${
                  type === t
                    ? t === 'income' ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400' : 'border-red-500 bg-red-500/10 text-red-400'
                    : 'border-border text-muted-foreground hover:border-border/80'
                }`}
              >
                {t === 'income' ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                {t === 'income' ? 'Receita' : 'Despesa'}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <Label>Valor (R$)</Label>
            <Input
              type="number" step="0.01" min="0"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              placeholder="0,00"
              autoFocus
            />
          </div>
          <div className="space-y-1.5">
            <Label>Descrição</Label>
            <Input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              placeholder={type === 'income' ? 'Ex: Venda de produto' : 'Ex: Compra de shampoo'}
            />
          </div>
          {type === 'income' && (
            <div className="space-y-1.5">
              <Label>Forma de pagamento</Label>
              <select
                value={form.paymentMethod}
                onChange={(e) => setForm((f) => ({ ...f, paymentMethod: e.target.value }))}
                className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="cash">Dinheiro</option>
                <option value="pix">PIX</option>
                <option value="card">Cartão</option>
              </select>
            </div>
          )}
          <div className="flex gap-3 pt-1">
            <Button variant="outline" className="flex-1" onClick={onClose}>Cancelar</Button>
            <Button
              className="flex-1"
              disabled={!form.amount || !form.description || saving}
              onClick={handleAdd}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Adicionar
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AdminCaixa() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showAddTx, setShowAddTx] = useState(false);
  const [showClosing, setShowClosing] = useState(false);
  const [closingBalance, setClosingBalance] = useState('');
  const [openingBalance, setOpeningBalance] = useState('0');
  const [showOpenForm, setShowOpenForm] = useState(false);
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery<DayData>({
    queryKey: ['cash-register-today'],
    queryFn: () => customFetch<DayData>('/api/cash-register/today'),
    refetchInterval: 30000,
  });

  const register = data?.register;
  const payments = data?.payments ?? { total: 0, byMethod: {}, count: 0 };
  const transactions = data?.transactions ?? [];
  const summary = data?.summary ?? { totalIncome: payments.total, totalExpenses: 0, netBalance: payments.total };

  const expenses = transactions.filter((t) => t.type === 'expense');
  const manualIncomes = transactions.filter((t) => t.type === 'income');

  const handleOpen = async () => {
    setSaving(true);
    try {
      await customFetch('/api/cash-register/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ openingBalance: parseFloat(openingBalance) || 0 }),
      });
      queryClient.invalidateQueries({ queryKey: ['cash-register-today'] });
      toast({ title: 'Caixa aberto!', description: `Saldo inicial: ${fmt(parseFloat(openingBalance) || 0)}` });
      setShowOpenForm(false);
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleClose = async () => {
    if (!register) return;
    setSaving(true);
    try {
      await customFetch(`/api/cash-register/${register.id}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ closingBalance: parseFloat(closingBalance) || 0 }),
      });
      queryClient.invalidateQueries({ queryKey: ['cash-register-today'] });
      toast({ title: 'Caixa fechado!', description: `Saldo final: ${fmt(parseFloat(closingBalance) || 0)}` });
      setShowClosing(false);
    } catch (e: any) {
      toast({ title: 'Erro', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleAddTransaction = async (tx: any) => {
    if (!register) return;
    await customFetch(`/api/cash-register/${register.id}/transactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(tx),
    });
    queryClient.invalidateQueries({ queryKey: ['cash-register-today'] });
    toast({ title: 'Movimentação registrada' });
  };

  const handleDeleteTx = async (txId: string) => {
    await customFetch(`/api/cash-register/transactions/${txId}`, { method: 'DELETE' });
    queryClient.invalidateQueries({ queryKey: ['cash-register-today'] });
    toast({ title: 'Movimentação removida' });
  };

  const today = format(new Date(), "EEEE, dd 'de' MMMM 'de' yyyy", { locale: ptBR });

  if (isLoading) {
    return <div className="flex justify-center items-center min-h-[60vh]"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold">Caixa</h1>
          <p className="text-muted-foreground text-sm mt-0.5 capitalize">{today}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ['cash-register-today'] })}>
            <RefreshCw className="h-4 w-4" />
          </Button>
          {register?.status === 'open' && (
            <Button size="sm" onClick={() => setShowAddTx(true)} className="gap-1.5">
              <Plus className="h-4 w-4" /> Movimentação
            </Button>
          )}
        </div>
      </div>

      {/* Register status banner */}
      {!register ? (
        <Card className="border-dashed">
          <CardContent className="py-8 flex flex-col items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center">
              <Wallet className="h-7 w-7 text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-lg">Caixa não aberto</p>
              <p className="text-muted-foreground text-sm">Abra o caixa para registrar movimentações do dia.</p>
            </div>
            {showOpenForm ? (
              <div className="w-full max-w-xs space-y-3">
                <div className="space-y-1.5">
                  <Label>Troco / Saldo inicial (R$)</Label>
                  <Input type="number" step="0.01" min="0" value={openingBalance} onChange={(e) => setOpeningBalance(e.target.value)} placeholder="0,00" />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={() => setShowOpenForm(false)}>Cancelar</Button>
                  <Button className="flex-1" onClick={handleOpen} disabled={saving}>
                    {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <LockOpen className="h-4 w-4 mr-2" />}
                    Abrir
                  </Button>
                </div>
              </div>
            ) : (
              <Button onClick={() => setShowOpenForm(true)} className="gap-2">
                <LockOpen className="h-4 w-4" /> Abrir Caixa
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border ${
          register.status === 'open'
            ? 'bg-emerald-500/5 border-emerald-500/30'
            : 'bg-muted/50 border-border'
        }`}>
          {register.status === 'open'
            ? <LockOpen className="h-5 w-5 text-emerald-500 shrink-0" />
            : <Lock className="h-5 w-5 text-muted-foreground shrink-0" />}
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-sm">
              Caixa {register.status === 'open' ? 'aberto' : 'fechado'}
            </p>
            <p className="text-xs text-muted-foreground">
              Aberto às {format(parseISO(register.openedAt as string), 'HH:mm')}
              {register.status === 'open' ? ` · Saldo inicial: ${fmt(register.openingBalance)}` : ''}
              {register.closedAt ? ` · Fechado às ${format(parseISO(register.closedAt), 'HH:mm')}` : ''}
            </p>
          </div>
          {register.status === 'open' && !showClosing && (
            <Button size="sm" variant="outline" className="text-destructive border-destructive/30 shrink-0" onClick={() => setShowClosing(true)}>
              <Lock className="h-3.5 w-3.5 mr-1" /> Fechar
            </Button>
          )}
        </div>
      )}

      {/* Closing form */}
      {showClosing && register?.status === 'open' && (
        <Card className="border-amber-500/30 bg-amber-500/5">
          <CardContent className="pt-4 space-y-3">
            <p className="font-semibold text-sm text-amber-400">Fechar o caixa do dia</p>
            <div className="space-y-1.5">
              <Label>Saldo em caixa agora (R$)</Label>
              <Input type="number" step="0.01" min="0" value={closingBalance} onChange={(e) => setClosingBalance(e.target.value)} placeholder="0,00" autoFocus />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setShowClosing(false)}>Cancelar</Button>
              <Button className="flex-1 bg-amber-600 hover:bg-amber-700" onClick={handleClose} disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Lock className="h-4 w-4 mr-2" />}
                Confirmar fechamento
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingUp className="h-8 w-8 text-emerald-500 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Receitas</p>
              <p className="text-2xl font-bold text-emerald-400">{fmt(summary.totalIncome)}</p>
              <p className="text-xs text-muted-foreground">{payments.count} atendimento{payments.count !== 1 ? 's' : ''} + {manualIncomes.length} manual</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-red-500/20 bg-red-500/5">
          <CardContent className="p-4 flex items-center gap-3">
            <TrendingDown className="h-8 w-8 text-red-400 shrink-0" />
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Despesas</p>
              <p className="text-2xl font-bold text-red-400">{fmt(summary.totalExpenses)}</p>
              <p className="text-xs text-muted-foreground">{expenses.length} lançamento{expenses.length !== 1 ? 's' : ''}</p>
            </div>
          </CardContent>
        </Card>
        <Card className={`${summary.netBalance >= 0 ? 'border-blue-500/20 bg-blue-500/5' : 'border-red-500/20 bg-red-500/5'}`}>
          <CardContent className="p-4 flex items-center gap-3">
            <Wallet className={`h-8 w-8 shrink-0 ${summary.netBalance >= 0 ? 'text-blue-400' : 'text-red-400'}`} />
            <div>
              <p className="text-xs text-muted-foreground uppercase font-semibold tracking-wide">Saldo líquido</p>
              <p className={`text-2xl font-bold ${summary.netBalance >= 0 ? 'text-blue-400' : 'text-red-400'}`}>{fmt(summary.netBalance)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* By payment method */}
      {Object.keys(payments.byMethod).length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Receitas por forma de pagamento</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(payments.byMethod).map(([method, amount]) => {
                const Icon = methodIcons[method] ?? Banknote;
                const pct = payments.total > 0 ? (amount / payments.total) * 100 : 0;
                return (
                  <div key={method} className="flex items-center gap-3">
                    <Icon className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm w-20">{methodLabels[method] ?? method}</span>
                    <div className="flex-1 bg-muted rounded-full h-2">
                      <div className="bg-primary rounded-full h-2 transition-all" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="text-sm font-semibold w-24 text-right">{fmt(amount)}</span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Transactions list */}
      {transactions.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="h-4 w-4" /> Movimentações manuais
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y divide-border/50">
              {transactions.map((tx) => (
                <div key={tx.id} className="flex items-center gap-3 px-4 py-3">
                  <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                    tx.type === 'income' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-red-500/10 text-red-400'
                  }`}>
                    {tx.type === 'income' ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{tx.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {format(parseISO(tx.createdAt), 'HH:mm')}
                      {tx.paymentMethod && ` · ${methodLabels[tx.paymentMethod] ?? tx.paymentMethod}`}
                    </p>
                  </div>
                  <span className={`text-sm font-semibold ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {tx.type === 'income' ? '+' : '-'}{fmt(parseFloat(tx.amount))}
                  </span>
                  {register?.status === 'open' && (
                    <button onClick={() => handleDeleteTx(tx.id)} className="text-muted-foreground hover:text-destructive transition-colors ml-1">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {register && transactions.length === 0 && payments.count === 0 && (
        <div className="text-center py-8 text-muted-foreground text-sm">
          <Receipt className="h-8 w-8 mx-auto mb-2 opacity-40" />
          Nenhuma movimentação registrada hoje.
        </div>
      )}

      {/* Add transaction dialog */}
      {showAddTx && register && (
        <AddTransactionDialog
          registerId={register.id}
          onClose={() => setShowAddTx(false)}
          onAdd={handleAddTransaction}
        />
      )}
    </div>
  );
}
