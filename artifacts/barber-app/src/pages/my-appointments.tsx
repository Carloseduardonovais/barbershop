import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useListAppointments, getListAppointmentsQueryKey, useCancelAppointment, Appointment } from '@workspace/api-client-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Calendar, Clock, MapPin, Scissors, XCircle, Loader2 } from 'lucide-react';
import { Link } from 'wouter';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function MyAppointmentsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  
  const { data: appointments, isLoading, refetch } = useListAppointments(
    { clientId: user?.id },
    { query: { enabled: !!user?.id, queryKey: getListAppointmentsQueryKey({ clientId: user?.id }) } }
  );

  const cancelAppointment = useCancelAppointment();

  const handleCancel = async (id: string) => {
    try {
      await cancelAppointment.mutateAsync({ id, data: { reason: 'Cancelado pelo cliente' } });
      toast({ title: 'Agendamento cancelado' });
      refetch();
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Erro ao cancelar',
        description: error.message || 'Tente novamente.',
      });
    }
  };

  const getStatusBadge = (status: string) => {
    const statusConfig: Record<string, { label: string, variant: "default" | "secondary" | "destructive" | "outline" | "success" }> = {
      pending: { label: 'Pendente', variant: 'outline' },
      confirmed: { label: 'Confirmado', variant: 'default' },
      in_progress: { label: 'Em Andamento', variant: 'secondary' },
      completed: { label: 'Concluído', variant: 'success' },
      cancelled: { label: 'Cancelado', variant: 'destructive' },
      no_show: { label: 'Não Compareceu', variant: 'destructive' },
    };

    const config = statusConfig[status] || { label: status, variant: 'outline' };
    
    // Fallback for custom success variant
    if (config.variant === 'success') {
      return <Badge className="bg-emerald-500 hover:bg-emerald-600">{config.label}</Badge>;
    }
    
    return <Badge variant={config.variant as any}>{config.label}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[calc(100vh-16rem)] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const upcoming = appointments?.filter(a => ['pending', 'confirmed'].includes(a.status)) || [];
  const past = appointments?.filter(a => ['completed', 'cancelled', 'no_show'].includes(a.status)) || [];

  const AppointmentCard = ({ appointment, isUpcoming }: { appointment: Appointment, isUpcoming: boolean }) => (
    <Card className="mb-4 overflow-hidden border-border/50 transition-all hover:border-border">
      <div className="flex flex-col sm:flex-row">
        {/* Date/Time Block */}
        <div className="bg-muted/30 p-6 flex flex-col justify-center items-center sm:w-40 border-b sm:border-b-0 sm:border-r border-border text-center">
          <Calendar className="h-6 w-6 text-primary mb-2" />
          <span className="font-bold text-lg">{format(new Date(appointment.scheduledAt), "dd/MM")}</span>
          <span className="text-sm font-medium text-muted-foreground">{format(new Date(appointment.scheduledAt), "EEEE", { locale: ptBR })}</span>
          <div className="mt-2 font-mono bg-background px-3 py-1 rounded-md text-sm border shadow-sm">
            {format(new Date(appointment.scheduledAt), "HH:mm")}
          </div>
        </div>
        
        {/* Details Block */}
        <div className="p-6 flex-1 flex flex-col">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h3 className="font-bold text-lg mb-1">
                {appointment.services.map(s => s.serviceName).join(' + ')}
              </h3>
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <Scissors className="h-3 w-3" /> com {appointment.professional?.name}
              </p>
            </div>
            {getStatusBadge(appointment.status)}
          </div>
          
          <div className="mt-auto pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-border/50">
            <span className="font-bold text-lg text-primary">
              {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(appointment.totalPrice)}
            </span>
            
            {isUpcoming && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                    <XCircle className="h-4 w-4 mr-1" /> Cancelar
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Cancelar Agendamento?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Tem certeza que deseja cancelar este agendamento? Esta ação não pode ser desfeita.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Voltar</AlertDialogCancel>
                    <AlertDialogAction 
                      onClick={() => handleCancel(appointment.id)}
                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                      {cancelAppointment.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sim, Cancelar'}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </div>
        </div>
      </div>
    </Card>
  );

  return (
    <div className="container max-w-4xl mx-auto px-4 py-12">
      <div className="mb-8">
        <h1 className="font-serif text-3xl font-bold mb-2">Meus Agendamentos</h1>
        <p className="text-muted-foreground">Acompanhe seus horários marcados e histórico.</p>
      </div>

      <Tabs defaultValue="upcoming" className="w-full">
        <TabsList className="grid w-full grid-cols-2 mb-8 h-12">
          <TabsTrigger value="upcoming" className="text-sm font-medium">Próximos ({upcoming.length})</TabsTrigger>
          <TabsTrigger value="past" className="text-sm font-medium">Histórico ({past.length})</TabsTrigger>
        </TabsList>
        
        <TabsContent value="upcoming" className="space-y-4">
          {upcoming.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-border">
              <Calendar className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="font-bold text-lg mb-2">Nenhum agendamento futuro</h3>
              <p className="text-muted-foreground mb-6">Você não tem horários marcados.</p>
              <Button asChild>
                <Link href="/booking">Agendar Agora</Link>
              </Button>
            </div>
          ) : (
            upcoming.map(apt => (
              <AppointmentCard key={apt.id} appointment={apt} isUpcoming={true} />
            ))
          )}
        </TabsContent>
        
        <TabsContent value="past" className="space-y-4">
          {past.length === 0 ? (
            <div className="text-center py-12 bg-card rounded-xl border border-border">
              <Clock className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="font-bold text-lg mb-2">Nenhum histórico</h3>
              <p className="text-muted-foreground">Você ainda não tem agendamentos concluídos.</p>
            </div>
          ) : (
            past.map(apt => (
              <AppointmentCard key={apt.id} appointment={apt} isUpcoming={false} />
            ))
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
