import { useState, useCallback, useRef } from 'react';
import { useListProducts, getListProductsQueryKey, useCreateProduct, useUpdateProduct, useCreateProductMovement, Product } from '@workspace/api-client-react';
import { customFetch } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Edit2, Search, ArrowDownUp, AlertTriangle, Package, Upload, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useQueryClient } from '@tanstack/react-query';

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function ImageUploadInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (url: string) => void;
}) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      toast({ variant: 'destructive', title: 'Formato inválido', description: 'Use JPEG, PNG ou WebP' });
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast({ variant: 'destructive', title: 'Arquivo muito grande', description: 'Limite: 5 MB' });
      return;
    }
    setIsUploading(true);
    try {
      const { uploadURL, objectPath } = await customFetch<{ uploadURL: string; objectPath: string }>('/api/inventory/upload-image', {
        method: 'POST',
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      const putResponse = await fetch(uploadURL, {
        method: 'PUT',
        body: file,
        headers: { 'Content-Type': file.type },
      });
      if (!putResponse.ok) throw new Error('Falha ao enviar arquivo');
      onChange(`/api/storage${objectPath}`);
    } catch (err: any) {
      toast({ variant: 'destructive', title: 'Erro no upload', description: err.message });
    } finally {
      setIsUploading(false);
    }
  }, [onChange, toast]);

  return (
    <div className="space-y-2">
      {value ? (
        <div className="relative group w-32 h-32 rounded-lg overflow-hidden border border-border bg-muted flex-shrink-0">
          <img src={value} alt="Preview" className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            className="absolute top-1 right-1 bg-background/80 backdrop-blur-sm rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ) : (
        <div
          className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-colors"
          onClick={() => inputRef.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => {
            e.preventDefault();
            const file = e.dataTransfer.files[0];
            if (file) handleFile(file);
          }}
        >
          {isUploading ? (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span className="text-xs">Enviando...</span>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-muted-foreground">
              <Upload className="h-6 w-6 opacity-40" />
              <p className="text-xs font-medium">Arraste ou clique</p>
              <p className="text-xs opacity-60">JPEG, PNG, WebP · máx. 5 MB</p>
            </div>
          )}
        </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={e => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}

export default function AdminInventory() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState('');
  
  const { data: products, isLoading } = useListProducts({}, { query: { queryKey: getListProductsQueryKey() } });
  
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const createMovement = useCreateProductMovement();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  
  // Product Form
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    description: '',
    imageUrl: '',
    sku: '',
    unit: 'un',
    minStock: '5',
    costPrice: '',
    salePrice: ''
  });

  // Movement Form
  const [movementData, setMovementData] = useState({
    productId: '',
    type: 'in',
    quantity: '1',
    reason: ''
  });

  const handleOpenDialog = (product?: Product) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        category: product.category,
        description: (product as any).description || '',
        imageUrl: (product as any).imageUrl || '',
        sku: product.sku || '',
        unit: product.unit,
        minStock: product.minStock.toString(),
        costPrice: product.costPrice.toString(),
        salePrice: product.salePrice?.toString() || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        category: '',
        description: '',
        imageUrl: '',
        sku: '',
        unit: 'un',
        minStock: '5',
        costPrice: '',
        salePrice: ''
      });
    }
    setIsDialogOpen(true);
  };

  const handleOpenMovement = (product: Product) => {
    setMovementData({
      productId: product.id,
      type: 'in',
      quantity: '1',
      reason: ''
    });
    setEditingProduct(product);
    setIsMovementDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name,
        category: formData.category,
        description: formData.description,
        imageUrl: formData.imageUrl,
        sku: formData.sku,
        unit: formData.unit,
        minStock: parseInt(formData.minStock),
        costPrice: parseFloat(formData.costPrice),
        salePrice: formData.salePrice ? parseFloat(formData.salePrice) : undefined
      } as any;

      if (editingProduct) {
        await updateProduct.mutateAsync({ id: editingProduct.id, data: payload });
        toast({ title: 'Produto atualizado' });
      } else {
        await createProduct.mutateAsync({ data: payload });
        toast({ title: 'Produto cadastrado' });
      }
      
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      setIsDialogOpen(false);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  const handleMovementSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createMovement.mutateAsync({
        id: movementData.productId,
        data: {
          type: movementData.type as 'in' | 'out' | 'adjustment',
          quantity: parseFloat(movementData.quantity),
          reason: movementData.reason
        }
      });
      toast({ title: 'Movimentação registrada com sucesso' });
      queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
      setIsMovementDialogOpen(false);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  const filteredProducts = products?.filter(p => 
    p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    p.category.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.sku && p.sku.toLowerCase().includes(searchTerm.toLowerCase()))
  ) || [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Estoque</h1>
          <p className="text-muted-foreground mt-1">Controle de produtos e insumos</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" /> Novo Produto
        </Button>
      </div>

      <div className="flex items-center space-x-2 bg-card border border-border rounded-md px-3 py-2 max-w-md">
        <Search className="h-4 w-4 text-muted-foreground" />
        <input 
          className="flex-1 bg-transparent border-none outline-none text-sm placeholder:text-muted-foreground"
          placeholder="Buscar produtos, SKU, categorias..."
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <div className="bg-card border border-border rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-6 py-4 font-medium">Produto</th>
                  <th className="px-6 py-4 font-medium">Categoria</th>
                  <th className="px-6 py-4 font-medium">Estoque</th>
                  <th className="px-6 py-4 font-medium">Preço Custo</th>
                  <th className="px-6 py-4 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map(product => {
                  const isLowStock = product.stockQuantity <= product.minStock;
                  return (
                    <tr key={product.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                      <td className="px-6 py-4">
                        <div className="font-bold flex items-center gap-2">
                          {(product as any).imageUrl && (
                            <img src={(product as any).imageUrl} alt={product.name} className="h-8 w-8 rounded object-cover" />
                          )}
                          <div>
                            {product.name}
                            <div className="text-xs text-muted-foreground font-mono">{product.sku || 'Sem SKU'}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant="outline">{product.category}</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold text-base ${isLowStock ? 'text-destructive' : ''}`}>
                            {product.stockQuantity} <span className="text-xs font-normal text-muted-foreground">{product.unit}</span>
                          </span>
                          {isLowStock && (
                            <AlertTriangle className="h-4 w-4 text-destructive" aria-label="Estoque Baixo" />
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 font-medium text-muted-foreground">
                        {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(product.costPrice)}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button variant="outline" size="sm" className="h-8 text-xs font-semibold" onClick={() => handleOpenMovement(product)}>
                            <ArrowDownUp className="h-3 w-3 mr-1" /> Mover
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenDialog(product)}>
                            <Edit2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                      <Package className="h-12 w-12 mx-auto mb-3 opacity-20" />
                      Nenhum produto encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Product Form Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProduct ? 'Editar Produto' : 'Novo Produto'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome do Produto</Label>
              <Input id="name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="category">Categoria</Label>
                <Input id="category" placeholder="Ex: Shampoos, Pomadas..." value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="sku">SKU (Código)</Label>
                <Input id="sku" value={formData.sku} onChange={e => setFormData({...formData, sku: e.target.value})} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Descrição</Label>
              <Input id="description" placeholder="Breve descrição do produto..." value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} />
            </div>

            <div className="space-y-2">
              <Label>Imagem do Produto</Label>
              <ImageUploadInput
                value={formData.imageUrl}
                onChange={url => setFormData({ ...formData, imageUrl: url })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="unit">Unidade de Medida</Label>
                <Select value={formData.unit} onValueChange={v => setFormData({...formData, unit: v})}>
                  <SelectTrigger id="unit">
                    <SelectValue placeholder="Unidade" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="un">Unidade (un)</SelectItem>
                    <SelectItem value="ml">Mililitros (ml)</SelectItem>
                    <SelectItem value="g">Gramas (g)</SelectItem>
                    <SelectItem value="L">Litros (L)</SelectItem>
                    <SelectItem value="kg">Quilos (kg)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="minStock">Estoque Mínimo (Alerta)</Label>
                <Input id="minStock" type="number" min="0" value={formData.minStock} onChange={e => setFormData({...formData, minStock: e.target.value})} required />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="costPrice">Preço de Custo (R$)</Label>
                <Input id="costPrice" type="number" step="0.01" min="0" value={formData.costPrice} onChange={e => setFormData({...formData, costPrice: e.target.value})} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salePrice">Preço de Venda (R$) *Opcional</Label>
                <Input id="salePrice" type="number" step="0.01" min="0" value={formData.salePrice} onChange={e => setFormData({...formData, salePrice: e.target.value})} />
              </div>
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createProduct.isPending || updateProduct.isPending}>
                {(createProduct.isPending || updateProduct.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Movement Dialog */}
      <Dialog open={isMovementDialogOpen} onOpenChange={setIsMovementDialogOpen}>
        <DialogContent className="sm:max-w-[400px]">
          <DialogHeader>
            <DialogTitle>Movimentar Estoque</DialogTitle>
            <p className="text-sm text-muted-foreground font-medium">{editingProduct?.name}</p>
          </DialogHeader>
          <form onSubmit={handleMovementSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="type">Tipo de Movimento</Label>
              <Select value={movementData.type} onValueChange={v => setMovementData({...movementData, type: v})}>
                <SelectTrigger id="type">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Entrada (Compra/Reposição)</SelectItem>
                  <SelectItem value="out">Saída (Consumo/Venda)</SelectItem>
                  <SelectItem value="adjustment">Ajuste (Balanço)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="quantity">Quantidade ({editingProduct?.unit})</Label>
              <Input id="quantity" type="number" step="0.01" min="0.01" value={movementData.quantity} onChange={e => setMovementData({...movementData, quantity: e.target.value})} required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="reason">Motivo / Observação</Label>
              <Input id="reason" placeholder="Ex: Compra NF 1234" value={movementData.reason} onChange={e => setMovementData({...movementData, reason: e.target.value})} required />
            </div>

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsMovementDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createMovement.isPending}>
                {createMovement.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Registrar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
