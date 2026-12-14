# Relatório de aceite — Fluxo do avaliador

Execução de ponta a ponta do **Fluxo do avaliador** (`docs/enunciado.md`, passos 1 a 18) na
`main`, a partir de um clone limpo, depois do merge da última feature (F07). É a comprovação
prevista no PRD (§ 12): as regras do brief valem quando as features se encontram.

## Execution context

| | |
|---|---|
| Data | 2026-12-14 |
| Commit avaliado | `64c597e` (`main`, clone limpo em pasta vazia) |
| Ambiente | `COMPOSE_PROJECT_NAME=catraca-aceite`, `APP_PORT=3300`, `DB_PORT=5533` |
| Gateway | simulado, `GATEWAY_DELAY_SCALE` padrão (`1`): tempos reais do brief |
| Ferramentas | Playwright 1.66 (Chromium, imagem `mcr.microsoft.com/playwright`) para a interface; `curl` para a API |
| Ferramenta / modelo | Claude Code / `claude-opus-5-5` |

## Summary

| Passo | Resultado |
|---|---|
| 1 | ✓ `npm run up` sem `npm ci`: health 200 e seed carregada |
| 2–4 | ✓ rascunho fora da vitrine e da API; data de ontem rejeitada; publicado com `availableSeats` 2 e `priceCents` 10000 |
| 5 | ✓ compra na vitrine pendente → confirmada em 3,2 s; evento, status e código em "Meus ingressos" |
| 6–8 | ✓ esgotado; 409 `sold_out` e "Ingressos esgotados"; aos 45 s `declined` e 1 vaga; T3 `confirmed` em 4,1 s |
| 9 | ✓ lotação → 1 rejeitada (continua 2); R$ 150,00 e lotação 3 aceitos; painel 3 / 0 / 0 / 0 / R$ 350,00 / 0 |
| 10 | ✓ as 4 mensagens exatas de R10; painel com Check-ins 1 |
| 11 | ✓ B, participante e visitante não veem dados de E1; C3 → "Ingresso inválido para este evento" |
| 12–14 | ✓ `refunded`/`cancelled` em 0,1 s; T5 segue `cancelled` aos 46 s; "Evento cancelado"; painel 0 / 0 / 0 / 0 / R$ 0,00 / 1; sem edição |
| 15 | ✓ E4 e E5: 5× 202 e 25× 409 (comando literal `curl` + `xargs -P 30`); painel com Confirmados 5 e Vagas 0 em < 5 s |
| 16 | ✓ 6× 401 `unauthorized`; 422 `invalid_request`; 404 `ticket_not_found` |
| 17 | ✓ gates no clone (lint, typecheck, 26 arquivos / 132 testes, build); depois do down nenhuma porta responde, 0 containers, 0 volumes; subiu de novo, seed rodou, as 3 contas e a chave entram |
| 18 | ✓ após correção: 2 lacunas no README, corrigidas no PR #14 |

**Veredito:** passos 1 a 17 aprovados. Passo 18 aprovado depois do PR #14.

## Evidence — passos 2 a 15

Log do roteiro Playwright, com o tempo decorrido desde o início do passo 2:

```
[+1.3s] PASSO 2 ok — E1=evt_xmjjzxw7accml56n criado em rascunho; ausente da vitrine (visitante) e da listagem da API
[+1.5s] PASSO 3 ok — data de ontem rejeitada: "A data de início precisa estar no futuro."
[+1.7s] PASSO 4 ok — E1 publicado; vitrine mostra; API: {"id":"evt_xmjjzxw7accml56n","name":"Aceite E1 mxnaxoli833","startsAt":"2027-01-14T21:00:00-03:00","priceCents":10000,"availableSeats":2}
[+5.5s] PASSO 5 ok — conta nova participante.1797254517788.921934@example.com; compra na vitrine; linha inicial: "Aceite E1 mxnaxoli833 14/01/2027 21:00 R$ 100,00 pendente QNUGXLG7"; confirmado em 3.2s; linha: "Aceite E1 mxnaxoli833 14/01/2027 21:00 R$ 100,00 confirmado QNUGXLG7"; C1=QNUGXLG7
[+5.5s] PASSO 6 ok — 202 {"ticketId":"tkt_v2cs6centjgkchbd","code":"7FEU8UFJ","status":"pending"}; E1 availableSeats=0
[+5.6s] PASSO 7 ok — a 0.1s do passo 6: API 409 {"error":"sold_out"}; vitrine (participante) exibe "Ingressos esgotados" no card e na página do evento
[+56.8s] PASSO 8 ok — a 45s: T2 {"ticketId":"tkt_v2cs6centjgkchbd","code":"7FEU8UFJ","eventId":"evt_xmjjzxw7accml56n","status":"declined","checkedIn":false}; availableSeats=1; T3=tkt_i4z6ijb2p23xigu7 confirmed em 4.1s
[+57.0s]   lotação→1 rejeitada; lotação segue 2; mensagem: "(sem texto)"
[+61.8s] PASSO 9 ok — preço 150,00 + lotação 3 aceitos; T4 confirmed; painel E1: confirmed=3 pending=0 checkins=0 available=0 revenue=R$ 350,00 refunded=0
[+61.9s]   check-in QNUGXLG7 → "Entrada liberada"
[+62.0s]   check-in QNUGXLG7 → "Ingresso já utilizado"
[+62.1s]   check-in 7FEU8UFJ → "Ingresso não confirmado"
[+62.1s]   check-in ZZZZZZZZ → "Ingresso inválido para este evento"
[+62.2s] PASSO 10 ok — painel E1: confirmed=3 pending=0 checkins=1 available=0 revenue=R$ 350,00 refunded=0; URL de gestão copiada: http://localhost:3300/organizador/eventos/evt_xmjjzxw7accml56n
[+62.7s]   organizador B em http://localhost:3300/organizador/eventos/evt_xmjjzxw7accml56n → URL final http://localhost:3300/organizador/eventos/evt_xmjjzxw7accml56n; sem nome/painel/códigos de E1; texto: "Catraca Olá, Bruno Organizador Área do organizador Sair Evento não encontrado. Voltar para meus eventos"
[+63.3s]   participante da seed em http://localhost:3300/organizador/eventos/evt_xmjjzxw7accml56n → URL final http://localhost:3300/organizador/eventos/evt_xmjjzxw7accml56n; sem nome/painel/códigos de E1; texto: "Catraca Olá, Paula Participante Meus ingressos Sair Acesso restrito a organizadores. Voltar para a vitrine"
[+63.4s]   visitante deslogado em http://localhost:3300/organizador/eventos/evt_xmjjzxw7accml56n → URL final http://localhost:3300/entrar?next=%2Forganizador%2Feventos%2Fevt_xmjjzxw7accml56n; sem nome/painel/códigos de E1; texto: "Catraca Entrar Criar conta Entrar E-mail Senha Entrar Ainda não tem conta? Criar conta"
[+63.5s]   check-in TD4ZXHKV → "Ingresso inválido para este evento"
[+63.5s] PASSO 11 ok — B não vê E1 na lista nem pelo endereço; E2=evt_3wc33by5dwz2wths, C3=TD4ZXHKV; C3 no check-in de E1 inválido
[+68.5s] PASSO 12 ok — E3=evt_mdc2fh32hzxm35vv; T5=tkt_ea7owvg2d5ddxiwe (0003), T6=tkt_jli7g7yi4hlyvvv4 (0001, C6=8L3KCHX2) confirmed; E3 cancelado a 4.8s da compra de T5
[+68.7s] PASSO 13 ok — E3 fora da vitrine e da API; compra → 404 {"error":"event_not_available"}; T6=refunded, T5=cancelled em 0.1s; gestão sem formulário de edição
[+109.9s]   check-in 8L3KCHX2 → "Evento cancelado"
[+110.0s] PASSO 14 ok — a 46s da compra de T5: {"ticketId":"tkt_ea7owvg2d5ddxiwe","code":"T4LRNXXE","eventId":"evt_mdc2fh32hzxm35vv","status":"cancelled","checkedIn":false}; painel E3: confirmed=0 pending=0 checkins=0 available=0 revenue=R$ 0,00 refunded=1
[+114.4s] PASSO 15 ok (E4=evt_kqmnjmdofsk7gpe2) — "5 202 25 409"; painel Confirmados 5 e Vagas 0 em 3.9s
[+119.4s] PASSO 15 ok (E5=evt_w2klpca5apomo65b) — "5 202 25 409"; painel Confirmados 5 e Vagas 0 em 4.6s
```

Observação do passo 9: a rejeição foi verificada pela lotação, que continuou 2 depois do envio,
e pela ausência de "Alterações salvas."; o roteiro não capturou o texto da mensagem de erro.

## Evidence — passo 16

| Requisição | Resposta |
|---|---|
| `GET /events` sem chave · com chave errada | 401 `{"error":"unauthorized"}` · 401 `{"error":"unauthorized"}` |
| `POST /events/{id}/purchases` sem chave · com chave errada | 401 `{"error":"unauthorized"}` · 401 `{"error":"unauthorized"}` |
| `GET /tickets/{id}` sem chave · com chave errada | 401 `{"error":"unauthorized"}` · 401 `{"error":"unauthorized"}` |
| `POST /events/{id}/purchases` com `"cardNumber":"123"` | 422 `{"error":"invalid_request"}` |
| `GET /tickets/tkt_naoexiste` | 404 `{"error":"ticket_not_found"}` |

## Evidence — passo 17

- `npm run gates` no clone: exit 0; Vitest 26 arquivos e 132 testes; build ok.
- `npm run down`: porta 3300 sem resposta, porta 5533 fechada, `docker ps` sem container do
  projeto, nenhum volume do projeto.
- `npm run up` de novo: exit 0, log do app com "seed concluída"; health 200; a chave de parceiro
  autentica; login pela interface de `organizador.a`, `organizador.b` e `participante`.

## Evidence — passo 18

| Critério | Resultado |
|---|---|
| PRD: ≥ 5 features, provê/consome (A.1), grafo (A.2), waves (A.4, wave 4 com 3 features), fora de escopo (§ 5) | ✓ |
| Toda aresta do grafo com critério cross-feature | ✓ 14 de 14 |
| R01 a R13 citadas em critérios (tabela *Source Rule Coverage*) | ✓ |
| Trio por feature; critério cross-feature mapeado em contrato | ✓ 7 de 7; 12 de 12 |
| Relatório com data, commit, ferramenta, modelo e veredito por item com evidência | ✓ 7 de 7 |
| Relatório mais recente aprova todos os itens | ✓ 229 de 229 PASS |
| Relatórios nunca alterados (`git log` com um único commit) | ✓ 12 de 12 |
| `prd_progress.json`: todas `done`, `report_path` = relatório mais recente, caminhos existem | ✓ |
| Wave paralela: PRs #8, #9, #10 mergeados; primeiro commit de cada um anterior ao último dos outros | ✓ |
| PRs da wave paralela listados no README | ✗ → corrigido no PR #14 |
| README com todas as seções do Entregável (faltava o isolamento da avaliação em *Decisões*) | ✗ → corrigido no PR #14 |
| `AGENTS.md` com subir, derrubar, gates e mapa; `CLAUDE.md` aponta para ele | ✓ |
