import { useState, useMemo } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useListAppointments, getListAppointmentsQueryKey, useUpdateAppointmentStatus } from '@workspace/api-client-react';
import { format, startOfWeek, endOfWeek, addDays, isSameDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, User, CheckCircle2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useQueryClient } from '@tanstack/react-query';

export default function ProfessionalDashboard() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [currentDate, setCurrentDate] = useState(new Date());

  const fromDate = startOfWeek(currentDate, { weekStartsOn: 0 });
  const toDate = endOfWeek(currentDate, { weekStartsOn: 0 });

  const { data: appointments, isLoading } = useListAppointments(
    { 
      professionalId: user?.id,
      from: format(fromDate, 'yyyy-MM-dd'),
      to: format(toDate, 'yyyy-MM-dd')
    },
    { 
      query: { 
        enabled: !!user?.id, 
        queryKey: getListAppointmentsQueryKey({ 
          professionalId: user?.id,
          from: format(fromDate, 'yyyy-MM-dd'),
          to: format(toDate, 'yyyy-MM-dd')
        }) 
      } 
    }
  );

  const updateStatus = useUpdateAppointmentStatus();

  const handleStatusChange = async (id: string, status: any) => {
    try {
      await updateStatus.mutateAsync({ id, data: { status } });
      toast({ title: 'Status atualizado com sucesso' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  // Generate week days
  const weekDays = Array.from({ length: 7 }).map((_, i) => addDays(fromDate, i));

  // Filter appointments for selected day
  const dayAppointments = useMemo(() => {
    if (!appointments) return [];
    return appointments
      .filter(a => isSameDay(new Date(a.scheduledAt), currentDate))
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [appointments, currentDate]);

  const getStatusColor = (status: string) => {
    const config: Record<string, string> = {
      pending: 'border-l-4 border-l-amber-500 bg-amber-500/5',
      confirmed: 'border-l-4 border-l-blue-500 bg-blue-500/5',
      in_progress: 'border-l-4 border-l-primary bg-primary/5',
      completed: 'border-l-4 border-l-emerald-500 bg-emerald-500/5 opacity-70',
      cancelled: 'border-l-4 border-l-destructive bg-destructive/5 opacity-50',
      no_show: 'border-l-4 border-l-muted-foreground bg-muted opacity-50',
    };
    return config[status] || 'border-l-4 border-l-muted bg-muted';
  };

  const getStatusLabel = (status: string) => {
    const config: Record<string, string> = {
      pending: 'Pendente',
      confirmed: 'Confirmado',
      in_progress: 'Em Andamento',
      completed: 'Concluído',
      cancelled: 'Cancelado',
      no_show: 'Faltou',
    };
    return config[status] || status;
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Minha Agenda</h1>
          <p className="text-muted-foreground mt-1">Gerencie seus horários e clientes</p>
        </div>
        
        <div className="flex items-center gap-2 bg-card p-1 rounded-lg border shadow-sm">
          <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addDays(currentDate, -1))}>
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="flex flex-col items-center justify-center min-w-[140px] px-2">
            <span className="text-sm font-semibold">{format(currentDate, "dd 'de' MMMM", { locale: ptBR })}</span>
            <span className="text-xs text-muted-foreground">{format(currentDate, "EEEE", { locale: ptBR })}</span>
          </div>
          <Button variant="ghost" size="icon" onClick={() => setCurrentDate(addDays(currentDate, 1))}>
            <ChevronRight className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Week overview */}
      <Card className="bg-card/50">
        <CardContent className="p-4 overflow-x-auto">
          <div className="flex justify-between min-w-[600px] gap-2">
            {weekDays.map(day => {
              const isSelected = isSameDay(day, currentDate);
              const isToday = isSameDay(day, new Date());
              
              // Count appointments for this day
              const count = appointments?.filter(a => 
                isSameDay(new Date(a.scheduledAt), day) && 
                !['cancelled', 'no_show'].includes(a.status)
              ).length || 0;

              return (
                <button
                  key={day.toISOString()}
                  onClick={() => setCurrentDate(day)}
                  className={`flex-1 flex flex-col items-center p-3 rounded-lg border transition-all ${
                    isSelected 
                      ? 'bg-primary text-primary-foreground border-primary shadow-md' 
                      : 'bg-card border-border hover:border-primary/50 hover:bg-muted'
                  }`}
                >
                  <span className="text-xs font-medium uppercase opacity-80">{format(day, 'E', { locale: ptBR })}</span>
                  <span className="text-2xl font-bold my-1">{format(day, 'd')}</span>
                  {count > 0 ? (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isSelected ? 'bg-background/20 text-primary-foreground' : 'bg-primary/20 text-primary'}`}>
                      {count} agend.
                    </span>
                  ) : (
                    <span className="text-[10px] opacity-0">0</span>
                  )}
                  {isToday && <span className={`text-[10px] mt-1 font-bold ${isSelected ? 'text-primary-foreground/80' : 'text-primary'}`}>Hoje</span>}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Day Schedule */}
      <div className="space-y-4 relative">
        <h2 className="text-lg font-bold flex items-center gap-2 mb-4">
          <Clock className="h-5 w-5 text-primary" />
          Agenda do Dia
        </h2>
        
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : dayAppointments.length === 0 ? (
          <div className="text-center py-16 bg-card rounded-xl border border-dashed border-border">
            <CalendarIcon className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <h3 className="font-bold text-lg mb-1">Dia Livre</h3>
            <p className="text-muted-foreground">Nenhum agendamento para este dia.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {dayAppointments.map(apt => (
              <Card key={apt.id} className={`overflow-hidden border-border ${getStatusColor(apt.status)}`}>
                <CardContent className="p-0">
                  <div className="flex flex-col sm:flex-row">
                    <div className="p-4 sm:w-32 flex flex-row sm:flex-col items-center justify-between sm:justify-center border-b sm:border-b-0 sm:border-r border-border/50 bg-background/50">
                      <span className="font-mono text-xl font-bold">{format(new Date(apt.scheduledAt), 'HH:mm')}</span>
                      <span className="text-xs text-muted-foreground">{format(new Date(apt.endsAt), 'HH:mm')}</span>
                    </div>
                    
                    <div className="p-4 flex-1 flex flex-col justify-center">
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <User className="h-4 w-4 text-muted-foreground" />
                          <span className="font-bold">{apt.client?.name || 'Cliente (Sem cadastro)'}</span>
                        </div>
                        <Badge variant="outline" className="bg-background">{getStatusLabel(apt.status)}</Badge>
                      </div>
                      
                      <div className="text-sm font-medium mb-3">
                        {apt.services.map(s => s.serviceName).join(' + ')}
                      </div>
                      
                      <div className="flex items-center justify-between mt-auto pt-3 border-t border-border/50">
                        <span className="font-bold text-primary">
                          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(apt.totalPrice)}
                        </span>
                        
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button size="sm" variant="secondary" className="h-8">Atualizar Status</Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleStatusChange(apt.id, 'in_progress')}>
                              <Clock className="mr-2 h-4 w-4" /> Iniciar Atendimento
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(apt.id, 'completed')}>
                              <CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Concluir Atendimento
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(apt.id, 'no_show')} className="text-amber-500">
                              Cliente Faltou
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
