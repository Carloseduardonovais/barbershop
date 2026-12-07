import { useQuery } from '@tanstack/react-query';
import { customFetch, useGetSettings, getGetSettingsQueryKey, useListServices, getListServicesQueryKey } from '@workspace/api-client-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { AUTO_ES } from '@/lib/i18n';
import { BUILTIN_LABELS, type BuiltinSectionId, type SiteContent } from '@/lib/site-content';

function EsField({ label, pt, value, onChange, multiline, ptEmptyNote }: {
  label: string; pt: string; value: string; onChange: (v: string) => void; multiline?: boolean; ptEmptyNote?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {multiline
        ? <Textarea value={value} rows={3} onChange={(e) => onChange(e.target.value)} />
        : <Input value={value} onChange={(e) => onChange(e.target.value)} />}
      <p className="text-[11px] text-muted-foreground">🇧🇷 {pt || ptEmptyNote || '—'}</p>
    </div>
  );
}

/** Aba "Español" do Editor do Site: traduções dos textos do site (vazio = mostra o português). */
export function SpanishPanel({ draft, update }: { draft: SiteContent; update: (fn: (d: SiteContent) => void) => void }) {
  const es = draft.es;
  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const st = (settings ?? {}) as { slogan?: string | null; brandTagline?: string | null };
  const { data: services = [] } = useListServices(undefined, { query: { queryKey: getListServicesQueryKey() } });
  const { data: products = [] } = useQuery<{ name: string; category: string; description?: string | null }[]>({
    queryKey: ['inventory', 'all-for-translation'],
    queryFn: () => customFetch('/api/inventory'),
  });

  // Textos vindos do banco que precisam de tradução (únicos, sem vazios)
  const dataTexts = Array.from(new Set(
    [
      ...services.flatMap((s: any) => [s.name, s.description, s.category]),
      ...products.flatMap((p) => [p.name, p.category, p.description]),
    ].map((x) => (x ?? '').trim()).filter(Boolean),
  ));

  const dictValue = (pt: string) => es.dict[pt] ?? AUTO_ES[pt.toLowerCase()] ?? '';
  const setDict = (pt: string, v: string) => update((d) => { d.es.dict[pt] = v; });

  const sections = draft.order.filter((id) => !id.startsWith('custom-')) as BuiltinSectionId[];
  const setSec = (id: BuiltinSectionId, k: 'eyebrow' | 'title' | 'subtitle', v: string) => update((d) => { d.es.sections[id][k] = v; });

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground rounded-md border bg-muted/40 p-3">
        Escreva aqui como cada texto aparece quando o visitante escolhe a bandeira 🇪🇸. Campo vazio = mostra o texto em português.
        Textos do menu, agendamento, login e cadastro já vêm traduzidos automaticamente.
      </p>

      <Accordion type="multiple" className="w-full">
        <AccordionItem value="hero">
          <AccordionTrigger>Topo (banner)</AccordionTrigger>
          <AccordionContent className="space-y-3 px-1">
            <EsField label="Botão principal" pt={draft.hero.primaryButton} value={es.hero.primaryButton} onChange={(v) => update((d) => { d.es.hero.primaryButton = v; })} />
            <EsField label="Botão secundário" pt={draft.hero.secondaryButton} value={es.hero.secondaryButton} onChange={(v) => update((d) => { d.es.hero.secondaryButton = v; })} />
            <EsField label="Slogan" pt={st.slogan ?? ''} value={es.hero.slogan || dictValue((st.slogan ?? '').trim())}
              onChange={(v) => update((d) => { d.es.hero.slogan = v; })} />
            <EsField label="Frase de marca (acima do nome)" pt={st.brandTagline ?? ''} value={es.hero.brandTagline || dictValue((st.brandTagline ?? '').trim())}
              onChange={(v) => update((d) => { d.es.hero.brandTagline = v; })} />
          </AccordionContent>
        </AccordionItem>

        {sections.map((id) => (
          <AccordionItem key={id} value={id}>
            <AccordionTrigger>{BUILTIN_LABELS[id]}</AccordionTrigger>
            <AccordionContent className="space-y-3 px-1">
              <EsField label="Texto pequeno acima do título" pt={draft.sections[id].eyebrow} value={es.sections[id].eyebrow} onChange={(v) => setSec(id, 'eyebrow', v)} />
              <EsField label={id === 'cta' ? 'Título (vazio = slogan)' : 'Título'} pt={draft.sections[id].title} value={es.sections[id].title} onChange={(v) => setSec(id, 'title', v)} />
              <EsField label={id === 'cta' ? 'Subtítulo' : 'Descrição'} multiline pt={draft.sections[id].subtitle} value={es.sections[id].subtitle} onChange={(v) => setSec(id, 'subtitle', v)} />
              {id === 'cta' && (
                <EsField label="Botão" pt={draft.cta.button} value={es.cta.button} onChange={(v) => update((d) => { d.es.cta.button = v; })} />
              )}
              {id === 'food' && <>
                <EsField label="Aviso — título" pt={draft.food.noticeTitle} value={es.food.noticeTitle} onChange={(v) => update((d) => { d.es.food.noticeTitle = v; })} />
                <EsField label="Aviso — texto" multiline pt={draft.food.noticeText} value={es.food.noticeText} onChange={(v) => update((d) => { d.es.food.noticeText = v; })} />
                <EsField label="Aviso — botão" pt={draft.food.noticeButton} value={es.food.noticeButton} onChange={(v) => update((d) => { d.es.food.noticeButton = v; })} />
              </>}
              {id === 'contact' && <>
                <EsField label="Título — horário" pt={draft.contact.hoursTitle} value={es.contact.hoursTitle} onChange={(v) => update((d) => { d.es.contact.hoursTitle = v; })} />
                <EsField label="Título — endereço" pt={draft.contact.addressTitle} value={es.contact.addressTitle} onChange={(v) => update((d) => { d.es.contact.addressTitle = v; })} />
                <EsField label="Título — telefone" pt={draft.contact.phoneTitle} value={es.contact.phoneTitle} onChange={(v) => update((d) => { d.es.contact.phoneTitle = v; })} />
                <EsField label="Título — redes sociais" pt={draft.contact.socialTitle} value={es.contact.socialTitle} onChange={(v) => update((d) => { d.es.contact.socialTitle = v; })} />
              </>}
            </AccordionContent>
          </AccordionItem>
        ))}

        {draft.customSections.map((cs) => {
          const t = es.custom[cs.id] ?? { eyebrow: '', title: '', text: '', buttonLabel: '' };
          const set = (k: keyof typeof t, v: string) => update((d) => { d.es.custom[cs.id] = { ...(d.es.custom[cs.id] ?? { eyebrow: '', title: '', text: '', buttonLabel: '' }), [k]: v }; });
          return (
            <AccordionItem key={cs.id} value={cs.id}>
              <AccordionTrigger>{cs.title || 'Seção personalizada'} <span className="ml-2 text-[10px] uppercase text-primary">nova</span></AccordionTrigger>
              <AccordionContent className="space-y-3 px-1">
                <EsField label="Texto pequeno acima do título" pt={cs.eyebrow} value={t.eyebrow} onChange={(v) => set('eyebrow', v)} />
                <EsField label="Título" pt={cs.title} value={t.title} onChange={(v) => set('title', v)} />
                <EsField label="Texto" multiline pt={cs.text} value={t.text} onChange={(v) => set('text', v)} />
                <EsField label="Texto do botão" pt={cs.buttonLabel} value={t.buttonLabel} onChange={(v) => set('buttonLabel', v)} />
              </AccordionContent>
            </AccordionItem>
          );
        })}

        <AccordionItem value="footer">
          <AccordionTrigger>Rodapé</AccordionTrigger>
          <AccordionContent className="space-y-3 px-1">
            <EsField label="Descrição" multiline pt={draft.footer.description} value={es.footer.description} onChange={(v) => update((d) => { d.es.footer.description = v; })} />
            <EsField label="Contato (uma linha por item)" multiline pt={draft.footer.contactText} ptEmptyNote="usa endereço, telefone e e-mail das Configurações" value={es.footer.contactText} onChange={(v) => update((d) => { d.es.footer.contactText = v; })} />
            <EsField label="Horário (uma linha por item)" multiline pt={draft.footer.hoursText} ptEmptyNote="usa o horário das Configurações" value={es.footer.hoursText} onChange={(v) => update((d) => { d.es.footer.hoursText = v; })} />
            <EsField label="Direitos autorais" pt={draft.footer.copyright} ptEmptyNote="© ano + nome da barbearia + “Todos os direitos reservados.”" value={es.footer.copyright} onChange={(v) => update((d) => { d.es.footer.copyright = v; })} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="dict">
          <AccordionTrigger>Serviços, produtos e categorias ({dataTexts.length})</AccordionTrigger>
          <AccordionContent className="space-y-3 px-1">
            <p className="text-[11px] text-muted-foreground">Nomes, descrições e categorias cadastrados em Serviços e Estoque. Itens novos aparecem aqui automaticamente.</p>
            {dataTexts.map((pt) => (
              <div key={pt} className="grid grid-cols-[1fr_1fr] gap-2 items-center">
                <span className="text-xs text-muted-foreground break-words">🇧🇷 {pt}</span>
                <Input value={dictValue(pt)} placeholder="Español…" onChange={(e) => setDict(pt, e.target.value)} />
              </div>
            ))}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}
