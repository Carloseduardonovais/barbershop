import React from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/hooks/useAuth';
import { Scissors, LogIn, Calendar, LogOut, Menu, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export function PublicLayout({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between mx-auto px-4">
          <Link href="/" className="flex items-center gap-2 text-primary group">
            <div className="bg-primary text-primary-foreground p-1.5 rounded-sm transition-transform group-hover:rotate-12">
              <Scissors className="h-5 w-5" />
            </div>
            <span className="font-serif text-xl font-bold text-foreground">BarberHub</span>
          </Link>

          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-6 text-sm font-medium mr-4">
              <Link href="/" className="text-muted-foreground hover:text-primary transition-colors">Início</Link>
              <Link href="/#services" className="text-muted-foreground hover:text-primary transition-colors">Serviços</Link>
              <Link href="/#professionals" className="text-muted-foreground hover:text-primary transition-colors">Profissionais</Link>
            </div>

            <Button asChild variant="default" className="hidden sm:flex font-semibold shadow-md">
              <Link href="/booking">Agendar Agora</Link>
            </Button>

            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-10 w-10 rounded-full border border-border">
                    <User className="h-5 w-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <div className="flex items-center justify-start gap-2 p-2">
                    <div className="flex flex-col space-y-1 leading-none">
                      <p className="font-medium">{user?.name}</p>
                      <p className="text-xs text-muted-foreground">{user?.email}</p>
                    </div>
                  </div>
                  <DropdownMenuSeparator />
                  {user?.role === 'admin' && (
                    <DropdownMenuItem asChild>
                      <Link href="/admin">Painel Admin</Link>
                    </DropdownMenuItem>
                  )}
                  {user?.role === 'professional' && (
                    <DropdownMenuItem asChild>
                      <Link href="/professional">Minha Agenda</Link>
                    </DropdownMenuItem>
                  )}
                  {user?.role === 'client' && (
                    <DropdownMenuItem asChild>
                      <Link href="/my-appointments">Meus Agendamentos</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="text-destructive focus:text-destructive cursor-pointer" onClick={() => logout()}>
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sair</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild variant="ghost" size="sm" className="hidden sm:flex">
                <Link href="/login">Entrar</Link>
              </Button>
            )}

            <ThemeToggle />
            <Button variant="ghost" size="icon" className="md:hidden">
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>
      
      <main className="flex-1">
        {children}
      </main>

      <footer className="bg-card py-12 border-t border-border mt-auto">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2 text-primary">
              <Scissors className="h-5 w-5" />
              <span className="font-serif text-xl font-bold text-foreground">BarberHub</span>
            </Link>
            <p className="text-sm text-muted-foreground">
              A experiência premium de barbearia e cuidados pessoais, agora na palma da sua mão.
            </p>
          </div>
          <div>
            <h4 className="font-semibold mb-4">Links</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/" className="hover:text-primary">Início</Link></li>
              <li><Link href="/booking" className="hover:text-primary">Agendar</Link></li>
              <li><Link href="/login" className="hover:text-primary">Login</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4">Contato</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>Rua Exemplo, 123 - Centro</li>
              <li>(11) 99999-9999</li>
              <li>contato@barberhub.com</li>
            </ul>
          </div>
          <div>
            <h4 className="font-semibold mb-4">Horário</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>Seg - Sex: 09:00 - 20:00</li>
              <li>Sáb: 08:00 - 18:00</li>
              <li>Dom: Fechado</li>
            </ul>
          </div>
        </div>
        <div className="container mx-auto px-4 mt-8 pt-8 border-t border-border text-center text-sm text-muted-foreground">
          &copy; {new Date().getFullYear()} BarberHub. Todos os direitos reservados.
        </div>
      </footer>
    </div>
  );
}
