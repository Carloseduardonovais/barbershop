import { useState } from 'react';
import { useListAppointments, getListAppointmentsQueryKey, useListProfessionals, getListProfessionalsQueryKey, useUpdateAppointmentStatus } from '@workspace/api-client-react';
import { format, startOfWeek, endOfWeek, addDays, isSameDay, addHours, startOfDay } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ChevronLeft, ChevronRight, Loader2, Calendar as CalendarIcon, User } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';

export default function AdminAgenda() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedProfessional, setSelectedProfessional] = useState<string>('all');

  const { data: professionals } = useListProfessionals({ active: true }, { query: { queryKey: getListProfessionalsQueryKey({ active: true }) } });

  // Get appointments for the selected day
  const { data: appointments, isLoading } = useListAppointments(
    { 
      professionalId: selectedProfessional !== 'all' ? selectedProfessional : undefined,
      date: format(currentDate, 'yyyy-MM-dd')
    },
    { 
      query: { 
        queryKey: getListAppointmentsQueryKey({ 
          professionalId: selectedProfessional !== 'all' ? selectedProfessional : undefined,
          date: format(currentDate, 'yyyy-MM-dd')
        }) 
      } 
    }
  );

  const updateStatus = useUpdateAppointmentStatus();

  // Generate time slots from 08:00 to 20:00
  const timeSlots = Array.from({ length: 13 }).map((_, i) => {
    const d = new Date();
    d.setHours(8 + i, 0, 0, 0);
    return format(d, 'HH:mm');
  });

  const getStatusColor = (status: string) => {
    const config: Record<string, string> = {
      pending: 'border-l-amber-500 bg-amber-500/10 text-amber-600 dark:text-amber-400',
      confirmed: 'border-l-blue-500 bg-blue-500/10 text-blue-600 dark:text-blue-400',
      in_progress: 'border-l-primary bg-primary/20 text-primary-foreground',
      completed: 'border-l-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 opacity-60',
      cancelled: 'border-l-destructive bg-destructive/10 text-destructive opacity-50',
      no_show: 'border-l-muted-foreground bg-muted text-muted-foreground opacity-50',
    };
    return config[status] || 'border-l-muted bg-muted';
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

  const handleStatusChange = async (id: string, status: any) => {
    try {
      await updateStatus.mutateAsync({ id, data: { status } });
      toast({ title: 'Status atualizado' });
      queryClient.invalidateQueries({ queryKey: getListAppointmentsQueryKey() });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6 h-full flex flex-col">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shrink-0">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Agenda Global</h1>
          <p className="text-muted-foreground mt-1">Visão geral de todos os atendimentos</p>
        </div>
        
        <div className="flex items-center gap-4 flex-wrap">
          <Select value={selectedProfessional} onValueChange={setSelectedProfessional}>
            <SelectTrigger className="w-[200px] bg-card">
              <SelectValue placeholder="Todos os Profissionais" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os Profissionais</SelectItem>
              {professionals?.map(p => (
                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>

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
      </div>

      <div className="flex-1 bg-card border border-border rounded-xl shadow-sm overflow-hidden flex flex-col min-h-[500px]">
        {isLoading ? (
          <div className="flex-1 flex items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
        ) : (
          <div className="flex-1 overflow-auto p-4">
            <div className="min-w-[600px]">
              {timeSlots.map(time => {
                const hourApts = appointments?.filter(a => format(new Date(a.scheduledAt), 'HH:mm') === time) || [];
                
                return (
                  <div key={time} className="flex border-b border-border/50 min-h-[80px]">
                    <div className="w-20 shrink-0 py-2 pr-4 border-r border-border/50 text-right">
                      <span className="text-sm font-bold text-muted-foreground">{time}</span>
                    </div>
                    <div className="flex-1 p-2 flex flex-wrap gap-2 items-start">
                      {hourApts.map(apt => (
                        <div 
                          key={apt.id}
                          className={`flex flex-col p-2 rounded-md border-l-4 w-[280px] shrink-0 text-sm shadow-sm ${getStatusColor(apt.status)}`}
                        >
                          <div className="flex justify-between items-start mb-1">
                            <span className="font-bold truncate" title={apt.client?.name}>{apt.client?.name || 'Cliente'}</span>
                            <span className="text-xs font-mono bg-background/50 px-1 rounded">{format(new Date(apt.endsAt), 'HH:mm')}</span>
                          </div>
                          
                          <div className="text-xs opacity-80 mb-2 truncate" title={apt.services.map(s => s.serviceName).join(', ')}>
                            {apt.services.map(s => s.serviceName).join(', ')}
                          </div>
                          
                          <div className="flex items-center justify-between mt-auto">
                            <div className="flex items-center gap-1 text-xs font-medium">
                              <User className="h-3 w-3" /> {apt.professional?.name.split(' ')[0]}
                            </div>
                            <select 
                              className="text-[10px] bg-transparent font-bold uppercase cursor-pointer outline-none"
                              value={apt.status}
                              onChange={(e) => handleStatusChange(apt.id, e.target.value)}
                            >
                              <option value="pending">Pendente</option>
                              <option value="confirmed">Confirmar</option>
                              <option value="in_progress">Iniciar</option>
                              <option value="completed">Concluir</option>
                              <option value="no_show">Faltou</option>
                              <option value="cancelled">Cancelar</option>
                            </select>
                          </div>
                        </div>
                      ))}
                      {hourApts.length === 0 && (
                        <div className="w-full h-full flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="sm" className="h-8 text-xs text-muted-foreground">
                            + Agendar {time}
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
