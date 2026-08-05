import { useState } from 'react';
import { useListProfessionals, getListProfessionalsQueryKey, useCreateProfessional, useUpdateProfessional, useDeleteProfessional, Professional } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Plus, Edit2, Trash2, Mail, Phone } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';

export default function AdminProfessionals() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const { data: professionals, isLoading } = useListProfessionals({}, { query: { queryKey: getListProfessionalsQueryKey() } });
  
  const createProfessional = useCreateProfessional();
  const updateProfessional = useUpdateProfessional();
  const deleteProfessional = useDeleteProfessional();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingProf, setEditingProf] = useState<Professional | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    specialty: 'barber',
    bio: '',
    active: true
  });

  const handleOpenDialog = (prof?: Professional) => {
    if (prof) {
      setEditingProf(prof);
      setFormData({
        name: prof.name,
        email: prof.email || '',
        phone: prof.phone || '',
        password: '', // Leave blank for edit
        specialty: prof.specialty,
        bio: prof.bio || '',
        active: prof.active
      });
    } else {
      setEditingProf(null);
      setFormData({
        name: '',
        email: '',
        phone: '',
        password: '',
        specialty: 'barber',
        bio: '',
        active: true
      });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingProf) {
        // Update
        const payload: any = {
          name: formData.name,
          phone: formData.phone,
          specialty: formData.specialty,
          bio: formData.bio,
          active: formData.active
        };
        await updateProfessional.mutateAsync({ id: editingProf.id, data: payload });
        toast({ title: 'Profissional atualizado' });
      } else {
        // Create (needs password and email)
        if (!formData.password) {
          toast({ variant: 'destructive', title: 'Senha obrigatória' });
          return;
        }
        await createProfessional.mutateAsync({ 
          data: {
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            password: formData.password,
            specialty: formData.specialty as any,
            bio: formData.bio
          } 
        });
        toast({ title: 'Profissional adicionado' });
      }
      
      queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
      setIsDialogOpen(false);
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja inativar este profissional?')) return;
    try {
      await deleteProfessional.mutateAsync({ id });
      toast({ title: 'Profissional inativado' });
      queryClient.invalidateQueries({ queryKey: getListProfessionalsQueryKey() });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Erro', description: error.message });
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Profissionais</h1>
          <p className="text-muted-foreground mt-1">Gerencie a equipe e suas especialidades</p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="mr-2 h-4 w-4" /> Novo Profissional
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {professionals?.map(prof => (
            <Card key={prof.id} className={`overflow-hidden transition-all ${!prof.active ? 'opacity-60 grayscale' : ''}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center border-2 border-primary/50 shadow-sm">
                      {prof.avatarUrl ? (
                         <img src={prof.avatarUrl} alt={prof.name} className="h-full w-full rounded-full object-cover" />
                      ) : (
                        <span className="text-2xl font-serif font-bold text-primary">{prof.name.charAt(0)}</span>
                      )}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg leading-tight">{prof.name}</h3>
                      <p className="text-sm font-medium text-primary">
                        {prof.specialty === 'barber' ? 'Barbeiro' : prof.specialty === 'manicurist' ? 'Manicure' : 'Misto'}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleOpenDialog(prof)}>
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    {prof.active && (
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(prof.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="space-y-2 text-sm text-muted-foreground border-t border-border pt-4 mt-2">
                  {prof.email && (
                    <div className="flex items-center gap-2">
                      <Mail className="h-4 w-4" /> <span>{prof.email}</span>
                    </div>
                  )}
                  {prof.phone && (
                    <div className="flex items-center gap-2">
                      <Phone className="h-4 w-4" /> <span>{prof.phone}</span>
                    </div>
                  )}
                  {!prof.active && (
                    <div className="mt-2 inline-block px-2 py-1 bg-destructive/10 text-destructive text-xs font-bold rounded">
                      Inativo
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>{editingProf ? 'Editar Profissional' : 'Novo Profissional'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nome Completo</Label>
              <Input id="name" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email {editingProf && "(Não editável)"}</Label>
                <Input id="email" type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} required={!editingProf} disabled={!!editingProf} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Telefone</Label>
                <Input id="phone" value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} required />
              </div>
            </div>

            {!editingProf && (
              <div className="space-y-2">
                <Label htmlFor="password">Senha de Acesso</Label>
                <Input id="password" type="password" value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} required />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="specialty">Especialidade</Label>
              <Select value={formData.specialty} onValueChange={v => setFormData({...formData, specialty: v})}>
                <SelectTrigger id="specialty">
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="barber">Barbeiro(a)</SelectItem>
                  <SelectItem value="manicurist">Manicure/Pedicure</SelectItem>
                  <SelectItem value="both">Ambos</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {editingProf && (
              <div className="flex items-center justify-between p-3 border rounded-md">
                <div className="space-y-0.5">
                  <Label>Status na Plataforma</Label>
                  <p className="text-xs text-muted-foreground">Inativar remove da lista de agendamentos.</p>
                </div>
                <Switch 
                  checked={formData.active}
                  onCheckedChange={v => setFormData({...formData, active: v})}
                />
              </div>
            )}

            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
              <Button type="submit" disabled={createProfessional.isPending || updateProfessional.isPending}>
                {(createProfessional.isPending || updateProfessional.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
