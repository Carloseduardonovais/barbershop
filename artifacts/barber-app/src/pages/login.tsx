import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useT } from '@/lib/use-t';
import { Loader2, Eye, EyeOff } from 'lucide-react';

const loginSchema = z.object({
  login: z.string().min(1, 'Usuário ou e-mail obrigatório'),
  password: z.string().min(1, 'A senha é obrigatória'),
});

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const { login } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { login: '', password: '' },
  });

  const onSubmit = async (data: z.infer<typeof loginSchema>) => {
    setIsSubmitting(true);
    try {
      const res = await login(data);
      toast({ title: t('Bem-vindo de volta!') });

      // mustChangePassword redirect is handled automatically by useAuth's useEffect.
      // Here we just route by role for the normal case.
      if (res.user.role === 'admin') {
        setLocation('/admin');
      } else if (res.user.role === 'professional') {
        setLocation('/professional');
      } else {
        setLocation('/my-appointments');
      }
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: t('Erro ao fazer login'),
        description: (error as Error).message || t('Credenciais inválidas.'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-serif">{t('Acesse sua conta')}</CardTitle>
          <CardDescription>
            {t('Entre com seu usuário ou e-mail para continuar')}
          </CardDescription>
        </CardHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="login">{t('Usuário ou E-mail')}</Label>
              <Input
                id="login"
                type="text"
                autoComplete="username"
                placeholder={t('admin  ou  nome@exemplo.com')}
                {...form.register('login')}
                aria-invalid={!!form.formState.errors.login}
                aria-describedby={form.formState.errors.login ? 'login-error' : undefined}
                className={form.formState.errors.login ? 'border-destructive' : ''}
              />
              {form.formState.errors.login && (
                <p id="login-error" role="alert" className="text-sm text-destructive">
                  {t(form.formState.errors.login.message ?? '')}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t('Senha')}</Label>
              </div>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  {...form.register('password')}
                  aria-invalid={!!form.formState.errors.password}
                  aria-describedby={form.formState.errors.password ? 'password-error' : undefined}
                  className={`pr-10 ${form.formState.errors.password ? 'border-destructive' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  aria-label={showPassword ? t('Ocultar senha') : t('Mostrar senha')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.password && (
                <p id="password-error" role="alert" className="text-sm text-destructive">
                  {t(form.formState.errors.password.message ?? '')}
                </p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('Entrar')}
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              {t('Não tem uma conta?')}{' '}
              <Link href="/register" className="text-primary hover:underline font-medium">
                {t('Cadastre-se')}
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
