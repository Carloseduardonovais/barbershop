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

const registerSchema = z.object({
  name: z.string().min(2, 'O nome deve ter no mínimo 2 caracteres'),
  email: z.string().email('Email inválido'),
  phone: z.string().min(10, 'Telefone inválido'),
  password: z.string().min(6, 'A senha deve ter no mínimo 6 caracteres'),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'As senhas não coincidem',
  path: ['confirmPassword'],
});

export default function RegisterPage() {
  const [, setLocation] = useLocation();
  const { register } = useAuth();
  const { toast } = useToast();
  const { t } = useT();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '' },
  });

  const onSubmit = async (data: z.infer<typeof registerSchema>) => {
    setIsSubmitting(true);
    try {
      const { confirmPassword: _c, ...registerData } = data;
      await register(registerData);
      toast({ title: t('Conta criada com sucesso!') });
      setLocation('/my-appointments');
    } catch (error: unknown) {
      toast({
        variant: 'destructive',
        title: t('Erro ao criar conta'),
        description: (error as Error).message || t('Verifique os dados e tente novamente.'),
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-4rem)] items-center justify-center p-4 py-12">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="space-y-1 text-center">
          <CardTitle className="text-2xl font-serif">{t('Crie sua conta')}</CardTitle>
          <CardDescription>
            {t('Preencha seus dados para agendar horários')}
          </CardDescription>
        </CardHeader>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="reg-name">{t('Nome completo')}</Label>
              <Input
                id="reg-name"
                autoComplete="name"
                placeholder={t('João da Silva')}
                {...form.register('name')}
                aria-invalid={!!form.formState.errors.name}
                aria-describedby={form.formState.errors.name ? 'name-error' : undefined}
                className={form.formState.errors.name ? 'border-destructive' : ''}
              />
              {form.formState.errors.name && (
                <p id="name-error" role="alert" className="text-sm text-destructive">{t(form.formState.errors.name.message ?? '')}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-email">{t('Email')}</Label>
              <Input
                id="reg-email"
                type="email"
                autoComplete="email"
                placeholder={t('nome@exemplo.com')}
                {...form.register('email')}
                aria-invalid={!!form.formState.errors.email}
                aria-describedby={form.formState.errors.email ? 'reg-email-error' : undefined}
                className={form.formState.errors.email ? 'border-destructive' : ''}
              />
              {form.formState.errors.email && (
                <p id="reg-email-error" role="alert" className="text-sm text-destructive">{t(form.formState.errors.email.message ?? '')}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-phone">{t('Telefone / WhatsApp')}</Label>
              <Input
                id="reg-phone"
                type="tel"
                autoComplete="tel"
                placeholder="(11) 99999-9999"
                {...form.register('phone')}
                aria-invalid={!!form.formState.errors.phone}
                aria-describedby={form.formState.errors.phone ? 'phone-error' : undefined}
                className={form.formState.errors.phone ? 'border-destructive' : ''}
              />
              {form.formState.errors.phone && (
                <p id="phone-error" role="alert" className="text-sm text-destructive">{t(form.formState.errors.phone.message ?? '')}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-password">{t('Senha')}</Label>
              <div className="relative">
                <Input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  {...form.register('password')}
                  aria-invalid={!!form.formState.errors.password}
                  aria-describedby={form.formState.errors.password ? 'reg-password-error' : 'password-hint'}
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
              {form.formState.errors.password ? (
                <p id="reg-password-error" role="alert" className="text-sm text-destructive">{t(form.formState.errors.password.message ?? '')}</p>
              ) : (
                <p id="password-hint" className="text-xs text-muted-foreground">{t('Mínimo de 6 caracteres')}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reg-confirm">{t('Confirmar senha')}</Label>
              <div className="relative">
                <Input
                  id="reg-confirm"
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  {...form.register('confirmPassword')}
                  aria-invalid={!!form.formState.errors.confirmPassword}
                  aria-describedby={form.formState.errors.confirmPassword ? 'confirm-error' : undefined}
                  className={`pr-10 ${form.formState.errors.confirmPassword ? 'border-destructive' : ''}`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm(v => !v)}
                  aria-label={showConfirm ? t('Ocultar confirmação') : t('Mostrar confirmação')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {form.formState.errors.confirmPassword && (
                <p id="confirm-error" role="alert" className="text-sm text-destructive">{t(form.formState.errors.confirmPassword.message ?? '')}</p>
              )}
            </div>
          </CardContent>
          <CardFooter className="flex flex-col space-y-4">
            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('Criar Conta')}
            </Button>
            <div className="text-center text-sm text-muted-foreground">
              {t('Já tem uma conta?')}{' '}
              <Link href="/login" className="text-primary hover:underline font-medium">
                {t('Faça login')}
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
