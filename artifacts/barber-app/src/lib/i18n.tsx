/**
 * Idioma do site público (Português / Español).
 *
 * - t('texto em português')  → texto fixo da interface (dicionário ES abaixo; sem tradução = português)
 * - tr('texto vindo do banco') → nomes/descrições de serviços e produtos, slogan etc.
 *   (traduções editáveis em Admin → Editor do Site → Español; AUTO_ES cobre os textos de exemplo)
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ptBR, es as esLocale } from 'date-fns/locale';

export type Lang = 'pt' | 'es';
const STORAGE_KEY = 'barberhub_lang';

// ── Texto fixo da interface (chave = texto em português) ─────────────────────
export const ES: Record<string, string> = {
  // Menu / cabeçalho
  'Início': 'Inicio',
  'Serviços': 'Servicios',
  'Profissionais': 'Profesionales',
  'Agendar Agora': 'Reservar cita ahora',
  'Agendar': 'Reservar cita',
  'Entrar': 'Ingresar',
  'Sair': 'Salir',
  'Painel Admin': 'Panel de administración',
  'Minha Agenda': 'Mi agenda',
  'Meus Agendamentos': 'Mis citas',
  'Navegação principal': 'Navegación principal',
  'Menu mobile': 'Menú móvil',
  'Abrir menu': 'Abrir menú',
  'Fechar menu': 'Cerrar menú',
  'Idioma': 'Idioma',

  // Rodapé
  'Links': 'Enlaces',
  'Login': 'Ingresar',
  'Contato': 'Contacto',
  'Horário': 'Horario',
  'Todos os direitos reservados.': 'Todos los derechos reservados.',

  // Dias
  'Dom': 'Dom', 'Seg': 'Lun', 'Ter': 'Mar', 'Qua': 'Mié', 'Qui': 'Jue', 'Sex': 'Vie', 'Sáb': 'Sáb',
  'Segunda-feira': 'Lunes', 'Terça-feira': 'Martes', 'Quarta-feira': 'Miércoles',
  'Quinta-feira': 'Jueves', 'Sexta-feira': 'Viernes', 'Sábado': 'Sábado', 'Domingo': 'Domingo',
  'Fechado': 'Cerrado',

  // Home
  'Sem imagem': 'Sin imagen',
  '[ Adicione fotos pelo painel administrativo ]': '[ Agrega fotos desde el panel de administración ]',
  'Pronto para o seu melhor visual?': '¿Listo para tu mejor look?',

  // Agendamento
  'Especialidade': 'Especialidad',
  'Profissional': 'Profesional',
  'Serviço': 'Servicio',
  'Data & Hora': 'Fecha y hora',
  'Confirmar': 'Confirmar',
  'Campos obrigatórios': 'Campos obligatorios',
  'Preencha nome e telefone.': 'Completa tu nombre y teléfono.',
  'Convidado': 'Invitado',
  'Erro ao agendar': 'Error al reservar la cita',
  'Tente novamente.': 'Inténtalo de nuevo.',
  'Agendamento Confirmado!': '¡Cita confirmada!',
  'com': 'con',
  'às': 'a las',
  'Agendar outro': 'Reservar otra cita',
  'Ir para o Início': 'Ir al inicio',
  'Novo Agendamento': 'Nueva cita',
  'O que você quer fazer hoje?': '¿Qué quieres hacerte hoy?',
  'Barbeiro': 'Barbero',
  'Corte, barba e tratamentos capilares': 'Corte, barba y tratamientos capilares',
  'Manicure': 'Manicura',
  'Manicure, pedicure e nail art': 'Manicura, pedicura y nail art',
  'Escolha o profissional': 'Elige al profesional',
  'Nenhum profissional disponível para esta especialidade.': 'No hay profesionales disponibles para esta especialidad.',
  'Barbeiro & Manicure': 'Barbero y manicurista',
  'Escolha o serviço': 'Elige el servicio',
  'Nenhum serviço disponível.': 'No hay servicios disponibles.',
  'Escolha data e horário': 'Elige fecha y hora',
  'Horários': 'Horarios',
  'Selecione uma data': 'Selecciona una fecha',
  'Escolha uma data no calendário': 'Elige una fecha en el calendario',
  'Sem horários disponíveis': 'No hay horarios disponibles',
  'Tente outra data': 'Prueba con otra fecha',
  'Próximo': 'Siguiente',
  'Confirmar agendamento': 'Confirmar cita',
  'Resumo': 'Resumen',
  'Data': 'Fecha',
  'Duração': 'Duración',
  'Total': 'Total',
  'Produtos para retirada': 'Productos para retirar',
  '(opcional)': '(opcional)',
  'Forma de Pagamento': 'Forma de pago',
  'Cartão': 'Tarjeta',
  'Dinheiro': 'Efectivo',
  'Seus dados': 'Tus datos',
  'Nome completo *': 'Nombre completo *',
  'Como prefere ser chamado?': '¿Cómo prefieres que te llamemos?',
  'Telefone / WhatsApp *': 'Teléfono / WhatsApp *',
  'E-mail (opcional)': 'Correo electrónico (opcional)',
  'Confirmar Agendamento': 'Confirmar cita',
  'produto reservado': 'producto reservado',
  'produtos reservados': 'productos reservados',

  // Login / cadastro
  'Usuário ou e-mail obrigatório': 'El usuario o correo electrónico es obligatorio',
  'A senha é obrigatória': 'La contraseña es obligatoria',
  'Bem-vindo de volta!': '¡Bienvenido de nuevo!',
  'Erro ao fazer login': 'Error al iniciar sesión',
  'Credenciais inválidas.': 'Credenciales inválidas.',
  'Acesse sua conta': 'Accede a tu cuenta',
  'Entre com seu usuário ou e-mail para continuar': 'Ingresa con tu usuario o correo electrónico para continuar',
  'Usuário ou E-mail': 'Usuario o correo electrónico',
  'admin  ou  nome@exemplo.com': 'admin  o  nombre@ejemplo.com',
  'Senha': 'Contraseña',
  'Ocultar senha': 'Ocultar contraseña',
  'Mostrar senha': 'Mostrar contraseña',
  'Não tem uma conta?': '¿No tienes una cuenta?',
  'Cadastre-se': 'Regístrate',
  'O nome deve ter no mínimo 2 caracteres': 'El nombre debe tener al menos 2 caracteres',
  'Email inválido': 'Correo electrónico inválido',
  'Telefone inválido': 'Teléfono inválido',
  'A senha deve ter no mínimo 6 caracteres': 'La contraseña debe tener al menos 6 caracteres',
  'As senhas não coincidem': 'Las contraseñas no coinciden',
  'Conta criada com sucesso!': '¡Cuenta creada con éxito!',
  'Erro ao criar conta': 'Error al crear la cuenta',
  'Verifique os dados e tente novamente.': 'Revisa los datos e inténtalo de nuevo.',
  'Crie sua conta': 'Crea tu cuenta',
  'Nome completo': 'Nombre completo',
  'João da Silva': 'Juan Pérez',
  'Email': 'Correo electrónico',
  'Telefone / WhatsApp': 'Teléfono / WhatsApp',
  'Mínimo de 6 caracteres': 'Mínimo 6 caracteres',
  'Confirmar senha': 'Confirmar contraseña',
  'Ocultar confirmação': 'Ocultar confirmación',
  'Mostrar confirmação': 'Mostrar confirmación',
  'Criar Conta': 'Crear cuenta',
  'Já tem uma conta?': '¿Ya tienes una cuenta?',
  'Faça login': 'Inicia sesión',
  'seu@email.com': 'tu@correo.com',
  'Preencha seus dados para agendar horários': 'Completa tus datos para reservar citas',
  'nome@exemplo.com': 'nombre@ejemplo.com',

  // Meus agendamentos
  'Agendamento cancelado': 'Cita cancelada',
  'Erro ao cancelar': 'Error al cancelar',
  'Pendente': 'Pendiente',
  'Confirmado': 'Confirmada',
  'Em Andamento': 'En curso',
  'Concluído': 'Completada',
  'Cancelado': 'Cancelada',
  'Não Compareceu': 'No asistió',
  'Cancelar': 'Cancelar',
  'Cancelar Agendamento?': '¿Cancelar la cita?',
  'Tem certeza que deseja cancelar este agendamento? Esta ação não pode ser desfeita.':
    '¿Seguro que quieres cancelar esta cita? Esta acción no se puede deshacer.',
  'Voltar': 'Volver',
  'Sim, Cancelar': 'Sí, cancelar',
  'Acompanhe seus horários marcados e histórico.': 'Consulta tus citas programadas y tu historial.',
  'Próximos': 'Próximas',
  'Histórico': 'Historial',
  'Nenhum agendamento futuro': 'No tienes citas próximas',
  'Você não tem horários marcados.': 'No tienes citas programadas.',
  'Nenhum histórico': 'Sin historial',
  'Você ainda não tem agendamentos concluídos.': 'Todavía no tienes citas completadas.',

  // 404
  'Corte errado! Página não encontrada': '¡Mal corte! Página no encontrada',
  'A página que você está procurando pode ter sido removida, teve seu nome mudado ou está temporariamente indisponível.':
    'La página que buscas pudo haber sido eliminada, cambió de nombre o no está disponible por el momento.',
  'Voltar para o início': 'Volver al inicio',
};

// ── Textos que vêm do banco / Configurações (chave em minúsculas) ────────────
export const AUTO_ES: Record<string, string> = {
  // Configurações
  'barbearia & beleza unissex': 'Barbería y belleza unisex',
  'estilo e personalidade em cada corte.': 'Estilo y personalidad en cada corte.',
  // Serviços (exemplo)
  'corte de cabelo': 'Corte de cabello',
  'corte moderno com acabamento caprichado': 'Corte moderno con un acabado impecable',
  'barba': 'Barba',
  'modelagem e hidratação da barba': 'Perfilado e hidratación de la barba',
  'corte + barba': 'Corte + barba',
  'combo completo corte e barba': 'Combo completo de corte y barba',
  'pigmentação': 'Pigmentación',
  'pigmentação para cabelos grisalhos': 'Pigmentación para cabello canoso',
  'manicure': 'Manicura',
  'esmaltação e cuidado das cutículas': 'Esmaltado y cuidado de las cutículas',
  'pedicure': 'Pedicura',
  'tratamento completo dos pés': 'Tratamiento completo para los pies',
  'sobrancelha': 'Cejas',
  'design de sobrancelha masculina e feminina': 'Diseño de cejas para hombre y mujer',
  // Produtos (exemplo)
  'pirulito recheado.': 'Chupeta rellena.',
  'chocolate em barra.': 'Chocolate en barra.',
  'chocolate com arroz crocante.': 'Chocolate con arroz crocante.',
  'cereal crocante coberto com chocolate.': 'Cereal crocante cubierto de chocolate.',
  'biscoito recheado coberto com chocolate': 'Galleta rellena cubierta de chocolate',
  'bombom de chocolate com avelã.': 'Bombón de chocolate con avellana.',
  'cera de acabamento': 'Cera de acabado',
  'esmalte base coat': 'Esmalte base coat',
  'óleo de barba premium': 'Aceite de barba premium',
  'pomada modeladora black': 'Pomada modeladora Black',
  'removedor de esmalte': 'Removedor de esmalte',
  'shampoo para barba': 'Champú para barba',
  'papelón con limón - litro': 'Papelón con limón - litro',
  // Categorias
  'doces venezuelanos': 'Dulces venezolanos',
  'comidas venezuelanas': 'Comidas venezolanas',
  'finalizadores': 'Finalizadores',
  'esmaltes': 'Esmaltes',
  'bebidas': 'Bebidas',
  'shampoo & condicionador': 'Champú y acondicionador',
  'outros': 'Otros',
  'cabelo': 'Cabello',
  'unhas': 'Uñas',
  'combo': 'Combo',
  // Unidades
  'un': 'u.', 'unidade': 'unidad', 'lata': 'lata', 'litro': 'litro', 'frasco': 'frasco',
};

// ── Contexto ─────────────────────────────────────────────────────────────────
interface LangCtx {
  lang: Lang;
  setLang: (l: Lang) => void;
}
const Ctx = createContext<LangCtx>({ lang: 'pt', setLang: () => {} });

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'pt' || saved === 'es') return saved;
  } catch { /* ignore */ }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('es') ? 'es' : 'pt';
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch { /* ignore */ }
  }, []);
  useEffect(() => { document.documentElement.lang = lang === 'es' ? 'es' : 'pt-BR'; }, [lang]);
  // Mantém abas/iframes (ex.: pré-visualização do editor) no mesmo idioma
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && (e.newValue === 'pt' || e.newValue === 'es')) setLangState(e.newValue);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  const value = useMemo(() => ({ lang, setLang }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  return useContext(Ctx);
}

/** Traduz texto do banco usando o dicionário do admin (dict) e depois AUTO_ES. */
export function translateData(lang: Lang, text: string | null | undefined, dict?: Record<string, string>): string {
  if (!text) return text ?? '';
  if (lang !== 'es') return text;
  const key = text.trim().toLowerCase();
  const custom = dict && Object.entries(dict).find(([k]) => k.trim().toLowerCase() === key)?.[1];
  return (custom && custom.trim()) || AUTO_ES[key] || text;
}

export function translateUi(lang: Lang, pt: string): string {
  return lang === 'es' ? ES[pt] ?? pt : pt;
}

export const dateLocale = (lang: Lang) => (lang === 'es' ? esLocale : ptBR);
