import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LangProvider } from '@/lib/i18n';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter } from 'wouter';
import { Suspense, lazy } from 'react';
import { Loader2 } from 'lucide-react';

import { PrivateRoute, AdminRoute } from '@/components/auth-routes';
import { ProfessionalRoute } from '@/components/professional-route';

import { PublicLayout } from '@/components/layouts/public-layout';
import { AdminLayout } from '@/components/layouts/admin-layout';
import { ProfessionalLayout } from '@/components/layouts/professional-layout';
import { ThemeProvider } from '@/components/theme-provider';

// ── Public pages (critical path — eager) ────────────────────────────────────
import HomePage from '@/pages/home';
import LoginPage from '@/pages/login';
import RegisterPage from '@/pages/register';

// ── Client pages (lazy) ──────────────────────────────────────────────────────
const BookingPage          = lazy(() => import('@/pages/booking'));
const MyAppointmentsPage   = lazy(() => import('@/pages/my-appointments'));
const ChangePasswordPage   = lazy(() => import('@/pages/change-password'));

// ── Admin pages (all lazy) ───────────────────────────────────────────────────
const AdminDashboard       = lazy(() => import('@/pages/admin/dashboard'));
const AdminAgenda          = lazy(() => import('@/pages/admin/agenda'));
const AdminClients         = lazy(() => import('@/pages/admin/clients'));
const AdminProfessionals   = lazy(() => import('@/pages/admin/professionals'));
const AdminServices        = lazy(() => import('@/pages/admin/services'));
const AdminInventory       = lazy(() => import('@/pages/admin/inventory'));
const AdminSettings        = lazy(() => import('@/pages/admin/settings'));
const AdminSiteEditor      = lazy(() => import('@/pages/admin/site-editor'));
const AdminGallery         = lazy(() => import('@/pages/admin/gallery'));
const AdminClientProfile   = lazy(() => import('@/pages/admin/client-profile'));
const AdminFila            = lazy(() => import('@/pages/admin/fila'));
const AdminCaixa           = lazy(() => import('@/pages/admin/caixa'));
const AdminRelatorios      = lazy(() => import('@/pages/admin/relatorios'));

// ── Professional pages (lazy) ────────────────────────────────────────────────
const ProfessionalDashboard = lazy(() => import('@/pages/professional/dashboard'));

// ── Loading fallback ─────────────────────────────────────────────────────────
function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Loader2 className="h-8 w-8 animate-spin text-primary opacity-60" />
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        {/* ── Public ── */}
        <Route path="/">
          <PublicLayout><HomePage /></PublicLayout>
        </Route>
        <Route path="/login">
          <PublicLayout><LoginPage /></PublicLayout>
        </Route>
        <Route path="/register">
          <PublicLayout><RegisterPage /></PublicLayout>
        </Route>
        <Route path="/booking">
          <PublicLayout><BookingPage /></PublicLayout>
        </Route>

        {/* ── Client ── */}
        <Route path="/my-appointments">
          <PrivateRoute>
            <PublicLayout><MyAppointmentsPage /></PublicLayout>
          </PrivateRoute>
        </Route>
        <Route path="/change-password">
          <PrivateRoute>
            <ChangePasswordPage />
          </PrivateRoute>
        </Route>

        {/* ── Admin ── */}
        <Route path="/admin">
          <AdminRoute>
            <AdminLayout><AdminDashboard /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/agenda">
          <AdminRoute>
            <AdminLayout><AdminAgenda /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/clientes">
          <AdminRoute>
            <AdminLayout><AdminClients /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/profissionais">
          <AdminRoute>
            <AdminLayout><AdminProfessionals /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/servicos">
          <AdminRoute>
            <AdminLayout><AdminServices /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/estoque">
          <AdminRoute>
            <AdminLayout><AdminInventory /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/configuracoes">
          <AdminRoute>
            <AdminLayout><AdminSettings /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/site">
          <AdminRoute>
            <AdminLayout><AdminSiteEditor /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/galeria">
          <AdminRoute>
            <AdminLayout><AdminGallery /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/clientes/:id">
          <AdminRoute>
            <AdminLayout><AdminClientProfile /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/fila">
          <AdminRoute>
            <AdminLayout><AdminFila /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/caixa">
          <AdminRoute>
            <AdminLayout><AdminCaixa /></AdminLayout>
          </AdminRoute>
        </Route>
        <Route path="/admin/relatorios">
          <AdminRoute>
            <AdminLayout><AdminRelatorios /></AdminLayout>
          </AdminRoute>
        </Route>

        {/* ── Professional ── */}
        <Route path="/professional">
          <ProfessionalRoute>
            <ProfessionalLayout><ProfessionalDashboard /></ProfessionalLayout>
          </ProfessionalRoute>
        </Route>

        {/* ── 404 ── */}
        <Route>
          <PublicLayout><NotFound /></PublicLayout>
        </Route>
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <LangProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
        </LangProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
