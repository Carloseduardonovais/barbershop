# Documento Técnico — Sistema de Gestão de Barbearia
**Versão:** 1.0  
**Data:** Agosto 2026  
**Status:** Aguardando aprovação

---

## 1. Visão Geral do Sistema

### 1.1 O que é
Um sistema web completo para gestão de uma barbearia com serviço de manicure. O sistema atende quatro tipos de usuários — **Admin, Barbeiro, Manicure e Cliente** — cada um com sua própria visão e funcionalidades.

### 1.2 Objetivos principais
- Permitir que clientes agendem online de forma autônoma
- Dar ao dono visibilidade total do negócio (agenda, caixa, estoque)
- Automatizar lembretes de agendamento via WhatsApp
- Controlar comissões mistas dos profissionais
- Gerenciar estoque de produtos

### 1.3 Escopo desta versão
| Incluído | Fora do escopo (v1) |
|---|---|
| Agendamento online (cliente e admin) | App mobile nativo |
| Cadastro de serviços e profissionais | Múltiplas filiais |
| Controle de comissão por profissional | Programa de fidelidade |
| Registro de pagamentos (PIX, cartão, dinheiro) | Emissão de NF |
| Notificações WhatsApp (confirmação + lembrete) | Pagamento online no booking |
| Estoque de produtos | BI avançado |
| Dashboard gerencial | |

---

## 2. Arquitetura Técnica

### 2.1 Stack tecnológico

| Camada | Tecnologia | Justificativa |
|---|---|---|
| **Frontend** | React 18 + Vite | Já configurado no monorepo |
| **Backend** | Express 5 + Node.js 24 | Já configurado no monorepo |
| **Banco de dados** | PostgreSQL + Drizzle ORM | Já configurado no monorepo |
| **Validação** | Zod v4 | Já configurado; compartilhado front/back |
| **Autenticação** | Clerk | Multi-role, JWT, social login, sem senha local |
| **API contract** | OpenAPI 3.1 + Orval codegen | Já configurado no monorepo |
| **Estado/cache** | TanStack Query v5 | Gerado automaticamente via Orval |
| **Notificações WhatsApp** | Evolution API (self-hosted) ou Z-API | APIs brasileiras, custo baixo, sem Twilio |
| **Pagamentos** | Stripe (cartão + link) + Pagar.me/Abacatepay (PIX) | PIX nativo com QR Code |
| **Agendamento** | Lógica própria (sem lib externa) | Simples o suficiente para controlar diretamente |
| **Jobs/filas** | BullMQ + Redis | Envio de notificações em background |
| **Uploads** | Replit Object Storage | Fotos de profissionais e produtos |

### 2.2 Diagrama de alto nível

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENTES                             │
│  ┌────────────────┐   ┌────────────────┐   ┌─────────────┐ │
│  │  Web App       │   │  Web App       │   │  WhatsApp   │ │
│  │  (Admin/Staff) │   │  (Cliente)     │   │  (Notif.)   │ │
│  └───────┬────────┘   └───────┬────────┘   └──────┬──────┘ │
└──────────┼────────────────────┼──────────────────┼─────────┘
           │                    │                   │
           ▼                    ▼                   ▼
┌─────────────────────────────────────────────────────────────┐
│                   API Server (Express 5)                    │
│  /api/appointments  /api/professionals  /api/services       │
│  /api/clients  /api/payments  /api/inventory  /api/reports  │
│                                                             │
│  Clerk Auth Middleware → Role-based access control          │
└────────────────────────────┬────────────────────────────────┘
                             │
           ┌─────────────────┼──────────────────┐
           ▼                 ▼                  ▼
    ┌─────────────┐  ┌──────────────┐  ┌──────────────┐
    │ PostgreSQL  │  │    Redis     │  │ Object Store │
    │  (Drizzle)  │  │  (BullMQ)   │  │  (uploads)   │
    └─────────────┘  └──────────────┘  └──────────────┘
                             │
                             ▼
                    ┌──────────────────┐
                    │  Evolution API   │
                    │  (WhatsApp)      │
                    └──────────────────┘
```

### 2.3 Estrutura de pastas

```
artifacts-monorepo/
│
├── artifacts/
│   ├── api-server/              # Backend Express (já existe)
│   │   └── src/
│   │       ├── routes/
│   │       │   ├── appointments.ts
│   │       │   ├── professionals.ts
│   │       │   ├── services.ts
│   │       │   ├── clients.ts
│   │       │   ├── payments.ts
│   │       │   ├── inventory.ts
│   │       │   ├── reports.ts
│   │       │   └── webhooks/
│   │       │       ├── clerk.ts       # Sincroniza usuários
│   │       │       └── payments.ts    # Stripe/PIX callbacks
│   │       ├── middlewares/
│   │       │   ├── auth.ts            # Clerk + role check
│   │       │   └── validate.ts
│   │       ├── services/              # Business logic
│   │       │   ├── scheduling.ts      # Disponibilidade + conflitos
│   │       │   ├── commissions.ts     # Cálculo de comissão
│   │       │   └── notifications.ts   # Fila WhatsApp
│   │       └── lib/
│   │           ├── queue.ts           # BullMQ setup
│   │           └── whatsapp.ts        # Evolution API client
│   │
│   └── barber-app/                    # Frontend React + Vite (criar)
│       └── src/
│           ├── pages/
│           │   ├── booking/           # Fluxo do cliente
│           │   │   ├── SelectService.tsx
│           │   │   ├── SelectProfessional.tsx
│           │   │   ├── SelectSlot.tsx
│           │   │   └── Confirm.tsx
│           │   ├── admin/
│           │   │   ├── Dashboard.tsx
│           │   │   ├── Calendar.tsx
│           │   │   ├── Clients.tsx
│           │   │   ├── Professionals.tsx
│           │   │   ├── Services.tsx
│           │   │   ├── Inventory.tsx
│           │   │   ├── Payments.tsx
│           │   │   └── Reports.tsx
│           │   ├── professional/      # Visão do barbeiro/manicure
│           │   │   ├── MySchedule.tsx
│           │   │   └── MyCommissions.tsx
│           │   └── auth/
│           │       └── Login.tsx
│           ├── components/
│           └── hooks/
│
├── lib/
│   ├── api-spec/                # OpenAPI spec (fonte da verdade)
│   │   └── openapi.yaml
│   ├── api-client-react/        # Hooks gerados (Orval)
│   ├── api-zod/                 # Schemas Zod gerados
│   └── db/                      # Drizzle schema
│       └── src/schema/
│           ├── users.ts
│           ├── professionals.ts
│           ├── clients.ts
│           ├── services.ts
│           ├── appointments.ts
│           ├── payments.ts
│           ├── inventory.ts
│           ├── commissions.ts
│           └── notifications.ts
```

---

## 3. Modelo de Dados (Banco de Dados)

### 3.1 Diagrama de entidades (resumo)

```
users (Clerk)
  └── professionals (1:1)
  └── clients (1:1)

services
  └── appointment_services (N:N com appointments)

professionals
  └── professional_schedules (horários de trabalho)
  └── professional_services (quais serviços fazem)
  └── commission_rules (regra de comissão)
  └── appointments (como profissional)

clients
  └── appointments (como cliente)

appointments
  └── appointment_services
  └── payments
  └── notifications_log

products
  └── product_movements (entrada/saída de estoque)
  └── appointment_products (produto usado no serviço)
```

### 3.2 Tabelas detalhadas

---

#### `users`
Sincronizada via webhook do Clerk. Armazena apenas dados extras locais.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | ID interno |
| clerk_id | varchar UNIQUE | ID do Clerk (sub do JWT) |
| role | enum | `admin`, `professional`, `client` |
| name | varchar | Nome completo |
| phone | varchar | Telefone (para WhatsApp) |
| email | varchar | E-mail |
| avatar_url | varchar | URL da foto |
| active | boolean | Ativo/inativo |
| created_at | timestamp | |

---

#### `professionals`
Um profissional é um usuário com role `professional`.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users | |
| specialty | enum | `barber`, `manicurist`, `both` |
| bio | text | Descrição exibida no booking |
| commission_type | enum | `percent`, `fixed`, `salary` |
| commission_value | numeric | % ou valor fixo (padrão) |
| active | boolean | |

---

#### `professional_schedules`
Define os dias e horários que o profissional atende.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| professional_id | uuid FK | |
| day_of_week | smallint | 0=Dom … 6=Sáb |
| start_time | time | Ex: 09:00 |
| end_time | time | Ex: 19:00 |
| break_start | time | Início do almoço |
| break_end | time | Fim do almoço |
| active | boolean | |

---

#### `professional_vacations`
Dias bloqueados (folga, férias, feriado).

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| professional_id | uuid FK | |
| date | date | Data bloqueada |
| reason | varchar | Ex: "Feriado", "Férias" |

---

#### `services`
Catálogo de serviços oferecidos.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| name | varchar | Ex: "Corte + Barba" |
| category | enum | `hair`, `beard`, `manicure`, `pedicure`, `combo` |
| description | text | |
| price | numeric | Preço padrão |
| duration_minutes | smallint | Duração padrão em minutos |
| active | boolean | |

---

#### `professional_services`
Cada profissional pode ter preço e duração diferentes para o mesmo serviço.

| Campo | Tipo | Descrição |
|---|---|---|
| professional_id | uuid FK | |
| service_id | uuid FK | |
| price_override | numeric | null = usa preço padrão do serviço |
| duration_override | smallint | null = usa duração padrão |

---

#### `clients`
Extensão do usuário para clientes.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| user_id | uuid FK → users | |
| birth_date | date | Para aniversário |
| notes | text | Observações internas |
| total_visits | integer | Contador de visitas |
| last_visit_at | timestamp | |

---

#### `appointments`
Coração do sistema.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| client_id | uuid FK → clients | null se walk-in |
| professional_id | uuid FK → professionals | |
| status | enum | `pending`, `confirmed`, `in_progress`, `completed`, `cancelled`, `no_show` |
| scheduled_at | timestamp | Data+hora de início |
| ends_at | timestamp | Data+hora de término (calculado) |
| notes | text | Observações do agendamento |
| cancellation_reason | text | |
| cancelled_by | enum | `client`, `professional`, `admin` |
| created_by_role | enum | `client`, `admin` |
| total_price | numeric | Soma dos serviços (calculado) |
| created_at | timestamp | |

---

#### `appointment_services`
Serviços incluídos no agendamento.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| appointment_id | uuid FK | |
| service_id | uuid FK | |
| price_at_time | numeric | Preço cobrado (snapshot) |
| duration_minutes | smallint | Duração usada (snapshot) |

---

#### `payments`
Registro de pagamentos de um agendamento.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| appointment_id | uuid FK | |
| method | enum | `cash`, `pix`, `credit_card`, `debit_card`, `online` |
| amount | numeric | Valor pago |
| status | enum | `pending`, `paid`, `refunded`, `failed` |
| external_ref | varchar | ID da transação Stripe/PIX |
| paid_at | timestamp | |
| created_at | timestamp | |

---

#### `commissions`
Registo de comissão gerada por agendamento concluído.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| professional_id | uuid FK | |
| appointment_id | uuid FK | |
| base_amount | numeric | Valor total do serviço |
| commission_type | enum | `percent`, `fixed` |
| commission_rate | numeric | % ou valor fixo aplicado |
| commission_amount | numeric | Valor calculado |
| status | enum | `pending`, `paid` |
| paid_at | timestamp | Quando foi repassado |
| period | date | Mês/referência |

---

#### `products`
Estoque de produtos (shampoo, pomada, esmalte, etc.).

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| name | varchar | |
| category | varchar | Ex: "Pomada", "Esmalte" |
| sku | varchar | Código interno |
| unit | varchar | "unidade", "ml", "g" |
| stock_quantity | numeric | Saldo atual |
| min_stock | numeric | Estoque mínimo (alerta) |
| cost_price | numeric | Preço de custo |
| sale_price | numeric | Preço de venda (se vendido) |
| active | boolean | |

---

#### `product_movements`
Histórico de movimentação do estoque.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| product_id | uuid FK | |
| type | enum | `in`, `out`, `adjustment` |
| quantity | numeric | |
| reason | varchar | "Compra", "Uso no serviço", "Ajuste" |
| appointment_id | uuid FK | null se não for por serviço |
| performed_by | uuid FK → users | |
| created_at | timestamp | |

---

#### `notifications_log`
Histórico de notificações enviadas.

| Campo | Tipo | Descrição |
|---|---|---|
| id | uuid PK | |
| appointment_id | uuid FK | |
| type | enum | `confirmation`, `reminder_24h`, `reminder_1h`, `cancellation` |
| channel | enum | `whatsapp`, `email`, `sms` |
| to_phone | varchar | Número destino |
| status | enum | `queued`, `sent`, `failed` |
| sent_at | timestamp | |
| error_message | text | |

---

## 4. API — Endpoints Principais

### 4.1 Autenticação
Todas as rotas (exceto `/api/healthz` e o fluxo de booking público) exigem JWT do Clerk no header `Authorization: Bearer <token>`.

### 4.2 Endpoints

```
# Agendamentos
GET    /api/appointments              # Lista (admin: todos, profissional: seus)
POST   /api/appointments              # Criar agendamento
GET    /api/appointments/:id          # Detalhe
PATCH  /api/appointments/:id          # Atualizar status, notas
DELETE /api/appointments/:id          # Cancelar

# Disponibilidade (público para booking)
GET    /api/availability?professional_id&date&service_ids
       → Retorna slots livres para a data

# Profissionais
GET    /api/professionals             # Lista pública (para booking)
GET    /api/professionals/:id         # Detalhe com serviços e agenda
PUT    /api/professionals/:id         # Admin: atualizar dados
GET    /api/professionals/:id/schedule
PUT    /api/professionals/:id/schedule
GET    /api/professionals/:id/commissions?period=2026-08

# Serviços
GET    /api/services                  # Catálogo público
POST   /api/services                  # Admin: criar
PUT    /api/services/:id              # Admin: editar
DELETE /api/services/:id              # Admin: desativar

# Clientes
GET    /api/clients                   # Admin: lista
GET    /api/clients/:id               # Detalhe + histórico
GET    /api/clients/me                # Cliente: seus dados
PUT    /api/clients/me                # Cliente: editar perfil

# Pagamentos
POST   /api/payments                  # Registrar pagamento
GET    /api/payments?appointment_id=  # Pagamentos de um agendamento
POST   /api/payments/pix              # Gerar QR Code PIX
POST   /api/payments/checkout         # Criar sessão Stripe

# Estoque
GET    /api/inventory                 # Lista de produtos
POST   /api/inventory                 # Criar produto
PUT    /api/inventory/:id             # Editar produto
POST   /api/inventory/:id/movements  # Registrar entrada/saída
GET    /api/inventory/:id/movements  # Histórico de movimentações
GET    /api/inventory/alerts          # Produtos abaixo do mínimo

# Relatórios (admin only)
GET    /api/reports/dashboard         # KPIs do dia/semana/mês
GET    /api/reports/revenue?period=   # Faturamento por período
GET    /api/reports/appointments?     # Ocupação, cancelamentos
GET    /api/reports/professionals?    # Produção por profissional

# Webhooks
POST   /api/webhooks/clerk            # Sincronizar usuários
POST   /api/webhooks/stripe           # Status de pagamento
```

---

## 5. Regras de Negócio

### 5.1 Agendamento

| Regra | Descrição |
|---|---|
| **RN-01** | Um profissional não pode ter dois agendamentos com sobreposição de horário |
| **RN-02** | O horário solicitado deve estar dentro da grade de atendimento do profissional |
| **RN-03** | Não é possível agendar em datas bloqueadas (férias/folgas) |
| **RN-04** | A duração total do agendamento é a soma das durações dos serviços escolhidos |
| **RN-05** | Agendamentos só podem ser criados com status `pending` ou `confirmed` |
| **RN-06** | O cancelamento pelo cliente só é permitido com antecedência mínima de 2h |
| **RN-07** | Admin pode cancelar qualquer agendamento sem restrição de horário |
| **RN-08** | Ao concluir um agendamento, o status muda para `completed` e comissões são calculadas |
| **RN-09** | `no_show` é registrado manualmente pelo admin/profissional |

### 5.2 Comissões

| Regra | Descrição |
|---|---|
| **RN-10** | Comissão só é calculada quando o agendamento entra em `completed` |
| **RN-11** | Se `commission_type = percent`: `comissão = total_price × commission_rate / 100` |
| **RN-12** | Se `commission_type = fixed`: `comissão = commission_value` por agendamento |
| **RN-13** | Se `commission_type = salary`: nenhuma comissão é gerada (salário fixo) |
| **RN-14** | A regra de comissão é resolvida assim: profissional > padrão do tipo de serviço |
| **RN-15** | Comissões ficam `pending` até o admin marcar como `paid` |

### 5.3 Notificações WhatsApp

| Gatilho | Mensagem | Quando |
|---|---|---|
| Agendamento criado | Confirmação com data, hora, profissional e serviços | Imediato |
| Agendamento confirmado | "Seu agendamento foi confirmado" | Imediato |
| Lembrete 24h | "Você tem um agendamento amanhã às HH:MM" | 24h antes |
| Lembrete 1h | "Seu agendamento é em 1 hora" | 1h antes |
| Cancelamento | "Seu agendamento foi cancelado. [Motivo]" | Imediato |

- Lembretes são agendados via BullMQ com delayed jobs
- Se agendamento for cancelado, os jobs pendentes são removidos da fila
- Mensagens usam templates pré-aprovados (ou Evolution API que não exige aprovação)

### 5.4 Estoque

| Regra | Descrição |
|---|---|
| **RN-16** | Estoque não vai abaixo de zero (erro ao tentar registrar saída maior que saldo) |
| **RN-17** | Quando estoque cai abaixo de `min_stock`, alerta é gerado no dashboard |
| **RN-18** | Todo movimento registra quem executou e a data/hora |
| **RN-19** | Uso de produto em serviço é registrado como `out` com `appointment_id` |

### 5.5 Pagamentos

| Regra | Descrição |
|---|---|
| **RN-20** | Um agendamento pode ter múltiplos pagamentos (ex: parte em dinheiro, parte PIX) |
| **RN-21** | A soma dos pagamentos deve ser ≥ ao `total_price` para marcar como pago |
| **RN-22** | Pagamentos online geram registro com status `pending` até webhook de confirmação |
| **RN-23** | Reembolso só pode ser feito pelo admin |

---

## 6. Perfis de Acesso (RBAC)

| Funcionalidade | Admin | Profissional | Cliente |
|---|---|---|---|
| Ver todos os agendamentos | ✅ | ❌ | ❌ |
| Ver próprios agendamentos | ✅ | ✅ | ✅ |
| Criar agendamento para cliente | ✅ | ❌ | ✅ (próprio) |
| Cancelar agendamento | ✅ | ❌ | ✅ (com restrição) |
| Gerenciar profissionais | ✅ | ❌ | ❌ |
| Gerenciar serviços | ✅ | ❌ | ❌ |
| Ver comissões próprias | ✅ | ✅ | ❌ |
| Ver comissões de todos | ✅ | ❌ | ❌ |
| Controle de estoque | ✅ | ❌ | ❌ |
| Relatórios financeiros | ✅ | ❌ | ❌ |
| Registrar pagamentos | ✅ | ❌ | ❌ |

---

## 7. Fluxos Principais

### 7.1 Booking online pelo cliente

```
1. Cliente acessa /booking
2. Escolhe categoria de serviço (cabelo, barba, manicure...)
3. Seleciona um ou mais serviços
4. Escolhe o profissional (ou "qualquer disponível")
5. Escolhe a data → sistema mostra slots livres
6. Confirma o agendamento (login obrigatório neste passo)
7. Recebe confirmação na tela + WhatsApp
8. Lembretes automáticos 24h e 1h antes
```

### 7.2 Agendamento pelo admin

```
1. Admin acessa a agenda (visão calendário)
2. Clica num horário livre de um profissional
3. Busca ou cria o cliente
4. Seleciona serviços
5. Confirma → agendamento criado como "confirmed"
6. Cliente recebe WhatsApp de confirmação
```

### 7.3 Conclusão de atendimento

```
1. Profissional/Admin muda status para "in_progress" no início
2. Ao finalizar, muda para "completed"
3. Sistema calcula automaticamente:
   - Comissão do profissional
   - Produtos usados (se registrados)
4. Admin registra o pagamento (método + valor)
5. Se pagamento >= total → agendamento quitado
```

---

## 8. Integrações Externas

### 8.1 Clerk (autenticação)
- Login social (Google) ou e-mail
- JWT verificado no middleware do Express
- Webhook `/api/webhooks/clerk` sincroniza criação/atualização de usuários com a tabela local `users`
- Roles definidas como `publicMetadata.role` no Clerk e replicadas no banco

### 8.2 Evolution API (WhatsApp)
- Self-hosted (Docker) ou serviço gerenciado
- Alternativa: Z-API (pago, mais simples de configurar)
- Envio de mensagens de texto via API REST
- BullMQ gerencia a fila e retry em falhas

### 8.3 Stripe (pagamento online)
- Checkout session para pagamento no momento do booking (futuro)
- Na v1: usado apenas para registrar cartão de crédito/débito no PDV
- Webhook `/api/webhooks/stripe` para confirmar status

### 8.4 PIX (Pagar.me ou Abacatepay)
- Geração de QR Code PIX para o cliente pagar no balcão
- Webhook confirma o pagamento automaticamente

---

## 9. Roadmap de Desenvolvimento

### Fase 1 — Fundação (Semanas 1–2)
**Objetivo:** Sistema funcional para o admin gerenciar a barbearia

- [ ] Criar artifact `barber-app` (React + Vite)
- [ ] Configurar Clerk (auth multi-role)
- [ ] Schema Drizzle completo (todas as tabelas)
- [ ] OpenAPI spec + codegen (todos os endpoints)
- [ ] Backend: CRUD de profissionais, serviços, clientes
- [ ] Backend: Motor de disponibilidade (slots livres)
- [ ] Backend: CRUD de agendamentos com validações (RN-01 a RN-09)
- [ ] Frontend: Login/registro
- [ ] Frontend: Dashboard admin (agenda calendário)
- [ ] Frontend: Cadastro de profissionais e serviços

### Fase 2 — Booking online + Notificações (Semanas 3–4)
**Objetivo:** Cliente consegue agendar sozinho e recebe WhatsApp

- [ ] Frontend: Fluxo de booking público (4 etapas)
- [ ] Frontend: Área do cliente (meus agendamentos)
- [ ] Frontend: Visão do profissional (minha agenda)
- [ ] Backend: BullMQ + Redis setup
- [ ] Backend: Integração Evolution API (WhatsApp)
- [ ] Backend: Agendamento automático de lembretes

### Fase 3 — Financeiro + Comissões (Semanas 5–6)
**Objetivo:** Controle financeiro completo

- [ ] Backend: Registro de pagamentos (PIX, cartão, dinheiro)
- [ ] Backend: Cálculo de comissões (RN-10 a RN-15)
- [ ] Backend: Integração PIX (geração de QR Code)
- [ ] Frontend: Tela de pagamento (admin)
- [ ] Frontend: Extrato de comissões (profissional)
- [ ] Frontend: Relatório de faturamento

### Fase 4 — Estoque + Relatórios (Semanas 7–8)
**Objetivo:** Visão gerencial completa

- [ ] Backend: CRUD de produtos + movimentações
- [ ] Backend: Alertas de estoque mínimo
- [ ] Frontend: Módulo de estoque
- [ ] Frontend: Dashboard gerencial com KPIs
- [ ] Frontend: Relatórios (por período, por profissional)
- [ ] Testes end-to-end dos fluxos principais

---

## 10. Decisões de Arquitetura e Trade-offs

| Decisão | Escolhido | Alternativa descartada | Por quê |
|---|---|---|---|
| Auth | Clerk | Auth.js / JWT manual | Multi-role pronto, webhooks, menos código |
| WhatsApp | Evolution API | Twilio WhatsApp | Custo zero (self-hosted), sem aprovação de template |
| Slots de agenda | Lógica própria | Cal.com / Calendly embed | Controle total sobre regras de negócio |
| Comissão por serviço | Snapshot no momento | Recalcular sempre | Histórico imutável, não quebra com mudanças de preço |
| Pagamento v1 | Registro manual + PIX | Stripe checkout no booking | Mais simples para PDV presencial; checkout pode ser adicionado depois |
| Filas | BullMQ | Cron job simples | Retry, delay preciso, remoção de jobs ao cancelar |

---

## 11. Dúvidas Abertas

Estas questões precisam de confirmação antes de implementar as respectivas partes:

1. **WhatsApp:** Prefere Evolution API (self-hosted, gratuito) ou Z-API (pago, sem infra)?
2. **Slot mínimo:** Qual o intervalo mínimo entre slots de agenda? (ex: 15min, 30min)
3. **Cancelamento:** O limite de 2 horas para cancelamento pelo cliente está correto?
4. **Comissão padrão:** Quando um profissional não tem regra específica, usa algum % padrão?
5. **Pagamento online no booking:** Para a v1, o cliente paga presencialmente — correto? Checkout online fica para depois?
6. **Marca:** Qual o nome da barbearia? Será usado no sistema, WhatsApp e login.
