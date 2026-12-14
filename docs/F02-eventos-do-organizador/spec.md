# Spec: Eventos do organizador

## 1. Technical Overview

**What.** A F02 preenche a área de organizador criada pela F01: a lista dos próprios eventos em
`/organizador`, o formulário "Novo evento" em `/organizador/eventos/novo` e a página de gestão de
cada evento em `/organizador/eventos/[id]`. Na página de gestão, o organizador dono edita os campos
de R01, publica o rascunho e cancela o evento publicado, depois de uma confirmação na própria
página. A feature cria a tabela `events`, com o ciclo de estados rascunho → publicado → cancelado,
o contador de vagas ocupadas que a F03 vai incrementar e o momento do cancelamento que a F06 vai
consumir.

**Why.** Todas as features seguintes (F03–F07) leem o evento: a vitrine e a API listam só os
publicados, a compra reserva vagas contra a lotação, o check-in e o painel moram na página de
gestão, e os efeitos do cancelamento partem do estado cancelado. Por isso a F02 fixa a semântica
do estado e das regras de edição no banco, com `UPDATE`s condicionais que não dependem de "ler,
conferir e gravar". O isolamento entre organizadores (R13) é garantido escopando toda consulta e
toda escrita pelo dono, e o não-dono recebe a mesma resposta de um evento inexistente (404), sem
saber se o evento existe.

**Scope.**

**Included:**
- Tabela `events` com dono, campos de R01, preço em centavos, estado, contador de vagas ocupadas
  (`reserved`) e os momentos de publicação e cancelamento; migration versionada.
- Criação de evento (RF02.1, RF02.2, RF02.3): validação de todos os campos no servidor, com
  mensagem por campo; todo evento nasce `draft`.
- Lista dos eventos do organizador logado em `/organizador`, com nome, data e status (RF02.5).
- Página de gestão `/organizador/eventos/[id]` (RF02.6, RF02.7): resumo do evento, formulário de
  edição, publicar e cancelar conforme o estado; 404 "Evento não encontrado." para quem não é dono
  ou para id inexistente; regiões reservadas para o check-in (F05) e o painel (F07).
- Edição (RF02.8): todos os campos de R01 enquanto o evento não estiver cancelado; data sempre no
  futuro; lotação nunca abaixo das vagas ocupadas.
- Publicação (RF02.4): só a partir de `draft`.
- Cancelamento (RF02.10, RF02.11): só a partir de `published`, depois da confirmação; irreversível;
  a página de um evento cancelado não oferece editar, publicar nem cancelar, e qualquer tentativa
  forçada é recusada sem alterar o evento.
- Formatação de dinheiro e data em pt-BR (`R$ 100,00`, `15/01/2027 20:00`), reaproveitada pela
  vitrine, por "Meus ingressos" e pelo painel.

**Deferred:** nenhum (o PRD não divide a F02 em Core/Full).

**Excluded:**
- Vitrine pública, listagem da API de parceiros, compra e ingressos (F03, F04). A F02 só fixa a
  regra "à venda = `status = 'published'`" que essas features vão consultar.
- O valor pago em cada compra (RF02.9): a F02 só altera o preço vigente; quem grava o preço da
  compra no ingresso é a F03.
- Check-in (F05), efeitos do cancelamento nos ingressos (F06) e painel (F07). A F02 entrega as
  regiões da página de gestão onde eles entram e grava `cancelled_at`.
- Exclusão de rascunho (A06 do PRD) e comportamento de evento com data passada (A07 do PRD).

**Input contracts (Consumes):**
- F01: contas de organizador com papel (`users.role = 'organizer'`), a sessão e os helpers
  `requireOrganizer()` / `getCurrentUser()`, e a guarda de `/organizador/*` no `src/proxy.ts`
  (visitante → `/entrar?next=…`, participante → 403).

**Output contracts (Provides):**
- Tabela `events` (`id`, `organizer_id`, `name`, `venue`, `starts_at`, `capacity`, `reserved`,
  `price_cents`, `status`, `published_at`, `cancelled_at`), usada por F03, F04, F05, F06 e F07.
  Evento à venda é `status = 'published'` (o estado cancelado é terminal).
- Contador `events.reserved` (vagas ocupadas, padrão 0), com a garantia de banco
  `reserved <= capacity`; a F03 o incrementa com `UPDATE` condicional atômico e o decrementa na
  recusa. Vagas disponíveis = `capacity - reserved` (zero quando cancelado, regra da F03).
- `events.cancelled_at`: momento do cancelamento, para a F06.
- Página de gestão em `/organizador/eventos/[id]`, restrita ao dono, com as regiões
  `section#check-in` (F05) e `section#painel` (F07).
- Funções de leitura `getEventForOrganizer(organizerId, eventId)` e os formatadores
  `formatBRL(cents)` e `formatDateTime(date)`.

## 2. Requirements

**Business Rules:**

| ID | Regra | Origem no PRD | Como verificar |
|----|-------|---------------|----------------|
| BR-01 | Criar exige nome (1–120 caracteres após trim), data e hora de início, local (1–200 caracteres após trim), lotação inteira de 1 a 100.000 e preço em reais maior que zero, com até 2 casas decimais e no máximo R$ 1.000.000,00; qualquer campo faltando ou fora disso rejeita a criação inteira, com mensagem no campo | RF02.1 (R01) | Envio do formulário com cada campo inválido; nenhuma linha nova em `events` |
| BR-02 | A data e hora de início, interpretada no fuso `America/Sao_Paulo`, precisa ser posterior ao instante do envio, ao criar e ao editar | RF02.2 (R01) | Data de ontem recusada; a data anterior é mantida na edição |
| BR-03 | Todo evento é inserido com `status = 'draft'`, `reserved = 0`, `published_at` e `cancelled_at` nulos | RF02.3 (R02) | Status "Rascunho" na lista e na página de gestão |
| BR-04 | Publicar é `UPDATE … SET status = 'published', published_at = now() WHERE id = $1 AND organizer_id = $2 AND status = 'draft'`; nenhuma linha afetada = recusa sem alteração | RF02.4 (R02) | Status "Publicado"; publicar evento publicado ou cancelado é recusado |
| BR-05 | A lista de `/organizador` mostra só eventos com `organizer_id` do organizador logado, ordenados por `starts_at` crescente, cada um com nome, data formatada e rótulo de status ("Rascunho", "Publicado", "Cancelado") e link para a página de gestão | RF02.5 (R13) | A lista de A não tem eventos de B e vice-versa |
| BR-06 | Cada evento tem a página de gestão `/organizador/eventos/<id>`, acessível por endereço direto ao dono, com o resumo do evento e as ações permitidas no estado atual | RF02.6 (R04) | GET direto do dono → 200 com os dados e as ações |
| BR-07 | A página de gestão só carrega o evento com `WHERE id = $1 AND organizer_id = <usuário logado>`; sem linha, responde 404 com "Evento não encontrado." e nenhum dado do evento — igual para outro organizador e para id inexistente. Visitante e participante são barrados antes, pela guarda da F01 | RF02.7 (R13) | B recebe 404 sem nome, números nem ingressos; participante 403; visitante redirect |
| BR-08 | Editar é um único `UPDATE … WHERE id = $1 AND organizer_id = $2 AND status <> 'cancelled' AND reserved <= $novaLotação RETURNING …`, com os campos já validados por BR-01/BR-02; nenhuma linha afetada é classificada depois (inexistente/não dono, cancelado, lotação abaixo das ocupadas) só para escolher a mensagem, sem nova escrita | RF02.8 (R03, R05) | Aumento aceito; redução abaixo das ocupadas recusada com a lotação anterior mantida |
| BR-09 | Editar preço só muda `price_cents` (preço vigente); nada nesta feature recalcula valores de compras | RF02.9 (R03) | Ver F03/F07 (preço gravado no ingresso) |
| BR-10 | Cancelar exige dois passos na página: "Cancelar evento" abre a confirmação (`?cancelar=1`) e só "Confirmar cancelamento" envia a ação. A ação é `UPDATE … SET status = 'cancelled', cancelled_at = now() WHERE id = $1 AND organizer_id = $2 AND status = 'published'`; rascunho ou cancelado = recusa sem alteração | RF02.10 (R11) | Status "Cancelado" só depois de confirmar; rascunho não oferece a ação e a tentativa forçada é recusada |
| BR-11 | Evento cancelado é terminal: a página mostra só o resumo (sem formulário de edição, sem "Publicar", sem "Cancelar evento") e o aviso "Este evento foi cancelado."; editar, publicar e cancelar de novo são recusados no servidor sem alterar nenhum campo | RF02.11 (R11) | Página sem controles; envio forçado não altera o evento |
| BR-12 | Toda server action da área chama `requireOrganizer()` e usa o `organizer_id` da sessão, nunca um valor enviado pelo formulário; o identificador do evento chega no campo `eventId` do formulário | RF02.7 (R13) | Envio forçado de B com o id de um evento de A não altera o evento |

**UX Flows:**

| Flow | Trigger | Passos | Estado final |
|------|---------|--------|--------------|
| Criar evento | Organizador clica "Novo evento" em `/organizador` | Preenche Nome, Data e hora de início, Local, Lotação e Preço (R$) → "Criar evento" | Página de gestão do novo evento, status "Rascunho"; o evento aparece na lista |
| Corrigir criação inválida | Envio com campo inválido | Mensagens por campo; valores digitados mantidos | Formulário na mesma página; nenhum evento criado |
| Editar | Organizador na página de gestão de evento não cancelado | Altera campos do formulário "Editar evento" → "Salvar alterações" | Mensagem "Alterações salvas." e resumo atualizado; status inalterado |
| Publicar | Página de gestão de um rascunho | "Publicar" | Status "Publicado"; "Publicar" some e "Cancelar evento" aparece |
| Cancelar | Página de gestão de um evento publicado | "Cancelar evento" → aviso "O cancelamento é irreversível." → "Confirmar cancelamento" (ou "Voltar") | Status "Cancelado"; sem edição, publicação nem cancelamento |
| Acesso de não-dono | Outro organizador abre o endereço da página de gestão | — | 404 "Evento não encontrado.", sem dado do evento |

**NFRs aplicáveis:** RNF09 (status por recarga) — a página de gestão e a lista são renderizadas no
servidor a cada requisição (`dynamic = "force-dynamic"`), então recarregar mostra o estado atual.
Os demais RNFs (concorrência, gateway, ambiente) não têm efeito novo nesta feature; o contador
`reserved` com `CHECK (reserved <= capacity)` é a base que a F03 usa para RNF01.

## 3. Architecture Impact

Componentes afetados:

- `src/db/schema.ts`, `src/db/migrations/0001_*.sql` — tabela `events`.
- `src/lib/validation.ts`, `src/lib/money.ts`, `src/lib/datetime.ts` — validação e formatação.
- `src/server/events/events.ts` — leitura e escrita escopadas pelo dono.
- `src/server/events/actions.ts` — server actions de criar, editar, publicar e cancelar.
- `src/app/organizador/page.tsx`, `src/app/organizador/eventos/novo/*`,
  `src/app/organizador/eventos/[id]/*` — páginas.
- `src/components/event-status.tsx` — rótulo de status.

```mermaid
graph TD
    U[Navegador do organizador] --> PX["src/proxy.ts (guarda da F01)"]
    PX --> LIST["src/app/organizador/page.tsx"]
    PX --> NEW["src/app/organizador/eventos/novo/page.tsx"]
    PX --> MAN["src/app/organizador/eventos/[id]/page.tsx"]
    NEW --> ACT["src/server/events/actions.ts"]
    MAN --> ACT
    LIST --> SVC["src/server/events/events.ts"]
    MAN --> SVC
    ACT --> VAL["src/lib/validation.ts + money.ts + datetime.ts"]
    ACT --> SVC
    ACT --> SES["requireOrganizer() (F01)"]
    SVC --> DB[("Postgres: events")]
    F03["F03/F04: vitrine, API, compra"] -.->|"lê status, capacity, reserved, price_cents"| DB
    F06["F06: efeitos do cancelamento"] -.->|"lê cancelled_at"| DB
```

## 4. Technical Decisions & Assumptions

**Decisions:**

| Decisão | Approach Escolhido | Alternativa Considerada | Trade-off |
|----------|----------------|----------------------|-----------|
| Resposta ao não-dono | 404 "Evento não encontrado." via `notFound()`, idêntica à de id inexistente | 403 "Acesso negado" | Não revela a existência do evento; o organizador que erra o endereço vê "não encontrado" em vez de "sem permissão" |
| Vagas ocupadas | Coluna `reserved` em `events` (padrão 0) com `CHECK (reserved >= 0 AND reserved <= capacity)`; edição de lotação com `reserved <= $nova` no `WHERE` | Contar ingressos `pending` + `confirmed` a cada edição | Um contador a manter coerente com os ingressos (responsabilidade da F03), em troca de reserva e edição atômicas numa instrução, sem lock, como o `CLAUDE.md` exige para R07 |
| Escritas escopadas e condicionais | Todo `UPDATE` leva `organizer_id` e a condição de estado no `WHERE`; a classificação do motivo da recusa é uma leitura posterior que não escreve | Ler o evento, conferir e gravar | Duas idas ao banco no caminho de erro, em troca de nenhuma janela de corrida entre conferir e gravar (cancelamento concorrente com edição, por exemplo) |
| Confirmação do cancelamento | Dois passos na própria página: link "Cancelar evento" → `?cancelar=1` mostra o aviso e o botão "Confirmar cancelamento" | `window.confirm()` | Funciona sem JavaScript e é verificável sem tratar diálogo nativo |
| Onde fica a edição | Formulário "Editar evento" na própria página de gestão | Página `/editar` separada | Página de gestão mais longa, mas tudo o que R04 lista fica num endereço só |
| Mutação por Server Actions | Server Actions + `useActionState`, com `eventId` num campo do formulário e o dono sempre tirado da sessão | Route handlers REST | Segue o padrão da F01; o reenvio forçado de um formulário (ex.: aba antiga) chega na mesma ação e é recusado pelas condições do `UPDATE` |
| Dinheiro | `price_cents integer`; entrada aceita `100`, `100,00`, `100,5`, `1.234,56` e `100.00`; exibição `R$ 100,00` com espaço comum (o `Intl` usa U+00A0, que é trocado) | `numeric(10,2)` | Inteiro casa com o `priceCents` da API de parceiros (F04) e evita arredondamento; a troca do espaço garante comparação exata de textos como "R$ 350,00" (F07) |
| Data e hora | Campo `datetime-local`; o valor é interpretado em `America/Sao_Paulo` com `Intl.DateTimeFormat` (sem dependência nova) e gravado em `timestamptz`; exibição `dd/MM/yyyy HH:mm` | `date-fns-tz` | Uma função própria a testar, em troca de nenhuma dependência nova |
| Validação só no servidor | Formulários com `noValidate`; lotação e preço como `type="text"` com `inputMode` numérico/decimal | Atributos `required`/`min`/`type="number"` | O servidor é a única autoridade e as mensagens são sempre as mesmas; valores como `1,5` chegam ao servidor em vez de serem bloqueados pelo navegador |

**Assumptions:**

| # | Assumption | Por quê foi necessária | Origem |
|---|------------|------------------------|--------|
| A-01 | Gate único `npm run gates` (lint + typecheck + Vitest + build) | Mesmo wrapper da F01 | Entrevista |
| A-02 | Rotas: lista em `/organizador`, criação em `/organizador/eventos/novo`, gestão em `/organizador/eventos/[id]` (a última já prevista na A-02 da F01) | O PRD não fixa endereços | Entrevista / F01 |
| A-03 | Mensagens: "Informe o nome do evento." · "O nome pode ter no máximo 120 caracteres." · "Informe a data e hora de início." · "A data de início precisa estar no futuro." · "Informe o local do evento." · "O local pode ter no máximo 200 caracteres." · "A lotação precisa ser um número inteiro de pelo menos 1." · "A lotação pode ser de no máximo 100.000." · "Informe o preço do evento." · "Informe um preço válido em reais." · "O preço precisa ser maior que zero." · "O preço pode ser de no máximo R$ 1.000.000,00." · "A lotação não pode ficar menor que as vagas já ocupadas." · "Este evento foi cancelado e não pode ser alterado." · "Só eventos em rascunho podem ser publicados." · "Só eventos publicados podem ser cancelados." · "Evento não encontrado." · "Alterações salvas." · aviso da confirmação "O cancelamento é irreversível." · aviso do evento cancelado "Este evento foi cancelado." | O brief não fixa esses textos | Decisão do spec-writer |
| A-04 | Rótulos: botões "Novo evento", "Criar evento", "Salvar alterações", "Publicar", "Cancelar evento", "Confirmar cancelamento", "Voltar"; campos "Nome", "Data e hora de início", "Local", "Lotação", "Preço (R$)"; status "Rascunho", "Publicado", "Cancelado" (do PRD) | Experience do PRD cita parte dos rótulos | PRD + decisão do spec-writer |
| A-05 | Limites superiores: nome 120, local 200, lotação 100.000, preço R$ 1.000.000,00 | O PRD só fixa os mínimos | Decisão do spec-writer |
| A-06 | Lotação aceita só dígitos (`^\d+$` após trim); `1,5`, `1.5`, `-1` e `abc` recebem a mensagem de lotação | "Inteiro, mínimo 1" sem formato de entrada | Decisão do spec-writer |
| A-07 | A data é validada como futura em toda edição, mesmo que não tenha mudado; evento com data já passada (A07 do PRD) fica sem edição possível nesta versão | A07 do PRD deixa o caso indefinido | Decisão do spec-writer |
| A-08 | A lista mostra todos os eventos do organizador, inclusive cancelados, ordenados por data de início crescente; lista vazia mostra "Você ainda não tem eventos." | O PRD fixa só os campos | Decisão do spec-writer |
| A-09 | Nenhum evento entra na seed (o PRD fixa a seed como contas + chave); `npm run db:reset` já trunca `events` porque trunca todas as tabelas do schema `public` | Seed definida na F01 | PRD + código da F01 |
| A-10 | O contador `reserved` só pode ser levado acima de 0, nesta feature, por escrita direta no banco (estado de teste); na F03 ele passa a ser movido pelas compras | Preparation Pattern: a regra de RF02.8 é da F02, mas as vagas ocupadas reais nascem na F03 | Decisão do spec-writer |
| A-11 | Depois de criar, a pessoa vai para a página de gestão do novo evento; depois de publicar ou confirmar o cancelamento, a página de gestão é recarregada sem `?cancelar` | Experience do PRD | PRD |

**Restrições de produto (PRD Seções 8 e 10):** D02 (cancelamento irreversível) → estado
`cancelled` terminal, sem caminho de volta em nenhuma ação; D03 (organizador só pela seed) → a
F02 não cria contas; RK02 (capacidades que quebram juntas) → `events` é a única fonte de estado,
lotação e preço, que F03–F07 leem em vez de copiar.

## 5. Component Overview

**Banco:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/db/schema.ts` | Modificado | Schema Drizzle | Tabela `events`, constante `EVENT_STATUSES = ["draft","published","cancelled"]` e tipo `EventStatus` |
| `src/db/migrations/0001_<nome>.sql` | Novo | Migration versionada | Gerada por `npm run db:generate`; cria `events`, índices e checks (§7) |

**Domínio e validação:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/lib/validation.ts` | Modificado | Schemas `zod` | `eventInputSchema` (nome, `startsAt`, local, lotação, preço) com as mensagens de A-03 em `EVENT_MESSAGES`; o refinamento "no futuro" recebe o instante atual por parâmetro para ser testável |
| `src/lib/money.ts` | Novo | Dinheiro | `parseBRLToCents(raw)` (formatos da decisão "Dinheiro"; `null` se inválido) e `formatBRL(cents)` → `"R$ 1.234,56"` com espaço comum |
| `src/lib/datetime.ts` | Novo | Data e hora no fuso do app | `parseLocalDateTime("2027-01-15T20:00")` → `Date` em `America/Sao_Paulo`; `formatDateTime(date)` → `"15/01/2027 20:00"`; `toLocalInputValue(date)` → valor do `datetime-local` |
| `src/server/events/events.ts` | Novo | Acesso a eventos | `createEvent(organizerId, input)`, `listEventsByOrganizer(organizerId)`, `getEventForOrganizer(organizerId, eventId)`, `updateEvent(organizerId, eventId, input)`, `publishEvent(organizerId, eventId)`, `cancelEvent(organizerId, eventId)`; resultados tipados `{ ok: true, event } \| { ok: false, reason: "not_found" \| "cancelled" \| "capacity_below_reserved" \| "invalid_state" }` |
| `src/server/events/actions.ts` | Novo | Server actions | `createEventAction`, `updateEventAction`, `publishEventAction`, `cancelEventAction`; todas chamam `requireOrganizer()`, validam com `zod`, traduzem o `reason` para a mensagem de A-03 e chamam `revalidatePath`/`redirect` |

**Frontend (App Router):**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `src/app/organizador/page.tsx` | Modificado | Lista dos eventos | Título "Área do organizador"; link "Novo evento"; tabela Nome · Data · Status com link para a gestão; estado vazio (A-08) |
| `src/app/organizador/eventos/novo/page.tsx` | Novo | Página de criação | Título "Novo evento"; renderiza `EventForm` no modo criação |
| `src/components/event-form.tsx` | Novo | Formulário de evento (client) | `useActionState`; campos de A-04 com `noValidate`; mensagens por campo; preserva os valores digitados; modo criação ("Criar evento") e edição ("Salvar alterações", campo oculto `eventId`, valores atuais) |
| `src/app/organizador/eventos/[id]/page.tsx` | Novo | Página de gestão | `requireOrganizer()`; `getEventForOrganizer` → `notFound()` se nulo; título com o nome; resumo (Status, Data e hora de início, Local, Lotação, Preço); ações por estado (§2 BR-06, BR-10, BR-11); `section#check-in` e `section#painel` vazias para F05/F07; `dynamic = "force-dynamic"` |
| `src/app/organizador/eventos/[id]/not-found.tsx` | Novo | 404 da gestão | "Evento não encontrado." e link "Voltar para meus eventos"; nenhum dado do evento |
| `src/app/organizador/eventos/[id]/event-actions.tsx` | Novo | Publicar e cancelar | Formulário "Publicar" (rascunho); link "Cancelar evento" (publicado); com `?cancelar=1`, aviso "O cancelamento é irreversível." + formulário "Confirmar cancelamento" + link "Voltar"; mensagens de recusa vindas da action |
| `src/components/event-status.tsx` | Novo | Rótulo de status | `draft` → "Rascunho", `published` → "Publicado", `cancelled` → "Cancelado" |

**Testes:**

| File Path | Novo/Modificado | Propósito | Key Responsibilities |
|-----------|--------------|---------|---------------------|
| `tests/integration/helpers.ts` | Modificado | Limpeza entre testes | Incluir `events` no `TRUNCATE` |
| `tests/e2e/helpers.ts` | Modificado | Helpers E2E | `createEvent(page, dados)`, `futureLocalDateTime(dias)` |

## 6. API Contracts

A F02 não expõe rotas JSON. Os entry-points são páginas e server actions da área de organizador,
todas atrás da guarda da F01 (`/organizador/*`: visitante → 307 `/entrar?next=…`; participante →
403 "Acesso restrito a organizadores.").

**Páginas:**

| Método | Path | Dono | Outro organizador / id inexistente |
|--------|------|------|------------------------------------|
| GET | `/organizador` | 200, lista dos próprios eventos | — |
| GET | `/organizador/eventos/novo` | 200, formulário vazio | — |
| GET | `/organizador/eventos/{id}` | 200, página de gestão | 404, "Evento não encontrado." |
| GET | `/organizador/eventos/{id}?cancelar=1` | 200, página com a confirmação (só se `published`; nos outros estados o parâmetro é ignorado) | 404 |

**Server actions (formulários):**

| Action | Campos | Sucesso | Recusa (estado do formulário) |
|--------|--------|---------|-------------------------------|
| `createEventAction` | `name`, `startsAt` (`datetime-local`), `venue`, `capacity`, `price` | Insere `draft`; redirect `/organizador/eventos/{id}` | Mensagens por campo (A-03); nenhuma linha inserida |
| `updateEventAction` | `eventId` + os mesmos campos | `UPDATE` condicional; estado `{ ok: true, message: "Alterações salvas." }`; revalida a página | Por campo (A-03) · `capacity`: "A lotação não pode ficar menor que as vagas já ocupadas." · formulário: "Este evento foi cancelado e não pode ser alterado." / "Evento não encontrado." |
| `publishEventAction` | `eventId` | `draft` → `published`; redirect para a página de gestão | "Só eventos em rascunho podem ser publicados." / "Este evento foi cancelado e não pode ser alterado." / "Evento não encontrado." |
| `cancelEventAction` | `eventId` | `published` → `cancelled` com `cancelled_at`; redirect para a página de gestão sem `?cancelar` | "Só eventos publicados podem ser cancelados." / "Este evento foi cancelado e não pode ser alterado." / "Evento não encontrado." |

**Exemplo de envio (criação):**
```json
{ "name": "Show de Teste", "startsAt": "2027-01-15T20:00", "venue": "Bar Teste", "capacity": "2", "price": "100,00" }
```

**Linha resultante:**
```json
{ "id": "evt_k3m9q2x7a4b8c1d5", "name": "Show de Teste", "startsAt": "2027-01-15T23:00:00.000Z", "venue": "Bar Teste", "capacity": 2, "reserved": 0, "priceCents": 10000, "status": "draft" }
```

| Code | Situação | Superfície |
|------|----------|------------|
| `not_found` | Evento inexistente ou de outro organizador | Página 404 / mensagem "Evento não encontrado." |
| `cancelled` | Ação sobre evento cancelado | "Este evento foi cancelado e não pode ser alterado." |
| `capacity_below_reserved` | Nova lotação < `reserved` | Mensagem no campo Lotação |
| `invalid_state` | Publicar fora de `draft` ou cancelar fora de `published` | Mensagem de A-03 da ação |

## 7. Data Model

**Table: `events`**

| Column | Type | Nullable | Default | Description |
|--------|------|----------|---------|-------------|
| `id` | `text` | Não | — | `evt_…` (`newId("evt")`) |
| `organizer_id` | `text` | Não | — | FK `users.id` (dono) |
| `name` | `varchar(120)` | Não | — | Nome do evento |
| `venue` | `varchar(200)` | Não | — | Local |
| `starts_at` | `timestamptz` | Não | — | Data e hora de início |
| `capacity` | `integer` | Não | — | Lotação (1–100.000) |
| `reserved` | `integer` | Não | `0` | Vagas ocupadas (pendentes + confirmados), movido pela F03 |
| `price_cents` | `integer` | Não | — | Preço vigente em centavos |
| `status` | `text` | Não | `'draft'` | `draft` \| `published` \| `cancelled` |
| `published_at` | `timestamptz` | Sim | — | Momento da publicação |
| `cancelled_at` | `timestamptz` | Sim | — | Momento do cancelamento (F06) |
| `created_at` | `timestamptz` | Não | `now()` | — |
| `updated_at` | `timestamptz` | Não | `now()` | Atualizado em toda escrita |

**Indexes:**

| Index Name | Columns | Type | Propósito |
|------------|---------|------|---------|
| `events_organizer_starts_idx` | `organizer_id, starts_at` | btree | Lista do organizador |
| `events_status_starts_idx` | `status, starts_at` | btree | Vitrine e listagem da API (F03/F04) |

**Constraints:**

| Constraint | Type | Definition | Propósito |
|------------|------|------------|---------|
| `events_pkey` | PRIMARY KEY | `id` | — |
| `events_organizer_id_fkey` | FOREIGN KEY | `organizer_id REFERENCES users(id) ON DELETE RESTRICT` | Evento não fica sem dono |
| `events_status_check` | CHECK | `status IN ('draft','published','cancelled')` | Três estados |
| `events_capacity_check` | CHECK | `capacity >= 1` | R01 |
| `events_price_check` | CHECK | `price_cents > 0` | R01 |
| `events_reserved_check` | CHECK | `reserved >= 0 AND reserved <= capacity` | R03/R05 garantido também pelo banco |
| `events_cancelled_at_check` | CHECK | `(status = 'cancelled') = (cancelled_at IS NOT NULL)` | Momento do cancelamento coerente com o estado |

**Exemplo de Migration:**
```sql
CREATE TABLE events (
  id text PRIMARY KEY,
  organizer_id text NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name varchar(120) NOT NULL,
  venue varchar(200) NOT NULL,
  starts_at timestamptz NOT NULL,
  capacity integer NOT NULL CONSTRAINT events_capacity_check CHECK (capacity >= 1),
  reserved integer NOT NULL DEFAULT 0,
  price_cents integer NOT NULL CONSTRAINT events_price_check CHECK (price_cents > 0),
  status text NOT NULL DEFAULT 'draft'
    CONSTRAINT events_status_check CHECK (status IN ('draft','published','cancelled')),
  published_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT events_reserved_check CHECK (reserved >= 0 AND reserved <= capacity),
  CONSTRAINT events_cancelled_at_check CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL))
);
CREATE INDEX events_organizer_starts_idx ON events (organizer_id, starts_at);
CREATE INDEX events_status_starts_idx ON events (status, starts_at);
```

**Escritas de referência (forma, não código):**
- Editar: `UPDATE events SET name, venue, starts_at, capacity, price_cents, updated_at = now() WHERE id = $id AND organizer_id = $org AND status <> 'cancelled' AND reserved <= $capacity RETURNING *`.
- Publicar: `UPDATE events SET status = 'published', published_at = now(), updated_at = now() WHERE id = $id AND organizer_id = $org AND status = 'draft' RETURNING *`.
- Cancelar: `UPDATE events SET status = 'cancelled', cancelled_at = now(), updated_at = now() WHERE id = $id AND organizer_id = $org AND status = 'published' RETURNING *`.

## 8. Error Handling

| Cenário | Detecção | Comportamento | Superfície ao usuário | Error code |
|---------|----------|---------------|-----------------------|------------|
| Data de início no passado (criar ou editar) | `zod`, comparando com o instante do envio | Nada criado nem alterado; valores digitados mantidos | "A data de início precisa estar no futuro." no campo | - |
| Lotação menor que 1, não inteira ou vazia | `zod` (A-06) | Idem | "A lotação precisa ser um número inteiro de pelo menos 1." | - |
| Preço vazio, mal formado ou ≤ 0 | `parseBRLToCents` + `zod` | Idem | "Informe o preço do evento." / "Informe um preço válido em reais." / "O preço precisa ser maior que zero." | - |
| Nome, local ou data vazios | `zod` | Idem | "Informe o nome do evento." / "Informe o local do evento." / "Informe a data e hora de início." | - |
| Lotação abaixo das vagas ocupadas | `UPDATE` sem linha + leitura classifica `reserved > nova lotação` | Nenhum campo alterado; lotação anterior mantida | "A lotação não pode ficar menor que as vagas já ocupadas." no campo Lotação | `capacity_below_reserved` |
| Editar, publicar ou cancelar evento cancelado (aba antiga ou envio forçado) | `UPDATE` sem linha + leitura classifica `cancelled` | Nenhuma alteração | "Este evento foi cancelado e não pode ser alterado." | `cancelled` |
| Publicar evento já publicado | `UPDATE` sem linha, estado `published` | Nenhuma alteração | "Só eventos em rascunho podem ser publicados." | `invalid_state` |
| Cancelar rascunho (envio forçado) | `UPDATE` sem linha, estado `draft` | Nenhuma alteração; continua "Rascunho" | "Só eventos publicados podem ser cancelados." | `invalid_state` |
| Outro organizador abre ou envia ação sobre o evento | Consulta escopada sem linha | Página 404; ação sem efeito | "Evento não encontrado." | `not_found` |
| Visitante ou participante | Guarda da F01 no `proxy.ts` | Redirect / 403 antes de qualquer consulta | Página de entrada / "Acesso restrito a organizadores." | - |
| Cancelamento concorrente com edição | O `UPDATE` que chega depois não casa a condição de estado | A edição tardia é recusada | Mensagem de evento cancelado | `cancelled` |
| Violação de check no banco (defesa em profundidade) | Erro do Postgres em `events_*_check` | Ação falha sem gravar | Mensagem genérica "Não foi possível salvar. Tente de novo." | - |

## 9. Testing Strategy

Critério de saída (PRD Seção 12): `npm run gates` verde e o contrato aprovado por avaliação
independente; os critérios de cancelamento e isolamento são exercitados pelo navegador contra o
produto no ar.

**Estrutura dos arquivos de teste:**

| Test File | Test Type | Target | Meta de Coverage |
|-----------|-----------|--------|---------------|
| `tests/unit/money.test.ts` | Unit | `src/lib/money.ts` | 100% |
| `tests/unit/datetime.test.ts` | Unit | `src/lib/datetime.ts` | 100% |
| `tests/unit/event-validation.test.ts` | Unit | `eventInputSchema` | 90% |
| `tests/integration/events.test.ts` | Integration | `src/server/events/events.ts` | 90% |
| `tests/e2e/events.spec.ts` | E2E (Playwright) | Criar, editar, publicar, cancelar | — |
| `tests/e2e/events-isolation.spec.ts` | E2E (Playwright) | Isolamento entre organizadores e perfis | — |

**Funções por arquivo:**

| Test Function | Descrição | Assertions |
|---------------|-------------|------------|
| `parseBRLToCents aceita 100, 100,00, 100.00 e 1.234,56` | Formatos válidos | 10000, 10000, 10000, 123456 |
| `parseBRLToCents recusa vazio, abc, 1,234 e 0,001` | Formatos inválidos | `null` |
| `formatBRL usa espaço comum` | Exibição | `formatBRL(35000) === "R$ 350,00"` sem U+00A0 |
| `parseLocalDateTime interpreta em America/Sao_Paulo` | Fuso | `"2027-01-15T20:00"` → `2027-01-15T23:00:00Z` |
| `formatDateTime formata dd/MM/yyyy HH:mm` | Exibição | `"15/01/2027 20:00"` |
| `eventInputSchema recusa lotação 0, 1,5 e vazia` | R01 | Mensagem de lotação |
| `eventInputSchema recusa preço 0,00` | R01 | "O preço precisa ser maior que zero." |
| `eventInputSchema recusa data de ontem` | R01 | "A data de início precisa estar no futuro." |
| `createEvent grava draft com reserved 0` | Criação | `status = draft`, `reserved = 0`, `priceCents` correto |
| `listEventsByOrganizer não devolve eventos de outro organizador` | R13 | Só ids do dono |
| `getEventForOrganizer devolve null para não dono` | R13 | `null` |
| `updateEvent aceita aumento e redução até reserved` | R03 | Lotação nova gravada |
| `updateEvent recusa lotação abaixo de reserved` | R03 | `capacity_below_reserved`; linha inalterada |
| `updateEvent recusa evento cancelado` | R11 | `cancelled`; linha inalterada |
| `updateEvent de outro organizador não altera` | R13 | `not_found`; linha inalterada |
| `publishEvent só a partir de draft` | R02 | `invalid_state` em published/cancelled |
| `cancelEvent só a partir de published e grava cancelled_at` | R11 | `invalid_state` em draft; `cancelled_at` não nulo |
| `cancelEvent e updateEvent concorrentes` | Corrida | Nunca termina `cancelled` com campos da edição tardia |
| `e2e: cria evento e cai na gestão como Rascunho` | UI | Status "Rascunho"; aparece na lista |
| `e2e: mensagens de validação na criação` | UI | Mensagens de A-03; nenhum evento novo na lista |
| `e2e: publica, edita e cancela com confirmação` | UI | "Publicado"; "Alterações salvas."; "Cancelado" sem controles |
| `e2e: aba antiga não edita evento cancelado` | UI | Mensagem de cancelado; dados intactos após recarregar |
| `e2e: B, participante e visitante não veem o evento de A` | UI/HTTP | 404 / 403 / redirect sem nome do evento |
