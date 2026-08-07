import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Router as WouterRouter } from 'wouter';

import { PrivateRoute, AdminRoute } from '@/components/auth-routes';
import { ProfessionalRoute } from '@/components/professional-route';

import { PublicLayout } from '@/components/layouts/public-layout';
import { AdminLayout } from '@/components/layouts/admin-layout';
import { ProfessionalLayout } from '@/components/layouts/professional-layout';

// Lazy loading could be used here but we'll import directly for now
import HomePage from '@/pages/home';
import LoginPage from '@/pages/login';
import RegisterPage from '@/pages/register';
import BookingPage from '@/pages/booking';
import MyAppointmentsPage from '@/pages/my-appointments';

import AdminDashboard from '@/pages/admin/dashboard';
import AdminAgenda from '@/pages/admin/agenda';
import AdminClients from '@/pages/admin/clients';
import AdminProfessionals from '@/pages/admin/professionals';
import AdminServices from '@/pages/admin/services';
import AdminInventory from '@/pages/admin/inventory';
import AdminSettings from '@/pages/admin/settings';
import AdminGallery from '@/pages/admin/gallery';
import AdminClientProfile from '@/pages/admin/client-profile';
import AdminFila from '@/pages/admin/fila';
import AdminCaixa from '@/pages/admin/caixa';
import AdminRelatorios from '@/pages/admin/relatorios';

import ProfessionalDashboard from '@/pages/professional/dashboard';
import ChangePasswordPage from '@/pages/change-password';

import { ThemeProvider } from '@/components/theme-provider';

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
    <Switch>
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

      <Route path="/professional">
        <ProfessionalRoute>
          <ProfessionalLayout><ProfessionalDashboard /></ProfessionalLayout>
        </ProfessionalRoute>
      </Route>

      <Route>
        <PublicLayout><NotFound /></PublicLayout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
