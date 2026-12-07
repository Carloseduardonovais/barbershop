import { useCallback } from 'react';
import { useLang, translateData, translateUi, dateLocale } from '@/lib/i18n';
import { useSiteContent } from '@/lib/site-content';

/** t('português') → texto fixo da interface · tr('dado do banco') → serviços, produtos, categorias… */
export function useT() {
  const { lang, setLang } = useLang();
  const { content } = useSiteContent(true);
  const dict = content.es.dict;
  const t = useCallback((pt: string) => translateUi(lang, pt), [lang]);
  const tr = useCallback((text: string | null | undefined) => translateData(lang, text, dict), [lang, dict]);
  return { lang, setLang, t, tr, locale: dateLocale(lang) };
}
