import { useState, useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Trash2, Image as ImageIcon } from 'lucide-react';

type GalleryItem = { id: string; url: string; caption: string | null; sortOrder: number; active: boolean; createdAt: string };

export default function AdminGallery() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: items, isLoading } = useQuery({
    queryKey: ['gallery', 'all'],
    queryFn: () => customFetch<GalleryItem[]>('/api/gallery/all')
  });

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const [newUrl, setNewUrl] = useState('');
  const [newCaption, setNewCaption] = useState('');
  const [newSortOrder, setNewSortOrder] = useState('0');

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setIsAdding(true);
      await customFetch('/api/gallery', { 
        method: 'POST', 
        body: JSON.stringify({ url: newUrl, caption: newCaption, sortOrder: parseInt(newSortOrder) || 0 }) 
      });
      toast({ title: 'Foto adicionada com sucesso' });
      setIsAddOpen(false);
      setNewUrl(''); setNewCaption(''); setNewSortOrder('0');
      queryClient.invalidateQueries({ queryKey: ['gallery', 'all'] });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao adicionar', description: error.message });
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleActive = useCallback(async (item: GalleryItem) => {
    try {
      await customFetch(`/api/gallery/${item.id}`, {
        method: 'PUT',
        body: JSON.stringify({ active: !item.active, caption: item.caption, sortOrder: item.sortOrder })
      });
      toast({ title: 'Status atualizado' });
      queryClient.invalidateQueries({ queryKey: ['gallery', 'all'] });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao atualizar', description: error.message });
    }
  }, [queryClient, toast]);

  const handleDelete = async () => {
    if (!deleteConfirmId) return;
    try {
      setIsDeleting(true);
      await customFetch(`/api/gallery/${deleteConfirmId}`, { method: 'DELETE' });
      toast({ title: 'Foto removida' });
      setDeleteConfirmId(null);
      queryClient.invalidateQueries({ queryKey: ['gallery', 'all'] });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro ao remover', description: error.message });
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Galeria</h1>
          <p className="text-muted-foreground mt-1">Gerencie as fotos da landing page</p>
        </div>
        <Button onClick={() => setIsAddOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Nova Foto
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : items && items.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {items.map(item => (
            <Card key={item.id} className={`overflow-hidden transition-all ${!item.active ? 'opacity-60' : ''}`}>
              <div className="aspect-square relative bg-muted flex items-center justify-center">
                <img 
                  src={item.url} 
                  alt={item.caption || 'Galeria'} 
                  className="w-full h-full object-cover"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 24 24" fill="none" stroke="%23666" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>';
                  }}
                />
                {!item.active && (
                  <div className="absolute top-2 right-2 bg-background/80 backdrop-blur-sm text-xs px-2 py-1 rounded-md font-medium">
                    Inativo
                  </div>
                )}
              </div>
              <CardContent className="p-4 space-y-4">
                {item.caption && <p className="text-sm font-medium line-clamp-2">{item.caption}</p>}
                
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <div className="flex items-center gap-2">
                    <Switch checked={item.active} onCheckedChange={() => handleToggleActive(item)} />
                    <span className="text-xs text-muted-foreground">{item.active ? 'Ativo' : 'Inativo'}</span>
                  </div>
                  <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => setDeleteConfirmId(item.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <ImageIcon className="h-12 w-12 text-muted-foreground mb-4 opacity-20" />
            <p className="text-lg font-medium">Nenhuma foto adicionada</p>
            <p className="text-muted-foreground text-sm max-w-sm mb-6">Adicione a primeira foto para exibi-la na galeria da landing page.</p>
            <Button onClick={() => setIsAddOpen(true)}>Adicionar Foto</Button>
          </CardContent>
        </Card>
      )}

      {/* Add Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Adicionar Nova Foto</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="url">URL da Imagem</Label>
              <Input id="url" placeholder="https://..." value={newUrl} onChange={e => setNewUrl(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="caption">Legenda (Opcional)</Label>
              <Input id="caption" value={newCaption} onChange={e => setNewCaption(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sortOrder">Ordem de Exibição</Label>
              <Input id="sortOrder" type="number" value={newSortOrder} onChange={e => setNewSortOrder(e.target.value)} />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={isAdding}>
                {isAdding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Adicionar Foto
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={(open) => !open && setDeleteConfirmId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remover Foto</DialogTitle>
          </DialogHeader>
          <p className="py-4 text-sm text-muted-foreground">Tem certeza que deseja remover esta foto? Essa ação não pode ser desfeita.</p>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteConfirmId(null)}>Cancelar</Button>
            <Button type="button" variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Remover
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
