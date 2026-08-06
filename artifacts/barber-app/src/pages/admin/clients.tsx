import { useState } from 'react';
import { useListClients, getListClientsQueryKey } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, Search, User, Phone, MessageCircle, Calendar, TrendingUp, UserCheck, UserX } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useDebounce } from '@/hooks/use-debounce';
import { useLocation } from 'wouter';

export default function AdminClients() {
  const [, navigate] = useLocation();
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 400);
  const [page, setPage] = useState(1);
  const [activeFilter, setActiveFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const params: Record<string, any> = { search: debouncedSearch || undefined, page, limit: 20 };
  if (activeFilter === 'active') params.isActive = 'true';
  if (activeFilter === 'inactive') params.isActive = 'false';

  const { data, isLoading } = useListClients(params, {
    query: { queryKey: getListClientsQueryKey(params) },
  });

  const clients = data?.data || [];
  const totalPages = data ? Math.ceil(data.total / data.limit) : 1;

  return (
    <div className="p-4 md:p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-foreground">Clientes</h1>
          <p className="text-muted-foreground mt-0.5 text-sm">
            {data ? `${data.total} cliente${data.total !== 1 ? 's' : ''} cadastrado${data.total !== 1 ? 's' : ''}` : 'CRM da barbearia'}
          </p>
        </div>
      </div>

      {/* Search + Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="bg-card border border-border rounded-lg px-3 py-2 flex items-center gap-2 flex-1 shadow-sm">
          <Search className="h-4 w-4 text-muted-foreground shrink-0" />
          <Input
            className="border-none shadow-none focus-visible:ring-0 h-8 px-0 bg-transparent"
            placeholder="Buscar por nome, telefone ou WhatsApp..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
          />
        </div>
        <div className="flex rounded-lg border border-border overflow-hidden shrink-0">
          {(['all', 'active', 'inactive'] as const).map((f) => (
            <button
              key={f}
              onClick={() => { setActiveFilter(f); setPage(1); }}
              className={`px-3 py-2 text-sm font-medium transition-colors ${
                activeFilter === f
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-card text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              {f === 'all' ? 'Todos' : f === 'active' ? 'Ativos' : 'Inativos'}
            </button>
          ))}
        </div>
      </div>

      {/* List */}
      {isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : clients.length === 0 ? (
        <div className="text-center py-16 bg-card rounded-xl border border-dashed border-border">
          <User className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-40" />
          <h3 className="font-bold text-lg mb-1">Nenhum cliente encontrado</h3>
          <p className="text-muted-foreground text-sm">Tente buscar com outros termos ou mude o filtro.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {clients.map((client) => {
              const isActive = (client as any).isActive !== false;
              return (
                <Card
                  key={client.id}
                  onClick={() => navigate(`/admin/clientes/${client.id}`)}
                  className="overflow-hidden cursor-pointer hover:border-primary/60 hover:shadow-md transition-all duration-200 group"
                >
                  <CardContent className="p-5">
                    {/* Avatar + Name */}
                    <div className="flex items-start gap-3 mb-4">
                      <div className="h-11 w-11 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shrink-0 overflow-hidden">
                        {client.avatarUrl ? (
                          <img src={client.avatarUrl} alt={client.name} className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-primary font-bold text-base">
                            {client.name?.charAt(0).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-base leading-tight truncate group-hover:text-primary transition-colors">
                            {client.name}
                          </h3>
                          {!isActive && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4 shrink-0">Inativo</Badge>
                          )}
                        </div>
                        {client.phone && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Phone className="h-3 w-3" /> {client.phone}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-border/50">
                      <div className="text-center">
                        <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wide">Visitas</p>
                        <p className="text-sm font-bold text-foreground mt-0.5">{client.totalVisits}</p>
                      </div>
                      <div className="text-center border-x border-border/50">
                        <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wide">Última</p>
                        <p className="text-sm font-bold text-foreground mt-0.5">
                          {client.lastVisitAt
                            ? format(new Date(client.lastVisitAt), 'dd/MM', { locale: ptBR })
                            : '—'}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-[10px] uppercase font-semibold text-muted-foreground tracking-wide">Status</p>
                        <div className="flex justify-center mt-1">
                          {isActive
                            ? <UserCheck className="h-4 w-4 text-emerald-500" />
                            : <UserX className="h-4 w-4 text-muted-foreground" />}
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center items-center gap-3 mt-4">
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                Anterior
              </Button>
              <span className="text-sm text-muted-foreground">
                {page} / {totalPages}
              </span>
              <Button variant="outline" size="sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                Próxima
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
