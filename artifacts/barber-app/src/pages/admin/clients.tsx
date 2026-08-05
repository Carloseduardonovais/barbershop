import { useState } from 'react';
import { useListClients, getListClientsQueryKey } from '@workspace/api-client-react';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Search, Calendar, User, Phone, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { useDebounce } from '@/hooks/use-debounce'; // Will create this utility

export default function AdminClients() {
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 500);
  const [page, setPage] = useState(1);
  
  const { data, isLoading } = useListClients(
    { search: debouncedSearch, page, limit: 20 },
    { query: { queryKey: getListClientsQueryKey({ search: debouncedSearch, page, limit: 20 }) } }
  );

  const clients = data?.data || [];
  const totalPages = data ? Math.ceil(data.total / data.limit) : 1;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-serif font-bold text-foreground">Clientes</h1>
          <p className="text-muted-foreground mt-1">Base de clientes e histórico</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-md px-3 py-2 flex items-center space-x-2 max-w-md shadow-sm">
        <Search className="h-4 w-4 text-muted-foreground" />
        <Input 
          className="border-none shadow-none focus-visible:ring-0 h-8 px-0" 
          placeholder="Buscar por nome, email ou telefone..."
          value={searchTerm}
          onChange={(e) => {
            setSearchTerm(e.target.value);
            setPage(1); // Reset page on search
          }}
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {clients.map(client => (
              <Card key={client.id} className="overflow-hidden hover:border-primary/50 transition-colors">
                <CardContent className="p-5">
                  <div className="flex items-start gap-4 mb-4">
                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center border border-primary/20 shrink-0">
                      {client.avatarUrl ? (
                         <img src={client.avatarUrl} alt={client.name} className="h-full w-full rounded-full object-cover" />
                      ) : (
                        <User className="h-6 w-6 text-primary" />
                      )}
                    </div>
                    <div className="overflow-hidden">
                      <h3 className="font-bold text-lg leading-tight truncate" title={client.name}>{client.name}</h3>
                      <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1 truncate" title={client.email}>
                        <Mail className="h-3 w-3 shrink-0" /> {client.email}
                      </p>
                    </div>
                  </div>
                  
                  <div className="space-y-2 text-sm">
                    {client.phone && (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Phone className="h-4 w-4" /> <span>{client.phone}</span>
                      </div>
                    )}
                    
                    <div className="flex items-center justify-between pt-4 border-t border-border/50 mt-4">
                      <div className="text-xs text-muted-foreground">
                        <span className="block uppercase font-bold text-[10px]">Total Visitas</span>
                        <span className="text-foreground text-sm font-medium">{client.totalVisits}</span>
                      </div>
                      <div className="text-xs text-muted-foreground text-right">
                        <span className="block uppercase font-bold text-[10px]">Última Visita</span>
                        <span className="text-foreground text-sm font-medium">
                          {client.lastVisitAt ? format(new Date(client.lastVisitAt), 'dd/MM/yyyy') : '-'}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {clients.length === 0 && (
            <div className="text-center py-12 bg-card rounded-xl border border-dashed border-border">
              <User className="h-12 w-12 text-muted-foreground mx-auto mb-4 opacity-50" />
              <h3 className="font-bold text-lg mb-1">Nenhum cliente encontrado</h3>
              <p className="text-muted-foreground">Tente buscar com outros termos.</p>
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex justify-center gap-2 mt-8">
              <Button 
                variant="outline" 
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Anterior
              </Button>
              <div className="flex items-center px-4 text-sm font-medium">
                Página {page} de {totalPages}
              </div>
              <Button 
                variant="outline" 
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Próxima
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
