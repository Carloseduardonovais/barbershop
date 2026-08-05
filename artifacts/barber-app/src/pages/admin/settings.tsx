import { useState, useEffect } from 'react';
import { useGetSettings, getGetSettingsQueryKey, useUpdateSettings } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Store, Clock, Phone, MapPin, Share2 } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

export default function AdminSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: settings, isLoading } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const updateSettings = useUpdateSettings();

  const [formData, setFormData] = useState({
    shopName: '',
    address: '',
    phone: '',
    email: '',
    slotIntervalMinutes: '30',
    cancellationWindowHours: '24',
    whatsappEnabled: false,
    instagramUrl: '',
    facebookUrl: '',
    openTime: '09:00',
    closeTime: '20:00',
    businessDays: ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'],
    whatsappNumber: ''
  });

  // Sync state when data loads
  useEffect(() => {
    if (settings) {
      setFormData({
        shopName: settings.shopName || '',
        address: settings.address || '',
        phone: settings.phone || '',
        email: settings.email || '',
        slotIntervalMinutes: settings.slotIntervalMinutes.toString(),
        cancellationWindowHours: settings.cancellationWindowHours.toString(),
        whatsappEnabled: settings.whatsappEnabled || false,
        instagramUrl: settings.instagramUrl || '',
        facebookUrl: settings.facebookUrl || '',
        openTime: (settings as any).openTime || '09:00',
        closeTime: (settings as any).closeTime || '20:00',
        businessDays: (settings as any).businessDays ? (settings as any).businessDays.split(',') : ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'],
        whatsappNumber: (settings as any).whatsappNumber || ''
      });
    }
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSettings.mutateAsync({
        data: {
          ...formData,
          slotIntervalMinutes: parseInt(formData.slotIntervalMinutes),
          cancellationWindowHours: parseInt(formData.cancellationWindowHours),
          openTime: formData.openTime,
          closeTime: formData.closeTime,
          businessDays: formData.businessDays.join(','),
          whatsappNumber: formData.whatsappNumber
        } as any
      });
      toast({ title: 'Configurações salvas com sucesso' });
      queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao salvar', description: error.message });
    }
  };

  if (isLoading) {
    return <div className="flex h-[calc(100vh-4rem)] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-serif font-bold text-foreground">Configurações</h1>
        <p className="text-muted-foreground mt-1">Ajuste os parâmetros da barbearia</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Identidade */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Store className="h-5 w-5 text-primary" /> Identidade e Contato</CardTitle>
            <CardDescription>Informações públicas que aparecem para os clientes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="shopName">Nome da Barbearia</Label>
                <Input id="shopName" value={formData.shopName} onChange={e => setFormData({...formData, shopName: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone Principal</Label>
                <Input id="phone" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} />
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="address">Endereço Completo</Label>
              <Input id="address" value={formData.address} onChange={e => setFormData({...formData, address: e.target.value})} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">Email de Contato</Label>
              <Input id="email" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
            </div>
          </CardContent>
        </Card>

        {/* Horário de Funcionamento */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" /> Horário de Funcionamento</CardTitle>
            <CardDescription>Defina os horários e dias da semana em que a barbearia funciona</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="openTime">Horário de Abertura</Label>
                <Input id="openTime" type="time" value={formData.openTime} onChange={e => setFormData({...formData, openTime: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="closeTime">Horário de Fechamento</Label>
                <Input id="closeTime" type="time" value={formData.closeTime} onChange={e => setFormData({...formData, closeTime: e.target.value})} required />
              </div>
            </div>
            
            <div className="space-y-3 pt-2">
              <Label>Dias de Funcionamento</Label>
              <div className="flex flex-wrap gap-4">
                {[
                  { id: 'seg', label: 'Segunda' },
                  { id: 'ter', label: 'Terça' },
                  { id: 'qua', label: 'Quarta' },
                  { id: 'qui', label: 'Quinta' },
                  { id: 'sex', label: 'Sexta' },
                  { id: 'sab', label: 'Sábado' },
                  { id: 'dom', label: 'Domingo' }
                ].map(day => (
                  <div key={day.id} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`day-${day.id}`}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary bg-background"
                      checked={formData.businessDays.includes(day.id)}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setFormData(prev => ({ ...prev, businessDays: [...prev.businessDays, day.id] }));
                        } else {
                          setFormData(prev => ({ ...prev, businessDays: prev.businessDays.filter(d => d !== day.id) }));
                        }
                      }}
                    />
                    <Label htmlFor={`day-${day.id}`} className="font-normal cursor-pointer">{day.label}</Label>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Agendamentos */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" /> Regras de Agendamento</CardTitle>
            <CardDescription>Configure como a agenda funciona para os clientes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="slotInterval">Intervalo na grade da agenda (minutos)</Label>
                <select 
                  id="slotInterval"
                  className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  value={formData.slotIntervalMinutes}
                  onChange={e => setFormData({...formData, slotIntervalMinutes: e.target.value})}
                >
                  <option value="15">15 em 15 minutos</option>
                  <option value="30">30 em 30 minutos</option>
                  <option value="60">Hora em hora</option>
                </select>
                <p className="text-xs text-muted-foreground">Como os horários aparecem disponíveis para o cliente.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="cancelWindow">Prazo limite para cancelamento (Horas)</Label>
                <Input 
                  id="cancelWindow" 
                  type="number" 
                  min="0"
                  value={formData.cancellationWindowHours} 
                  onChange={e => setFormData({...formData, cancellationWindowHours: e.target.value})} 
                />
                <p className="text-xs text-muted-foreground">Tempo antes do serviço que o cliente pode cancelar.</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Notificações e Social */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Share2 className="h-5 w-5 text-primary" /> Social e Notificações</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/20">
              <div className="space-y-0.5">
                <Label className="text-base">Notificações por WhatsApp</Label>
                <p className="text-sm text-muted-foreground">Enviar confirmação e lembrete para os clientes automaticamente.</p>
              </div>
              <Switch 
                checked={formData.whatsappEnabled}
                onCheckedChange={v => setFormData({...formData, whatsappEnabled: v})}
              />
            </div>

            <div className="space-y-2 mt-4">
              <Label htmlFor="whatsappNumber">Número do WhatsApp (ex: 5511999999999)</Label>
              <Input id="whatsappNumber" placeholder="5511999999999" value={formData.whatsappNumber} onChange={e => setFormData({...formData, whatsappNumber: e.target.value})} />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="space-y-2">
                <Label htmlFor="instagram">Perfil do Instagram (URL)</Label>
                <Input id="instagram" placeholder="https://instagram.com/suabarbearia" value={formData.instagramUrl} onChange={e => setFormData({...formData, instagramUrl: e.target.value})} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="facebook">Página do Facebook (URL)</Label>
                <Input id="facebook" placeholder="https://facebook.com/suabarbearia" value={formData.facebookUrl} onChange={e => setFormData({...formData, facebookUrl: e.target.value})} />
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button type="submit" size="lg" disabled={updateSettings.isPending}>
            {updateSettings.isPending ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <Save className="mr-2 h-5 w-5" />}
            Salvar Configurações
          </Button>
        </div>
      </form>
    </div>
  );
}
