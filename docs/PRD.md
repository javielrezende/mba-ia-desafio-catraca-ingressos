# Catraca

## 1. Summary and Context

A Catraca vende ingressos para eventos pequenos: shows em bar, workshops, meetups. O organizador cria o evento, define lotação e preço, publica e acompanha as vendas. O participante compra na vitrine do próprio produto e parceiros externos vendem o mesmo evento por uma API de contrato fixo. Na porta, o organizador valida cada ingresso pelo código, e, se o evento for cancelado, quem pagou é estornado automaticamente.

O valor central é **confiança na lotação e nos números**: um evento nunca vende mais ingressos do que lugares, mesmo num pico de compras simultâneas vindas de canais diferentes; o check-in só libera quem tem ingresso confirmado para aquele evento ativo; e o painel do evento mostra exatamente o estado das vendas, sem somar estorno como receita.

**Contexto.** A primeira tentativa de MVP foi descartada: cada parte funcionava sozinha e quebrava junto. Evento cancelado continuava deixando gente entrar, o painel somava estorno como receita e, num pico de vendas, um show de 100 lugares vendeu 112 ingressos. Esta versão recomeça do zero a partir do brief da fundadora, com o compromisso de que as regras valham quando as capacidades se encontram — e não apenas cada uma isoladamente.

### Glossary

- **Vitrine** — lista pública dos eventos à venda, acessível sem login.
- **Rascunho / publicado / cancelado** — estados do evento. Só publicado e não cancelado é vendido.
- **Página de gestão** — página do evento na área de organizador, com endereço próprio, onde o organizador edita, publica, cancela, faz o check-in e vê o painel.
- **Área de organizador** — conjunto das páginas de uso exclusivo de organizadores.
- **Vagas ocupadas** — ingressos pendentes mais confirmados de um evento.
- **Vagas disponíveis** — lotação menos vagas ocupadas; zero em evento cancelado.
- **Status do ingresso** — pendente (`pending`), confirmado (`confirmed`), recusado (`declined`), cancelado (`cancelled`), estornado (`refunded`). Na interface aparece o rótulo; na API, o valor.
- **Check-in** — validação do código do ingresso na entrada do evento. Ter passado pelo check-in não é um status: é uma informação à parte (na API, o campo `checkedIn`).
- **Código do ingresso** — identificador único de cada ingresso, informado no check-in.
- **Gateway (simulado)** — serviço de pagamento que aprova ou recusa a compra de forma assíncrona; no modo padrão, responde conforme o final do número do cartão.
- **Chave de parceiro** — credencial que autentica um parceiro na API de parceiros.
- **Preço vigente** — o preço do evento no momento em que cada compra foi feita.
- **Seed** — carga inicial de contas (dois organizadores, um participante) e da chave de parceiro, presente em toda subida do produto.
- **Gates** — conjunto de verificações de qualidade do projeto, incluindo testes automatizados, executado por um único comando.

### Assumptions

- **A01** — A vitrine mostra, de cada evento, nome, data e hora de início, local, preço em reais e vagas disponíveis, ordenados pela data de início mais próxima primeiro. · *Se estiver errada:* mudam RF03.1 e o critério correspondente da F03.
- **A02** — "Ingressos esgotados" aparece no lugar do botão de compra quando o evento não tem vaga e também como resposta a uma tentativa de compra feita quando a página já estava aberta. · *Se estiver errada:* muda RF03.6 e o critério de esgotamento da vitrine.
- **A03** — O e-mail do participante é único no produto; a senha tem no mínimo 8 caracteres; após o cadastro, o participante já entra logado. · *Se estiver errada:* mudam RF01.7 e seus critérios.
- **A04** — A compra pela vitrine exige participante logado; o visitante que tenta comprar é levado a entrar ou criar conta. O mesmo participante pode fazer várias compras do mesmo evento, sempre um ingresso por compra. · *Se estiver errada:* mudam RF03.3 e os critérios de compra da F03.
- **A05** — Todos os campos de R01 podem ser editados em rascunho e depois de publicado, até o cancelamento, respeitando data futura e lotação mínima. · *Se estiver errada:* muda RF02.8 e os critérios de edição.
- **A06** — Só evento publicado pode ser cancelado; rascunho não é cancelado nem excluído (simplesmente nunca é publicado). · *Se estiver errada:* mudam RF02.10 e o critério de cancelamento de rascunho.
- **A07** — O comportamento de um evento cuja data de início já passou não é definido nesta versão; o fluxo de validação só usa datas futuras com folga. · *Se estiver errada:* surge um requisito novo na F02 ou na F03.
- **A08** — Compras pela API de parceiros não aparecem em "Meus ingressos", mesmo que o e-mail do comprador coincida com o de uma conta de participante. · *Se estiver errada:* muda RF03.10 e surge um critério de vínculo na F04.
- **A09** — O perfil "quem opera o ambiente" (time e avaliador) é o dono dos critérios de ambiente, seed e gates. · *Se estiver errada:* os critérios de ambiente da F01 ficam sem persona e precisam ser realocados.
- **A10** — Ingressos já recusados quando o evento é cancelado permanecem recusados. · *Se estiver errada:* muda RF06.4.

### Source Documents

- `docs/brief.md` — brief da fundadora, transcrição literal; fonte das regras `R01`–`R13`, dos rótulos e valores de status, das mensagens exatas, da tabela do gateway simulado e da interface fixa da API de parceiros.
- `docs/enunciado.md` — enunciado completo do desafio, transcrição literal; fonte do fora de escopo, dos requisitos de entrega (ambiente com um comando, seed, gates, documento de entrada dos agentes), dos critérios de aceite e do Fluxo do avaliador.

## 2. Problem and Motivation

### O Problema

**Venda acima da lotação em pico de compras**
- Na primeira tentativa, um show de 100 lugares vendeu 112 ingressos num pico de vendas.
- O excesso aparece justamente quando compras chegam ao mesmo tempo, inclusive por canais diferentes (vitrine e parceiros).
- Quem sente: o **Organizador**, que precisa barrar público pagante na porta e reembolsar, e o **Participante**, que comprou e não entra.

**Evento cancelado que continua operando**
- Na primeira tentativa, evento cancelado continuava deixando gente entrar.
- Ingressos de evento cancelado precisam virar estorno (quem pagou) ou cancelamento (quem ainda não pagou), e nenhuma resposta tardia do pagamento pode desfazer isso.
- Quem sente: o **Organizador**, que perde o controle da portaria, e o **Participante**, que precisa saber que foi estornado.

**Números de venda que não batem**
- Na primeira tentativa, o painel somava estorno como receita.
- Mudança de preço no meio das vendas precisa valer só para as compras seguintes; a receita precisa refletir o que cada comprador realmente pagou.
- Quem sente: o **Organizador**, que decide com base em números errados.

**Portaria sem validação confiável**
- Sem validação por código, ingresso inexistente, de outro evento, não pago ou já usado passa pela porta.
- Quem sente: o **Organizador** na entrada do evento.

**Canais de venda desconectados**
- O parceiro externo vende o mesmo evento que a vitrine; se as vendas não compartilham a mesma lotação, painel e portaria, os números divergem.
- Quem sente: o **Parceiro** e o **Organizador**.

### A Motivação

- **O que muda:** o organizador pode vender em dois canais com a garantia de nunca passar da lotação, operar a portaria com mensagens inequívocas e cancelar um evento sabendo que todos os ingressos são tratados em segundos.
- **Custo de não fazer nada:** público barrado na porta, reembolsos manuais, entrada liberada em evento que não acontece e decisões tomadas com receita inflada.
- **O que já foi tentado:** um MVP anterior, construído parte a parte, que funcionava isoladamente e falhava na integração. Foi descartado. Esta versão é especificada para que cada ligação entre capacidades seja comprovada.

### A Oportunidade

| Dor | Capacidade que a endereça |
|---|---|
| Venda acima da lotação | F03 (vagas e compra com lotação garantida) e F04 (API de parceiros na mesma lotação) |
| Evento cancelado que continua operando | F02 (cancelamento irreversível), F06 (efeitos do cancelamento nos ingressos) e F05 (check-in que recusa evento cancelado) |
| Números de venda que não batem | F07 (painel com definições exatas) e F03 (preço vigente fixado em cada compra) |
| Portaria sem validação confiável | F05 (check-in com mensagem exata por situação) |
| Canais de venda desconectados | F04 (compras da API valem para lotação, painel, check-in e cancelamento) |

O diferencial está em tratar as ligações como requisito: cada dependência entre capacidades tem critério próprio de aceite.

## 3. Target Audience and Use Scenarios

### Primary Users

**Visitante**
- Pessoa sem login que chega à vitrine procurando o que fazer.
- Necessidade central: ver quais eventos estão à venda, quando, onde, por quanto e se ainda há vaga.
- Hoje é impedido por: nada; é o ponto de entrada do funil.
- Frequência: ocasional.

**Participante**
- Pessoa que cria a própria conta (nome, e-mail e senha), entra, sai, compra ingressos e vê os próprios ingressos.
- Necessidade central: comprar um ingresso sem risco de ficar de fora por excesso de vendas e saber, a qualquer momento, o status e o código do ingresso.
- Hoje é impedido por: venda acima da lotação e falta de clareza sobre estorno em evento cancelado.
- Frequência: algumas compras por mês.

**Organizador**
- Responsável por eventos pequenos (bar, workshop, meetup). Não se cadastra pelo produto: as contas vêm da seed.
- Necessidade central: criar e operar os próprios eventos — editar, publicar, cancelar, fazer check-in e acompanhar o painel —, sem ver nem ser visto por outros organizadores.
- Hoje é impedido por: números de venda errados, portaria sem validação e cancelamento que não se propaga.
- Frequência: diária durante a venda de um evento; intensa no dia do evento.

**Parceiro**
- Sistema externo que revende ingressos, autenticado por uma chave.
- Necessidade central: listar eventos à venda, comprar um ingresso por vez e consultar o status de qualquer ingresso, por uma interface que nunca muda.
- Hoje é impedido por: ausência de uma interface estável e de garantia de que a venda dele respeita a lotação.
- Frequência: contínua, com picos de compras simultâneas.

**Quem opera o ambiente**
- Time do produto e avaliador, que sobem, derrubam e verificam o produto numa máquina local.
- Necessidade central: subir tudo com um comando a partir de um clone limpo, com contas prontas, derrubar sem deixar resíduo e rodar as verificações de qualidade.
- Hoje é impedido por: nada ainda existe.
- Frequência: a cada ciclo de implementação e avaliação.

### Behavioral Profile

- Uso pelo navegador num computador; recarregar a página para ver um status novo é aceitável.
- Baixa tolerância a ambiguidade nas mensagens da portaria: a mensagem precisa dizer exatamente o que fazer com a pessoa na porta.
- O parceiro e quem opera o ambiente interagem pela linha de comando; o contrato e os comandos precisam ser estáveis e documentados.

### Use Scenarios

#### UC01. Organizador prepara e publica um evento
- **Persona:** Organizador
- **Gatilho:** o organizador decide vender um novo evento.
- **Objetivo:** deixar o evento pronto em rascunho e só expô-lo à venda quando quiser.
- **Percurso:** entra na área de organizador; cria o evento com nome, data e hora, local, lotação e preço; confere que o rascunho não aparece na vitrine nem para os parceiros; publica; vê o evento na vitrine e na listagem dos parceiros, com o preço e as vagas certas.
- **Desfecho de sucesso:** o evento publicado está à venda nos dois canais; o rascunho nunca esteve.
- **Frequência / criticidade:** a cada evento; alta — expor um rascunho é vender algo não pronto.

#### UC02. Participante cria a conta e compra na vitrine
- **Persona:** Visitante, Participante
- **Gatilho:** o visitante encontra um evento na vitrine e decide comprar.
- **Objetivo:** garantir um ingresso e saber que está confirmado.
- **Percurso:** cria a conta com nome, e-mail e senha; compra um ingresso informando o cartão; vê o ingresso pendente em "Meus ingressos"; recarrega e o vê confirmado, com o evento e o código.
- **Desfecho de sucesso:** o ingresso aparece confirmado, com código, em até 5 segundos com o cartão de aprovação rápida.
- **Frequência / criticidade:** a cada compra; alta — é a receita do produto.

#### UC03. Parceiro vende pela API e a venda vale como a da vitrine
- **Persona:** Parceiro, Organizador
- **Gatilho:** um cliente do parceiro compra um ingresso.
- **Objetivo:** que a compra pelo parceiro tenha o mesmo efeito de uma compra na vitrine.
- **Percurso:** o parceiro lista os eventos à venda; compra um ingresso; consulta o status até a confirmação; na porta, o organizador faz o check-in pelo código desse ingresso; o painel do evento conta a venda e o check-in; se o evento é cancelado, o ingresso do parceiro é estornado ou cancelado como qualquer outro.
- **Desfecho de sucesso:** a compra pelo parceiro aparece na lotação, no painel, no check-in e no cancelamento.
- **Frequência / criticidade:** contínua; alta — canais divergentes geram números errados.

#### UC04. Evento esgota entre canais e uma recusa libera a vaga
- **Persona:** Participante, Parceiro
- **Gatilho:** as últimas vagas são compradas por canais diferentes, uma delas com pagamento que será recusado.
- **Objetivo:** ninguém compra além da lotação, e a vaga volta quando o pagamento é recusado.
- **Percurso:** uma compra na vitrine e outra pelo parceiro ocupam as duas últimas vagas, ainda pendentes; nova compra pelo parceiro é recusada por falta de vaga, e a vitrine exibe "Ingressos esgotados"; o pagamento de uma das compras é recusado; a vaga volta a ficar disponível e pode ser vendida de novo.
- **Desfecho de sucesso:** em nenhum momento as vagas ocupadas passam da lotação, e a vaga recusada volta à venda.
- **Frequência / criticidade:** em todo evento que esgota; crítica — é a falha do "100 lugares, 112 vendidos".

#### UC05. Organizador ajusta lotação e preço durante as vendas
- **Persona:** Organizador
- **Gatilho:** o organizador consegue mais lugares e decide aumentar o preço.
- **Objetivo:** mudar lotação e preço sem distorcer as vendas já feitas.
- **Percurso:** tenta reduzir a lotação abaixo das vagas ocupadas e é impedido; aumenta a lotação e muda o preço; novas compras são feitas; o painel mostra a receita somando o preço que cada comprador pagou.
- **Desfecho de sucesso:** a receita reflete o preço vigente em cada compra.
- **Frequência / criticidade:** ocasional; alta — receita errada leva a decisão errada.

#### UC06. Check-in na portaria
- **Persona:** Organizador
- **Gatilho:** uma pessoa chega à porta com um código de ingresso.
- **Objetivo:** decidir em segundos se ela entra.
- **Percurso:** na página de gestão do evento, o organizador informa o código; lê a mensagem; libera ou barra a entrada.
- **Desfecho de sucesso:** a mensagem exibida é exatamente a da primeira situação verdadeira da lista de R10.
- **Frequência / criticidade:** uma vez por pessoa no dia do evento; crítica — entrada indevida ou barrada injustamente.

#### UC07. Isolamento entre organizadores e perfis
- **Persona:** Organizador, Participante, Visitante
- **Gatilho:** alguém tenta ver um evento que não é seu, pela lista ou pelo endereço direto da página de gestão.
- **Objetivo:** que cada organizador só veja e opere os próprios eventos, e que participante e visitante não acessem a área de organizador.
- **Percurso:** o organizador B abre a lista da área de organizador e o endereço da página de gestão de um evento do organizador A; o participante e o visitante abrem o mesmo endereço.
- **Desfecho de sucesso:** nenhum deles vê nenhum dado do evento de A.
- **Frequência / criticidade:** rara; crítica — vazamento de dados de vendas entre organizadores.

#### UC08. Cancelamento de evento com ingressos pendentes e confirmados (cenário de exceção)
- **Persona:** Organizador, Participante, Parceiro
- **Gatilho:** o evento não vai acontecer.
- **Objetivo:** tirar o evento de venda e tratar todos os ingressos sem trabalho manual.
- **Percurso:** o organizador cancela o evento na página de gestão; o evento sai da vitrine e da API e não aceita mais compras nem edição; em até 10 segundos, confirmados viram estornados e pendentes viram cancelados; respostas do pagamento que chegam depois não mudam nada; o check-in de qualquer código do evento mostra "Evento cancelado"; o painel não conta receita.
- **Desfecho de sucesso:** nenhum ingresso do evento cancelado libera entrada e nenhum estorno é somado como receita.
- **Frequência / criticidade:** rara; crítica — é a falha "evento cancelado deixando gente entrar".

#### UC09. Pico de vendas simultâneas
- **Persona:** Parceiro, Organizador
- **Gatilho:** muitas compras chegam ao mesmo tempo para um evento com poucas vagas.
- **Objetivo:** vender exatamente a lotação, nem um ingresso a mais.
- **Percurso:** 30 compras simultâneas chegam para um evento de lotação 5; 5 são aceitas e 25 recusadas por falta de vaga; o painel mostra 5 confirmados e nenhuma vaga disponível.
- **Desfecho de sucesso:** o resultado se repete em eventos novos.
- **Frequência / criticidade:** em todo lançamento disputado; crítica.

#### UC10. Subir, derrubar e verificar o ambiente
- **Persona:** Quem opera o ambiente
- **Gatilho:** um novo ciclo de trabalho ou de avaliação começa.
- **Objetivo:** ter o produto funcionando, com contas prontas, sem passos manuais.
- **Percurso:** clona o repositório numa pasta vazia; roda o comando de subida; usa as contas da seed; roda os gates; derruba; sobe de novo.
- **Desfecho de sucesso:** tudo sobe e desce sem erro, a seed roda de novo sem erro e as credenciais continuam válidas.
- **Frequência / criticidade:** várias vezes ao dia; alta — sem ambiente reproduzível, nada é verificável.

## 4. Objectives and Success Metrics

### Objetivos do Produto

1. **Garantir** que nenhum evento venda mais ingressos do que a lotação, em qualquer canal e sob compras simultâneas (dor: venda acima da lotação).
2. **Encerrar** completamente a operação de um evento cancelado: fora da venda, ingressos estornados ou cancelados e portaria fechada (dor: evento cancelado que continua operando).
3. **Exibir** ao organizador números de venda que batem com o estado real dos ingressos (dor: números de venda que não batem).
4. **Validar** cada entrada na portaria com uma mensagem exata por situação (dor: portaria sem validação confiável).
5. **Unificar** vitrine e parceiros sobre a mesma lotação, painel, check-in e cancelamento (dor: canais de venda desconectados).

### Success Metrics

| Métrica | Baseline atual | Meta | Como medir | Quando avaliar |
|---|---|---|---|---|
| Ingressos aceitos numa rajada de 30 compras simultâneas para lotação 5 (resultado) | Primeira tentativa: 112 ingressos vendidos para 100 lugares | Exatamente 5 aceitos e 25 recusados por falta de vaga, em duas rodadas com eventos novos | Rajada do passo 15 do Fluxo do avaliador | Na avaliação da F04 e no fluxo final na `main` |
| Ingressos de evento cancelado que liberam entrada (resultado) | Primeira tentativa: evento cancelado deixava gente entrar | Zero; check-in mostra "Evento cancelado" | Passos 12–14 do Fluxo do avaliador | Na avaliação da F05 e da F07 e no fluxo final |
| Tempo até confirmados virarem estornados e pendentes virarem cancelados após o cancelamento (resultado) | Não existia | Até 10 segundos, e sem reversão após resposta tardia do pagamento | Passos 12–14 do Fluxo do avaliador | Na avaliação da F06 e no fluxo final |
| Diferença entre cada número do painel e o estado dos ingressos (resultado) | Primeira tentativa: estorno somado como receita | Zero diferença nos seis números de R12 | Passos 9, 10, 14 e 15 do Fluxo do avaliador | Na avaliação da F07 e no fluxo final |
| Mensagens de check-in idênticas ao texto fixado (resultado) | Não existia | 5 de 5 mensagens de R10 idênticas, byte a byte | Passos 10, 11 e 14 do Fluxo do avaliador | Na avaliação da F05 e no fluxo final |
| Tempo até um ingresso pago com o cartão de aprovação rápida aparecer confirmado (adoção da compra) | Não existia | Até 5 segundos | Passos 5 e 8 do Fluxo do avaliador | Na avaliação da F03 e da F04 e no fluxo final |
| Passos 1–17 do Fluxo do avaliador aprovados (resultado geral) | Não existia | 17 de 17 | Execução do fluxo completo a partir de um clone limpo da `main` | Depois do último merge |

Não há métricas de adoção por usuários reais nesta versão: o produto é validado num ambiente local (ver Out of Scope).

## 5. Scope

### In Scope

- **F01 Fundação e contas** — ambiente com um comando (subir, derrubar, gates), seed idempotente com dois organizadores, um participante e a chave de parceiro, documento de entrada dos agentes, conta do participante (cadastro, entrada, saída), entrada do organizador e bloqueio da área de organizador para participante e visitante.
- **F02 Eventos do organizador** — criar, editar, publicar e cancelar eventos; lista dos próprios eventos; página de gestão com endereço próprio; isolamento entre organizadores.
- **F03 Vitrine e compra** — vitrine pública, compra de um ingresso pelo participante, pagamento pelo gateway simulado, vagas e lotação garantida, liberação da vaga na recusa, "Meus ingressos" e preço vigente fixado em cada compra.
- **F04 API de parceiros** — as três rotas do contrato fixo, autenticação por chave e compras pela API na mesma lotação da vitrine.
- **F05 Check-in** — validação do código na página de gestão, com as cinco mensagens de R10 na ordem.
- **F06 Efeitos do cancelamento nos ingressos** — confirmados viram estornados e pendentes viram cancelados em até 10 segundos; resposta tardia do pagamento não muda nada.
- **F07 Painel do evento** — os seis números de R12 na página de gestão, somando vitrine e API.

### Out of Scope

Itens fixados pelo enunciado (`docs/enunciado.md`, seção "Fora de escopo"):

- **Ambiente**
  - Deploy e qualquer ambiente além do local — o produto é validado localmente.
- **Pagamento e comunicação**
  - Gateway de pagamento real — o modo padrão é o simulado.
  - E-mail e notificações — o participante acompanha o status em "Meus ingressos".
- **Plataforma e aparência**
  - App mobile — o produto é usado pelo navegador.
  - Qualidade visual — nenhum critério avalia design.
- **Contas**
  - Cadastro de organizador pelo produto — contas de organizador vêm da seed.
- **Ingressos**
  - Mais de um ingresso por compra — cada compra é de um ingresso.
  - Mapa de assentos — a lotação é por quantidade.
  - Cancelamento ou transferência de ingresso pelo participante.
- **Atualização**
  - Atualização em tempo real — recarregar a página para ver o status novo basta.
- **Fuso horário**
  - Tratamento de fuso horário — usa-se um fuso fixo à escolha do time; o fluxo de validação só usa datas com pelo menos um dia de folga.

Itens decididos nesta versão:

- Exclusão de evento em rascunho — rascunho simplesmente não é publicado (A06).
- Comportamento de evento cuja data de início já passou (A07).
- Recuperação de senha e edição de perfil do participante — não pedidos pelo brief.

### Non-Goals

- A Catraca não pretende ser uma plataforma de marketing ou descoberta de eventos (recomendação, busca, avaliações); a vitrine é uma lista de eventos à venda.
- A Catraca não processa pagamentos de verdade nesta forma do produto; ela orquestra a compra e reage à resposta do gateway.

## 6. Functional Requirements

### F01. Fundação e contas

**Priority:** Must have

**Capabilities:**
- **RF01.1** — Um único comando sobe o produto inteiro a partir de um clone limpo do repositório, com a seed carregada, sem nenhum outro passo; ao terminar, a vitrine e a API de parceiros estão acessíveis nos endereços documentados.
- **RF01.2** — Um único comando derruba tudo o que a subida iniciou: nenhum endereço do produto responde e nada iniciado pela subida continua em execução.
- **RF01.3** — Depois de derrubar, subir de novo funciona sem erro, inclusive a seed; as credenciais da seed continuam válidas.
- **RF01.4** — A seed cria o organizador A, o organizador B, um participante e a chave de parceiro; pode rodar de novo sem erro e sem duplicar contas. As credenciais e a chave ficam documentadas no README.
- **RF01.5** — Um único comando roda os gates do projeto, que incluem testes automatizados, e passa na branch principal.
- **RF01.6** — Na raiz do repositório existe o documento de entrada dos agentes (`AGENTS.md`, fixado pelo enunciado) com os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; o arquivo específico da ferramenta de agente aponta para ele.
- **RF01.7** — O participante cria a própria conta informando nome, e-mail e senha. O e-mail é único (cadastro com e-mail já usado é rejeitado); a senha tem no mínimo 8 caracteres. Após o cadastro, o participante já está logado. (A03)
- **RF01.8** — Participante e organizador entram com e-mail e senha e saem. Credenciais incorretas são rejeitadas com uma mensagem que não revela qual dos dois campos está errado.
- **RF01.9** — Não existe cadastro de organizador pelo produto: contas de organizador vêm apenas da seed.
- **RF01.10** — A área de organizador só é acessível a organizador logado. Participante logado e visitante que abrem qualquer endereço da área de organizador não veem nenhum conteúdo dela: o visitante é levado à entrada e o participante vê uma recusa de acesso. *(R13)*

**Experience:**
Quem opera o ambiente clona o repositório, roda o comando de subida e, quando ele termina, abre a vitrine no endereço documentado; as contas dos organizadores A e B e do participante da seed já funcionam. O visitante clica em "Criar conta", informa nome, e-mail e senha e já entra logado; o menu passa a mostrar "Meus ingressos" e "Sair". O organizador entra com a conta da seed e cai na área de organizador. Ao sair, a pessoa volta para a vitrine como visitante.

**Error Handling:**
- E-mail já cadastrado no cadastro → mensagem informando que o e-mail já está em uso; a pessoa pode entrar ou usar outro e-mail.
- Senha com menos de 8 caracteres → mensagem pedindo uma senha de pelo menos 8 caracteres; os demais campos continuam preenchidos.
- E-mail ou senha incorretos na entrada → mensagem genérica de credenciais inválidas; a pessoa tenta de novo.
- Visitante abre um endereço da área de organizador → é levado à entrada, sem ver conteúdo da área.
- Participante abre um endereço da área de organizador → recusa de acesso, sem nenhum dado da área.

### F02. Eventos do organizador

**Priority:** Must have

**Capabilities:**
- **RF02.1** — O organizador cria um evento informando nome, data e hora de início, local, lotação (inteiro, mínimo 1) e preço (em reais, maior que zero). Campo faltando ou fora dessas regras é rejeitado. *(R01)*
- **RF02.2** — A data e hora de início precisam estar no futuro, ao criar e ao editar; data no passado é rejeitada. *(R01)*
- **RF02.3** — Todo evento nasce como rascunho. *(R02)*
- **RF02.4** — O organizador publica um evento em rascunho; só evento publicado e não cancelado fica disponível para venda na vitrine e na API de parceiros. *(R02)*
- **RF02.5** — A lista de eventos da área de organizador mostra apenas os eventos do organizador logado, com nome, data e status (rascunho, publicado, cancelado). *(R13)*
- **RF02.6** — Cada evento tem uma página de gestão com endereço próprio, que concentra editar, publicar e cancelar, e hospeda o check-in (F05) e o painel (F07). *(R04)*
- **RF02.7** — A página de gestão de um evento só exibe dados ao organizador dono. Outro organizador, participante ou visitante que abre o endereço direto não vê nenhum dado do evento (nome, números ou ingressos). *(R13)*
- **RF02.8** — O organizador edita os campos de R01 enquanto o evento não estiver cancelado. A lotação nunca pode ficar menor que as vagas ocupadas (R05): a redução abaixo delas é rejeitada e o aumento é aceito. (A05) *(R03)*
- **RF02.9** — Mudança de preço vale só para as compras feitas depois dela; compras anteriores mantêm o preço que pagaram. *(R03)*
- **RF02.10** — O organizador cancela um evento publicado, depois de confirmar a ação. Rascunho não pode ser cancelado. (A06) *(R11)*
- **RF02.11** — O cancelamento é irreversível: o evento cancelado sai da vitrine e da API, não vende mais e não pode ser editado nem republicado; a página de gestão não oferece edição nem publicação para ele. *(R11)*

**Experience:**
Na área de organizador, o organizador vê a lista dos próprios eventos e um botão "Novo evento". O formulário pede nome, data e hora de início, local, lotação e preço em reais. Ao salvar, o evento aparece na lista como "Rascunho" e a página de gestão abre no endereço próprio do evento. Ali, o organizador edita os campos, publica (o status passa a "Publicado") ou cancela (após confirmar, o status passa a "Cancelado" e os controles de edição e publicação deixam de existir). O check-in e o painel também ficam nessa página.

**Error Handling:**
- Data de início no passado → mensagem de que a data precisa estar no futuro; o evento não é criado nem alterado.
- Lotação menor que 1 ou preço menor ou igual a zero → mensagem indicando o campo inválido.
- Lotação abaixo das vagas ocupadas → mensagem de que a lotação não pode ficar menor que as vagas já ocupadas; a lotação anterior é mantida.
- Tentativa de editar ou republicar evento cancelado → a ação não está disponível; se forçada pelo endereço, é recusada sem alterar o evento.
- Cancelamento é irreversível → o produto pede confirmação explícita antes de cancelar.

### F03. Vitrine e compra

**Priority:** Must have

**Capabilities:**
- **RF03.1** — A vitrine pública, acessível sem login, lista os eventos publicados e não cancelados, com nome, data e hora de início, local, preço em reais e vagas disponíveis, do mais próximo ao mais distante. Rascunhos e cancelados nunca aparecem. (A01) *(R02)*
- **RF03.2** — Vagas ocupadas são os ingressos pendentes mais os confirmados; vagas disponíveis são a lotação menos as vagas ocupadas; em evento cancelado, são zero. Esses números valem para a vitrine, para a API de parceiros, para a edição de lotação (RF02.8) e para o painel. *(R05)*
- **RF03.3** — Só participante logado compra pela vitrine; o visitante que tenta comprar é levado a entrar ou criar conta. O mesmo participante pode fazer várias compras do mesmo evento. (A04)
- **RF03.4** — Cada compra é de um ingresso, com o número do cartão informado pelo participante. O número do cartão tem 16 dígitos; fora disso, a compra é rejeitada antes de criar o ingresso. *(R06)*
- **RF03.5** — A compra nasce pendente, já ocupa vaga e é respondida sem esperar o gateway: o participante vê o ingresso como pendente logo após comprar, mesmo com os cartões de resposta lenta. *(R06)*
- **RF03.6** — Sem vaga disponível, a compra é recusada e a vitrine exibe "Ingressos esgotados", no lugar do botão de compra e também como resposta a uma tentativa feita com a página já aberta. As vagas ocupadas nunca passam da lotação, nem com compras simultâneas. (A02) *(R07)*
- **RF03.7** — No modo padrão, o pagamento passa pelo gateway simulado, sem nenhuma chave de pagamento, que responde conforme o final do número do cartão: final 0001, aprovado em 2 a 5 segundos; final 0002, recusado em 2 a 5 segundos; final 0003, aprovado em 30 a 40 segundos; final 0004, recusado em 30 a 40 segundos; qualquer outro final, recusado em 2 a 5 segundos. *(R08)*
- **RF03.8** — Quando o gateway aprova, o ingresso fica confirmado. Quando recusa, fica recusado e a vaga é liberada. *(R08)*
- **RF03.9** — Cada ingresso tem um código único, usado no check-in. *(R09)*
- **RF03.10** — Em "Meus ingressos", o participante vê, para cada ingresso que comprou pela vitrine, o evento, o status (pelo rótulo: pendente, confirmado, recusado, cancelado, estornado) e o código. Recarregar a página mostra o status atualizado. Ingressos de outros participantes e compras feitas pela API não aparecem. (A08) *(R09)*
- **RF03.11** — Cada compra registra o valor pago, igual ao preço vigente do evento no momento da compra; mudança de preço posterior não altera esse valor. *(R03)*

**Experience:**
O visitante abre a vitrine e vê os eventos à venda com data, local, preço e vagas. Ao clicar em comprar, se não estiver logado, é levado a entrar ou criar conta. Logado, informa o número do cartão (16 dígitos) e confirma. A resposta é imediata: o ingresso aparece em "Meus ingressos" como "pendente", com o código. Recarregando a página, o status passa a "confirmado" ou "recusado" conforme a resposta do pagamento. Quando o evento não tem vaga, a vitrine mostra "Ingressos esgotados" no lugar do botão; se a vaga acabar entre abrir a página e confirmar a compra, a resposta da tentativa é "Ingressos esgotados".

**Error Handling:**
- Cartão sem 16 dígitos → mensagem de número de cartão inválido; nenhum ingresso é criado e nenhuma vaga é ocupada.
- Evento sem vaga → "Ingressos esgotados"; nenhum ingresso é criado.
- Pagamento recusado → o ingresso aparece como "recusado" em "Meus ingressos" e a vaga volta à venda; o participante pode tentar nova compra.
- Evento deixa de estar à venda (cancelado) entre abrir a página e comprar → a compra é recusada sem criar ingresso.
- Visitante tenta comprar → é levado a entrar ou criar conta, sem perder o evento escolhido.

### F04. API de parceiros

**Priority:** Must have

**Capabilities:**
- **RF04.1** — Toda rota da API de parceiros exige o cabeçalho `X-Api-Key` com a chave de parceiro documentada no README; sem ele, ou com chave inválida, a resposta é 401 com `{"error":"unauthorized"}`.
- **RF04.2** — A listagem de eventos à venda retorna apenas eventos publicados e não cancelados, com `id`, `name`, `startsAt`, `priceCents` e `availableSeats` igual às vagas disponíveis de R05, conforme o bloco abaixo. *(R02, R05)*
- **RF04.3** — A compra de um ingresso pela API nasce pendente, ocupa vaga e é respondida com 202, `ticketId`, `code` e `status` `pending`, sem esperar o gateway; os erros seguem a ordem fixada: 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out`. *(R02, R06, R07)*
- **RF04.4** — Compras pela API dividem a mesma lotação das compras da vitrine; as vagas ocupadas nunca passam da lotação, nem com compras simultâneas pelos dois canais. *(R07)*
- **RF04.5** — Compras pela API passam pelo mesmo gateway simulado e pelas mesmas regras de confirmação, recusa e liberação de vaga da vitrine. *(R08)*
- **RF04.6** — A consulta de ingresso retorna qualquer ingresso, de qualquer canal de venda, com `ticketId`, `code`, `eventId`, `status` (valor em inglês) e `checkedIn`; ingresso inexistente responde 404 com `{"error":"ticket_not_found"}`. *(R09)*
- **RF04.7** — Compras pela API não ficam vinculadas a contas de participante, mas valem para lotação, painel, check-in e cancelamento exatamente como as da vitrine. (A08)

**Experience:**
O parceiro, pela linha de comando, lista os eventos à venda com a chave, escolhe um, envia a compra com o e-mail do comprador e o número do cartão, recebe o ingresso pendente com o código e consulta o ingresso até ver `confirmed` ou `declined`. Erros chegam sempre no formato fixo, com o status HTTP e o código de erro correspondentes.

**Error Handling:**
- Sem chave ou chave inválida → 401 `{"error":"unauthorized"}` em todas as rotas.
- Corpo inválido (campo faltando, e-mail mal formado ou cartão sem 16 dígitos) → 422 `{"error":"invalid_request"}`; nenhum ingresso é criado.
- Evento inexistente, em rascunho ou cancelado → 404 `{"error":"event_not_available"}`.
- Sem vaga → 409 `{"error":"sold_out"}`.
- Ingresso inexistente na consulta → 404 `{"error":"ticket_not_found"}`.

**Fixed External Interface:**

Fonte: `docs/brief.md`, seção "API de parceiros (contrato fixo)".

A API de parceiros tem contrato fixo porque o avaliador conversa com ela pela linha de comando. Toda rota exige o cabeçalho `X-Api-Key` com a chave de parceiro documentada no README; sem ele, ou com chave inválida, a resposta é 401 com `{"error":"unauthorized"}`. Os IDs são strings, no formato que você escolher.

Eventos à venda (publicados e não cancelados), com `availableSeats` igual às vagas disponíveis de R05:

```
GET /api/partner/events
```

```
200
[
  {
    "id": "evt_8f2k",
    "name": "Jazz no Porão",
    "startsAt": "2026-12-05T21:00:00-03:00",
    "priceCents": 10000,
    "availableSeats": 2
  }
]
```

Compra de um ingresso:

```
POST /api/partner/events/{eventId}/purchases
Content-Type: application/json

{ "buyerEmail": "ana@example.com", "cardNumber": "4000000000000001" }
```

```
202
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "status": "pending" }
```

Depois da chave, os erros da compra são verificados nesta ordem: corpo inválido (campo faltando, e-mail mal formado ou cartão sem 16 dígitos) responde 422 com `{"error":"invalid_request"}`; evento inexistente, em rascunho ou cancelado responde 404 com `{"error":"event_not_available"}`; falta de vaga responde 409 com `{"error":"sold_out"}`.

Consulta de um ingresso, de qualquer canal de venda:

```
GET /api/partner/tickets/{ticketId}
```

```
200
{ "ticketId": "tkt_51xq", "code": "K7Q2M9XA", "eventId": "evt_8f2k", "status": "confirmed", "checkedIn": false }
```

Ingresso inexistente responde 404 com `{"error":"ticket_not_found"}`. Compras pela API não ficam vinculadas a contas de participante, mas valem para lotação, painel, check-in e cancelamento exatamente como as da vitrine.

### F05. Check-in

**Priority:** Must have

**Capabilities:**
- **RF05.1** — Na página de gestão do evento, o organizador dono informa o código de um ingresso para fazer o check-in. *(R04, R10)*
- **RF05.2** — A primeira situação verdadeira da lista abaixo, seguindo a ordem, define a mensagem exibida, byte a byte: *(R10)*
  1. O código não existe ou é de outro evento: "Ingresso inválido para este evento"
  2. O evento está cancelado: "Evento cancelado"
  3. O ingresso não está confirmado: "Ingresso não confirmado"
  4. O ingresso já passou pelo check-in: "Ingresso já utilizado"
  5. Nenhuma das anteriores: "Entrada liberada"
- **RF05.3** — Só "Entrada liberada" registra o check-in do ingresso. O check-in não muda o status do ingresso: é uma informação à parte, visível na API como `checkedIn`. *(R10)*
- **RF05.4** — Em evento cancelado, a mensagem "Evento cancelado" pode aparecer no lugar do campo de check-in; se o campo continuar disponível, vale a lista de RF05.2. *(R10)*
- **RF05.5** — Só o organizador dono do evento faz check-in nele; o check-in vale para ingressos de qualquer canal de venda. *(R13)*

**Experience:**
No dia do evento, o organizador abre a página de gestão, digita o código que a pessoa apresenta e confirma. A mensagem aparece em destaque: "Entrada liberada" libera a pessoa; qualquer outra mensagem barra a entrada. O campo fica pronto para o próximo código.

**Error Handling:**
- Código vazio → o campo pede um código; nenhuma mensagem de R10 é exibida.
- Código de outro evento ou inexistente → "Ingresso inválido para este evento".
- Segundo check-in do mesmo ingresso → "Ingresso já utilizado"; o registro do primeiro check-in é mantido.

### F06. Efeitos do cancelamento nos ingressos

**Priority:** Must have

**Capabilities:**
- **RF06.1** — Em até 10 segundos após o cancelamento do evento, todo ingresso confirmado passa a estornado. *(R11)*
- **RF06.2** — Em até 10 segundos após o cancelamento do evento, todo ingresso pendente passa a cancelado. *(R11)*
- **RF06.3** — Resposta do gateway que chegue depois do cancelamento não muda o status de nenhum desses ingressos. *(R11)*
- **RF06.4** — Ingressos recusados antes do cancelamento continuam recusados. (A10) *(R11)*
- **RF06.5** — A transição vale para ingressos de qualquer canal de venda, e o participante vê os novos status ("estornado", "cancelado") em "Meus ingressos" ao recarregar. *(R09, R11)*

**Experience:**
O participante que tinha um ingresso confirmado abre "Meus ingressos" depois do cancelamento e vê "estornado"; quem tinha um ingresso pendente vê "cancelado". O status não volta atrás, mesmo que o pagamento responda depois.

**Error Handling:**
- Pagamento aprovado chega depois do cancelamento para um ingresso cancelado → o ingresso continua "cancelado"; nenhuma vaga ou receita é criada.
- Pagamento recusado chega depois do cancelamento → o ingresso continua "cancelado".

### F07. Painel do evento

**Priority:** Must have

**Capabilities:**
- **RF07.1** — A página de gestão mostra o painel do evento com seis números, contando as vendas da vitrine e da API com as definições abaixo. *(R04, R12)*
- **RF07.2** — Confirmados: ingressos confirmados, inclusive os que já passaram pelo check-in. *(R12)*
- **RF07.3** — Pendentes: ingressos pendentes. *(R12)*
- **RF07.4** — Check-ins: ingressos confirmados que já passaram pelo check-in. *(R12)*
- **RF07.5** — Vagas disponíveis: conforme R05. *(R05, R12)*
- **RF07.6** — Receita: soma do valor pago pelos ingressos confirmados, com o preço vigente no momento de cada compra, em reais (ex.: "R$ 350,00"). Estornados, cancelados, recusados e pendentes não entram na receita. *(R03, R12)*
- **RF07.7** — Estornados: ingressos estornados. *(R12)*
- **RF07.8** — O painel só é visível ao organizador dono do evento. *(R13)*

**Experience:**
Na página de gestão, o organizador vê os seis números com seus rótulos: Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados. Recarregar a página atualiza os números.

## 7. Non-Functional Requirements

| ID | Categoria | Requisito | Alvo mensurável | Como verificar | Prioridade |
|---|---|---|---|---|---|
| RNF01 | Capacidade e volume | A lotação vale sob compras simultâneas | 30 compras simultâneas pela API para um evento de lotação 5 resultam em exatamente 5 respostas 202 e 25 respostas 409, em duas rodadas com eventos novos; vagas ocupadas nunca passam da lotação | Rajada do passo 15 do Fluxo do avaliador, repetida | Must have |
| RNF02 | Desempenho percebido | A compra é respondida sem esperar o pagamento | A resposta da compra, pela vitrine e pela API, chega com o ingresso pendente antes da resposta do gateway, inclusive com os cartões de 30 a 40 segundos | Compra com cartão final 0003 ou 0004 respondida como pendente | Must have |
| RNF03 | Desempenho percebido | Confirmação rápida com o cartão de aprovação rápida | Com o cartão final 0001, o ingresso aparece confirmado em até 5 segundos após a compra, recarregando a página ou consultando a API | Passos 5 e 8 do Fluxo do avaliador | Must have |
| RNF04 | Desempenho percebido | Cancelamento propagado aos ingressos | Em até 10 segundos após o cancelamento, confirmados estornados e pendentes cancelados; nenhuma reversão após resposta tardia do pagamento | Passos 12–14 do Fluxo do avaliador | Must have |
| RNF05 | Suporte e operação | Ambiente reproduzível com um comando | A partir de um clone limpo, um comando sobe tudo com a seed; um comando derruba tudo, sem endereço do produto respondendo e sem nada da subida em execução; subir de novo funciona e a seed roda de novo sem erro | Passos 1 e 17 do Fluxo do avaliador | Must have |
| RNF06 | Suporte e operação | Roda na máquina de quem avalia | O produto sobe e funciona numa máquina que tem apenas as ferramentas listadas em DEP02 | Ensaio num clone limpo, numa pasta vazia, seguindo só o README | Must have |
| RNF07 | Segurança e privacidade | Pagamento simulado por padrão | O modo padrão vende sem nenhuma chave de pagamento e segue a tabela de tempos do gateway; atraso reduzido só existe quando ativado de forma explícita para testes | Subida padrão + compras com os cinco tipos de final de cartão | Must have |
| RNF08 | Suporte e operação | Gates verdes | Um comando roda os gates, com testes automatizados, e termina com sucesso na branch principal | Passo 17 do Fluxo do avaliador | Must have |
| RNF09 | Usabilidade | Status atualizado por recarga | Recarregar a página basta para ver qualquer status ou número novo; nenhuma ação adicional é necessária | Passos 5 e 13 do Fluxo do avaliador | Must have |

## 8. Key Decisions and Trade-offs

### D01. A compra ocupa vaga já como pendente
- **Contexto:** o pagamento responde de forma assíncrona, em até 40 segundos (R06).
- **Opções consideradas:** ocupar a vaga na criação da compra; ocupar só depois da aprovação.
- **Decisão:** a compra ocupa vaga ao nascer pendente (R05, R06).
- **Motivo:** é a única forma de nunca passar da lotação sem fazer o comprador esperar o pagamento.
- **Trade-off aceito:** vagas ficam presas por até 40 segundos em compras que serão recusadas, e o evento pode aparecer esgotado sem estar de fato vendido.
- **Impacto:** Participante e Parceiro podem ver "esgotado" temporário; Organizador nunca vende acima da lotação.
- **Reversibilidade:** praticamente definitiva — fixada pelo brief.

### D02. O cancelamento é irreversível
- **Contexto:** cancelar dispara estorno e cancelamento dos ingressos (R11).
- **Opções consideradas:** permitir reabrir o evento; tornar o cancelamento definitivo.
- **Decisão:** cancelamento definitivo, sem edição nem republicação.
- **Motivo:** reabrir após estornar criaria ingressos em estados contraditórios.
- **Trade-off aceito:** o organizador que cancela por engano precisa criar um evento novo.
- **Impacto:** Organizador; o produto pede confirmação antes de cancelar.
- **Reversibilidade:** praticamente definitiva — fixada pelo brief.

### D03. Contas de organizador só pela seed
- **Contexto:** o MVP atende um conjunto fechado de organizadores.
- **Opções consideradas:** cadastro de organizador pelo produto; contas criadas pela seed.
- **Decisão:** apenas pela seed.
- **Motivo:** reduz o escopo e o risco de abuso na área de organizador.
- **Trade-off aceito:** não há como entrar um organizador novo sem intervenção do time.
- **Impacto:** Organizador e quem opera o ambiente.
- **Reversibilidade:** fácil — um cadastro pode ser acrescentado numa versão futura.

### D04. Compras pela API não ficam vinculadas a contas
- **Contexto:** o parceiro informa apenas o e-mail do comprador.
- **Opções consideradas:** vincular pelo e-mail a uma conta de participante; não vincular.
- **Decisão:** não vincular (fixado pelo brief).
- **Motivo:** o parceiro é dono da relação com o próprio cliente.
- **Trade-off aceito:** quem comprou pelo parceiro não vê o ingresso em "Meus ingressos".
- **Impacto:** Participante e Parceiro.
- **Reversibilidade:** custosa — mudaria a interface fixa com parceiros.

### D05. "Ingressos esgotados" no lugar do botão e como resposta
- **Contexto:** R07 permite as duas formas.
- **Opções consideradas:** só no lugar do botão; só como resposta à tentativa; as duas.
- **Decisão:** as duas.
- **Motivo:** quem chega vê o esgotamento antes de tentar; quem já estava com a página aberta recebe a resposta na tentativa.
- **Trade-off aceito:** duas situações de exibição a manter coerentes.
- **Impacto:** Visitante e Participante.
- **Reversibilidade:** fácil.

### D06. Status atualizado só por recarga
- **Contexto:** o pagamento responde de 2 a 40 segundos depois.
- **Opções consideradas:** atualização em tempo real; recarga da página.
- **Decisão:** recarga da página.
- **Motivo:** o fora de escopo aceita recarga, e a atualização em tempo real não traz valor proporcional nesta versão.
- **Trade-off aceito:** o participante e o organizador precisam recarregar para ver a mudança.
- **Impacto:** Participante e Organizador.
- **Reversibilidade:** fácil.

### D07. Pagamento sempre simulado nesta versão
- **Contexto:** o produto precisa vender sem credenciais de pagamento.
- **Opções consideradas:** gateway real; gateway simulado com comportamento fixado.
- **Decisão:** gateway simulado como modo padrão.
- **Motivo:** permite validar todos os caminhos (aprovação, recusa, demora) de forma previsível.
- **Trade-off aceito:** não há cobrança de verdade; o produto é um MVP de demonstração.
- **Impacto:** Participante, Parceiro e quem opera o ambiente.
- **Reversibilidade:** custosa — integrar um gateway real exige nova validação.

### D08. Um ingresso por compra, várias compras permitidas
- **Contexto:** R06 fixa um ingresso por compra.
- **Opções consideradas:** carrinho com vários ingressos; um por compra com compras repetidas; um ingresso por participante por evento.
- **Decisão:** um por compra, sem limite de compras por participante.
- **Motivo:** mantém cada compra simples e permite comprar para acompanhantes.
- **Trade-off aceito:** comprar para um grupo exige repetir a compra.
- **Impacto:** Participante.
- **Reversibilidade:** fácil.

## 9. Dependencies

### External Dependencies

| ID | Dependência | O que entrega ao produto | Impacto se faltar | Responsável | Criticidade |
|---|---|---|---|---|---|
| DEP01 | Gateway de pagamento simulado, com o comportamento fixado pelo brief (final do cartão → aprovação ou recusa, em 2–5 ou 30–40 segundos) | A resposta de aprovação ou recusa de cada compra | Nenhum ingresso é confirmado nem recusado | Time do produto | Bloqueante |
| DEP02 | Máquina de quem avalia, com apenas Linux ou macOS, Docker, Git e Node.js LTS (qualquer outro runtime roda em container) | O ambiente onde o produto é subido e validado | O produto não sobe e nada é verificável | Avaliador | Bloqueante |
| DEP03 | Parceiros externos que usam a interface fixa da API | O canal de venda por parceiros | Desvio da interface quebra a integração dos parceiros | Parceiros | Bloqueante |

### Organizational Dependencies

| ID | Dependência | O que entrega ao produto | Impacto se faltar | Responsável | Criticidade |
|---|---|---|---|---|---|
| DEP04 | Repositório público no GitHub, com tudo na branch principal e os PRs da wave paralela visíveis | O meio de entrega e de comprovação do trabalho | A entrega não pode ser avaliada | Time do produto | Bloqueante |

## 10. Risks and Mitigation

| ID | Risco | Categoria | Probabilidade | Impacto | Severidade | Mitigação | Plano de contingência | Responsável |
|---|---|---|---|---|---|---|---|---|
| RK01 | Venda acima da lotação num pico de compras, como o "100 lugares, 112 vendidos" | Operação | Alta | Alto | Crítica | Rajada de compras simultâneas repetida várias vezes, em eventos novos, antes de qualquer entrega | Suspender as vendas do evento afetado até a correção | Time do produto |
| RK02 | Capacidades que funcionam sozinhas e quebram juntas: evento cancelado que libera entrada, estorno somado como receita | Operação | Alta | Alto | Crítica | Um critério cross-feature por dependência do grafo; fluxo completo rodado na branch principal depois do último merge | Toda regressão encontrada no fluxo final recebe correção e nova avaliação da feature afetada | Time do produto |
| RK03 | Resposta tardia do pagamento sobrescreve o status de ingresso cancelado ou estornado (DEP01) | Dependência externa | Média | Alto | Alta | Critério explícito com cartão de resposta lenta e cancelamento antes da resposta | Corrigir o status dos ingressos afetados e reavaliar a F06 | Time do produto |
| RK04 | O produto não sobe na máquina de quem avalia por depender de algo além do listado em DEP02 | Dependência externa | Média | Alto | Alta | Ensaio final num clone limpo, numa pasta vazia, seguindo só o README | Documentar o pré-requisito faltante e simplificar a subida | Time do produto |
| RK05 | Desvio da interface fixa (campo, status HTTP ou código de erro diferente) quebra os parceiros (DEP03) | Dependência externa | Média | Alto | Alta | Critérios com corpo e status exatos de cada rota e de cada erro | Corrigir e reavaliar a F04 | Time do produto |
| RK06 | A prova de paralelismo falha: PRs da wave paralela não se sobrepõem no tempo ou ficam invisíveis (DEP04) | Prazo | Baixa | Alto | Alta | Rodar a wave paralela de uma vez e conferir os horários dos commits dos PRs antes do merge | Refazer a wave paralela | Time do produto |
| RK07 | Relatório de avaliação aprovado que não corresponde ao comportamento real (autoavaliação) | Operação | Média | Alto | Alta | Avaliação por agente separado do implementador, com evidência por item e relatório imutável | Nova avaliação; o Fluxo do avaliador prevalece sobre o relatório | Time do produto |
| RK08 | Mensagem exibida difere do texto fixado (acento, caixa) e falha numa conferência exata | Operação | Média | Médio | Média | Textos copiados byte a byte para o PRD e cobrados literalmente nos critérios | Corrigir o texto e reavaliar a feature | Time do produto |

## 11. Acceptance Criteria

### F01. Fundação e contas
- [ ] (RF01.1) Em um clone limpo, numa pasta vazia, o comando de subida termina sem erro e, sem nenhum outro passo, a vitrine e a API de parceiros respondem nos endereços documentados e as contas da seed entram.
- [ ] (RF01.2) Depois do comando de derrubar, nenhum endereço que a subida abriu responde e nada iniciado pela subida continua em execução.
- [ ] (RF01.3, RF01.4) Depois de derrubar, o comando de subida roda de novo sem erro, inclusive na seed, e as credenciais do organizador A, do organizador B e do participante da seed continuam funcionando, sem contas duplicadas.
- [ ] (RF01.4) As credenciais do organizador A, do organizador B, do participante e a chave de parceiro estão documentadas no README e funcionam como documentadas.
- [ ] (RF01.5) O comando de gates executa testes automatizados e termina com sucesso na branch principal.
- [ ] (RF01.6) O `AGENTS.md` da raiz contém os comandos de subir, derrubar e gates, as regras do projeto e o mapa dos artefatos; o arquivo específico da ferramenta de agente aponta para ele.
- [ ] (RF01.7) Um visitante cria conta com nome, e-mail novo e senha de 8 caracteres e passa a estar logado como participante.
- [ ] (RF01.7) Cadastro com e-mail já existente é rejeitado e nenhuma conta nova é criada; cadastro com senha de 7 caracteres é rejeitado.
- [ ] (RF01.8) Participante e organizador da seed entram com e-mail e senha e saem; após sair, voltam a ser visitantes.
- [ ] (RF01.8) Entrada com senha errada é rejeitada com mensagem que não indica qual campo está errado.
- [ ] (RF01.9) Não existe, em nenhuma página, opção de cadastro de organizador; uma conta criada pelo cadastro é sempre de participante.
- [ ] (RF01.10; R13) Visitante e participante logado que abrem o endereço da área de organizador não veem nenhum conteúdo da área; organizador logado vê a área.

### F02. Eventos do organizador
- [ ] (RF02.1; R01) Organizador cria evento com nome, data no mês seguinte, local, lotação 2 e preço R$ 100,00: o evento é criado.
- [ ] (RF02.1; R01) Criação com lotação 0, lotação não inteira, preço R$ 0,00 ou campo obrigatório vazio é rejeitada e nenhum evento é criado.
- [ ] (RF02.2; R01) Criação com data de início de ontem é rejeitada; edição de um evento existente para uma data no passado é rejeitada e a data anterior é mantida.
- [ ] (RF02.3; R02) Evento recém-criado aparece com status "Rascunho" na lista e na página de gestão.
- [ ] (RF02.4; R02) Publicar um rascunho muda o status para "Publicado".
- [ ] (RF02.5; R13) A lista da área de organizador do organizador A mostra só os eventos de A, e a do organizador B só os de B.
- [ ] (RF02.6; R04) Cada evento tem uma página de gestão em endereço próprio, que abre diretamente pelo endereço para o organizador dono, com as ações de editar, publicar e cancelar.
- [ ] (RF02.7; R13) Organizador B, participante da seed e visitante que abrem o endereço da página de gestão de um evento de A não veem nome, números nem ingressos do evento (o id no próprio endereço não conta).
- [ ] (RF02.8; R03) Sem ingressos vendidos, aumentar a lotação de 2 para 3 é aceito e reduzir de 3 para 1 é aceito; reduzir para 0 é rejeitado.
- [ ] (RF02.8) Editar nome, local e preço de um evento publicado é aceito e o status continua "Publicado".
- [ ] (RF02.10; R11) Cancelar um evento publicado, após confirmar, muda o status para "Cancelado"; um rascunho não oferece a ação de cancelar e a tentativa é recusada.
- [ ] (RF02.11; R11) A página de gestão de um evento cancelado não permite editar nem publicar; tentativas de editar ou republicar são recusadas e o evento continua "Cancelado" com os mesmos dados.

### F03. Vitrine e compra
- [ ] (RF03.1; R02) A vitrine, sem login, lista os eventos publicados com nome, data e hora, local, preço e vagas disponíveis, do mais próximo ao mais distante; rascunhos e cancelados não aparecem.
- [ ] (RF03.3) Visitante que tenta comprar é levado a entrar ou criar conta e nenhum ingresso é criado.
- [ ] (RF03.4; R06) Compra com número de cartão "123" ou com 15 dígitos é rejeitada com mensagem; nenhum ingresso é criado e as vagas disponíveis não mudam.
- [ ] (RF03.5, RF03.9, RF03.10; R06, R09) Participante compra um evento com o cartão 4000000000000001: a resposta é imediata e "Meus ingressos" mostra o ingresso com o nome do evento, o status "pendente" e um código.
- [ ] (RF03.7, RF03.8, RF03.10; R08, R09) Em até 5 segundos após a compra com o cartão 4000000000000001, recarregando "Meus ingressos", o ingresso aparece "confirmado".
- [ ] (RF03.5; R06) Compra com o cartão 4000000000000003 é respondida imediatamente como "pendente" e continua "pendente" por pelo menos 25 segundos.
- [ ] (RF03.2, RF03.8; R05, R08) Num evento de lotação 1, compra com o cartão 4000000000000004 deixa 0 vagas disponíveis na vitrine enquanto pendente; após a recusa (até 40 segundos), o ingresso aparece "recusado" e a vitrine volta a mostrar 1 vaga disponível.
- [ ] (RF03.7, RF03.8; R08) Compras com cartões de final 0002 e 0005 aparecem "recusado" em até 5 segundos.
- [ ] (RF03.6; R07) Num evento sem vaga disponível, a vitrine exibe "Ingressos esgotados" no lugar do botão de compra.
- [ ] (RF03.6; R07) Com a página do evento aberta, quando a última vaga é ocupada por outra compra, a tentativa de compra responde "Ingressos esgotados" e nenhum ingresso é criado.
- [ ] (RF03.9; R09) Os códigos de todos os ingressos criados são distintos entre si.
- [ ] (RF03.10; R09) "Meus ingressos" de um participante não mostra ingressos de outro participante.
- [ ] (RF03.7) O produto, subido no modo padrão sem nenhuma chave de pagamento, aceita compras e as conclui conforme a tabela do gateway.

### F04. API de parceiros
- [ ] (RF04.1) Nas três rotas, sem o cabeçalho `X-Api-Key` e com uma chave errada, a resposta é 401 com `{"error":"unauthorized"}`.
- [ ] (RF04.2; R02, R05) Com a chave da seed, `GET /api/partner/events` responde 200 com uma lista em que cada item tem exatamente `id`, `name`, `startsAt`, `priceCents` e `availableSeats`; um evento publicado de lotação 2 e R$ 100,00 aparece com `priceCents` 10000 e `availableSeats` 2; rascunhos e cancelados não aparecem.
- [ ] (RF04.3; R06) Compra válida responde 202 com `ticketId`, `code` e `status` `pending`, inclusive com o cartão 4000000000000003, sem esperar o gateway.
- [ ] (RF04.3) Compra com `"cardNumber":"123"`, com e-mail mal formado ou sem um dos campos responde 422 com `{"error":"invalid_request"}`; corpo inválido para evento inexistente também responde 422 (ordem de verificação).
- [ ] (RF04.3; R02) Compra para evento inexistente, em rascunho ou cancelado, com corpo válido, responde 404 com `{"error":"event_not_available"}`.
- [ ] (RF04.3; R07) Compra para evento publicado sem vaga, com corpo válido, responde 409 com `{"error":"sold_out"}`.
- [ ] (RF04.4; R07) Em duas rodadas, cada uma num evento novo de lotação 5, 30 compras simultâneas pela API resultam em exatamente 5 respostas 202 e 25 respostas 409.
- [ ] (RF04.5, RF04.6; R08) Com o cartão 4000000000000001, a consulta do ingresso mostra `confirmed` em até 5 segundos; com o cartão 4000000000000004, mostra `pending` antes de 30 segundos e `declined` depois de 40 segundos, e o `availableSeats` do evento volta a subir em 1.
- [ ] (RF04.6; R09) `GET /api/partner/tickets/{ticketId}` responde 200 com exatamente `ticketId`, `code`, `eventId`, `status` e `checkedIn` (`false` para ingresso sem check-in); `ticketId` inexistente responde 404 com `{"error":"ticket_not_found"}`.
- [ ] (RF04.7) Uma compra pela API com o `buyerEmail` de um participante cadastrado não aparece em "Meus ingressos" desse participante.

### F05. Check-in
- [ ] (RF05.1, RF05.2, RF05.3; R10) Ingresso confirmado comprado na vitrine: o primeiro check-in exibe "Entrada liberada"; o segundo, com o mesmo código, exibe "Ingresso já utilizado".
- [ ] (RF05.2; R10) Ingresso pendente (cartão 4000000000000003) exibe "Ingresso não confirmado"; ingresso recusado exibe "Ingresso não confirmado".
- [ ] (RF05.2; R10) O código "ZZZZZZZZ" exibe "Ingresso inválido para este evento"; o código de um ingresso confirmado de outro evento exibe "Ingresso inválido para este evento".
- [ ] (RF05.2, RF05.4; R10) Depois que o evento é cancelado na página de gestão, o código de um ingresso dele exibe "Evento cancelado", ou a mensagem "Evento cancelado" aparece no lugar do campo de check-in.
- [ ] (RF05.3) O check-in não muda o status exibido do ingresso em "Meus ingressos" (continua "confirmado").
- [ ] (RF05.5; R13) Organizador B não consegue fazer check-in em evento de A: a página de gestão de A não oferece o campo a B e uma tentativa forçada é recusada sem registrar check-in.

### F06. Efeitos do cancelamento nos ingressos
- [ ] (RF06.1, RF06.5; R11) Evento com ingresso confirmado (cartão 4000000000000001) comprado na vitrine: em até 10 segundos após o cancelamento, "Meus ingressos" mostra o ingresso como "estornado".
- [ ] (RF06.2, RF06.5; R11) Evento com ingresso pendente (cartão 4000000000000003) comprado na vitrine: em até 10 segundos após o cancelamento, "Meus ingressos" mostra o ingresso como "cancelado".
- [ ] (RF06.3; R11) Passados 45 segundos da compra com o cartão 4000000000000003, o ingresso cancelado continua "cancelado"; um ingresso pendente com o cartão 4000000000000004 cancelado antes da resposta também continua "cancelado".
- [ ] (RF06.4; R11) Ingresso recusado (cartão 4000000000000002) antes do cancelamento continua "recusado" após o cancelamento.

### F07. Painel do evento
- [ ] (RF07.1, RF07.8; R04, R12, R13) A página de gestão mostra ao organizador dono os seis números com os rótulos Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados; organizador B, participante e visitante não veem nenhum deles.
- [ ] (RF07.2, RF07.4; R12) Com 2 ingressos confirmados, um deles com check-in, o painel mostra Confirmados 2 e Check-ins 1.
- [ ] (RF07.3, RF07.5; R05, R12) Com 1 ingresso pendente (cartão 4000000000000003) num evento de lotação 3 e 1 confirmado, o painel mostra Pendentes 1 e Vagas disponíveis 1.
- [ ] (RF07.6; R12) Ingressos recusados e pendentes não somam na Receita; num evento de R$ 20,00 com 1 confirmado, 1 pendente e 1 recusado, a Receita é "R$ 20,00".
- [ ] (RF07.6, RF07.7; R11, R12) Depois do cancelamento de um evento de R$ 50,00 com 1 confirmado, o painel mostra Estornados 1, Confirmados 0 e Receita "R$ 0,00".

### Non-Functional Acceptance
- [ ] (RNF01) 30 compras simultâneas pela API para um evento de lotação 5 resultam em exatamente 5 respostas 202 e 25 respostas 409; o resultado se repete numa segunda rodada com evento novo.
- [ ] (RNF02) Compras com os cartões 4000000000000003 e 4000000000000004, pela vitrine e pela API, são respondidas como pendentes sem esperar os 30 segundos do gateway.
- [ ] (RNF03) Com o cartão 4000000000000001, o ingresso aparece confirmado em até 5 segundos após a compra, pela vitrine e pela API.
- [ ] (RNF04) Em até 10 segundos após o cancelamento, confirmados aparecem estornados e pendentes aparecem cancelados, e continuam assim 45 segundos depois da compra lenta.
- [ ] (RNF05) Clone limpo → subida → derrubada → subida de novo, sem erro e sem passo manual; após derrubar, nenhum endereço do produto responde.
- [ ] (RNF06) Numa máquina com apenas as ferramentas de DEP02, o produto sobe seguindo só o README.
- [ ] (RNF07) O produto, subido no modo padrão, vende sem nenhuma chave de pagamento, e uma compra com o cartão 4000000000000003 só é confirmada depois de pelo menos 30 segundos.
- [ ] (RNF08) O comando de gates roda testes automatizados e termina com sucesso na branch principal.
- [ ] (RNF09) Recarregar "Meus ingressos" ou a página de gestão mostra o status e os números atualizados, sem nenhuma outra ação.

### Cross-Feature Integration
- [ ] (UC01; EDGE F02→F04; R02, R11) O organizador A cria um evento de lotação 2 e R$ 100,00 sem publicar: a listagem da API não o mostra. Após publicar, a listagem o mostra com `availableSeats` 2 e `priceCents` 10000. Após cancelar outro evento publicado de A, esse evento sai da listagem e uma compra para ele pela API responde 404 com `{"error":"event_not_available"}`.
- [ ] (UC02; EDGE F01→F03; EDGE F02→F03; R02, R06, R08, R09) Um visitante não vê na vitrine um evento em rascunho; após o organizador publicá-lo, o evento aparece. O visitante cria conta pela interface, compra o evento com o cartão 4000000000000001 e vê em "Meus ingressos" o ingresso com o evento, o status "pendente" e o código; em até 5 segundos, recarregando, "confirmado".
- [ ] (EDGE F02→F03; R03, R05, R11) Num evento de lotação 2 com 2 vagas ocupadas por compras da vitrine, reduzir a lotação para 1 na página de gestão é rejeitado; aumentar para 3 é aceito e a vitrine passa a mostrar 1 vaga disponível. Um evento cancelado na página de gestão sai da vitrine e não aceita compra.
- [ ] (EDGE F01→F04) A chave de parceiro criada pela seed autentica as três rotas da API (nenhuma responde 401); depois de derrubar e subir de novo, a mesma chave continua válida.
- [ ] (UC04; EDGE F03→F04; R05, R07, R08) Num evento de lotação 2: uma compra na vitrine com o cartão 4000000000000001 e uma compra pela API com o cartão 4000000000000004 deixam a listagem com `availableSeats` 0. Antes de 30 segundos, uma compra pela API responde 409 com `{"error":"sold_out"}` e a vitrine exibe "Ingressos esgotados" ao participante. Passados 45 segundos, o ingresso da API está `declined`, `availableSeats` volta a 1 e uma nova compra pela API com o cartão 4000000000000001 fica `confirmed` em até 5 segundos.
- [ ] (UC06; EDGE F02→F05; EDGE F03→F05; R10) Na página de gestão do evento: o código de um ingresso confirmado da vitrine resulta em "Entrada liberada" e, de novo, em "Ingresso já utilizado"; o código de um ingresso pendente resulta em "Ingresso não confirmado"; o código de um ingresso de outro evento e "ZZZZZZZZ" resultam em "Ingresso inválido para este evento". Depois que o evento é cancelado na página de gestão, o código de um ingresso dele resulta em "Evento cancelado" (ou a mensagem aparece no lugar do campo), e o código de um ingresso de outro evento continua resultando em "Ingresso inválido para este evento".
- [ ] (EDGE F02→F06; EDGE F03→F06; R11) Num evento publicado, um participante compra pela vitrine com o cartão 4000000000000001 (aguarda "confirmado") e com o cartão 4000000000000003; o organizador cancela o evento pela página de gestão antes de 30 segundos da segunda compra. Em até 10 segundos, "Meus ingressos" mostra "estornado" e "cancelado"; 45 segundos após a segunda compra, ela continua "cancelado".
- [ ] (UC05; EDGE F02→F07; EDGE F03→F07; EDGE F04→F07; RF02.9, RF03.11; R03, R12) Num evento de lotação 2 e R$ 100,00 com 2 ingressos confirmados (um da vitrine e um da API), reduzir a lotação para 1 é rejeitado; mudar o preço para R$ 150,00 e a lotação para 3 é aceito. Uma nova compra pela API com o cartão 4000000000000001 é confirmada. O painel mostra Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 350,00" e Estornados 0.
- [ ] (UC03; EDGE F04→F07; EDGE F05→F07; R05, R10, R11, R12) Um ingresso comprado pela API e confirmado resulta em "Entrada liberada" no check-in, a consulta pela API passa a mostrar `checkedIn` `true` e o painel passa a mostrar Check-ins 1; um ingresso pendente da API conta em Pendentes no painel e reduz as Vagas disponíveis; após o cancelamento do evento, a consulta pela API mostra `refunded` para o confirmado e `cancelled` para o pendente.
- [ ] (UC07; EDGE F01→F02; R13) Os organizadores A e B da seed entram e cada um vê na área de organizador só os próprios eventos. Como B, a lista não mostra o evento de A e o endereço copiado da página de gestão desse evento não exibe nenhum dado dele (nome, números ou ingressos). Como o participante da seed, e depois deslogado, o mesmo endereço também não exibe nenhum dado.
- [ ] (UC08; EDGE F06→F07; R10, R11, R12) O organizador A cria e publica um evento de lotação 5 e R$ 50,00; pela API, compra com o cartão 4000000000000003 (T5) e logo depois com o cartão 4000000000000001 (T6). Com T6 `confirmed` e antes de 30 segundos da compra de T5, A cancela o evento. O evento sai da vitrine e da listagem da API e uma compra para ele responde 404 com `{"error":"event_not_available"}`. Em até 10 segundos, T6 está `refunded` e T5 está `cancelled`; a página de gestão não permite editar. Passados 45 segundos da compra de T5, T5 continua `cancelled`. O código de T6 no check-in resulta em "Evento cancelado" (ou a mensagem aparece no lugar do campo). O painel mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita "R$ 0,00" e Estornados 1.
- [ ] (UC09; EDGE F04→F07; R07, R12) O organizador A cria e publica um evento de lotação 5 e R$ 10,00 e dispara 30 compras simultâneas pela API com o cartão 4000000000000001: exatamente 5 respostas 202 e 25 respostas 409. Em até 10 segundos, o painel mostra Confirmados 5 e Vagas disponíveis 0. O resultado se repete com um evento novo.

### Source Rule Coverage

| Regra | Critérios |
|---|---|
| R01 | F02 (RF02.1), F02 (RF02.2) |
| R02 | F02 (RF02.3), F02 (RF02.4), F03 (RF03.1), F04 (RF04.2), F04 (RF04.3), Cross-Feature (UC01; EDGE F02→F04), Cross-Feature (UC02) |
| R03 | F02 (RF02.8), F07 (RF07.6), Cross-Feature (EDGE F02→F03), Cross-Feature (UC05) |
| R04 | F02 (RF02.6), F05 (RF05.1), F07 (RF07.1) |
| R05 | F03 (RF03.2), F04 (RF04.2), F07 (RF07.3, RF07.5), Cross-Feature (UC04), Cross-Feature (EDGE F02→F03), Cross-Feature (UC03) |
| R06 | F03 (RF03.4), F03 (RF03.5), F04 (RF04.3), Cross-Feature (UC02) |
| R07 | F03 (RF03.6), F04 (RF04.3), F04 (RF04.4), Cross-Feature (UC04), Cross-Feature (UC09) |
| R08 | F03 (RF03.7, RF03.8), F04 (RF04.5), Cross-Feature (UC02), Cross-Feature (UC04) |
| R09 | F03 (RF03.9, RF03.10), F04 (RF04.6), Cross-Feature (UC02) |
| R10 | F05 (RF05.1, RF05.2, RF05.3), Cross-Feature (UC06), Cross-Feature (UC03), Cross-Feature (UC08) |
| R11 | F02 (RF02.10), F02 (RF02.11), F06 (RF06.1–RF06.4), F07 (RF07.6, RF07.7), Cross-Feature (UC01), Cross-Feature (EDGE F02→F06; EDGE F03→F06), Cross-Feature (UC08) |
| R12 | F07 (RF07.1–RF07.7), Cross-Feature (UC05), Cross-Feature (UC03), Cross-Feature (UC08), Cross-Feature (UC09) |
| R13 | F01 (RF01.10), F02 (RF02.5), F02 (RF02.7), F05 (RF05.5), F07 (RF07.8), Cross-Feature (UC07) |

## 12. Validation and Test Strategy

### Abordagem de Validação

A hipótese central é que as regras do brief valem **quando as capacidades se encontram**, e não apenas cada uma isoladamente. Ela é comprovada em duas camadas: cada feature é aprovada contra o próprio contrato por um avaliador que não a implementou, e, depois do último merge, o Fluxo do avaliador (`docs/enunciado.md`, passos 1 a 18) é executado de ponta a ponta na branch principal, a partir de um clone limpo. O fluxo prevalece sobre os relatórios: se qualquer passo de 1 a 17 falhar, a entrega está incompleta.

No lançamento, precisa ser verdade que: nenhum evento vende acima da lotação, nem sob 30 compras simultâneas; evento cancelado não libera entrada nem soma receita; o painel bate com o estado dos ingressos; e as mensagens de check-in e a interface da API são idênticas às fixadas.

### Níveis de Validação

| Nível | O que valida | Quem executa | Evidência de aprovação |
|---|---|---|---|
| Validação funcional | Cada `RF` da Seção 6 contra os critérios da Seção 11 de sua feature | Avaliador independente do implementador | Relatório de avaliação da feature, com data, versão avaliada, ferramenta e veredito por item com evidência, aprovando todos os itens |
| Validação de integração | Cada critério de `Cross-Feature Integration`, no contrato da feature dona | Avaliador independente do implementador | Itens cross-feature aprovados no relatório da feature dona (A.6 e A.7) |
| Validação de cenário | Cada `UC` da Seção 3 ponta a ponta, pelo Fluxo do avaliador | Time do produto, na branch principal | Passos 1 a 17 aprovados num clone limpo |
| Validação não funcional | Cada `RNF` Must have da Seção 7 | Time do produto | Alvo atingido; a rajada do RNF01 repetida várias vezes em eventos novos |
| Aceite da entrega | Que os artefatos de especificação, avaliação e estado batem com a realidade | Avaliador do desafio | Passo 18 do Fluxo do avaliador aprovado |

### Massa de Dados e Ambiente de Validação

- Dados sintéticos: as contas da seed (organizador A, organizador B, participante) e a chave de parceiro, mais eventos e compras criados durante a própria validação. Nenhum dado real ou pessoal.
- Eventos novos para cada rodada de concorrência, para que uma rodada não contamine a outra.
- Gateway simulado no modo padrão. Um atraso reduzido do gateway pode ser usado apenas para agilizar testes durante o desenvolvimento; a validação final usa o modo padrão.
- Ambiente local, subido pelo comando documentado, numa máquina com apenas as ferramentas de DEP02.

### Critérios de Entrada e Saída

- **Entrada:** a feature tem especificação, plano e contrato que mapeia cada critério da Seção 11 a pelo menos um item verificável; o ambiente sobe pelo comando documentado.
- **Saída (definição de "aprovado para lançar"):**
  - o relatório de avaliação mais recente de cada feature aprova 100% dos itens do contrato;
  - todo critério de `Cross-Feature Integration` aprovado no contrato de pelo menos uma das features envolvidas;
  - os 9 RNFs Must have atingidos;
  - passos 1 a 17 do Fluxo do avaliador aprovados na branch principal a partir de um clone limpo, com a rajada do passo 15 aprovada em todas as repetições;
  - o arquivo de estado lista todas as features como concluídas, com o caminho do relatório mais recente, e todos os caminhos existem.

### Rollout e Validação Pós-Lançamento

- **Estratégia de liberação:** entrega única, num repositório público, com tudo na branch principal. Não há deploy nem ambiente além do local (Out of Scope), portanto não há piloto nem público real.
- **Primeira fase:** a execução do Fluxo do avaliador pelo avaliador do desafio.
- **Monitoramento:** as métricas da Seção 4 são lidas a cada execução do fluxo completo — no mínimo uma vez depois do último merge e outra no ensaio final num clone limpo.
- **Critérios de reversão de negócio:** a entrega volta para correção se 1 ou mais dos passos 1 a 17 falhar, se a rajada do RNF01 aceitar mais de 5 compras em qualquer repetição, se 1 ou mais mensagens de R10 diferirem do texto fixado, ou se o relatório mais recente de qualquer feature reprovar 1 ou mais itens. A correção é seguida de uma nova avaliação da feature afetada, com relatório novo.

### Responsabilidades

- **Avaliador independente (agente separado do implementador):** valida cada feature contra o próprio contrato e produz o relatório.
- **Time do produto:** executa o Fluxo do avaliador na branch principal, repete a rajada de concorrência e decide quando a entrega está pronta.
- **Avaliador do desafio:** tem a palavra final sobre a aprovação, pelo Fluxo do avaliador.

---

# Appendix A: Implementation Planning

> Este anexo **não faz parte do PRD**. Ele não contém requisitos de produto e não deve ser usado como fonte de escopo de negócio. Existe para registrar o grafo de dependências entre features e o sequenciamento de construção. Decisões de arquitetura e tecnologia permanecem fora daqui — elas pertencem ao HLD e ao FDD.

## A.1 Feature Data Contracts

### F01. Fundação e contas
**Provides:**
- Contas da seed: organizador A, organizador B e participante, com papel (organizador ou participante) (used by F02, F03)
- Conta de participante criada pelo cadastro, com nome e e-mail (used by F03)
- Chave de parceiro da seed (used by F04)

### F02. Eventos do organizador
**Consumes:**
- F01: contas de organizador e papel de cada conta

**Provides:**
- Evento com identificador, nome, data e hora de início, local, lotação, preço vigente, organizador dono e estado (rascunho, publicado, cancelado), incluindo o momento do cancelamento (used by F03, F04, F05, F06, F07)
- Página de gestão do evento, com endereço próprio e acesso restrito ao organizador dono, onde se hospedam check-in e painel (used by F05, F07)

### F03. Vitrine e compra
**Consumes:**
- F01: conta de participante (identificador, nome, e-mail)
- F02: evento com estado, lotação, preço vigente e organizador dono

**Provides:**
- Ingresso com identificador, código único, evento, canal de venda, comprador, status (pendente, confirmado, recusado, cancelado, estornado), valor pago e momento da compra (used by F04, F05, F06, F07)
- Vagas ocupadas e vagas disponíveis do evento, conforme R05 (used by F04, F07)
- Compra de um ingresso com lotação garantida e resposta assíncrona do gateway simulado, que atualiza o status do ingresso (used by F04, F06)

### F04. API de parceiros
**Consumes:**
- F01: chave de parceiro
- F02: evento com estado, nome, data e hora de início e preço vigente
- F03: vagas disponíveis, compra de um ingresso com lotação garantida, ingresso com código e status

**Provides:**
- Ingressos vendidos pela API, com canal de venda "API" e e-mail do comprador, na mesma lotação dos da vitrine (used by F07)

### F05. Check-in
**Consumes:**
- F02: evento com estado e organizador dono; página de gestão do evento
- F03: ingresso com código, evento e status

**Provides:**
- Registro de check-in do ingresso (passou ou não pelo check-in) (used by F07)

### F06. Efeitos do cancelamento nos ingressos
**Consumes:**
- F02: estado cancelado do evento e momento do cancelamento
- F03: ingressos do evento com status; resposta assíncrona do gateway simulado

**Provides:**
- Status estornado e cancelado dos ingressos de evento cancelado, imunes a resposta tardia do gateway (used by F07)

### F07. Painel do evento
**Consumes:**
- F02: evento com lotação e estado; página de gestão do evento
- F03: ingressos com status e valor pago; vagas disponíveis
- F04: ingressos vendidos pela API
- F05: registro de check-in do ingresso
- F06: status estornado dos ingressos de evento cancelado

## A.2 Dependency Graph

| # | Feature | Priority | Dependencies |
|---|---------|----------|--------------|
| F01 | Fundação e contas | 1 | None |
| F02 | Eventos do organizador | 1 | F01 |
| F03 | Vitrine e compra | 1 | F01, F02 |
| F04 | API de parceiros | 1 | F01, F02, F03 |
| F05 | Check-in | 1 | F02, F03 |
| F06 | Efeitos do cancelamento nos ingressos | 1 | F02, F03 |
| F07 | Painel do evento | 1 | F02, F03, F04, F05, F06 |

```mermaid
graph TD
  F01[F01 Fundação] --> F02[F02 Eventos]
  F01 --> F03[F03 Compra]
  F02 --> F03
  F01 --> F04[F04 API parceiros]
  F02 --> F04
  F03 --> F04
  F02 --> F05[F05 Check-in]
  F03 --> F05
  F02 --> F06[F06 Cancelamento]
  F03 --> F06
  F02 --> F07[F07 Painel]
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
```

A F07 tem cinco dependências porque cada uma é dado real do painel: evento e lotação (F02), ingressos e receita (F03), vendas da API (F04), check-ins (F05) e estornados (F06).

## A.3 Foundation Features

### Foundation Features
Estas features configuram a infraestrutura compartilhada do projeto. Em um projeto greenfield, elas devem ser implementadas sequencialmente, antes ou em conjunto com qualquer feature que dependa delas:
- **F01 Fundação e contas** — ambiente com um comando (subir, derrubar, gates), seed, documento de entrada dos agentes, contas e papéis, entrada e saída, e a proteção da área de organizador que todas as features seguintes usam sem citá-la em `Consumes`.

## A.4 Execution Waves

### Execution Waves
As features de uma mesma wave podem ser construídas em paralelo. Uma wave só começa depois que todas as features das waves anteriores estiverem concluídas.

**Nota:** As foundation features (ver acima) não podem ser executadas em paralelo em um projeto greenfield, mesmo que apareçam juntas em uma wave — elas compartilham arquivos de scaffolding e devem ser implementadas sequencialmente até que a base esteja pronta.

- **Wave 1**: F01
- **Wave 2**: F02
- **Wave 3**: F03
- **Wave 4**: F04, F05, F06
- **Wave 5**: F07

## A.5 Priority levels

### Priority levels
- **1** = Must have — o produto não funciona sem ela
- **2** = Should have — agrega valor significativo
- **3** = Could have — melhoria incremental

## A.6 Use Scenario Coverage

### Use Scenario Coverage

| UC | Features | Owner |
|----|----------|-------|
| UC01 | F02, F03, F04 | F04 |
| UC02 | F01, F02, F03 | F03 |
| UC03 | F03, F04, F05, F06, F07 | F07 |
| UC04 | F03, F04 | F04 |
| UC05 | F02, F03, F04, F07 | F07 |
| UC06 | F02, F03, F05 | F05 |
| UC07 | F01, F02 | F02 |
| UC08 | F02, F03, F04, F05, F06, F07 | F07 |
| UC09 | F03, F04, F07 | F07 |

## A.7 Dependency Edge Coverage

### Dependency Edge Coverage

| Edge | Criteria | Owner |
|------|----------|-------|
| F01→F02 | UC07 | F02 |
| F01→F03 | UC02 | F03 |
| F02→F03 | UC02; EDGE F02→F03 (lotação mínima e cancelado fora da vitrine) | F03 |
| F01→F04 | EDGE F01→F04 (chave da seed) | F04 |
| F02→F04 | UC01 | F04 |
| F03→F04 | UC04 | F04 |
| F02→F05 | UC06 | F05 |
| F03→F05 | UC06 | F05 |
| F02→F06 | EDGE F02→F06 (cancelamento pela página de gestão) | F06 |
| F03→F06 | EDGE F03→F06 (ingressos da vitrine estornados e cancelados) | F06 |
| F02→F07 | UC05 | F07 |
| F03→F07 | UC05 | F07 |
| F04→F07 | UC05; UC03; UC09 | F07 |
| F05→F07 | UC03 | F07 |
| F06→F07 | UC08 | F07 |
