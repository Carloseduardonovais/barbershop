import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { format, subDays, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Cell, PieChart, Pie, Legend,
} from 'recharts';
import { Loader2, TrendingUp, Users, Scissors, Clock, DollarSign, BarChart2 } from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────
interface ReportData {
  summary: {
    totalRevenue: number;
    totalAppointments: number;
    averageTicket: number;
    newClients: number;
    returningClients: number;
  };
  revenueByDay: { date: string; revenue: number; appointments: number }[];
  topServices: { name: string; count: number; revenue: number }[];
  professionalStats: { id: string; name: string; appointments: number; revenue: number; averageTicket: number }[];
  peakHours: { hour: number; label: string; count: number }[];
  paymentMethods: { method: string; count: number; amount: number }[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const tooltipStyle = {
  contentStyle: { backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' },
  itemStyle: { color: 'hsl(var(--foreground))' },
};

const PAYMENT_LABELS: Record<string, string> = { pix: 'PIX', card: 'Cartão', cash: 'Dinheiro' };
const PAYMENT_COLORS: Record<string, string> = {
  pix: 'hsl(var(--primary))', card: '#6366f1', cash: '#10b981',
};

const PERIODS = [
  { label: '7 dias', days: 7 },
  { label: '30 dias', days: 30 },
  { label: '90 dias', days: 90 },
];

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ title, value, sub, icon: Icon, accent = false }: {
  title: string; value: string; sub?: string; icon: any; accent?: boolean;
}) {
  return (
    <Card className={accent ? 'border-primary/30 bg-primary/5' : ''}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <Icon className={cn('h-4 w-4', accent ? 'text-primary' : 'text-muted-foreground')} />
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold">{value}</p>
        {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
      </CardContent>
    </Card>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function AdminRelatorios() {
  const [periodDays, setPeriodDays] = useState(30);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [useCustom, setUseCustom] = useState(false);

  const { from, to } = useMemo(() => {
    if (useCustom && customFrom && customTo) {
      return { from: customFrom, to: customTo };
    }
    const toDate = new Date();
    const fromDate = subDays(toDate, periodDays - 1);
    return {
      from: format(fromDate, 'yyyy-MM-dd'),
      to: format(toDate, 'yyyy-MM-dd'),
    };
  }, [periodDays, useCustom, customFrom, customTo]);

  const { data, isLoading } = useQuery<ReportData>({
    queryKey: ['reports', from, to],
    queryFn: () => customFetch<ReportData>(`/api/reports?from=${from}&to=${to}`),
    staleTime: 5 * 60 * 1000,
  });

  const revenueData = useMemo(() => {
    if (!data?.revenueByDay) return [];
    // If range > 30 days, aggregate by week
    if (data.revenueByDay.length > 35) {
      const weekly: Record<string, { date: string; revenue: number; appointments: number }> = {};
      for (const d of data.revenueByDay) {
        const week = `Sem ${Math.ceil(parseISO(d.date).getDate() / 7)}/${format(parseISO(d.date), 'MM')}`;
        if (!weekly[week]) weekly[week] = { date: week, revenue: 0, appointments: 0 };
        weekly[week].revenue += d.revenue;
        weekly[week].appointments += d.appointments;
      }
      return Object.values(weekly);
    }
    return data.revenueByDay.map(d => ({ ...d, date: format(parseISO(d.date), 'dd/MM') }));
  }, [data]);

  const payData = useMemo(() =>
    (data?.paymentMethods ?? []).map(p => ({
      name: PAYMENT_LABELS[p.method] ?? p.method,
      value: p.amount,
      count: p.count,
      color: PAYMENT_COLORS[p.method] ?? '#888',
    })),
    [data],
  );

  const peakMax = Math.max(...(data?.peakHours ?? []).map(h => h.count), 1);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold">Relatórios</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            {format(parseISO(from), "dd 'de' MMMM", { locale: ptBR })} –{' '}
            {format(parseISO(to), "dd 'de' MMMM 'de' yyyy", { locale: ptBR })}
          </p>
        </div>

        {/* Period selector */}
        <div className="flex flex-wrap items-center gap-2">
          {PERIODS.map(p => (
            <Button
              key={p.days}
              size="sm"
              variant={!useCustom && periodDays === p.days ? 'default' : 'outline'}
              onClick={() => { setPeriodDays(p.days); setUseCustom(false); }}
            >
              {p.label}
            </Button>
          ))}
          <div className="flex items-center gap-2">
            <Input type="date" className="h-9 w-36 text-xs" value={customFrom}
              onChange={e => { setCustomFrom(e.target.value); setUseCustom(true); }} />
            <span className="text-muted-foreground text-xs">até</span>
            <Input type="date" className="h-9 w-36 text-xs" value={customTo}
              onChange={e => { setCustomTo(e.target.value); setUseCustom(true); }} />
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard title="Faturamento" value={fmt(data?.summary.totalRevenue ?? 0)} icon={DollarSign} accent />
            <StatCard title="Atendimentos" value={String(data?.summary.totalAppointments ?? 0)} sub="concluídos no período" icon={Scissors} />
            <StatCard title="Ticket médio" value={fmt(data?.summary.averageTicket ?? 0)} icon={TrendingUp} />
            <StatCard title="Clientes novos" value={String(data?.summary.newClients ?? 0)} icon={Users} />
            <StatCard title="Clientes recorrentes" value={String(data?.summary.returningClients ?? 0)} icon={Users} />
          </div>

          {/* Revenue chart + Peak hours */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart2 className="h-4 w-4 text-primary" /> Faturamento por {periodDays > 35 ? 'semana' : 'dia'}
                </CardTitle>
              </CardHeader>
              <CardContent className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                    <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false}
                      tickFormatter={v => v === 0 ? '0' : `R$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip {...tooltipStyle} formatter={(v: any) => [fmt(v), 'Faturamento']} />
                    <Line type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" strokeWidth={2.5}
                      dot={false} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            {/* Peak hours */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary" /> Horários de pico
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {(data?.peakHours ?? []).filter(h => h.count > 0 || h.hour >= 8).slice(0, 10).map(h => (
                    <div key={h.hour} className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground w-8 shrink-0">{h.label}</span>
                      <div className="flex-1 h-5 bg-muted rounded overflow-hidden">
                        <div
                          className="h-full bg-primary/70 rounded transition-all"
                          style={{ width: `${(h.count / peakMax) * 100}%` }}
                        />
                      </div>
                      <span className="text-xs font-semibold w-6 text-right">{h.count}</span>
                    </div>
                  ))}
                  {(data?.peakHours ?? []).every(h => h.count === 0) && (
                    <p className="text-sm text-muted-foreground text-center py-4">Sem dados no período</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Top services + Payment methods */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Serviços mais realizados</CardTitle>
              </CardHeader>
              <CardContent className="h-72">
                {(data?.topServices ?? []).length === 0 ? (
                  <p className="text-muted-foreground text-sm text-center py-10">Sem dados no período</p>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data?.topServices ?? []} layout="vertical" margin={{ top: 0, right: 60, bottom: 0, left: 10 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                      <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false} width={110} />
                      <Tooltip {...tooltipStyle}
                        formatter={(v: any, name: string) => [name === 'revenue' ? fmt(v) : v, name === 'revenue' ? 'Receita' : 'Qtd']} />
                      <Bar dataKey="count" name="count" radius={[0, 4, 4, 0]} fill="hsl(var(--primary))" />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Formas de pagamento</CardTitle>
              </CardHeader>
              <CardContent className="h-72 flex flex-col items-center justify-center">
                {payData.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Sem dados no período</p>
                ) : (
                  <>
                    <ResponsiveContainer width="100%" height="75%">
                      <PieChart>
                        <Pie data={payData} dataKey="value" nameKey="name" cx="50%" cy="50%"
                          outerRadius={90} innerRadius={50} paddingAngle={3}
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                          labelLine={false}>
                          {payData.map((entry, i) => (
                            <Cell key={i} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip {...tooltipStyle} formatter={(v: any) => [fmt(v), 'Valor']} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="flex gap-4 mt-2">
                      {payData.map(p => (
                        <div key={p.name} className="flex items-center gap-1.5 text-xs">
                          <div className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                          <span className="text-muted-foreground">{p.name}</span>
                          <span className="font-semibold">{p.count}x</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Professional performance */}
          <Card>
            <CardHeader>
              <CardTitle>Performance por profissional</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-y border-border">
                    <tr>
                      <th className="px-4 py-3">Profissional</th>
                      <th className="px-4 py-3 text-center">Atendimentos</th>
                      <th className="px-4 py-3 text-right">Faturamento</th>
                      <th className="px-4 py-3 text-right">Ticket médio</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.professionalStats ?? []).map((p, i, arr) => (
                      <tr key={p.id} className={i < arr.length - 1 ? 'border-b border-border' : ''}>
                        <td className="px-4 py-3 font-medium">{p.name}</td>
                        <td className="px-4 py-3 text-center">{p.appointments}</td>
                        <td className="px-4 py-3 text-right text-primary font-semibold">{fmt(p.revenue)}</td>
                        <td className="px-4 py-3 text-right text-muted-foreground">{fmt(p.averageTicket)}</td>
                      </tr>
                    ))}
                    {(data?.professionalStats ?? []).length === 0 && (
                      <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Nenhum dado no período</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
