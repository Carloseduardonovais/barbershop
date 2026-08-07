import React, { useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/hooks/useAuth';
import { Scissors, Calendar, LogOut, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';

export function ProfessionalLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  // Close on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [mobileMenuOpen]);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  const links = [
    { href: '/professional', label: 'Minha Agenda', icon: Calendar },
  ];

  return (
    <div className="flex min-h-screen bg-muted/30">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-border fixed inset-y-0 z-20" aria-label="Menu profissional">
        <div className="p-6">
          <Link href="/" className="flex items-center gap-2 text-primary">
            <Scissors className="h-6 w-6" aria-hidden="true" />
            <span className="font-serif text-xl font-bold text-foreground">Mk Barbershop Unissex</span>
          </Link>
        </div>
        <nav className="flex-1 px-4 space-y-1 overflow-y-auto mt-4">
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = location === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 text-sm font-medium',
                  isActive
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                )}
              >
                <Icon className={cn('h-4 w-4', isActive && 'text-primary')} aria-hidden="true" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 border-t border-border/40">
          <div className="flex items-center justify-between mb-4 px-2">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-full bg-primary flex items-center justify-center text-primary-foreground font-bold shadow-sm" aria-hidden="true">
                {user?.name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 overflow-hidden text-sm">
                <p className="truncate font-medium">{user?.name}</p>
                <p className="truncate text-muted-foreground text-xs">Profissional</p>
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
          <Scissors className="h-5 w-5" aria-hidden="true" />
          <span className="font-serif text-lg font-bold text-foreground">Mk Barbershop Unissex</span>
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={mobileMenuOpen}
          aria-controls="prof-mobile-menu"
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
        >
          {mobileMenuOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </Button>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="md:hidden fixed inset-0 z-20 bg-background/80 backdrop-blur-sm pt-16"
            aria-hidden="true"
            onClick={() => setMobileMenuOpen(false)}
          />
          <nav
            id="prof-mobile-menu"
            aria-label="Menu profissional mobile"
            className="md:hidden fixed top-16 left-0 bottom-0 z-30 w-3/4 max-w-sm bg-card border-r border-border p-4 flex flex-col shadow-xl"
          >
            <div className="flex-1 space-y-2 mt-4">
              {links.map((link) => {
                const Icon = link.icon;
                const isActive = location === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-3 px-3 py-3 rounded-md transition-colors text-sm font-medium',
                      isActive
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-muted',
                    )}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    {link.label}
                  </Link>
                );
              })}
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
