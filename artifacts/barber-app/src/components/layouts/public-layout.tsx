import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useAuth } from '@/hooks/useAuth';
import { Scissors, LogOut, Menu, X, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageSwitcher } from '@/components/language-switcher';
import { useT } from '@/lib/use-t';
import { useGetSettings, getGetSettingsQueryKey } from '@workspace/api-client-react';
import { useSiteContent, applyPrimaryColor } from '@/lib/site-content';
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { content } = useSiteContent();
  const { t, lang, tr } = useT();
  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const st = (settings ?? {}) as any;
  useEffect(() => { applyPrimaryColor(content.theme.primaryColor); }, [content.theme.primaryColor]);

  const ft = content.footer;
  const shopName: string = st.shopName || 'Mk Barbershop Unissex';
  const dayShort: Record<string, string> = { seg: t('Seg'), ter: t('Ter'), qua: t('Qua'), qui: t('Qui'), sex: t('Sex'), sab: t('Sáb'), dom: t('Dom') };
  const days: string[] = st.businessDays ? String(st.businessDays).split(',').filter(Boolean) : [];
  const contactLines = (ft.contactText
    ? ft.contactText.split('\n')
    : [st.address, st.whatsappNumber || st.phone, st.email]
  ).filter(Boolean) as string[];
  const hoursLines = ft.hoursText
    ? ft.hoursText.split('\n').filter(Boolean)
    : days.length
      ? [`${days.map((d) => dayShort[d] ?? d).join(', ')}: ${st.openTime || '09:00'} - ${st.closeTime || '20:00'}`]
      : [];

  // Close on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileMenuOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [mobileMenuOpen]);

  // Prevent background scroll
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [mobileMenuOpen]);

  // Close mobile menu on route change
  useEffect(() => { setMobileMenuOpen(false); }, [location]);

  const navLinks = [
    { href: '/', label: t('Início') },
    { href: '/#services', label: t('Serviços') },
    { href: '/#professionals', label: t('Profissionais') },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-40 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between mx-auto px-4">
          <Link href="/" className="flex items-center gap-2 text-primary">
            <img src="/logo.jpg" alt="Logo Mk Barbershop" className="h-10 w-10 rounded-sm object-cover" />
            <span className="font-serif text-xl font-bold text-foreground">Mk Barbershop Unissex</span>
          </Link>

          <div className="flex items-center gap-3">
            {/* Desktop nav */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium mr-4" aria-label={t('Navegação principal')}>
              {navLinks.map(l => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="text-muted-foreground hover:text-primary transition-colors"
                  aria-current={location === l.href ? 'page' : undefined}
                >
                  {l.label}
                </Link>
              ))}
            </nav>

            <Button asChild variant="default" className="hidden sm:flex font-semibold shadow-md">
              <Link href="/booking">{t('Agendar Agora')}</Link>
            </Button>

            {isAuthenticated ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="relative h-10 w-10 rounded-full border border-border"
                    aria-label={`Conta de ${user?.name ?? 'usuário'}`}
                  >
                    <User className="h-5 w-5" aria-hidden="true" />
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
                      <Link href="/admin">{t('Painel Admin')}</Link>
                    </DropdownMenuItem>
                  )}
                  {user?.role === 'professional' && (
                    <DropdownMenuItem asChild>
                      <Link href="/professional">{t('Minha Agenda')}</Link>
                    </DropdownMenuItem>
                  )}
                  {user?.role === 'client' && (
                    <DropdownMenuItem asChild>
                      <Link href="/my-appointments">{t('Meus Agendamentos')}</Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive cursor-pointer"
                    onClick={() => logout()}
                  >
                    <LogOut className="mr-2 h-4 w-4" aria-hidden="true" />
                    <span>{t('Sair')}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Button asChild variant="ghost" size="sm" className="hidden sm:flex">
                <Link href="/login">{t('Entrar')}</Link>
              </Button>
            )}

            <LanguageSwitcher />
            <ThemeToggle />

            {/* Mobile menu button */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={mobileMenuOpen ? t('Fechar menu') : t('Abrir menu')}
              aria-expanded={mobileMenuOpen}
              aria-controls="public-mobile-menu"
              onClick={() => setMobileMenuOpen(v => !v)}
            >
              {mobileMenuOpen
                ? <X className="h-5 w-5" aria-hidden="true" />
                : <Menu className="h-5 w-5" aria-hidden="true" />}
            </Button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <nav
            id="public-mobile-menu"
            aria-label={t('Menu mobile')}
            className="md:hidden border-t border-border bg-background"
          >
            <div className="container mx-auto px-4 py-4 flex flex-col gap-2">
              {navLinks.map(l => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="py-2 text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
                  aria-current={location === l.href ? 'page' : undefined}
                >
                  {l.label}
                </Link>
              ))}
              <div className="pt-2 border-t border-border flex flex-col gap-2">
                <Button asChild variant="default" className="w-full">
                  <Link href="/booking">{t('Agendar Agora')}</Link>
                </Button>
                {!isAuthenticated && (
                  <Button asChild variant="outline" className="w-full">
                    <Link href="/login">{t('Entrar')}</Link>
                  </Button>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">
        {children}
      </main>

      <footer className="bg-card py-12 border-t border-border mt-auto">
        <div className="container mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <Link href="/" className="flex items-center gap-2 text-primary">
              <Scissors className="h-5 w-5" aria-hidden="true" />
              <span className="font-serif text-xl font-bold text-foreground">{shopName}</span>
            </Link>
            {ft.description && <p className="text-sm text-muted-foreground whitespace-pre-line">{ft.description}</p>}
          </div>
          <div>
            <h4 className="font-semibold mb-4">{t('Links')}</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/" className="hover:text-primary">{t('Início')}</Link></li>
              <li><Link href="/booking" className="hover:text-primary">{t('Agendar')}</Link></li>
              <li><Link href="/login" className="hover:text-primary">{t('Login')}</Link></li>
            </ul>
          </div>
          {contactLines.length > 0 && (
            <div>
              <h4 className="font-semibold mb-4">{t('Contato')}</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {contactLines.map((l, i) => <li key={i} className="whitespace-pre-line">{l}</li>)}
              </ul>
            </div>
          )}
          {hoursLines.length > 0 && (
            <div>
              <h4 className="font-semibold mb-4">{t('Horário')}</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                {hoursLines.map((l, i) => <li key={i}>{l}</li>)}
              </ul>
            </div>
          )}
        </div>
        <div className="container mx-auto px-4 mt-8 pt-8 border-t border-border text-center text-sm text-muted-foreground">
          {ft.copyright || <>&copy; {new Date().getFullYear()} {shopName}. {t('Todos os direitos reservados.')}</>}
        </div>
      </footer>
    </div>
  );
}
