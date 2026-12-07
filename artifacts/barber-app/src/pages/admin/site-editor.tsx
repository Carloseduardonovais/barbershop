import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { customFetch } from '@workspace/api-client-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ImageUpload } from '@/components/ImageUpload';
import { useToast } from '@/hooks/use-toast';
import { useLang } from '@/lib/i18n';
import { SpanishPanel } from '@/pages/admin/site-editor-es';
import {
  ArrowDown, ArrowUp, Eye, EyeOff, ExternalLink, Loader2, Monitor, Palette, Plus,
  RotateCcw, Save, Smartphone, Trash2, Type, LayoutList,
} from 'lucide-react';
import {
  BUILTIN_LABELS, DEFAULT_SITE_CONTENT, PREVIEW_DRAFT_KEY, SITE_CONTENT_QUERY_KEY,
  applyPrimaryColor, newCustomSection, normalizeSiteContent, useSiteContent,
  type BuiltinSectionId, type CustomSection, type SiteContent,
} from '@/lib/site-content';

const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

function Field({ label, value, onChange, multiline, placeholder, hint }: {
  label: string; value: string; onChange: (v: string) => void;
  multiline?: boolean; placeholder?: string; hint?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      {multiline
        ? <Textarea value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} rows={3} />
        : <Input value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />}
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function AdminSiteEditor() {
  const { content: saved, isLoading } = useSiteContent(true);
  const [textLang, setTextLang] = useState<'pt' | 'es'>('pt');
  const { lang: siteLang, setLang: setSiteLang } = useLang();
  const initialLang = useRef(siteLang);
  // A pré-visualização acompanha o idioma escolhido nos botões 🇧🇷/🇪🇸 do editor
  useEffect(() => { setSiteLang(textLang); }, [textLang, setSiteLang]);
  useEffect(() => () => setSiteLang(initialLang.current), [setSiteLang]);
  const qc = useQueryClient();
  const { toast } = useToast();
  const [draft, setDraft] = useState<SiteContent | null>(null);
  const [saving, setSaving] = useState(false);
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [previewKey, setPreviewKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  // Initialise draft once the saved content arrives
  useEffect(() => { if (!isLoading && !draft) setDraft(clone(saved)); }, [isLoading, saved, draft]);

  // Push draft to the preview iframe (storage event) and to this page's theme
  useEffect(() => {
    if (!draft) return;
    try { localStorage.setItem(PREVIEW_DRAFT_KEY, JSON.stringify(draft)); } catch { /* ignore */ }
    applyPrimaryColor(draft.theme.primaryColor);
  }, [draft]);
  useEffect(() => () => {
    try { localStorage.removeItem(PREVIEW_DRAFT_KEY); } catch { /* ignore */ }
    applyPrimaryColor(saved.theme.primaryColor);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dirty = useMemo(() => !!draft && JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  if (!draft) {
    return <div className="flex justify-center p-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  const update = (fn: (d: SiteContent) => void) => setDraft((d) => { const n = clone(d!); fn(n); return n; });

  const save = async () => {
    setSaving(true);
    try {
      const body = normalizeSiteContent(draft);
      await customFetch('/api/site-content', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      qc.setQueryData(SITE_CONTENT_QUERY_KEY, body);
      setDraft(clone(body));
      toast({ title: 'Site atualizado', description: 'As alterações já estão no ar.' });
    } catch (e) {
      toast({ title: 'Erro ao salvar', description: e instanceof Error ? e.message : String(e), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const move = (id: string, dir: -1 | 1) => update((d) => {
    const i = d.order.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= d.order.length) return;
    [d.order[i], d.order[j]] = [d.order[j]!, d.order[i]!];
  });

  const addCustom = () => update((d) => {
    const cs = newCustomSection();
    d.customSections.push(cs);
    d.order.push(cs.id);
  });

  const removeCustom = (id: string) => {
    if (!confirm('Excluir esta seção?')) return;
    update((d) => {
      d.customSections = d.customSections.filter((s) => s.id !== id);
      d.order = d.order.filter((x) => x !== id);
    });
  };

  const sectionName = (id: string) =>
    id.startsWith('custom-')
      ? draft.customSections.find((s) => s.id === id)?.title || 'Seção personalizada'
      : BUILTIN_LABELS[id as BuiltinSectionId];
  const isVisible = (id: string) =>
    id.startsWith('custom-')
      ? !!draft.customSections.find((s) => s.id === id)?.visible
      : draft.sections[id as BuiltinSectionId].visible;
  const toggleVisible = (id: string) => update((d) => {
    if (id.startsWith('custom-')) { const s = d.customSections.find((x) => x.id === id); if (s) s.visible = !s.visible; }
    else d.sections[id as BuiltinSectionId].visible = !d.sections[id as BuiltinSectionId].visible;
  });

  const setSec = (id: BuiltinSectionId, k: 'eyebrow' | 'title' | 'subtitle', v: string) =>
    update((d) => { d.sections[id][k] = v; });
  const setCustom = <K extends keyof CustomSection>(id: string, k: K, v: CustomSection[K]) =>
    update((d) => { const s = d.customSections.find((x) => x.id === id); if (s) s[k] = v; });

  const headingFields = (id: BuiltinSectionId, opts?: { subtitleHint?: string; titleHint?: string }) => (
    <>
      <Field label="Texto pequeno acima do título" value={draft.sections[id].eyebrow} onChange={(v) => setSec(id, 'eyebrow', v)} />
      <Field label="Título" value={draft.sections[id].title} onChange={(v) => setSec(id, 'title', v)} hint={opts?.titleHint} />
      <Field label="Descrição" multiline value={draft.sections[id].subtitle} onChange={(v) => setSec(id, 'subtitle', v)} hint={opts?.subtitleHint ?? 'Opcional'} />
    </>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-serif font-bold">Editor do Site</h1>
          <p className="text-muted-foreground text-sm">Textos, seções e cores da página inicial. Nome, logo, imagem principal e contatos ficam em Configurações.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <a href="/" target="_blank" rel="noopener noreferrer"><ExternalLink className="h-4 w-4 mr-2" /> Ver site</a>
          </Button>
          <Button variant="outline" disabled={!dirty || saving} onClick={() => setDraft(clone(saved))}>
            <RotateCcw className="h-4 w-4 mr-2" /> Descartar
          </Button>
          <Button disabled={!dirty || saving} onClick={save}>
            {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Salvar e publicar
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)] gap-6 items-start">
        {/* ── Controls ─────────────────────────────────────────────────────── */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg"><LayoutList className="h-5 w-5 text-primary" /> Seções da página</CardTitle>
              <CardDescription>Ordem, visibilidade e novas seções. O topo (banner) fica sempre primeiro.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {draft.order.map((id, i) => (
                <div key={id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 ${isVisible(id) ? '' : 'opacity-50'}`}>
                  <span className="text-xs text-muted-foreground w-5">{i + 1}</span>
                  <span className="flex-1 text-sm font-medium truncate">{sectionName(id)}</span>
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => move(id, -1)} aria-label="Subir"><ArrowUp className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === draft.order.length - 1} onClick={() => move(id, 1)} aria-label="Descer"><ArrowDown className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toggleVisible(id)} aria-label={isVisible(id) ? 'Ocultar' : 'Mostrar'}>
                    {isVisible(id) ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                  {id.startsWith('custom-') && (
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => removeCustom(id)} aria-label="Excluir"><Trash2 className="h-4 w-4" /></Button>
                  )}
                </div>
              ))}
              <Button variant="outline" className="w-full mt-2" onClick={addCustom}><Plus className="h-4 w-4 mr-2" /> Adicionar seção</Button>
              <p className="text-[11px] text-muted-foreground">Serviços, Produtos e Alimentos só aparecem se houver itens ativos cadastrados.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg"><Palette className="h-5 w-5 text-primary" /> Cor principal</CardTitle>
              <CardDescription>Botões, destaques e ícones do site.</CardDescription>
            </CardHeader>
            <CardContent className="flex items-center gap-3">
              <input
                type="color"
                value={draft.theme.primaryColor || '#1f62c2'}
                onChange={(e) => update((d) => { d.theme.primaryColor = e.target.value; })}
                className="h-10 w-14 rounded border cursor-pointer bg-transparent"
              />
              <Input
                className="w-32 font-mono"
                placeholder="padrão"
                value={draft.theme.primaryColor}
                onChange={(e) => update((d) => { d.theme.primaryColor = e.target.value.trim(); })}
              />
              <Button variant="ghost" size="sm" disabled={!draft.theme.primaryColor} onClick={() => update((d) => { d.theme.primaryColor = ''; })}>Usar padrão</Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between gap-2 text-lg">
                <span className="flex items-center gap-2"><Type className="h-5 w-5 text-primary" /> Textos</span>
                <span className="flex gap-1">
                  <Button size="sm" variant={textLang === 'pt' ? 'secondary' : 'ghost'} onClick={() => setTextLang('pt')}>🇧🇷 Português</Button>
                  <Button size="sm" variant={textLang === 'es' ? 'secondary' : 'ghost'} onClick={() => setTextLang('es')}>🇪🇸 Español</Button>
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {textLang === 'es' ? <SpanishPanel draft={draft} update={update} /> : (
              <Accordion type="multiple" className="w-full">
                <AccordionItem value="hero">
                  <AccordionTrigger>Topo (banner)</AccordionTrigger>
                  <AccordionContent className="space-y-3 px-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs">Mostrar logo no banner</Label>
                      <Switch checked={draft.hero.showLogo} onCheckedChange={(v) => update((d) => { d.hero.showLogo = v; })} />
                    </div>
                    <Field label="Botão principal" value={draft.hero.primaryButton} onChange={(v) => update((d) => { d.hero.primaryButton = v; })} />
                    <Field label="Botão secundário" value={draft.hero.secondaryButton} onChange={(v) => update((d) => { d.hero.secondaryButton = v; })} hint="Deixe vazio para esconder" />
                  </AccordionContent>
                </AccordionItem>

                {draft.order.map((id) => {
                  if (id.startsWith('custom-')) {
                    const cs = draft.customSections.find((s) => s.id === id);
                    if (!cs) return null;
                    return (
                      <AccordionItem key={id} value={id}>
                        <AccordionTrigger>{cs.title || 'Seção personalizada'} <span className="ml-2 text-[10px] uppercase text-primary">nova</span></AccordionTrigger>
                        <AccordionContent className="space-y-3 px-1">
                          <Field label="Texto pequeno acima do título" value={cs.eyebrow} onChange={(v) => setCustom(id, 'eyebrow', v)} />
                          <Field label="Título" value={cs.title} onChange={(v) => setCustom(id, 'title', v)} />
                          <Field label="Texto" multiline value={cs.text} onChange={(v) => setCustom(id, 'text', v)} />
                          <ImageUpload label="Imagem (opcional)" value={cs.imageUrl} onChange={(v) => setCustom(id, 'imageUrl', v)} className="max-w-xs" />
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <Label className="text-xs">Posição da imagem</Label>
                              <Select value={cs.imagePosition} onValueChange={(v) => setCustom(id, 'imagePosition', v as CustomSection['imagePosition'])}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="right">Direita</SelectItem>
                                  <SelectItem value="left">Esquerda</SelectItem>
                                  <SelectItem value="top">Acima</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1.5">
                              <Label className="text-xs">Fundo</Label>
                              <Select value={cs.background} onValueChange={(v) => setCustom(id, 'background', v as CustomSection['background'])}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>
                                  <SelectItem value="default">Padrão</SelectItem>
                                  <SelectItem value="card">Destacado</SelectItem>
                                  <SelectItem value="primary">Cor principal</SelectItem>
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          <Field label="Texto do botão" value={cs.buttonLabel} onChange={(v) => setCustom(id, 'buttonLabel', v)} hint="Deixe vazio para não mostrar botão" />
                          <Field label="Link do botão" value={cs.buttonLink} onChange={(v) => setCustom(id, 'buttonLink', v)} hint="Ex.: /booking, #contact ou https://wa.me/55…" />
                        </AccordionContent>
                      </AccordionItem>
                    );
                  }
                  const bid = id as BuiltinSectionId;
                  return (
                    <AccordionItem key={id} value={id}>
                      <AccordionTrigger>{BUILTIN_LABELS[bid]}</AccordionTrigger>
                      <AccordionContent className="space-y-3 px-1">
                        {bid === 'cta'
                          ? <>
                              <Field label="Título" value={draft.sections.cta.title} onChange={(v) => setSec('cta', 'title', v)} hint="Vazio = usa o slogan das Configurações" />
                              <Field label="Subtítulo" multiline value={draft.sections.cta.subtitle} onChange={(v) => setSec('cta', 'subtitle', v)} hint="Vazio = usa a frase de marca" />
                              <Field label="Botão" value={draft.cta.button} onChange={(v) => update((d) => { d.cta.button = v; })} />
                            </>
                          : headingFields(bid)}
                        {bid === 'food' && <>
                          <Field label="Aviso — título" value={draft.food.noticeTitle} onChange={(v) => update((d) => { d.food.noticeTitle = v; })} />
                          <Field label="Aviso — texto" multiline value={draft.food.noticeText} onChange={(v) => update((d) => { d.food.noticeText = v; })} />
                          <Field label="Aviso — botão" value={draft.food.noticeButton} onChange={(v) => update((d) => { d.food.noticeButton = v; })} />
                        </>}
                        {bid === 'contact' && <>
                          <Field label="Título — horário" value={draft.contact.hoursTitle} onChange={(v) => update((d) => { d.contact.hoursTitle = v; })} />
                          <Field label="Título — endereço" value={draft.contact.addressTitle} onChange={(v) => update((d) => { d.contact.addressTitle = v; })} />
                          <Field label="Título — telefone" value={draft.contact.phoneTitle} onChange={(v) => update((d) => { d.contact.phoneTitle = v; })} />
                          <Field label="Título — redes sociais" value={draft.contact.socialTitle} onChange={(v) => update((d) => { d.contact.socialTitle = v; })} />
                        </>}
                      </AccordionContent>
                    </AccordionItem>
                  );
                })}

                <AccordionItem value="footer">
                  <AccordionTrigger>Rodapé</AccordionTrigger>
                  <AccordionContent className="space-y-3 px-1">
                    <Field label="Descrição" multiline value={draft.footer.description} onChange={(v) => update((d) => { d.footer.description = v; })} />
                    <Field label="Contato (uma linha por item)" multiline value={draft.footer.contactText} onChange={(v) => update((d) => { d.footer.contactText = v; })} hint="Vazio = endereço, telefone e e-mail das Configurações" />
                    <Field label="Horário (uma linha por item)" multiline value={draft.footer.hoursText} onChange={(v) => update((d) => { d.footer.hoursText = v; })} hint="Vazio = horário das Configurações" />
                    <Field label="Texto de direitos autorais" value={draft.footer.copyright} onChange={(v) => update((d) => { d.footer.copyright = v; })} hint="Vazio = © ano + nome da barbearia" />
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
              )}
              <Button variant="ghost" size="sm" className="mt-4 text-muted-foreground" onClick={() => { if (confirm('Voltar todos os textos, seções e cores ao padrão? (só vale depois de salvar)')) setDraft(clone(DEFAULT_SITE_CONTENT)); }}>
                <RotateCcw className="h-3.5 w-3.5 mr-1.5" /> Restaurar padrão
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* ── Live preview ─────────────────────────────────────────────────── */}
        <Card className="xl:sticky xl:top-4 overflow-hidden">
          <div className="flex items-center justify-between border-b px-4 py-2">
            <span className="text-sm font-medium">Pré-visualização {dirty && <span className="text-xs text-amber-500 ml-1">(não salvo)</span>}</span>
            <div className="flex gap-1">
              <Button size="icon" variant={device === 'desktop' ? 'secondary' : 'ghost'} className="h-7 w-7" onClick={() => setDevice('desktop')} aria-label="Computador"><Monitor className="h-4 w-4" /></Button>
              <Button size="icon" variant={device === 'mobile' ? 'secondary' : 'ghost'} className="h-7 w-7" onClick={() => setDevice('mobile')} aria-label="Celular"><Smartphone className="h-4 w-4" /></Button>
              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setPreviewKey((k) => k + 1)} aria-label="Recarregar"><RotateCcw className="h-4 w-4" /></Button>
            </div>
          </div>
          <div className="bg-muted/40 flex justify-center">
            <iframe
              key={previewKey}
              ref={iframeRef}
              src="/?preview=1"
              title="Pré-visualização do site"
              className="bg-background border-0 h-[75vh] transition-all"
              style={{ width: device === 'mobile' ? 390 : '100%' }}
            />
          </div>
        </Card>
      </div>
    </div>
  );
}
