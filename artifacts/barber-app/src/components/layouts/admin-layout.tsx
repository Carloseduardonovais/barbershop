import React, { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/hooks/useAuth';
import { Scissors, Calendar, Users, Briefcase, Box, Settings, LogOut, Menu, X, LayoutDashboard, Images, ListOrdered, Wallet, BarChart2, PanelsTopLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';

export function AdminLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  // Close menu on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [mobileMenuOpen]);

  // Prevent background scroll when menu is open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  const links = [
    { href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/admin/agenda', label: 'Agenda', icon: Calendar },
    { href: '/admin/clientes', label: 'Clientes', icon: Users },
    { href: '/admin/profissionais', label: 'Profissionais', icon: Scissors },
    { href: '/admin/servicos', label: 'Serviços', icon: Briefcase },
    { href: '/admin/estoque', label: 'Estoque', icon: Box },
    { href: '/admin/fila', label: 'Fila de Espera', icon: ListOrdered },
    { href: '/admin/caixa', label: 'Caixa', icon: Wallet },
    { href: '/admin/relatorios', label: 'Relatórios', icon: BarChart2 },
    { href: '/admin/site', label: 'Editor do Site', icon: PanelsTopLeft },
    { href: '/admin/galeria', label: 'Galeria', icon: Images },
    { href: '/admin/configuracoes', label: 'Configurações', icon: Settings },
  ];

  const NavLink = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) => {
    const isActive = location === href || (href !== '/admin' && location.startsWith(href));
    return (
      <Link
        href={href}
        onClick={() => setMobileMenuOpen(false)}
        aria-current={isActive ? 'page' : undefined}
        className={cn(
          'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium',
          isActive
            ? 'bg-primary/10 text-primary border border-primary/20'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted',
        )}
      >
        <Icon className={cn('h-4 w-4', isActive && 'text-primary')} aria-hidden="true" />
        {label}
      </Link>
    );
  };

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-border fixed inset-y-0 z-20" aria-label="Menu de administração">
        <div className="p-6">
          <Link href="/" className="flex items-center gap-2 text-primary">
            <Scissors className="h-6 w-6" aria-hidden="true" />
            <span className="font-serif text-xl font-bold text-foreground">Mk Barbershop Unissex</span>
          </Link>
        </div>
        <nav className="flex-1 px-4 space-y-1 overflow-y-auto mt-4">
          {links.map((link) => <NavLink key={link.href} {...link} />)}
        </nav>
        <div className="p-4 border-t border-border/40">
          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex items-center gap-3">
              <div
                className="h-9 w-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold shadow-sm"
                aria-hidden="true"
              >
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden text-sm">
                <p className="truncate font-medium">{user?.name}</p>
                <p className="truncate text-muted-foreground text-xs capitalize">{user?.role}</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
          <Button
            variant="ghost"
            className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => logout()}
          >
            <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
            Sair
          </Button>
        </div>
      </aside>

      {/* Mobile Nav Bar */}
      <div className="md:hidden flex items-center justify-between p-4 bg-card border-b border-border fixed top-0 w-full z-30">
        <Link href="/" className="flex items-center gap-2 text-primary">
          <img src="/logo.jpg" alt="Logo Mk Barbershop" className="h-7 w-7 rounded-sm object-cover" />
          <span className="font-serif text-lg font-bold text-foreground">Mk Barbershop Unissex</span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="admin-mobile-menu"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </Button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <>
          {/* Backdrop */}
          <div
            className="md:hidden fixed inset-0 z-20 bg-background/80 backdrop-blur-sm pt-16"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            id="admin-mobile-menu"
            aria-label="Menu de administração mobile"
            className="md:hidden fixed top-16 left-0 bottom-0 z-30 w-3/4 max-w-sm bg-card border-r border-border p-4 flex flex-col shadow-xl"
          >
            <div className="flex-1 space-y-2 mt-4 overflow-y-auto">
              {links.map((link) => <NavLink key={link.href} {...link} />)}
            </div>
            <Button
              variant="destructive"
              className="mt-auto"
              onClick={() => { logout(); setMobileMenuOpen(false); }}
            >
              <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
              Sair
            </Button>
          </nav>
        </>
      )}

      {/* Main Content */}
      <main className="flex-1 md:ml-64 pt-16 md:pt-0 min-h-[100dvh]">
        {children}
      </main>
    </div>
  );
}
