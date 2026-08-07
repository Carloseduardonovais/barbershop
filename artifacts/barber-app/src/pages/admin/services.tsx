import { useState } from 'react';
import { useListServices, getListServicesQueryKey, useCreateService, useUpdateService, useDeleteService, Service } from '@workspace/api-client-react';
import { customFetch } from '@workspace/api-client-react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Edit2, Trash2, Search, Clock, Image as ImageIcon } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ImageUploadCompact } from '@/components/ImageUpload';

export default function AdminServices() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  
  const { data: services, isLoading } = useListServices(undefined, { query: { queryKey: getListServicesQueryKey() } });

  // Distinct categories currently in use — used for filter chips and datalist suggestions
  const { data: categorySuggestions = [] } = useQuery<string[]>({
    queryKey: ['service-categories'],
    queryFn: () => customFetch('/api/services/categories'),
    staleTime: 60_000,
  });
  
  const createService = useCreateService();
  const updateService = useUpdateService();
  const deleteService = useDeleteService();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    description: '',
    imageUrl: null as string | null,
    price: '',
    durationMinutes: '30',
    active: true,
    sortOrder: '0',
  });

  const set = (key: string, value: any) => setFormData(prev => ({ ...prev, [key]: value }));

  const handleOpenDialog = (service?: Service) => {
    if (service) {
      setEditingService(service);
      setFormData({
        name: service.name,
        category: service.category,
        description: service.description || '',
        imageUrl: (service as any).imageUrl || null,
        price: service.price.toString(),
        durationMinutes: service.durationMinutes.toString(),
        active: service.active,
        sortOrder: ((service as any).sortOrder ?? 0).toString(),
      });
    } else {
      setEditingService(null);
      setFormData({ name: '', category: '', description: '', imageUrl: null, price: '', durationMinutes: '30', active: true, sortOrder: '0' });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.category.trim()) { toast({ variant: 'destructive', title: 'Informe uma categoria' }); return; }
    try {
      const payload = {
        name: formData.name,
        category: formData.category.trim(),
        description: formData.description,
        imageUrl: formData.imageUrl,
        price: parseFloat(formData.price),
        durationMinutes: parseInt(formData.durationMinutes),
        active: formData.active,
        sortOrder: parseInt(formData.sortOrder) || 0,
      };
      if (editingService) {
        await updateService.mutateAsync({ id: editingService.id, data: payload as any });
        toast({ title: 'Serviço atualizado' });
      } else {
        await createService.mutateAsync({ data: payload as any });
        toast({ title: 'Serviço criado' });
      }
      queryClient.invalidateQueries({ queryKey: getListServicesQueryKey() });
      queryClient.invalidateQueries({ queryKey: ['service-categories'] });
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

  const allCategories = Array.from(new Set([
    ...categorySuggestions,
    ...(services?.map(s => s.category) ?? []),
  ])).filter(Boolean).sort();

  const filteredServices = (services ?? []).filter(s => {
    const matchSearch = !searchTerm || s.name.toLowerCase().includes(searchTerm.toLowerCase()) || s.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchCat = !filterCategory || s.category === filterCategory;
    return matchSearch && matchCat;
  });

  const fmt = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Catálogo de Serviços</h1>
          <p className="text-muted-foreground mt-1">Gerencie os serviços oferecidos — categorias são livres, sem limite</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" /> Novo Serviço
        </Button>
      </div>

      {/* Search + category filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex items-center space-x-2 bg-card border border-border rounded-md px-3 py-2 flex-1 max-w-md">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <input className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
            placeholder="Buscar serviços..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
        </div>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setFilterCategory('')}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${!filterCategory ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/50'}`}>
            Todos
          </button>
          {allCategories.map(cat => (
            <button key={cat} onClick={() => setFilterCategory(cat === filterCategory ? '' : cat)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${filterCategory === cat ? 'bg-primary text-primary-foreground border-primary' : 'border-border hover:border-primary/50'}`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-4 text-sm text-muted-foreground">
        <span>{filteredServices.length} serviço{filteredServices.length !== 1 ? 's' : ''}</span>
        <span>·</span>
        <span>{filteredServices.filter(s => s.active).length} ativo{filteredServices.filter(s => s.active).length !== 1 ? 's' : ''}</span>
        <span>·</span>
        <span>{allCategories.length} categoria{allCategories.length !== 1 ? 's' : ''}</span>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : filteredServices.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground">
          <p className="text-lg font-medium">Nenhum serviço encontrado</p>
          <p className="text-sm mt-1">Crie o primeiro serviço ou ajuste os filtros</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredServices.map(service => (
            <Card key={service.id} className={`overflow-hidden transition-all ${!service.active ? 'opacity-60 grayscale' : ''}`}>
              <CardContent className="p-0">
                {/* Service image */}
                {(service as any).imageUrl ? (
                  <div className="h-36 overflow-hidden bg-muted">
                    <img src={(service as any).imageUrl} alt={service.name} className="w-full h-full object-cover" />
                  </div>
                ) : (
                  <div className="h-20 bg-gradient-to-br from-primary/10 to-primary/5 flex items-center justify-center border-b border-border">
                    <ImageIcon className="h-6 w-6 text-primary/30" />
                  </div>
                )}
                <div className="p-5">
                  <div className="flex justify-between items-start mb-2">
                    <Badge variant="outline" className="text-xs font-semibold">{service.category}</Badge>
                    <div className="flex gap-1">
                      {!service.active && <Badge variant="destructive" className="text-xs">Inativo</Badge>}
                      <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => handleOpenDialog(service)}>
                        <Edit2 className="h-3.5 w-3.5" />
                      </Button>
                      {service.active && (
                        <Button variant="ghost" size="icon" className="h-7 w-7 hover:text-destructive" onClick={() => handleDelete(service.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <h3 className="font-bold text-base leading-tight mb-1">{service.name}</h3>
                  <p className="text-sm text-muted-foreground line-clamp-2 h-10 mb-4">{service.description}</p>
                  <div className="flex items-center justify-between pt-3 border-t border-border">
                    <span className="text-sm text-muted-foreground flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {service.durationMinutes} min</span>
                    <span className="font-bold text-lg text-primary">{fmt(service.price)}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Form Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[540px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingService ? 'Editar Serviço' : 'Novo Serviço'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-2">

            <ImageUploadCompact
              label="Foto do serviço (opcional)"
              value={formData.imageUrl}
              onChange={v => set('imageUrl', v)}
            />

            <div className="space-y-2">
              <Label htmlFor="name">Nome do Serviço *</Label>
              <Input id="name" value={formData.name} onChange={e => set('name', e.target.value)} required placeholder="Ex: Corte degradê" />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Categoria *</Label>
                <Input
                  id="category"
                  list="cat-suggestions"
                  value={formData.category}
                  onChange={e => set('category', e.target.value)}
                  required
                  placeholder="Ex: Cabelo, Barba…"
                />
                <datalist id="cat-suggestions">
                  {allCategories.map(c => <option key={c} value={c} />)}
                </datalist>
                <p className="text-xs text-muted-foreground">Livre — crie novas categorias digitando</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Preço (R$) *</Label>
                <Input id="price" type="number" step="0.01" min="0" value={formData.price} onChange={e => set('price', e.target.value)} required />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="duration">Duração (minutos) *</Label>
                <select
                  id="duration"
                  className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={formData.durationMinutes}
                  onChange={e => set('durationMinutes', e.target.value)}
                >
                  {[15,20,30,45,60,90,120].map(v => (
                    <option key={v} value={v}>{v < 60 ? `${v} min` : `${v/60}h${v%60 ? ` ${v%60}min` : ''}`}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="sortOrder">Ordem de exibição</Label>
                <Input id="sortOrder" type="number" min="0" value={formData.sortOrder} onChange={e => set('sortOrder', e.target.value)} placeholder="0 = primeiro" />
                <p className="text-xs text-muted-foreground">Menor número aparece primeiro</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Textarea id="description" value={formData.description} onChange={e => set('description', e.target.value)} className="resize-none h-20" placeholder="Descreva o serviço…" />
            </div>

            {editingService && (
              <div className="flex items-center justify-between p-3 border rounded-md">
                <div className="space-y-0.5">
                  <Label>Status do Serviço</Label>
                  <p className="text-xs text-muted-foreground">Serviços inativos não aparecem para agendamento.</p>
                </div>
                <Switch checked={formData.active} onCheckedChange={v => set('active', v)} />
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
