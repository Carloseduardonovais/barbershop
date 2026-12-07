import { Link } from 'wouter';
import { Scissors } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/use-t';

export default function NotFound() {
  const { t } = useT();
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] text-center px-4">
      <div className="bg-muted p-4 rounded-full mb-6">
        <Scissors className="h-12 w-12 text-primary" />
      </div>
      <h1 className="text-7xl font-serif font-bold text-foreground mb-4">404</h1>
      <h2 className="text-2xl font-bold mb-4 text-muted-foreground">{t('Corte errado! Página não encontrada')}</h2>
      <p className="text-muted-foreground mb-8 max-w-md mx-auto font-light">
        {t('A página que você está procurando pode ter sido removida, teve seu nome mudado ou está temporariamente indisponível.')}
      </p>
      <Button asChild size="lg" className="px-8 font-bold">
        <Link href="/">{t('Voltar para o início')}</Link>
      </Button>
    </div>
  );
}
