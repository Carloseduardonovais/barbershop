import { useState } from 'react';
import { useListServices, getListServicesQueryKey, useCreateService, useUpdateService, useDeleteService, Service } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Edit2, Trash2, Search } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

export default function AdminServices() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  
  const { data: services, isLoading } = useListServices(undefined, { query: { queryKey: getListServicesQueryKey() } });
  
  const createService = useCreateService();
  const updateService = useUpdateService();
  const deleteService = useDeleteService();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    category: 'hair',
    description: '',
    price: '',
    durationMinutes: '30',
    active: true
  });

  const handleOpenDialog = (service?: Service) => {
    if (service) {
      setEditingService(service);
      setFormData({
        name: service.name,
        category: service.category,
        description: service.description || '',
        price: service.price.toString(),
        durationMinutes: service.durationMinutes.toString(),
        active: service.active
      });
    } else {
      setEditingService(null);
      setFormData({
        name: '',
        category: 'hair',
        description: '',
        price: '',
        durationMinutes: '30',
        active: true
      });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name,
        category: formData.category as any,
        description: formData.description,
        price: parseFloat(formData.price),
        durationMinutes: parseInt(formData.durationMinutes),
        active: formData.active
      };

      if (editingService) {
        await updateService.mutateAsync({ id: editingService.id, data: payload });
        toast({ title: 'Serviço atualizado com sucesso' });
      } else {
        await createService.mutateAsync({ data: payload });
        toast({ title: 'Serviço criado com sucesso' });
      }
      
      queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
      setIsDialogOpen(false);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente desativar este serviço?')) return;
    try {
      await deleteService.mutateAsync({ id });
      toast({ title: 'Serviço desativado' });
      queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  const filteredServices = services?.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.category.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  const categoryLabels: Record<string, string> = {
    hair: 'Cabelo',
    beard: 'Barba',
    manicure: 'Manicure',
    pedicure: 'Pedicure',
    combo: 'Combo'
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Catálogo de Serviços</h1>
          <p className="text-muted-foreground mt-1">Gerencie os serviços oferecidos e seus preços</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" /> Novo Serviço
        </Button>
      </div>

      <div className="flex items-center space-x-2 bg-card border border-border rounded-md px-3 py-2 max-w-md">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input 
          className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
          placeholder="Buscar serviços..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServices.map(service => (
            <Card key={service.id} className={`overflow-hidden transition-all ${!service.active ? 'opacity-60 grayscale' : ''}`}>
              <CardContent className="p-0">
                <div className="p-5">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold px-2 py-1 bg-muted rounded-md uppercase tracking-wider text-muted-foreground">
                        {categoryLabels[service.category]}
                      </span>
                      {!service.active && <span className="text-xs text-destructive font-bold">Inativo</span>}
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" onClick={() => handleOpenDialog(service)}>
                        <Edit2 className="h-4 w-4" />
                      </Button>
                      {service.active && (
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(service.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  
                  <h3 className="font-bold text-lg leading-tight mb-1">{service.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 h-10 mb-4">{service.description}</p>
                  
                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <span className="font-medium text-sm">{service.durationMinutes} minutos</span>
                    <span className="font-bold text-lg text-primary">
                      {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(service.price)}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Form Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingService ? 'Editar Serviço' : 'Novo Serviço'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome do Serviço</Label>
              <Input id="name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Categoria</Label>
                <Select value={formData.category} onValueChange={v => setFormData({...formData, category: v})}>
                  <SelectTrigger id="category">
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="hair">Cabelo</SelectItem>
                    <SelectItem value="beard">Barba</SelectItem>
                    <SelectItem value="manicure">Manicure</SelectItem>
                    <SelectItem value="pedicure">Pedicure</SelectItem>
                    <SelectItem value="combo">Combo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Preço (R$)</Label>
                <Input id="price" type="number" step="0.01" min="0" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} required />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="duration">Duração (minutos)</Label>
              <Select value={formData.durationMinutes} onValueChange={v => setFormData({...formData, durationMinutes: v})}>
                <SelectTrigger id="duration">
                  <SelectValue placeholder="Tempo..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="15">15 min</SelectItem>
                  <SelectItem value="30">30 min</SelectItem>
                  <SelectItem value="45">45 min</SelectItem>
                  <SelectItem value="60">1 hora</SelectItem>
                  <SelectItem value="90">1h 30min</SelectItem>
                  <SelectItem value="120">2 horas</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea 
                id="description" 
                value={formData.description} 
                onChange={e => setFormData({...formData, description: e.target.value})}
                className="resize-none h-20"
              />
            </div>

            {editingService && (
              <div className="flex items-center justify-between p-3 border rounded-md">
                <div className="space-y-0.5">
                  <Label>Status do Serviço</Label>
                  <p className="text-xs text-muted-foreground">Serviços inativos não aparecem para agendamento.</p>
                </div>
                <Switch 
                  checked={formData.active}
                  onCheckedChange={v => setFormData({...formData, active: v})}
                />
              </div>
            )}

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createService.isPending || updateService.isPending}>
                {(createService.isPending || updateService.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
