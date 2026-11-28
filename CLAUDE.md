# HUB de Gestão — DIVGP / HU-UnB (EBSERH)

Web app em Google Apps Script (GAS) que lê planilhas operacionais de Gestão de Pessoas e as transforma em painéis.
Stack: Apps Script (HtmlService) · Bootstrap 5.3 · Chart.js · clasp. Sem build: `src/` é exatamente o que vai ao GAS.

**Antes de tudo: leia `MEMORIA.md`** (estado atual, decisões, pendências). Ao concluir cada entrega, atualize o *Diário*, o *Estado atual* e as *Pendências* de lá.

## Comandos
- `clasp push` — envia ao Apps Script (SEMPRE peça confirmação; prefira `/publicar`). `clasp open-script` — abre o editor do Apps Script (no clasp 3, `clasp open` não existe).
- O push **substitui** todos os arquivos remotos pelo `src/`. Se alguém editou no editor web, rode `clasp pull` (em pasta separada) e incorpore antes.
- Antes de editar, leia `AUDITORIA.md`: ela lista bugs e riscos conhecidos com IDs (S1, B1, I1, P1...).

## Ambiente (configurado em 10/10/2026)
- **Conta dona do HUB: `conta-dona@exemplo.com`** (conta comum da DIVGP, migração de out/2026; a pessoal `usuario@exemplo.com` não é mais dona). clasp 3.x logado nela; Apps Script API ativa; `.clasp.json` com o scriptId real; `src/appsscript.json` versionado (Drive v3, V8, `USER_DEPLOYING` + `MYSELF`).
- Backup do código original (antes de qualquer mudança): `~/Documents/WorkSpace/hub-backup`.
- Sem git: o usuário prefere não commitar. Não proponha commits; use o backup e diffs.
- Teste pela URL de teste `/dev` (Implantar → Testar implantações). A `/exec` só muda com nova implantação.
- O app é aberto direto pelo link (não está embutido no Google Sites).
- Não tenho acesso ao Drive/planilhas — e não devo ter (LGPD). Estrutura de dados vem do usuário (só cabeçalhos ou linhas inventadas → `fixtures/`).

## Persona e novos dados
- Ao analisar uma planilha de RH, propor KPIs ou desenhar painel: skill `people-analytics` (Engenheiro de Dados / People Analytics & BI).
- Planilha real recebida → **nunca leia os valores**: rode `python3 -I scripts/perfilar.py <arquivo>` (só estrutura e agregados, oculta colunas pessoais/saúde) e crie fixture sintética em `fixtures/`.
- Dados reais ficam nas pastas `DIVGP/`, `USOST/`, `UAP/`, `UDP/` na raiz (decisão do usuário; fora do `src/`, não vão no push; ignoradas no `.gitignore`). Acesse-as **somente** pelo perfilador — nunca `cat`, `Read`, `head` ou scripts que imprimam linhas.

## Estado atual do código (`src/`) — mapa completo em `ARQUITETURA.md`
- **Nomes (decisão do usuário, 12/10/2026):** `ÁREA_Relatório_Servidor.gs` + `ÁREA_Relatório_Tela.html`, com ÁREA = `HUB` (comum), `DIVGP`, `UAP`, `UDP`, `USOST`. O Apps Script não aceita nomes repetidos entre `.gs` e `.html`. **Todo arquivo começa com o cabeçalho padrão** (o que faz, funções chamadas pela tela, abas usadas) — mantenha-o atualizado.
- **Central de Comunicações** (área "Comunicações" no topo): todo e-mail/minuta de relatório usa modelo editável (`MODELOS_PADRAO_` + `renderizarModelo_`) e `enviarEmail_` (remetente e responder-para configuráveis; log único). Não escreva texto de e-mail fixo no código. Ainda não há e-mail comum das unidades: o envio sai da conta dona do app; envio automático fica para quando houver conta institucional.
- Comum: `Index.html` (estrutura), `HUB_Estilo.html` (identidade), `HUB_Navegacao.html` (`esc`, `Exportador`, **`HUB_AREAS`**, `AppController`/`App`), `HUB_PecasDeTela.html` (`PainelBase`), `HUB_Servidor.gs` (`doGet`, `include`, Sincronizar, IDs, importação segura, utilitários), `HUB_Comunicacoes_Servidor.gs` (destinatários, log de envios, `salvarEmailChefia`).
- Relatórios: `DIVGP_QuadroGeral_*`, `DIVGP_RegistrosManuais_*`, `DIVGP_AuditoriaAlocacao_*` (formato antigo), `UAP_Pastas_Servidor.gs`, `UAP_BancoHoras_*`, `USOST_Afastamentos_*` (padrão novo, lê direto a planilha da USOST).
- Telas cujo módulo é criado na carga (`ModuloQuadroGeral`, `ModuloRegistros`) são incluídas **antes** de `HUB_Navegacao`. Relatório novo: roteiro em `ARQUITETURA.md`.

## Dados (Drop & Sync)
- **Formatos aceitos** (`lerPlanilhaTemporaria_` em `HUB_Servidor.gs`): .xlsx comum (conversão do Google), **.xlsx "Strict Open XML"** (o Excel do usuário salva assim; o Google não converte → lido direto do zip), **.xls que é "Planilha XML 2003"** (exports do sistema de ponto; lido direto), .xls binário (conversão) e .csv. O perfilador lê os mesmos formatos.
Pasta do Drive → função `processarNovos...` → aba da Planilha Mestre → arquivo renomeado com `PROCESSADO_`.

| Módulo | Aba | Origem | Leitura |
|---|---|---|---|
| Quadro Geral (CNES) | `Quadro-Geral` | .xlsx 76 col., cabeçalho na linha 1, linha 2 vazia (normal); ativos + desligados | Export lido por posição validada (`CNES_COLUNAS_`); a aba guarda só 20 colunas, lidas **por nome**. Ficha: `docs/ferramentas/quadro-geral.md` |
| Registros Manuais | `Registros-Manuais` | 1 .csv `;` por mês (9 col.; só quem teve ≥1 ajuste manual). Biométrico = relógio (facial), Manual = ajuste. Mês reenviado **substitui** o mês | Cabeçalho validado por nome; `Utilities.parseCsv`; leitura deduplica mês+matrícula. Ficha: `docs/ferramentas/registros-manuais.md` |
| UAP Banco de Horas a Expirar | `UAP-Banco-Horas` (MesVencimento, Matricula, Nome, Lotacao, Cargo, SaldoMinutos) | .xlsx/.csv mensal, puxado ~2 meses antes; **mês de vencimento no nome** (`bh-expirar-11-2026`); saldo em texto h:mm | Cabeçalho por nome; matrícula repetida soma; reenvio substitui o mês. Aviso: \|saldo\| ≥ 4h, 45 dias antes. Destinatário = chefias da lotação (e-mail institucional do CNES, coluna `EmailChefia` do Quadro Geral) ou e-mail digitado na aba `Chefias`. Ficha: `docs/ferramentas/banco-horas-a-expirar.md` |
| Lotacionograma | `Lotacionograma` | .xlsx | **por nome de cabeçalho** (NOME, LOTAÇÃO ATUAL, CH CONTRATADA, CH EXECUTADA, LOTAÇÃO 1–3) — padrão a seguir |
| USOST Afastamentos | — | **Lê direto** a planilha da USOST (ID em `USOST_AFASTAMENTOS_PLANILHA` ou constante), colunas A:K (Lotacao, Nome, CargoEfetivo, Sexo, Idade, Ingresso, Afastamento, Inicio, Fim, Dias, CID1), desde 2025 | Anonimizado no servidor (nome → código, CID → capítulo só p/ autorizados). Regras do painel original da USOST mantidas (dias até hoje, registro pela data de início). Ficha: `docs/ferramentas/afastamentos.md` |

IDs de pastas/planilha hoje são constantes no topo de `HUB_Servidor.gs` (a UAP já usa Propriedades do Script) (meta: Script Properties — item S5).

## Interface
- **Navegação (decisão do usuário, 12/10/2026):** topo = áreas **DIVGP · UAP · UDP · USOST** (Divisão de Gestão de Pessoas; Unidade de Administração de Pessoal; Unidade de Desenvolvimento de Pessoal; Unidade de Saúde Ocupacional e Segurança do Trabalhador). Submenus (relatórios) na **barra lateral esquerda**, dados à direita. Hoje: DIVGP = Quadro Geral, Registros Manuais, Auditoria de Alocação · USOST = Afastamentos · UDP vazia · UAP = Banco de Horas a Expirar (implementado) · **UAP planejada (12/10/2026), pastas no Drive (`configurarPastasUAP` em `UAP_Pastas_Servidor.gs`, IDs em Propriedades do Script `PASTA_UAP_<CHAVE>`) e em `UAP/`, ainda sem relatório:** 1 Banco de Horas a Expirar (positivo e negativo — objetivo: avisar chefias com antecedência para compensar e não impactar o orçamento) · 2 Horas Extras · 3 Férias a Vencer · 4 Redução de Carga Horária · 5 PCD (dado de saúde — LGPD) · 6 Faltas Injustificadas · 7 Sem Registro no Ponto Eletrônico · 8 Sobreaviso · 9 Pontos Homologados. Cada `.xlsx` novo vem com a indicação da área.
- Regra alvo: todo relatório tem 3 abas (Painel · Dados · Plano de Ação) — ver skill `modulo-ui-3-submenus`.
- **Padrão de tela (decisão do usuário, 10/10/2026 — essencial e autoexplicável):** até **4 números** (cada um com uma frase do que significa) · até **3 gráficos**, título = **pergunta** ("Onde saíram?") + uma linha de "como ler" · **Dados = listas prontas para consulta** (busca, Copiar), sem tabelas para montar — blocos separados por assunto quando fizer sentido (ex.: Ativos do Quadro Geral: Indicadores por lotação · Chefias · Especialidades · Cargos por lotação, a pedido do usuário) · **Plano de Ação** = só o que pede providência, com "O que fazer". Use as peças de `PainelBase`. Na dúvida, menos: nada de mapas de calor, pirâmides ou vários cortes do mesmo número.
- **Hoje:** Quadro Geral = **Ativos | Desligados × Painel · Dados · Plano de Ação** (modelo a seguir); Registros = **Painel · Dados · Plano de Ação** (ações salvas na planilha); Auditoria = 1; USOST Afastamentos = **Painel · Dados · Plano de Ação**. Módulos existentes migram um por vez; **módulo novo já nasce com 3**.
- Não reescreva módulos que não foram pedidos. Mudança mínima, mantendo o estilo da classe existente.
- Identidade (ref.: marca HUBRASIL): azul `#164b9b`, verde `#34a549`, acentos vermelho/laranja/amarelo; fontes Montserrat (títulos) + Inter (corpo), fundo `#f8f9fa`, cards `shadow-sm rounded-3`. Tudo centralizado em `CSS.html`: use `var(--hub-azul)` etc. no HTML e `corHub('--hub-azul', alfa)` no Chart.js; não espalhe hex novos (exceto e-mail, que exige hex).
- Bootstrap Icons 1.11.3 já carregado no Index (`bi-*` liberado).
- Gráficos: paleta categórica `--hub-cat-1..5` + `--hub-cat-outros` (validada p/ daltonismo; cor fixa por entidade, ex. `QG_COR` em `JS_QuadroGeral.html`). Vermelho/amarelo só para alerta. Grupos < 3 pessoas → "<3".

## LGPD e segurança
- **Adiada por decisão do usuário** — plano completo em `LGPD.md`. Obrigatória antes de abrir o acesso além do dono. Mesmo adiada, não piore: não envie ao front dado pessoal novo.
- Dado pessoal/sensível (nome, matrícula, telefone, sexo, PCD, afastamento/CID) só sai do servidor após checagem de autorização e, quando couber, mascaramento (skill `lgpd-mascaramento`).
- **Login e porteiro (out/2026, `HUB_Acesso_Servidor.gs`):** o front chama `google.script.run.x()` normalmente, mas `HUB_Acesso_Tela` desvia tudo para `rpc('x', args, sessao)`. **Toda função de dados termina em `_`** e precisa de uma linha em `ROTAS_` (área + se é escrita). Função nova sem rota = inacessível. Públicas só: `doGet`, `include`, `rpc`, `pedirLinkAcesso`, `entrarComChave`, `sairDoHub` e as de editor (`soEditor_()`).
- No front, escape todo texto vindo da planilha antes de `innerHTML` (helper `esc()` em `HUB_Navegacao.html`; já usado no Quadro Geral, falta nos demais módulos — S4).
- Nunca leia, cole ou commite dados reais; testes só com `fixtures/` sintéticos.

## Convenções
- GAS V8, sem jQuery. Leitura/escrita em lote (`getValues`/`setValues`). Limite de 6 min por execução.
- Prefira ler colunas por **nome de cabeçalho** (como no Lotacionograma), não por índice.
- Ingestão: validar → escrever → renomear; `LockService`; `try/finally` para apagar `TEMP_` (skill `drive-drop-sync`).
- **O Google Planilhas converte valores ao gravar:** texto `2026-11` vira data, `000123` vira 123. Antes de `setValues`, marque como texto as colunas de mês/matrícula (`formatarColunasTexto_` em `HUB_Servidor.gs`) e, ao ler um mês, use `mesTexto_()`. Testes locais: o simulador `mock_gas.js` imita essa conversão (`comoSheets`).
- Fixe versões de CDN (hoje: Bootstrap 5.3.0, Bootstrap Icons 1.11.3, Chart.js 4.4.1).

## Como trabalhar
0. **Notificações (decisão do usuário, 19/10/2026):** ao criar ou revisar qualquer aba com ação (Plano de Ação, aviso, minuta), **pergunte antes**: quem notificar, quando (antecedência / semana do mês), prioridade e se dá para agrupar. Cota de ~100 e-mails/dia (conta @gmail, sem conta institucional): todo envio passa pela fila escalonada (`PLANO_2_SEMANAS.md`, seção 7).
1. Para mudanças grandes, proponha o plano em poucas linhas e espere OK.
2. Ao corrigir item da auditoria, cite o ID e marque como resolvido em `AUDITORIA.md`.
3. Depois de mexer no front, descreva como testar no navegador; não rode `clasp push` sem pedir.
4. Antes de publicar mudança visual, mostre prévia local (Index com `include` expandido e `google.script.run` simulado, servido em 127.0.0.1) no painel do navegador.
