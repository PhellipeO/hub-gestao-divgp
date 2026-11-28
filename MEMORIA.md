# MEMÓRIA DO PROJETO — leia primeiro, atualize sempre

Memória **incremental** para qualquer agente continuar o trabalho. Regras:
1. **Leia este arquivo inteiro antes de começar.** Depois: `CLAUDE.md` (regras), `ARQUITETURA.md` (onde está cada coisa), `PLANO.md` (o que falta), `AUDITORIA.md` (riscos).
2. **Ao terminar cada entrega**, acrescente uma linha no topo do *Diário* (data · o que mudou · onde) e atualize *Estado atual* e *Pendências*. Não apague histórico.
3. Decisões do usuário vão em *Decisões* (com data). Se uma decisão mudar, risque a antiga (`~~texto~~`) e escreva a nova.

---

## Contexto em 5 linhas
- **HUB de Gestão DIVGP** (HU-UnB/EBSERH): web app Google Apps Script que transforma planilhas de Gestão de Pessoas em painéis.
- Projeto Apps Script: `ID_DO_SCRIPT` (https://script.google.com/home/projects/ID_DO_SCRIPT/edit). Código local em `src/`, enviado com `clasp push` (**sempre pedir confirmação**).
- Planilha Mestre (dados importados): ID `ID_DA_PLANILHA_MESTRE` (o nome pode mudar; o app usa o ID).
- Usuário: gestor da DIVGP, não programador; fala em português; prefere respostas diretas, prévia antes de publicar, sem git.
- Áreas no app: **DIVGP · UAP · UDP · USOST · Comunicações**.

## Estado atual (13/10/2026)
| Área | Relatório | Situação | Fonte |
|---|---|---|---|
| DIVGP | Quadro Geral | ✅ padrão novo (Ativos/Desligados) | CNES .xlsx → pasta [01] → Sincronizar |
| DIVGP | Registros Manuais | ✅ padrão novo + reincidentes + ações salvas | CSV mensal → pasta [02] |
| DIVGP | Auditoria de Alocação | ⚠️ formato antigo | Lotacionograma → pasta [03] |
| UAP | Banco de Horas a Expirar | ✅ painel + e-mail às chefias + minuta SEI | .xls/.xlsx mensal (`bh-expirar-MM-AAAA`) → UAP/1 |
| UAP | 8 outros (Horas Extras…) | ⏳ pastas criadas, sem relatório | — |
| USOST | Afastamentos | ✅ "Afastamentos Geral": números conferidos 13/10; aba `Afastamentos-Geral` na Mestre | lê direto a planilha da USOST `ID_DA_PLANILHA_USOST` |
| UDP | — | ⏳ lista a definir | — |
| Comunicações | Central (modelos editáveis, envios, chefias, remetente) | ✅ | abas `Modelos`, `Chefias`, `_LogNotificacoes` |

Último push: 13/10/2026 07:48 (19 arquivos).

## Decisões do usuário
- 19/10 · Plano 2 semanas: D1 login por código no e-mail · D2 **sem conta institucional** (cota ~100/dia permanente → fila escalonada) · D3 perfis ADMIN/AREA/CHEFIA/LEITOR · D4 chefe da divisão = 1º nível Divisão acima; organograma muito bem estruturado · D5 e-mail só de ativos, só servidor · D6 aba `Usuarios` na Mestre (usuário toca o projeto sozinho).
- 19/10 · **Sempre perguntar quando/quem notificar** ao criar ou revisar aba com ação.
- 10/10 · Sem git; backup original em `~/Documents/WorkSpace/hub-backup`.
- 10/10 · Identidade visual HUBRASIL (azul `#164b9b`, verde `#34a549`), Montserrat + Inter.
- 10/10 · Padrão de tela: 4 números · 3 gráficos-pergunta · Dados (listas prontas) · Plano de Ação. Essencial e autoexplicável.
- 14/10 · **Usuário compartilhou o app com algumas pessoas**: acesso `ANYONE` (`src/appsscript.json`), executa como dono → quem tem o link vê tudo. Controle de acesso (LGPD.md) virou prioridade.
- 10/10 · LGPD adiada (plano em `LGPD.md`); obrigatória antes de abrir o app para outras pessoas. App hoje: só o dono acessa.
- 12/10 · Navegação: áreas no topo, relatórios na barra lateral esquerda.
- 12/10 · Nomes de arquivo `ÁREA_Relatorio_Servidor.gs` / `_Tela.html`.
- 12/10 · Banco de horas: positivo+negativo juntos; aviso só |saldo| ≥ 4h; 45 dias antes do vencimento; e-mail a todas as chefias da lotação (CNES, coluna BI).
- 12/10 · Plano: ~30 relatórios; base reaproveitável (modelos A prazo+aviso, B ocorrência mensal, C retrato). Ordem UAP: Horas Extras → Férias a Vencer → Faltas → Sem Registro → Sobreaviso → Pontos Homologados → Redução de Carga → PCD.
- 12/10 · Textos de e-mail/SEI sempre editáveis na Central. Ainda **não existe e-mail comum** das unidades.
- 13/10 · USOST Afastamentos Geral: cópia anonimizada na aba `Afastamentos-Geral` da Mestre, com capítulo do CID (usuário: "entra na aba").
- 13/10 · USOST Afastamentos: Painel com **todos** os 6 números e 8 gráficos do original (exceção ao limite 4+3).
- 13/10 · USOST Afastamentos lê **direto** a planilha da USOST (parâmetros do "Painel de Absenteísmo" antigo); substitui o módulo antigo. Nomes nunca saem; CID só por capítulo e só autorizados.

## Pendências (próximo agente começa aqui)
- [x] 13/10 · Números de Afastamentos Geral conferidos com o painel antigo (bateram); aba antiga `Afastamentos` apagada pelo usuário. Falta só apagar a pasta [04] no Drive.
- [x] E0 Migração para conta-dona@exemplo.com (concluída).
- [ ] Usuário: lista dos relatórios da USOST (~7), UDP e novos da DIVGP.
- [ ] Próximo relatório: **UAP › Horas Extras** (extrair "motor B" de ocorrência mensal). Aguardando arquivo em `UAP/2 Horas Extras/`.
- [ ] E-mail ao servidor afastado pelo INSS (falta definir fonte do e-mail do servidor).
- [ ] Migrar Auditoria de Alocação para o padrão novo.
- [ ] **URGENTE** LGPD/acesso: app já compartilhado (ANYONE). Implementar lista de quem acessa e perfis por área (`LGPD.md`).

## Como trabalhar (resumo operacional)
- Dados reais ficam em `DIVGP/ UAP/ UDP/ USOST/` (fora do `src/`): **só pelo perfilador** `python3 -I scripts/perfilar.py <arquivo>` — nunca ler valores.
- Testar com dados sintéticos (`fixtures/`) e prévia local antes de publicar. O Google Planilhas converte `2026-11`→data e `000123`→123: usar `formatarColunasTexto_` / `mesTexto_`.
- Antes de `clasp push`: baixar o remoto (`clasp pull` em pasta temporária) e conferir que ninguém editou pelo editor web.
- Relatório novo: roteiro em `ARQUITETURA.md`; ficha em `docs/ferramentas/`.

## Diário (mais recente primeiro)
- **09/11/2026 — Legislação e Normas oculta da navbar** (pedido do usuário; publicado @123). `oculto: true` na área `Normas` de `HUB_AREAS` (filtrado em `areasVisiveis`); código, rotas e leitura no Sincronizar mantidos. Para reativar: apagar `oculto: true`.
- **02/11/2026 — Lotacionograma: "Sem distribuição" com pessoa, unidade e OBSERVAÇÕES** (pedido do usuário; publicado @122). Observação = texto livre da planilha, vai à tela só para quem acessa a DIVGP (risco LGPD: pode conter motivo de afastamento). `PainelBase.acao` ganhou parâmetro `coluna` opcional.
- **02/11/2026 — Auditoria de Alocação (Lotacionograma) refeita (publicado @121).** Perfil do arquivo real (`DIVGP/5 Lotacionograma/`): CH CONTRATADA (H) e CH EXECUTADA (O) são horas/semana; O = CH1+CH2+CH3 (horas distribuídas nos setores); 330 com O vazia; LOTAÇÃO ATUAL (unidade) ≠ nomes de LOTAÇÃO 1–3 (setor). Os gaps enormes vinham de O vazia lida como 0h e do card "fora do eixo" (comparava unidade com setor; removido). Agora: situação por pessoa (OK · Sem distribuição · Horas faltando · Horas a mais · CH inválida), 3 abas, `esc()` (S4). Plano de Ação = só lista para a DIVGP (decisão do usuário, sem e-mail).
- **29/10/2026 — Legislação e Normas + navbar nova (publicado @120).** `HUB_Normas_Servidor.gs` lê a página pública do gov.br (13 temas, paginação `?b_start=`, repetição se o site devolver "manutenção") e grava a aba `Normas-GP`; `HUB_Normas_Tela.html` busca por nome/assunto/tema (sem acento; não lê PDFs), mostra as 15 últimas modificações e o que é novo desde a 1ª leitura; "Atualizar agora" (no máx. a cada 30 min) e Sincronizar. Área `Normas` com `todos: true` em `ACESSO_AREAS_` (todo usuário logado). Navbar: áreas · Legislação e Normas · Guia interativo (Genially, nova aba) · **Administração** (menu suspenso com Organograma e Comunicações) para não crescer à direita; botão Guia da direita removido. Escopo UrlFetch autorizado pelo dono em 29/10 (rodando `sincronizarAfastamentosGeral` no editor; funções com `_` não aparecem na lista) — funcionando.
- 29/10 · Botão **Guia** no topo (e link na tela de entrada) para o guia interativo Genially https://view.genially.com/6904a15096ea1e779a572269 (abre em nova aba). Aguardando push. Obs.: o montador da prévia local estava no scratchpad de uma sessão antiga e foi apagado; recriar quando precisar de prévia.
- 29/10 · Plano: UDP fica "em construção" (sem ideias ainda). Ditado das pastas concluído: DIVGP, UAP, USOST em `docs/relatorios-planejados.md`.
- 29/10 · Plano USOST: Afastamentos Geral (ok) · Licença Maternidade (avisar prazo final) · Gestantes (lotação salubre; sem relatório ainda) · Lactantes (redução por aleitamento) · INSS (avisar colaborador: curto = e-mail logo; longo = 30 e 15 dias antes, retornar à USOST). Pasta 8 Sobreaviso sem uso.
- 29/10 · Plano: **Sobreaviso será tratado dentro de Horas Extras** (mesma tela).
- 29/10 · Usuário renomeou pastas da UAP no Drive: 5 = Redução de CH PCD · 6 = Faltas Injustificadas · 7 = Pontos não homologados (era Sem Registro no Ponto). IDs das pastas não mudam (Propriedades `PASTA_UAP_<CHAVE>`). Ficha nova no plano; mensagem cortada — perguntar o resto.
- 29/10 · Plano das pastas: + UAP Horas Extras, Férias a Vencer (6 meses, sobreposição por unidade), Redução de Carga Horária (aviso ao colaborador, contratada × executada, restrição laboral), PCD (mesma lógica), Faltas Injustificadas (possível abandono). Arquivos/colunas "avaliados no futuro". Em `docs/relatorios-planejados.md`.
- 29/10 · Usuário começou a ditar o plano das pastas → `docs/relatorios-planejados.md` (uma ficha por pasta, com o que falta definir). Já: Registros Manuais (ideia: ligar ao absenteísmo — cruza arquivos), Voluntários (prazo de vencimento + e-mail de reafirmação meses antes), Banco de Horas (aviso com "alguns meses" de antecedência vs. 45 dias hoje). Nada implementado.
- 24/10 · Meta AOC: bloco único **"E se atuarmos?"** com três frases no texto pedido pelo usuário — "Se os reincidentes melhorarem, / Se atuarmos nas 10 principais unidades, / Se atuarmos nos reincidentes e nas 10 principais unidades, — nosso índice passa a ser X%", cada uma com % do caminho até a meta. Novo cenário `reinc_onde10`. Publicado. Backup: scratchpad da sessão `src_antes_aoc5`.
- 24/10 · Meta AOC: novo bloco **"E se atuarmos nas 10 unidades que mais pesam?"** (cenário `onde10` = 10 primeiras de "Onde atuar primeiro", por ajustes acima de 5%), lado a lado com o dos reincidentes; "Onde atuar primeiro" em linha inteira. Publicado. Backup: scratchpad `src_antes_aoc4`.
- 24/10 · Meta AOC **movida para dentro de Registros Manuais** (aba "Meta AOC" entre Dados e Plano Auto; usa os filtros de mês/unidade dos Registros via `ModuloMetaAoc.carregarEm`); item de menu separado removido. "Distância da meta" em % (sem p.p.). Publicado.
- 24/10 · Meta AOC: "E se atuarmos?" estava confuso → virou **"E se resolvermos os reincidentes?"**: três caixas Hoje → Se os reincidentes melhorarem → Meta, uma frase e uma barra "resolve X% do caminho / Y% depende das demais pessoas". Outros cenários removidos da tela (continuam no servidor). Publicado. Backup: scratchpad `src_antes_aoc3`.
- 24/10 · **Nova tela DIVGP › Meta AOC** (usuário achou o card confuso): `src/DIVGP_MetaAoc_Tela.html` + `getMetaAoc_` (Registros servidor), rota com escopo. 4 números (hoje, distância em p.p., ajustes a menos, previsão pelo ritmo — reta dos últimos 6 meses), gráfico mês a mês com linha da meta 5%, cenários "E se atuarmos?" (reincidentes; Top 10 unidades; ambos; todos — cada um com queda em p.p. e % do caminho), "Onde atuar primeiro?" (ajustes acima de 5% por unidade). Card antigo removido do painel dos Registros (fica um atalho). Publicado. Backup: scratchpad `src_antes_aoc2`.
- 24/10 · Registros Manuais › Painel: card **Meta do AOC (5%)** — régua com hoje, previsto se os reincidentes do mês chegarem a 5% das próprias marcações, e a meta; "faltam N pontos percentuais". Base = só quem está no arquivo do ponto (quem teve ≥1 ajuste; usuário disse que não há fórmula especial). Constante `REG_META_AOC_`. Publicado. Backup: scratchpad `src_antes_aoc`.
- 24/10 · **Guia de uso** atualizado (Claude Docs, privado): https://claude.ai/artifact/MtZ2jZmAfBQzNt4zfRtJjQ — abas Comece aqui · Quadro Geral e Quantitativo por Vínculo · Registros Manuais · Banco de Horas · Afastamentos Geral · Organograma e acessos (admin). Atualizar junto com o mapa a cada mudança. Pedido novo em análise: meta AOC de 5% de ajuste manual + simulação de reduzir reincidentes a 5%.
- 24/10 · **Mapa do sistema** criado: `docs/mapa-do-sistema.html`, publicado como página privada https://claude.ai/artifact/BxxDRqqSzrEg7czPD7QtbL (fontes → abas → telas, cadastros, quem vê, dependências com risco, o que não existe, regra para novos relatórios). Atualizar a cada relatório novo (regra 2 do próprio mapa).
- 24/10 · Voluntários publicado. Quadro Geral › Desligados › Painel: gráfico **"Como evoluiu o turnover?" ano a ano** (últimos 10 anos; taxa = saídas do ano ÷ quadro médio do ano; barras = desligamentos, linha = %; independe do filtro de semestres; ano atual parcial) e "Onde saíram?" em linha inteira com nomes completos (`barras` aceita `maxRotulo`). Publicado.
- 24/10 · PCD publicado. Novo item **DIVGP › Voluntários** "em construção" (sem servidor; só admins/total veem — não tem escopo). Usuário vai criar a pasta Voluntários no Drive (ID a registrar quando o relatório for feito). Publicado.
- 24/10 · PCD: **cota legal removida** (usuário: não se aplica). Card mostra o **total de PCD (todos os vínculos, 65)** + "N são CLT = x% dos CLTs" + outros vínculos (<3 protegido). Os 64 vistos antes eram só os CLT (1 PCD de outro vínculo). Publicado.
- 24/10 · Card PCD do Quadro Geral passa a ser **sobre os CLTs (efetivos + temporários)** com a **cota legal** (Lei 8.213/91 art. 93: 2–5% conforme nº de empregados; >1.000 = 5%) e "faltam N"; cota só aparece sem filtros. Total do CNES informado pelo usuário: 65 PCD. Publicado. Backup: scratchpad `src_antes_pcd`.
- 24/10 · Usuário conferiu: números de sexo/PCD batem. Quantitativo por Vínculo: **FUB = RJU do CNES − MS − SES** (servidores do MS e da SES constam como RJU no CNES; valores digitados na tela); total não dobra mais. Publicado.
- 24/10 · Quadro Geral › Ativos › Painel: nova linha "diversidade" — Mulheres × Homens, Chefias por sexo (barras com % e quantidade) e PCD (só o total, <3 suprimido). Servidor: `painelAtivos_` conta `sexo`, `chefiasSexo`, `pcd`. Publicado. Backup: scratchpad `src_antes_diversidade`.
- 24/10 · **Pausa de novas funções (pedido do usuário: sistema crescendo demais; evitar relações entre arquivos).** Arquivo do ponto adiado. Ajuste: card "Vínculo" do Quadro Geral com barrinhas por vínculo (CLT, RJU, Temporário, Outros). Publicado.
- 23/10 · D71: arquivo do ponto **complementa** o Afastamentos Geral; E3 (notificações automáticas) com prazos a avaliar depois.
- 22/10 · **Fator de Bradford** (D70) no Afastamentos Geral › Dados: distribuição por faixa, lotações e cargos por faixa (sem nomes, <3 suprimido), janela de 12 meses própria. Calculado na tela a partir dos registros anonimizados. Publicado. Backup: scratchpad `src_antes_bradford`.
- 21/10 · Nova planilha do ponto `afastamentos-todos-cod.xlsx` (17.777 linhas, 57 códigos, competência jan–out/2026) perfilada → ficha `docs/ferramentas/afastamentos-ponto.md`. Serve USOST (saúde) e também UAP (faltas, sobreaviso, jornada extra) e UDP (capacitação). Lotação truncada em 40 caracteres; 570 cancelados. Aguardando respostas (substitui/complementa a planilha da USOST? escopo? como chega?).
- 21/10 · **E2.3 Filtro por unidade (publicado):** `escopoDoUsuario_` (organograma: área = nó + descendentes; unidade = só o nó → lotações do CNES), guardado na sessão; `ESCOPO_` + `dentroDoEscopo_` filtram as leituras (Quadro Geral, Registros, Banco de Horas, Afastamentos). Rotas `escopo: true` liberam leitura para chefes restritos; menu mostra só esses 4 relatórios; Plano Auto/Auditoria escondidos para restritos. Testado com chefe de Divisão (vê setor + 6 unidades), de Unidade (só a UTI) e gerente (tudo). **Corrigido bug:** rota `getAcoesRegistros` não repassava o mês (auditoria dos Registros não recarregava o salvo desde o login). Lotações do ponto batem com o CNES (55/56). Risco: nomes de lotação da planilha da USOST podem não bater. Backup: scratchpad `src_antes_escopo`.
- 21/10 · Quadro Geral › Ativos: contratos temporários vencendo, lotações sem chefia e >40 por chefia **movidos para a aba Dados** (bloco "Acompanhamento"); Plano de Ação de Ativos só aponta para lá. Publicado.
- 21/10 · Banco de Horas com **Plano Auto + Plano de Auditoria** (D69); auditoria genérica `lerAuditoria_`/`salvarAuditoria_` em `HUB_Servidor.gs` (aba por relatório; BH = `Acoes-BancoHoras`, grava quem alterou). Publicado. Backup: scratchpad `src_antes_bh`.
- 21/10 · Registros Manuais: Plano de Ação separado em **Plano Auto** (avisos) e **Plano de Auditoria** (reunião/SEI/obs/feito, com a data do aviso só para leitura) — D69. Publicado.
- 21/10 · **Publicado:** Registros Manuais › Plano de Ação = **uma tabela só** por unidade (prioridade · aviso à chefia com data automática, prévia, minuta SEI, Enviar · reunião · SEI · observações · Feito) + resumo "X avisadas · Y com SEI · Z concluídas"; Quadro Geral › Plano de Ação: "Lotações sem chefia" separada de "mais de 40 pessoas por chefia". Copiar para Word converte células com botões em texto (`data-texto`).
- 21/10 · **Registros Manuais › Avisos às chefias (não publicado):** card no Plano de Ação (prioridade reincidentes → Top 10 → demais, prévia, Enviar/Reenviar, Enviar pendentes parando na cota, minuta SEI p/ reincidentes); e-mail com curva 6 meses (barras em HTML, compatível com Outlook), cargos e reincidentes; modelos `REG_*`; destinatários via `destinatariosUnidade_` (organograma + lista; divisão só se grave). Envio no **dia 20**. Calendário de envios em `PLANO_2_SEMANAS.md` §7. Proposta D67 (resumo único de frequência). Backup: scratchpad `src_antes_regaviso`.
- 21/10 · **Lista única de usuários (D58–D60), não publicado:** aba `Usuarios` ganhou coluna **Papel** (titular/interino/equipe/outro; migração automática do cabeçalho); o **chefe do organograma vem da lista** (interino > titular; CNES só sugere); edição rápida de papel/ativo na linha; "Colar várias" (e-mail⇥nome⇥unidade⇥papel); **Pedidos de acesso** (aba `PedidosAcesso`, Liberar/Recusar, sem gastar e-mail). Caixa da unidade não dá acesso. Prévia OK. **Publicado** (/exec atualizado). Backup: scratchpad `src_antes_lista`.
- 21/10 · Login validado em produção: `criarPrimeiroAdmin` rodado (divgpcontroles = admin GERAL), e-mail do link chegou e o link funcionou. Falta: usuário cadastrar o próprio @ebserh e os colegas.
- 21/10 07:53 · **Login + Organograma publicados** (push 23 arquivos; `/exec` versão 100). Próximo: usuário roda `criarPrimeiroAdmin` no editor, entra pela conta comum e cadastra os colegas. Depois: E2.3 (filtro por unidade nos relatórios) e E3 (notificações).
- 20/10 · **E2 Login construído (não publicado):** `src/HUB_Acesso_*`. Link pessoal (aba `Usuarios`), sessão 1 h/8 h (CacheService + sessionStorage), botão Sair, porteiro único `rpc` + `ROTAS_` (todas as funções de dados agora terminam em `_`), menu por perfil, tela Organograma › Usuários e acessos, modelo `ACESSO_LINK` na Central, log `_LogAcesso`. Nível "área"/"unidade" ainda não vê relatórios (falta filtro por unidade em cada relatório — E2.3). Backup antes da mudança: scratchpad `src_antes_login`. Prévia OK com 3 perfis fictícios.
- 20/10 · Organograma redesenhado a pedido (achou truncado): Superintendência no topo, faixa "Ligados direto à Superintendência", Gerências lado a lado em colunas com divisões/unidades; seletor de nível e 👁 sempre à direita. Pendente: unificar Comunicações › Chefias com o organograma.
- 20/10 · **E1 Organograma em construção (não publicado):** área "Organograma" no topo (Organograma visual com nível de acesso por nó + "ver alcance" · Estrutura e chefias · Pendências). `src/HUB_Organograma_*`, abas `Estrutura` e `_LogEstrutura`. 76/86 lotações do CNES casam com o "Quem é Quem"; 10 sem lugar (regionais EBSERH + "Hospital Universitário"). Prévia local OK. **Publicar só junto com o login (E2)**, porque a edição ficaria aberta.
- Implantações antigas apagadas (96). Restam só: `/dev` (@HEAD) e o `/exec` em uso AKfycbz07QNT… (versão 99, conta comum). Nova versão do app = `clasp update-deployment AKfycbz07QNT…` (mantém o link).
- **E0 Migração concluída**: planilha da USOST também acessível pela conta comum (Afastamentos Geral importou). teste.html removido. **Atenção clasp 3:** `clasp push` diz "already up to date" e NÃO apaga arquivo que só existe no Google, mesmo com `--force`; para remover, é preciso uma mudança real em algum arquivo (confirmar com `clasp pull` em pasta temporária).
- Migração confirmada: conta comum autorizou o projeto; app abre normal; usuário removeu o usuario do projeto; `clasp push` pela divgpcontroles testado (teste.html criado e apagado). Pendente: planilha da USOST, limpeza das implantações antigas.
- Migração: implantação em uso (`/exec` AKfycbz07QNT…) **reimplantada pela conta comum** (versão 99) — link mantido. Projeto tem ~98 implantações antigas (limite 20 ativas): limpeza pendente, só com aprovação.
- Migração (E0): arquivos transferidos pasta a pasta para **conta-dona@exemplo.com** (conta comum). `clasp` logado nela e enxergando o projeto (código idêntico ao `src/`). Falta: autorizar e **nova implantação feita pela conta comum** (as antigas são da pessoal), planilha da USOST, testes.
- 19/10 · P15 fechada (D55): link pessoal pedido pela pessoa, vai para a caixa dela, 6 meses reutilizável; sessão expira com 1 h sem uso (PCs compartilhados); perdeu o link → pede de novo (1/7 dias, teto 10/dia) ou fala com a DIVGP ("Copiar link").
- 19/10 · Rodada 4 fechada (D48–D54): CNES mensal; substitutos depois; **migração até qui 23/10 · organograma + login 25–26/10 · notificações semana de 27/10**. Histórias em `docs/HISTORIAS.md` (E0–E3). P15 (login) aberta. Aguardando "pode começar".
- 19/10 · Rodada 3 (Notificações): D38–D47 (manual + automático 8h úteis; destinatários configuráveis por relatório; chefe da divisão só graves; escalonar antes; sem lembretes por ora). Alerta P15: login "link + e-mail da lista" é fraco.
- 19/10 · Rodada 2 (Pessoas e acessos): D26–D37 (UAP/UDP/USOST veem tudo; organograma vira filtro; sem senha nem código → P13; nomes só da própria área; admins = usuário + chefes UAP/UDP/USOST; log 6 meses).
- 19/10 · Rodada 1 (Organograma) respondida: D16–D25 (86 lotações do CNES como base; CNES origem mas chefe/e-mail editáveis; acesso por nível: total = Sup+Gerências+DIVGP, Divisão vê abaixo, Setor/Unidade o seu; avisos para unidade + chefe). Pendências P9–P12.
- 19/10 · **Correção:** a conta comum é um **Gmail** (dona de tudo e remetente); os destinatários usam @ebserh/@hubrasil (Outlook). Fluxo Gmail → Outlook (D15 revisa D10). Sem risco de SPF/DMARC.
- 19/10 · Migração: conta comum é **Outlook** (@ebserh/@hubrasil), dona de tudo e remetente, colegas com a senha; migrar 24–26/10. Precisa virar conta Google; **testar entrega antes** (risco SPF/DMARC; plano B = Gmail dedicado + responder-para). Roteiro: `docs/MIGRACAO.md`.
- 19/10 · Usuário criou **e-mail comum** para as chefias; tudo hoje está na conta pessoal → migração registrada no BACKLOG (D9, P3–P6, inventário).
- 19/10 · **Fase de planejamento** (skill product-discovery-backlog): estrutura/acesso/notificações em rodadas → `docs/BACKLOG.md` (D1–D8, P1–P2). **Não codar esses temas até o usuário dizer "pode começar".**
- 19/10 · Estrutura do hospital lida do PDF público "Quem é Quem" (OCR do Mac): 77 unidades, 4 níveis, e-mail de cada unidade → `DIVGP/0 Estrutura/estrutura_inicial.csv`. Pergunta aberta: login sem token por causa da cota.
- 19/10 · Plano de 2 semanas (20–31/10): organograma editável (aba `Estrutura`), login por código no e-mail + perfis (ADMIN/AREA/CHEFIA/LEITOR), notificações em 3 níveis. Aguardando decisões D1–D6. · `PLANO_2_SEMANAS.md`
- 15/10 · Cargo/especialidade: filtro de vínculo (Todos · CLT Ebserh = efetivos · RJU = FUB + cedidos RJU), ordem Maior quantidade | A–Z, etiqueta RJU. Publicado. CLT Ebserh = efetivos + temporários (usuário, 15/10).
- 15/10 · Quantitativo por Vínculo: quadro ao lado "por cargo/especialidade" (coluna H do CNES = CargoDetalhe), Ativos | Desligados, busca e Copiar. Publicado. Pendente: período dos desligados? juntar "(RJU)"? · `getQuadroPorEspecialidade`
- 14/10 · Tabela de vínculos movida para menu próprio **DIVGP › Quantitativo por Vínculo** (usuário não achou dentro do Quadro Geral). Publicado. · `HUB_Navegacao`, `Index`, `DIVGP_QuadroGeral_Tela` (`carregarVinculos`)
- 14/10 · Quadro Geral › Ativos › Dados: bloco "Quantitativo por tipo de vínculo" no formato do Quadro 8 (relatório institucional). FUB = RJU sem função; MS e SES digitados na tela (Propriedades `QG_QTD_MS`/`QG_QTD_SES`); vínculo novo aparece como "fora do modelo" (hoje: "Cedido - CLT", <3). Publicado. Pendente: usuário dizer onde entra "Cedido - CLT". · `src/DIVGP_QuadroGeral_*`
- 13/10 · Usuário conferiu: números de Afastamentos Geral batem com o painel antigo; aba antiga `Afastamentos` apagada.
- 13/10 · Afastamentos Geral: grava cópia anonimizada (código S#, capítulo do CID — decisão do usuário) na aba `Afastamentos-Geral` da Mestre via Sincronizar/"Atualizar dados"; painel lê da aba (rápido). Publicado. · `src/USOST_Afastamentos_Servidor.gs`, `HUB_Servidor.gs`
- 13/10 · Menu USOST: "Afastamentos" renomeado para "Afastamentos Geral" (pedido do usuário). Publicado. · `src/HUB_Navegacao.html`
- 13/10 · Afastamentos: devolvidos ao Painel os 2 números e 5 gráficos do original (cargo, duração, idade×sexo, CID, frequência) + linha de registros na evolução. Publicado. · `src/USOST_Afastamentos_Tela.html`
- 13/10 · USOST › Afastamentos reescrito (lê planilha da USOST direto; anonimizado; Painel/Dados/Plano de Ação; INSS em curso). Publicado 07:48. · `src/USOST_Afastamentos_*`, `docs/ferramentas/afastamentos.md`
- 12/10 · Central de Comunicações v1 (modelos editáveis com prévia, envios, chefias, remetente/responder-para); Banco de Horas usa modelos + minuta SEI. · `src/HUB_Comunicacoes_*`
- 12/10 · Banco de Horas: ranking de unidades com colaboradores; filtro de saldo mais claro; reimportação automática do CNES para trazer e-mail das chefias.
- 12/10 · Correção: Google Planilhas convertia mês/matrícula (erro "Invalid time value"); leitura de .xlsx Strict e .xls "XML 2003".
- 12/10 · Reorganização de arquivos por área + `ARQUITETURA.md` + cabeçalhos padrão.
- 12/10 · UAP › Banco de Horas a Expirar (painel com histórico, e-mails às chefias); pastas da UAP no Drive (`configurarPastasUAP`).
- 12/10 · Navegação por áreas com barra lateral.
- 10–11/10 · Registros Manuais (3 abas, reincidentes, ações salvas); Quadro Geral (ingestão enxuta sem CPF, Ativos/Desligados, simplificado); identidade visual; correções da auditoria (B1–B5, I1, I3, I5, S3, S8).
