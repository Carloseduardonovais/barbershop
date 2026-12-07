import React, { useState, useCallback, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import {
  Loader2, Plus, Edit2, Search, ArrowUpDown, AlertTriangle, Package,
  Upload, X, ChevronDown, ChevronRight, History, Tag, DollarSign,
  TrendingDown, ShoppingCart, Boxes, Archive, RotateCcw,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ─── Types ─────────────────────────────────────────────────────────────────────
interface Product {
  id: string; name: string; description: string | null; category: string;
  type: string; imageUrl: string | null; sku: string | null; unit: string;
  stockQuantity: number; reservedQuantity: number; availableQuantity: number;
  minStock: number; costPrice: number; salePrice: number | null;
  forSale: boolean; active: boolean; createdAt: string;
}
interface Category {
  id: string; name: string; description: string | null; color: string;
  scope: string; active: boolean; sortOrder: number;
}
interface Movement {
  id: string; type: string; quantity: number; reason: string;
  performedByName: string | null; appointmentId: string | null; createdAt: string;
}
interface InventoryStats {
  totalProducts: number; totalStockValue: number; lowStockCount: number;
  noStockCount: number; pendingReservations: number;
  topSold: { productId: string; name: string; quantity: number }[];
}

// ─── Constants ─────────────────────────────────────────────────────────────────
const UNITS = ['un', 'ml', 'g', 'L', 'kg', 'par', 'cx', 'pct'];
const MOVEMENT_TYPES = [
  { value: 'in', label: '↑ Entrada (Compra/Reposição)', color: 'text-emerald-600' },
  { value: 'out', label: '↓ Saída Manual', color: 'text-orange-600' },
  { value: 'adjustment', label: '≈ Ajuste de Balanço', color: 'text-blue-600' },
  { value: 'sale', label: '$ Venda Avulsa', color: 'text-primary' },
  { value: 'consumption', label: '✂ Consumo em Atendimento', color: 'text-purple-600' },
];

const MOVEMENT_LABELS: Record<string, { label: string; color: string }> = {
  in: { label: 'Entrada', color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30' },
  out: { label: 'Saída', color: 'text-orange-600 bg-orange-50 dark:bg-orange-950/30' },
  adjustment: { label: 'Ajuste', color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/30' },
  sale: { label: 'Venda', color: 'text-primary bg-primary/5' },
  consumption: { label: 'Consumo', color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/30' },
  reservation: { label: 'Reserva', color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/30' },
  reservation_fulfilled: { label: 'Reserva → Retirada', color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/30' },
  reservation_cancelled: { label: 'Reserva Cancelada', color: 'text-muted-foreground bg-muted' },
};

const fmt = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// ─── Image Upload ──────────────────────────────────────────────────────────────
function ImageUpload({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const handleFile = useCallback(async (file: File) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast({ variant: 'destructive', title: 'Formato inválido', description: 'Use JPEG, PNG ou WebP' }); return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ variant: 'destructive', title: 'Arquivo muito grande', description: 'Máx. 5 MB' }); return;
    }
    setUploading(true);
    try {
      const { uploadURL, objectPath } = await customFetch<{ uploadURL: string; objectPath: string }>('/api/inventory/upload-image', {
        method: 'POST', body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      const r = await fetch(uploadURL, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } });
      if (!r.ok) throw new Error('Falha ao enviar arquivo');
      onChange(`/api/storage${objectPath}`);
    } catch (e: any) {
      toast({ variant: 'destructive', title: 'Erro no upload', description: e.message });
    } finally { setUploading(false); }
  }, [onChange, toast]);

  if (value) return (
    <div className="relative group w-28 h-28 rounded-lg overflow-hidden border border-border">
      <img src={value} alt="Produto" className="w-full h-full object-cover" />
      <button type="button" onClick={() => onChange('')}
        className="absolute top-1 right-1 bg-background/80 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
        <X className="h-3 w-3" />
      </button>
    </div>
  );

  return (
    <>
      <div onClick={() => ref.current?.click()} onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
        className="border-2 border-dashed border-border rounded-lg p-5 text-center cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-colors">
        {uploading ? <Loader2 className="h-5 w-5 animate-spin mx-auto text-muted-foreground" /> :
          <div className="flex flex-col items-center gap-1 text-muted-foreground">
            <Upload className="h-5 w-5 opacity-40" />
            <p className="text-xs">Arraste ou clique · JPEG/PNG/WebP · 5 MB</p>
          </div>}
      </div>
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }} />
    </>
  );
}

// ─── Stock gauge ───────────────────────────────────────────────────────────────
function StockGauge({ current, reserved, min, unit }: { current: number; reserved: number; min: number; unit: string }) {
  const available = Math.max(0, current - reserved);
  const pct = min > 0 ? Math.min(100, (available / min) * 100) : 100;
  const isLow = available <= min && min > 0;
  const isEmpty = available === 0;
  const color = isEmpty ? 'bg-destructive' : isLow ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="space-y-1 min-w-[120px]">
      <div className="flex items-baseline gap-1">
        <span className={cn('text-base font-bold', isEmpty ? 'text-destructive' : isLow ? 'text-amber-600' : '')}>
          {available}
        </span>
        {reserved > 0 && <span className="text-xs text-muted-foreground">({reserved} res.)</span>}
        <span className="text-xs text-muted-foreground">{unit}</span>
        {isLow && !isEmpty && <AlertTriangle className="h-3 w-3 text-amber-500" />}
        {isEmpty && <AlertTriangle className="h-3 w-3 text-destructive" />}
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden w-24">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[10px] text-muted-foreground">Mín: {min} {unit}</p>
    </div>
  );
}

// ─── Movement History Panel ────────────────────────────────────────────────────
function MovementHistory({ productId }: { productId: string }) {
  const { data, isLoading } = useQuery<Movement[]>({
    queryKey: ['movements', productId],
    queryFn: () => customFetch<Movement[]>(`/api/inventory/${productId}/movements?limit=30`),
    staleTime: 30_000,
  });

  if (isLoading) return <div className="flex justify-center py-6"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  if (!data?.length) return <p className="text-sm text-muted-foreground text-center py-6">Nenhuma movimentação registrada</p>;

  return (
    <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
      {data.map(m => {
        const mt = MOVEMENT_LABELS[m.type] ?? { label: m.type, color: 'text-muted-foreground bg-muted' };
        const isIn = ['in', 'reservation_cancelled'].includes(m.type);
        return (
          <div key={m.id} className="flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-muted/40 transition-colors">
            <Badge className={cn('text-[10px] shrink-0 mt-0.5', mt.color)}>{mt.label}</Badge>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-muted-foreground truncate">{m.reason}</p>
              {m.performedByName && <p className="text-[10px] text-muted-foreground/70">por {m.performedByName}</p>}
            </div>
            <span className={cn('text-sm font-bold shrink-0', isIn ? 'text-emerald-600' : 'text-orange-600')}>
              {isIn ? '+' : '-'}{m.quantity}
            </span>
            <span className="text-[10px] text-muted-foreground shrink-0">
              {format(new Date(m.createdAt), 'dd/MM HH:mm', { locale: ptBR })}
            </span>
          </div>
        );
      })}
    </div>
  );
}

// ─── Default form state ─────────────────────────────────────────────────────────
const defaultForm = { name: '', category: '', type: 'product', description: '', imageUrl: '', sku: '', unit: 'un', minStock: '5', stockQuantity: '0', costPrice: '', salePrice: '', forSale: false, active: true };

const PRODUCT_TYPES = [
  { value: 'product',           label: 'Produto (uso geral)' },
  { value: 'food',              label: 'Alimento' },
  { value: 'beverage',          label: 'Bebida' },
  { value: 'service_material',  label: 'Material de serviço' },
  { value: 'accessory',         label: 'Acessório' },
];

const SCOPE_OPTIONS = [
  { value: 'product', label: 'Produtos' },
  { value: 'food',    label: 'Alimentos/Bebidas' },
  { value: 'service', label: 'Serviços' },
  { value: 'all',     label: 'Todos' },
];

// ─── Main Component ────────────────────────────────────────────────────────────
export default function AdminEstoque() {
  const { toast } = useToast();
  const qc = useQueryClient();

  // Filters
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all'); // all | active | inactive | lowStock | noStock
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Dialogs
  const [productDialog, setProductDialog] = useState(false);
  const [movementDialog, setMovementDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState({ ...defaultForm });
  const [movForm, setMovForm] = useState({ type: 'in', quantity: '1', reason: '' });

  // Category dialog
  const [catDialog, setCatDialog] = useState(false);
  const [catForm, setCatForm] = useState({ name: '', description: '', color: '#6366f1', scope: 'product', active: true, sortOrder: '0' });

  // ── Queries
  const { data: stats } = useQuery<InventoryStats>({ queryKey: ['inv-stats'], queryFn: () => customFetch('/api/inventory/stats') });
  const { data: categories = [] } = useQuery<Category[]>({ queryKey: ['categories'], queryFn: () => customFetch('/api/inventory/categories') });

  const buildFilters = () => {
    const p = new URLSearchParams();
    if (filterCategory !== 'all') p.set('category', filterCategory);
    if (filterStatus === 'active') p.set('active', 'true');
    if (filterStatus === 'inactive') p.set('active', 'false');
    if (filterStatus === 'lowStock') p.set('lowStock', 'true');
    if (filterStatus === 'noStock') p.set('noStock', 'true');
    return p.toString();
  };

  const { data: products = [], isLoading } = useQuery<Product[]>({
    queryKey: ['products', filterCategory, filterStatus],
    queryFn: () => customFetch(`/api/inventory?${buildFilters()}`),
  });

  const filtered = products.filter(p =>
    !search || p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku?.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['inv-stats'] });
  };

  // ── Mutations
  const saveProduct = useMutation({
    mutationFn: async (body: any) => {
      const { stockQuantity, ...data } = body;
      const saved: any = editingProduct
        ? await customFetch(`/api/inventory/${editingProduct.id}`, { method: 'PUT', body: JSON.stringify(data) })
        : await customFetch('/api/inventory', { method: 'POST', body: JSON.stringify(data) });
      const current = editingProduct ? Number(editingProduct.stockQuantity) : 0;
      if (Number.isFinite(stockQuantity) && stockQuantity >= 0 && stockQuantity !== current) {
        await customFetch(`/api/inventory/${editingProduct?.id ?? saved.id}/movements`, {
          method: 'POST',
          body: JSON.stringify({ type: 'adjustment', quantity: stockQuantity, reason: editingProduct ? 'Ajuste manual (edição do produto)' : 'Estoque inicial' }),
        });
      }
      return saved;
    },
    onSuccess: () => { toast({ title: editingProduct ? 'Produto atualizado' : 'Produto cadastrado' }); setProductDialog(false); invalidate(); },
    onError: (e: any) => toast({ variant: 'destructive', title: 'Erro', description: e.message }),
  });

  const deleteProduct = useMutation({
    mutationFn: (id: string) => customFetch(`/api/inventory/${id}`, { method: 'DELETE' }),
    onSuccess: () => { toast({ title: 'Produto desativado' }); invalidate(); },
  });

  const saveMovement = useMutation({
    mutationFn: (body: any) => customFetch(`/api/inventory/${editingProduct!.id}/movements`, { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => {
      toast({ title: 'Movimentação registrada' });
      setMovementDialog(false);
      invalidate();
      qc.invalidateQueries({ queryKey: ['movements', editingProduct?.id] });
    },
    onError: (e: any) => toast({ variant: 'destructive', title: 'Erro', description: e.message }),
  });

  const saveCategory = useMutation({
    mutationFn: (body: any) => customFetch('/api/inventory/categories', { method: 'POST', body: JSON.stringify(body) }),
    onSuccess: () => { toast({ title: 'Categoria criada' }); setCatDialog(false); setCatForm({ name: '', description: '', color: '#6366f1', scope: 'product', active: true, sortOrder: '0' }); qc.invalidateQueries({ queryKey: ['categories'] }); },
    onError: (e: any) => toast({ variant: 'destructive', title: 'Erro', description: e.message }),
  });

  const deleteCategory = useMutation({
    mutationFn: (id: string) => customFetch(`/api/inventory/categories/${id}`, { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] }),
  });

  // ── Handlers
  const openCreate = () => { setEditingProduct(null); setForm({ ...defaultForm }); setProductDialog(true); };
  const openEdit = (p: Product) => {
    setEditingProduct(p);
    setForm({ name: p.name, category: p.category, type: p.type ?? 'product', description: p.description ?? '', imageUrl: p.imageUrl ?? '', sku: p.sku ?? '', unit: p.unit, minStock: String(p.minStock), stockQuantity: String(p.stockQuantity), costPrice: String(p.costPrice), salePrice: p.salePrice ? String(p.salePrice) : '', forSale: p.forSale, active: p.active });
    setProductDialog(true);
  };
  const openMovement = (p: Product) => { setEditingProduct(p); setMovForm({ type: 'in', quantity: '1', reason: '' }); setMovementDialog(true); };

  const handleSaveProduct = () => {
    if (!form.name || !form.category || !form.unit || !form.costPrice) {
      toast({ variant: 'destructive', title: 'Preencha os campos obrigatórios' }); return;
    }
    saveProduct.mutate({ ...form, minStock: Number(form.minStock), stockQuantity: form.stockQuantity === '' ? NaN : Number(form.stockQuantity), costPrice: Number(form.costPrice), salePrice: form.salePrice ? Number(form.salePrice) : null });
  };

  const handleSaveMovement = () => {
    if (!movForm.quantity || !movForm.reason) { toast({ variant: 'destructive', title: 'Preencha todos os campos' }); return; }
    saveMovement.mutate({ type: movForm.type, quantity: Number(movForm.quantity), reason: movForm.reason });
  };

  // ── Stock status label
  const stockBadge = (p: Product) => {
    if (p.availableQuantity === 0) return <Badge variant="destructive" className="text-[10px]">Sem estoque</Badge>;
    if (p.availableQuantity <= p.minStock && p.minStock > 0) return <Badge className="text-[10px] bg-amber-500 hover:bg-amber-500">Estoque baixo</Badge>;
    return <Badge variant="outline" className="text-[10px] text-emerald-600 border-emerald-500/30">OK</Badge>;
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 pb-10">
      {/* Header + KPIs */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h1 className="text-3xl font-serif font-bold">Estoque</h1>
            <p className="text-muted-foreground text-sm mt-0.5">Controle completo de produtos e insumos</p>
          </div>
          <Button onClick={openCreate}><Plus className="h-4 w-4 mr-2" /> Novo Produto</Button>
        </div>

        {/* KPI bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: 'Produtos ativos', value: stats?.totalProducts ?? '—', icon: Boxes, color: '' },
            { label: 'Valor do estoque', value: stats ? fmt(stats.totalStockValue) : '—', icon: DollarSign, color: 'text-primary' },
            { label: 'Estoque baixo', value: stats?.lowStockCount ?? '—', icon: TrendingDown, color: 'text-amber-600' },
            { label: 'Sem estoque', value: stats?.noStockCount ?? '—', icon: Archive, color: 'text-destructive' },
            { label: 'Reservas pendentes', value: stats?.pendingReservations ?? '—', icon: ShoppingCart, color: 'text-cyan-600' },
          ].map(({ label, value, icon: Icon, color }) => (
            <Card key={label} className="py-3 px-4">
              <div className="flex items-center gap-2">
                <Icon className={cn('h-4 w-4 shrink-0', color || 'text-muted-foreground')} />
                <div>
                  <p className={cn('text-lg font-bold leading-tight', color)}>{value}</p>
                  <p className="text-[10px] text-muted-foreground">{label}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="products">
        <TabsList>
          <TabsTrigger value="products">Produtos</TabsTrigger>
          <TabsTrigger value="categories">Categorias</TabsTrigger>
        </TabsList>

        {/* ── TAB: PRODUCTS ─────────────────────────────────────────── */}
        <TabsContent value="products" className="space-y-4 mt-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-3 py-2 min-w-[200px] flex-1">
              <Search className="h-4 w-4 text-muted-foreground shrink-0" />
              <input className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
                placeholder="Buscar produto, SKU..." value={search} onChange={e => setSearch(e.target.value)} />
              {search && <button onClick={() => setSearch('')}><X className="h-3.5 w-3.5 text-muted-foreground" /></button>}
            </div>
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Categoria" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="w-44"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="inactive">Inativos</SelectItem>
                <SelectItem value="lowStock">Estoque baixo</SelectItem>
                <SelectItem value="noStock">Sem estoque</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          {isLoading ? (
            <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
          ) : (
            <div className="bg-card border border-border rounded-xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b border-border">
                    <tr>
                      <th className="px-4 py-3 w-8" />
                      <th className="px-4 py-3">Produto</th>
                      <th className="px-4 py-3">Categoria</th>
                      <th className="px-4 py-3">Estoque Disponível</th>
                      <th className="px-4 py-3">Preço Custo</th>
                      <th className="px-4 py-3">Preço Venda</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map(p => {
                      const expanded = expandedId === p.id;
                      return (
                        <React.Fragment key={p.id}>
                          <tr className={cn('border-b border-border last:border-0 hover:bg-muted/20 transition-colors', !p.active && 'opacity-50')}>
                            {/* Expand toggle */}
                            <td className="px-4 py-3">
                              <button onClick={() => setExpandedId(expanded ? null : p.id)}
                                className="text-muted-foreground hover:text-foreground transition-colors">
                                {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                              </button>
                            </td>
                            {/* Product info */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {p.imageUrl
                                  ? <img src={p.imageUrl} alt={p.name} className="h-10 w-10 rounded-lg object-cover shrink-0 border border-border" />
                                  : <div className="h-10 w-10 rounded-lg bg-muted flex items-center justify-center shrink-0"><Package className="h-5 w-5 text-muted-foreground/40" /></div>}
                                <div>
                                  <p className="font-semibold leading-tight">{p.name}</p>
                                  <p className="text-[10px] font-mono text-muted-foreground">{p.sku || 'Sem SKU'}</p>
                                  {p.forSale && <Badge variant="outline" className="text-[9px] mt-0.5 text-primary border-primary/30 py-0">Para venda</Badge>}
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <Badge variant="outline" className="text-xs">{p.category}</Badge>
                            </td>
                            <td className="px-4 py-3">
                              <StockGauge current={p.stockQuantity} reserved={p.reservedQuantity} min={p.minStock} unit={p.unit} />
                            </td>
                            <td className="px-4 py-3 font-medium text-muted-foreground">{fmt(p.costPrice)}</td>
                            <td className="px-4 py-3 font-medium text-primary">{p.salePrice ? fmt(p.salePrice) : '—'}</td>
                            <td className="px-4 py-3 text-center">{stockBadge(p)}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => openMovement(p)}>
                                  <ArrowUpDown className="h-3 w-3 mr-1" />Mover
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(p)}>
                                  <Edit2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                          {/* Expanded: history */}
                          {expanded && (
                            <tr key={`${p.id}-history`} className="border-b border-border bg-muted/10">
                              <td colSpan={8} className="px-6 py-4">
                                <div className="flex items-center gap-2 mb-3 text-sm font-semibold text-muted-foreground">
                                  <History className="h-4 w-4" /> Histórico de movimentações
                                </div>
                                <MovementHistory productId={p.id} />
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr><td colSpan={8} className="px-6 py-16 text-center text-muted-foreground">
                        <Package className="h-12 w-12 mx-auto mb-3 opacity-20" />
                        Nenhum produto encontrado
                      </td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </TabsContent>

        {/* ── TAB: CATEGORIES ───────────────────────────────────────── */}
        <TabsContent value="categories" className="mt-4">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">{categories.length} categori{categories.length !== 1 ? 'as' : 'a'} cadastrada{categories.length !== 1 ? 's' : ''}</p>
            <Button size="sm" onClick={() => { setCatForm({ name: '', description: '', color: '#6366f1', scope: 'product', active: true, sortOrder: '0' }); setCatDialog(true); }}>
              <Plus className="h-4 w-4 mr-2" /> Nova Categoria
            </Button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map(c => {
              const count = products.filter(p => p.category === c.name).length;
              return (
                <Card key={c.id} className="flex items-center justify-between p-4">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full shrink-0" style={{ background: c.color }} />
                    <div>
                      <p className="font-semibold">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{count} produto{count !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive"
                    onClick={() => { if (window.confirm(`Excluir categoria "${c.name}"?`)) deleteCategory.mutate(c.id); }}>
                    <X className="h-4 w-4" />
                  </Button>
                </Card>
              );
            })}
            {categories.length === 0 && (
              <div className="col-span-3 text-center py-12 text-muted-foreground">
                <Tag className="h-10 w-10 mx-auto mb-3 opacity-20" />
                <p className="text-sm">Nenhuma categoria. Crie a primeira!</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* ── Product Dialog ──────────────────────────────────────────── */}
      <Dialog open={productDialog} onOpenChange={setProductDialog}>
        <DialogContent className="max-w-[560px] max-h-[92vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editingProduct ? 'Editar Produto' : 'Novo Produto'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {/* Image */}
            <div className="space-y-1">
              <Label>Foto</Label>
              <ImageUpload value={form.imageUrl} onChange={url => setForm(f => ({ ...f, imageUrl: url }))} />
            </div>

            <div className="space-y-1">
              <Label>Nome *</Label>
              <Input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ex: Pomada Modeladora" required />
            </div>

            <div className="space-y-1">
              <Label>Tipo *</Label>
              <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRODUCT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Categoria *</Label>
                {categories.length > 0 ? (
                  <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                    <SelectTrigger><SelectValue placeholder="Selecionar..." /></SelectTrigger>
                    <SelectContent>
                      {categories.map(c => <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))} placeholder="Crie categorias na aba Categorias" />
                )}
              </div>
              <div className="space-y-1">
                <Label>Código (SKU)</Label>
                <Input value={form.sku} onChange={e => setForm(f => ({ ...f, sku: e.target.value }))} placeholder="Opcional" />
              </div>
            </div>

            <div className="space-y-1">
              <Label>Descrição</Label>
              <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Descrição breve..." />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Unidade *</Label>
                <Select value={form.unit} onValueChange={v => setForm(f => ({ ...f, unit: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Estoque mínimo</Label>
                <Input type="number" min="0" value={form.minStock} onChange={e => setForm(f => ({ ...f, minStock: e.target.value }))} />
              </div>
            </div>

            <div className="space-y-1">
              <Label>{editingProduct ? 'Estoque atual' : 'Estoque inicial'} ({form.unit})</Label>
              <Input type="number" step="0.01" min="0" value={form.stockQuantity} onChange={e => setForm(f => ({ ...f, stockQuantity: e.target.value }))} />
              {editingProduct && <p className="text-xs text-muted-foreground">Alterar este valor registra um ajuste no histórico de movimentações.</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Preço de custo (R$) *</Label>
                <Input type="number" step="0.01" min="0" value={form.costPrice} onChange={e => setForm(f => ({ ...f, costPrice: e.target.value }))} required />
              </div>
              <div className="space-y-1">
                <Label>Preço de venda (R$)</Label>
                <Input type="number" step="0.01" min="0" value={form.salePrice} onChange={e => setForm(f => ({ ...f, salePrice: e.target.value }))} />
              </div>
            </div>

            <div className="flex items-center gap-6 pt-1">
              <div className="flex items-center gap-2">
                <Switch id="forSale" checked={form.forSale} onCheckedChange={v => setForm(f => ({ ...f, forSale: v }))} />
                <Label htmlFor="forSale" className="cursor-pointer text-sm">Disponível para reserva pelo cliente</Label>
              </div>
              {editingProduct && (
                <div className="flex items-center gap-2">
                  <Switch id="active" checked={form.active} onCheckedChange={v => setForm(f => ({ ...f, active: v }))} />
                  <Label htmlFor="active" className="cursor-pointer text-sm">Ativo</Label>
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setProductDialog(false)}>Cancelar</Button>
            <Button onClick={handleSaveProduct} disabled={saveProduct.isPending}>
              {saveProduct.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Movement Dialog ─────────────────────────────────────────── */}
      <Dialog open={movementDialog} onOpenChange={setMovementDialog}>
        <DialogContent className="max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Movimentar Estoque</DialogTitle>
            <p className="text-sm text-muted-foreground">{editingProduct?.name}</p>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg text-sm">
              <span className="text-muted-foreground">Estoque atual</span>
              <span className="font-bold">{editingProduct?.stockQuantity} {editingProduct?.unit}</span>
            </div>
            <div className="space-y-1">
              <Label>Tipo de movimento *</Label>
              <Select value={movForm.type} onValueChange={v => setMovForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {MOVEMENT_TYPES.map(t => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {movForm.type === 'adjustment' && <p className="text-xs text-muted-foreground">O valor inserido será o novo estoque total.</p>}
            </div>
            <div className="space-y-1">
              <Label>Quantidade ({editingProduct?.unit}) *</Label>
              <Input type="number" step="0.01" min="0.01" value={movForm.quantity} onChange={e => setMovForm(f => ({ ...f, quantity: e.target.value }))} />
            </div>
            <div className="space-y-1">
              <Label>Motivo / Observação *</Label>
              <Input value={movForm.reason} onChange={e => setMovForm(f => ({ ...f, reason: e.target.value }))} placeholder="Ex: Compra NF 1234, Ajuste de inventário..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMovementDialog(false)}>Cancelar</Button>
            <Button onClick={handleSaveMovement} disabled={saveMovement.isPending}>
              {saveMovement.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Registrar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Category Dialog ─────────────────────────────────────────── */}
      <Dialog open={catDialog} onOpenChange={setCatDialog}>
        <DialogContent className="max-w-[380px]">
          <DialogHeader><DialogTitle>Nova Categoria</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1">
              <Label>Nome *</Label>
              <Input value={catForm.name} onChange={e => setCatForm(f => ({ ...f, name: e.target.value }))} placeholder="Ex: Pomadas, Doces venezuelanos..." />
            </div>
            <div className="space-y-1">
              <Label>Âmbito</Label>
              <Select value={catForm.scope} onValueChange={v => setCatForm(f => ({ ...f, scope: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SCOPE_OPTIONS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Descrição</Label>
              <Input value={catForm.description} onChange={e => setCatForm(f => ({ ...f, description: e.target.value }))} placeholder="Opcional" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Cor</Label>
                <div className="flex items-center gap-3">
                  <input type="color" value={catForm.color} onChange={e => setCatForm(f => ({ ...f, color: e.target.value }))} className="h-10 w-16 rounded cursor-pointer border border-border" />
                  <span className="text-sm text-muted-foreground">{catForm.color}</span>
                </div>
              </div>
              <div className="space-y-1">
                <Label>Ordem</Label>
                <Input type="number" min="0" value={catForm.sortOrder} onChange={e => setCatForm(f => ({ ...f, sortOrder: e.target.value }))} />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="catActive" checked={catForm.active} onCheckedChange={v => setCatForm(f => ({ ...f, active: v }))} />
              <Label htmlFor="catActive" className="cursor-pointer text-sm">Categoria ativa</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCatDialog(false)}>Cancelar</Button>
            <Button
              onClick={() => saveCategory.mutate({ ...catForm, sortOrder: Number(catForm.sortOrder) })}
              disabled={saveCategory.isPending || !catForm.name}
            >
              {saveCategory.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Criar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
