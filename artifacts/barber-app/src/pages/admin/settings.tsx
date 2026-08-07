import { useState, useEffect } from 'react';
import { useGetSettings, getGetSettingsQueryKey, useUpdateSettings } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Save, Store, Clock, Phone, Share2, Image as ImageIcon, Type } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ImageUpload, ImageUploadCompact } from '@/components/ImageUpload';

export default function AdminSettings() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: settings, isLoading } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const updateSettings = useUpdateSettings();

  const [formData, setFormData] = useState({
    shopName: '',
    slogan: '',
    brandTagline: '',
    heroImageUrl: null as string | null,
    logoUrl: null as string | null,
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

  useEffect(() => {
    if (settings) {
      const s = settings as any;
      setFormData({
        shopName: s.shopName || '',
        slogan: s.slogan || '',
        brandTagline: s.brandTagline || '',
        heroImageUrl: s.heroImageUrl || null,
        logoUrl: s.logoUrl || null,
        address: s.address || '',
        phone: s.phone || '',
        email: s.email || '',
        slotIntervalMinutes: s.slotIntervalMinutes?.toString() || '30',
        cancellationWindowHours: s.cancellationWindowHours?.toString() || '24',
        whatsappEnabled: s.whatsappEnabled || false,
        instagramUrl: s.instagramUrl || '',
        facebookUrl: s.facebookUrl || '',
        openTime: s.openTime || '09:00',
        closeTime: s.closeTime || '20:00',
        businessDays: s.businessDays ? s.businessDays.split(',') : ['seg', 'ter', 'qua', 'qui', 'sex', 'sab'],
        whatsappNumber: s.whatsappNumber || ''
      });
    }
  }, [settings]);

  const set = (key: string, value: any) => setFormData(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateSettings.mutateAsync({
        data: {
          ...formData,
          slotIntervalMinutes: parseInt(formData.slotIntervalMinutes),
          cancellationWindowHours: parseInt(formData.cancellationWindowHours),
          businessDays: formData.businessDays.join(','),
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
        <p className="text-muted-foreground mt-1">Toda alteração reflete automaticamente no site público</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* ── Identidade Visual ─────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ImageIcon className="h-5 w-5 text-primary" /> Identidade Visual</CardTitle>
            <CardDescription>Logo, hero e imagens públicas da barbearia</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <ImageUploadCompact
                label="Logo (aparece no cabeçalho e hero)"
                value={formData.logoUrl}
                onChange={v => set('logoUrl', v)}
              />
              <ImageUpload
                label="Imagem principal (hero)"
                hint="Foto de fundo do banner principal. Recomendado: 1920×1080"
                value={formData.heroImageUrl}
                onChange={v => set('heroImageUrl', v)}
                className="max-w-xs"
              />
            </div>
          </CardContent>
        </Card>

        {/* ── Textos e Slogan ───────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Type className="h-5 w-5 text-primary" /> Textos e Mensagens</CardTitle>
            <CardDescription>Textos que aparecem na página inicial para os clientes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="shopName">Nome da Barbearia</Label>
              <Input id="shopName" value={formData.shopName} onChange={e => set('shopName', e.target.value)} required placeholder="Ex: Mk Barbershop Unissex" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slogan">Slogan principal</Label>
              <Input id="slogan" value={formData.slogan} onChange={e => set('slogan', e.target.value)} placeholder="Ex: O corte perfeito não é por acaso" />
              <p className="text-xs text-muted-foreground">Frase em destaque no hero da página inicial.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="brandTagline">Tagline / Subtítulo</Label>
              <Textarea
                id="brandTagline"
                value={formData.brandTagline}
                onChange={e => set('brandTagline', e.target.value)}
                placeholder="Ex: Barbearia & Estética Unissex — tradição, estilo e cuidado"
                className="resize-none h-20"
              />
              <p className="text-xs text-muted-foreground">Texto menor abaixo do nome, ou descrição breve do negócio.</p>
            </div>
          </CardContent>
        </Card>

        {/* ── Contato e Endereço ────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Store className="h-5 w-5 text-primary" /> Contato e Endereço</CardTitle>
            <CardDescription>Informações de contato exibidas no site</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone Principal</Label>
                <Input id="phone" value={formData.phone} onChange={e => set('phone', e.target.value)} placeholder="(00) 00000-0000" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email de Contato</Label>
                <Input id="email" type="email" value={formData.email} onChange={e => set('email', e.target.value)} placeholder="contato@suabarbearia.com" />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="address">Endereço Completo</Label>
              <Input id="address" value={formData.address} onChange={e => set('address', e.target.value)} placeholder="Rua, número — Bairro, Cidade – UF" />
            </div>
          </CardContent>
        </Card>

        {/* ── Horário de Funcionamento ──────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" /> Horário de Funcionamento</CardTitle>
            <CardDescription>Dias e horários exibidos na página de contato</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="openTime">Horário de Abertura</Label>
                <Input id="openTime" type="time" value={formData.openTime} onChange={e => set('openTime', e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="closeTime">Horário de Fechamento</Label>
                <Input id="closeTime" type="time" value={formData.closeTime} onChange={e => set('closeTime', e.target.value)} required />
              </div>
            </div>
            <div className="space-y-3 pt-2">
              <Label>Dias de Funcionamento</Label>
              <div className="flex flex-wrap gap-4">
                {[
                  { id: 'seg', label: 'Segunda' }, { id: 'ter', label: 'Terça' },
                  { id: 'qua', label: 'Quarta' }, { id: 'qui', label: 'Quinta' },
                  { id: 'sex', label: 'Sexta' }, { id: 'sab', label: 'Sábado' },
                  { id: 'dom', label: 'Domingo' }
                ].map(day => (
                  <div key={day.id} className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      id={`day-${day.id}`}
                      className="h-4 w-4 rounded border-border text-primary focus:ring-primary bg-background"
                      checked={formData.businessDays.includes(day.id)}
                      onChange={e => {
                        if (e.target.checked) set('businessDays', [...formData.businessDays, day.id]);
                        else set('businessDays', formData.businessDays.filter(d => d !== day.id));
                      }}
                    />
                    <Label htmlFor={`day-${day.id}`} className="font-normal cursor-pointer">{day.label}</Label>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Regras de Agendamento ─────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 text-primary" /> Regras de Agendamento</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label>Intervalo na grade da agenda</Label>
                <select
                  className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.slotIntervalMinutes}
                  onChange={e => set('slotIntervalMinutes', e.target.value)}
                >
                  <option value="15">15 em 15 minutos</option>
                  <option value="30">30 em 30 minutos</option>
                  <option value="60">Hora em hora</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label>Prazo limite para cancelamento (horas)</Label>
                <Input type="number" min="0" value={formData.cancellationWindowHours} onChange={e => set('cancellationWindowHours', e.target.value)} />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Social e WhatsApp ─────────────────────────────────────────────── */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Share2 className="h-5 w-5 text-primary" /> Social e Notificações</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg bg-muted/20">
              <div className="space-y-0.5">
                <Label className="text-base">Notificações por WhatsApp</Label>
                <p className="text-sm text-muted-foreground">Confirmação e lembrete automáticos.</p>
              </div>
              <Switch checked={formData.whatsappEnabled} onCheckedChange={v => set('whatsappEnabled', v)} />
            </div>
            <div className="space-y-2">
              <Label>Número do WhatsApp (ex: 5511999999999)</Label>
              <Input placeholder="5511999999999" value={formData.whatsappNumber} onChange={e => set('whatsappNumber', e.target.value)} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Perfil do Instagram (URL)</Label>
                <Input placeholder="https://instagram.com/suabarbearia" value={formData.instagramUrl} onChange={e => set('instagramUrl', e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Página do Facebook (URL)</Label>
                <Input placeholder="https://facebook.com/suabarbearia" value={formData.facebookUrl} onChange={e => set('facebookUrl', e.target.value)} />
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
