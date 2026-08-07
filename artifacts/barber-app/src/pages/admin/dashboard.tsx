import { useQuery } from '@tanstack/react-query';
import { useGetDashboardStats, getGetDashboardStatsQueryKey, useGetAppointmentsByDay, getGetAppointmentsByDayQueryKey, useGetTopServices, getGetTopServicesQueryKey, useGetProfessionalStats, getGetProfessionalStatsQueryKey, customFetch } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Loader2, TrendingUp, Users, CalendarCheck, DollarSign, AlertTriangle, Cake, UserMinus, UserX, Package, TrendingDown } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Link } from 'wouter';

interface RetentionData {
  atRisk: { id: string; name: string; phone: string; daysSinceLastVisit: number; totalVisits: number }[];
  neverReturned: { id: string; name: string; phone: string; daysSinceLastVisit: number }[];
  birthdays: { id: string; name: string; phone: string; daysUntilBirthday: number; birthDate: string }[];
}

function RetentionAlerts({ data }: { data: RetentionData }) {
  const total = data.atRisk.length + data.neverReturned.length + data.birthdays.length;
  if (total === 0) return null;

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader className="flex flex-row items-center justify-between pb-3">
        <CardTitle className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <AlertTriangle className="h-4 w-4" /> Alertas de Retenção
        </CardTitle>
        <Badge variant="secondary" className="bg-amber-500/10 text-amber-600 border-amber-500/20">{total} alertas</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Birthdays */}
        {data.birthdays.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Cake className="h-3.5 w-3.5 text-pink-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Aniversariantes (próx. 7 dias)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.birthdays.slice(0, 5).map(c => (
                <Link key={c.id} href={`/admin/clientes/${c.id}`}>
                  <Badge variant="outline" className="cursor-pointer hover:bg-pink-500/10 border-pink-500/30 text-pink-600 gap-1">
                    🎂 {c.name}
                    {c.daysUntilBirthday === 0 ? ' — Hoje!' : c.daysUntilBirthday === 1 ? ' — Amanhã' : ` — em ${c.daysUntilBirthday}d`}
                  </Badge>
                </Link>
              ))}
              {data.birthdays.length > 5 && <Badge variant="outline" className="text-muted-foreground">+{data.birthdays.length - 5} mais</Badge>}
            </div>
          </div>
        )}

        {/* At-risk */}
        {data.atRisk.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <UserMinus className="h-3.5 w-3.5 text-orange-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Em risco (30-90 dias sem visita)</span>
            </div>
            <div className="space-y-1">
              {data.atRisk.slice(0, 4).map(c => (
                <Link key={c.id} href={`/admin/clientes/${c.id}`}>
                  <div className="flex items-center justify-between py-1 px-2 rounded hover:bg-muted/60 cursor-pointer group">
                    <span className="text-sm font-medium group-hover:text-primary transition-colors">{c.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{c.totalVisits} visita{c.totalVisits !== 1 ? 's' : ''}</span>
                      <Badge variant="outline" className="text-xs text-orange-600 border-orange-500/30">
                        {c.daysSinceLastVisit}d sem visita
                      </Badge>
                    </div>
                  </div>
                </Link>
              ))}
              {data.atRisk.length > 4 && (
                <Link href="/admin/clientes">
                  <p className="text-xs text-primary text-center mt-1 hover:underline cursor-pointer">
                    Ver +{data.atRisk.length - 4} mais no CRM
                  </p>
                </Link>
              )}
            </div>
          </div>
        )}

        {/* Never returned */}
        {data.neverReturned.length > 0 && (
          <div>
            <div className="flex items-center gap-2 mb-2">
              <UserX className="h-3.5 w-3.5 text-red-500" />
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Nunca retornaram (1 visita, +14 dias)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {data.neverReturned.slice(0, 6).map(c => (
                <Link key={c.id} href={`/admin/clientes/${c.id}`}>
                  <Badge key={c.id} variant="outline" className="cursor-pointer hover:bg-red-500/10 border-red-500/30 text-red-600">
                    {c.name} ({c.daysSinceLastVisit}d)
                  </Badge>
                </Link>
              ))}
              {data.neverReturned.length > 6 && <Badge variant="outline" className="text-muted-foreground">+{data.neverReturned.length - 6} mais</Badge>}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function AdminDashboard() {
  const { data: stats, isLoading: isLoadingStats } = useGetDashboardStats({ period: 'month' }, { query: { queryKey: getGetDashboardStatsQueryKey({ period: 'month' }) } });
  const { data: appointmentsByDay, isLoading: isLoadingChart } = useGetAppointmentsByDay({ query: { queryKey: getGetAppointmentsByDayQueryKey() } });
  const { data: topServices, isLoading: isLoadingTop } = useGetTopServices({ query: { queryKey: getGetTopServicesQueryKey() } });
  const { data: profStats, isLoading: isLoadingProfs } = useGetProfessionalStats({ period: 'month' }, { query: { queryKey: getGetProfessionalStatsQueryKey({ period: 'month' }) } });
  const { data: invStats } = useQuery<{ totalProducts: number; totalStockValue: number; lowStockCount: number; noStockCount: number; topSold: { name: string; quantity: number }[] }>({
    queryKey: ['inv-stats-dash'],
    queryFn: () => customFetch('/api/inventory/stats'),
    staleTime: 5 * 60 * 1000,
  });

  const { data: retention } = useQuery<RetentionData>({
    queryKey: ['clients-retention'],
    queryFn: () => customFetch<RetentionData>('/api/clients/retention'),
    staleTime: 5 * 60 * 1000,
  });

  const isLoading = isLoadingStats || isLoadingChart || isLoadingTop || isLoadingProfs;

  if (isLoading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Format data for Recharts
  const chartData = appointmentsByDay?.map(item => ({
    date: format(parseISO(item.date), 'dd/MM'),
    count: item.count
  })) || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Visão geral do último mês</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Faturamento</CardTitle>
            <DollarSign className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(stats?.totalRevenue || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1 flex items-center">
              <TrendingUp className="h-3 w-3 mr-1 text-emerald-500" /> +12.5% em relação ao mês anterior
            </p>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Agendamentos</CardTitle>
            <CalendarCheck className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.totalAppointments || 0}</div>
            <div className="flex gap-2 text-xs mt-1">
              <span className="text-emerald-500 font-medium">{stats?.completedAppointments} concluídos</span>
              <span className="text-muted-foreground">|</span>
              <span className="text-destructive font-medium">{stats?.cancelledAppointments} cancelados</span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Novos Clientes</CardTitle>
            <Users className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.newClients || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Cadastrados neste mês</p>
          </CardContent>
        </Card>

        <Card className={stats?.lowStockProducts && stats.lowStockProducts > 0 ? "border-amber-500/50 bg-amber-500/5" : "bg-card"}>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Alertas de Estoque</CardTitle>
            <AlertTriangle className={`h-4 w-4 ${stats?.lowStockProducts && stats.lowStockProducts > 0 ? "text-amber-500" : "text-muted-foreground"}`} />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats?.lowStockProducts || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Produtos abaixo do mínimo</p>
          </CardContent>
        </Card>
      </div>

      {/* Retention Alerts */}
      {retention && (retention.atRisk.length > 0 || retention.neverReturned.length > 0 || retention.birthdays.length > 0) && (
        <RetentionAlerts data={retention} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Trend Chart */}
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Agendamentos por Dia</CardTitle>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
                  itemStyle={{ color: 'hsl(var(--foreground))' }}
                />
                <Line type="monotone" dataKey="count" name="Agendamentos" stroke="hsl(var(--primary))" strokeWidth={3} dot={{ r: 4, fill: 'hsl(var(--primary))' }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top Services Chart */}
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Serviços Mais Populares</CardTitle>
          </CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={topServices?.slice(0, 5) || []} layout="vertical" margin={{ top: 5, right: 20, bottom: 5, left: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="hsl(var(--border))" />
                <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis dataKey="serviceName" type="category" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} width={100} />
                <Tooltip 
                  cursor={{ fill: 'hsl(var(--muted))' }}
                  contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
                />
                <Bar dataKey="count" name="Realizados" radius={[0, 4, 4, 0]}>
                  {topServices?.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill="hsl(var(--primary))" />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Product Stats */}
      {invStats && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" /> Estoque de Produtos
            </CardTitle>
            <div className="flex gap-3 text-sm">
              <span className="text-muted-foreground">Valor total: <span className="font-bold text-foreground">{new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(invStats.totalStockValue)}</span></span>
              {invStats.lowStockCount > 0 && (
                <span className="flex items-center gap-1 text-amber-600 font-medium"><TrendingDown className="h-3.5 w-3.5" />{invStats.lowStockCount} em falta</span>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {invStats.topSold.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">Mais vendidos (30 dias)</p>
                {invStats.topSold.map((p, i) => (
                  <div key={i} className="flex items-center justify-between py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground w-4">{i + 1}.</span>
                      <span className="text-sm font-medium">{p.name}</span>
                    </div>
                    <Badge variant="outline" className="text-xs">{p.quantity} un</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">Nenhuma venda registrada nos últimos 30 dias</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Professionals Table */}
      <Card>
        <CardHeader>
          <CardTitle>Desempenho da Equipe</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-y border-border">
                <tr>
                  <th className="px-4 py-3 font-medium">Profissional</th>
                  <th className="px-4 py-3 font-medium text-center">Atendimentos</th>
                  <th className="px-4 py-3 font-medium text-right">Faturamento Gerado</th>
                </tr>
              </thead>
              <tbody>
                {profStats?.map((prof, i) => (
                  <tr key={prof.professionalId} className={i !== profStats.length - 1 ? "border-b border-border" : ""}>
                    <td className="px-4 py-3 font-medium">{prof.professionalName}</td>
                    <td className="px-4 py-3 text-center">{prof.appointmentsCount}</td>
                    <td className="px-4 py-3 text-right text-primary font-medium">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(prof.revenue)}
                    </td>
                  </tr>
                ))}
                {(!profStats || profStats.length === 0) && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-muted-foreground">Nenhum dado disponível no período</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
