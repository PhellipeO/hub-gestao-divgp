# Ferramenta: Quadro Geral — People Analytics do HUB-UnB (DIVGP)

> **Atualização 10/10/2026 — versão essencial em produção.** A gestão pediu foco no essencial. A tela hoje segue o padrão: 4 números · 3 gráficos-pergunta · lista de pessoas · Plano de Ação.
> - **Ativos:** Ativos · Vínculo · Temporários a vencer · 55+ | Onde estão as pessoas? · Quem são? · O quadro cresce ou encolhe? | Dados como antes (a pedido): Indicadores por lotação · Chefias · Especialidades · Cargos por lotação | Temporários vencendo · Lotações sem chefia
> - **Desligados:** Desligados (vs. anterior) · Turnover · Lotação com mais saídas · Tempo médio de casa (+ % que saiu com < 1 ano) | Quando saíram? · Onde saíram? · Quais cargos? | Lista de desligados (aberta) | Rotatividade alta · Saída precoce
> - **Removido:** pirâmide etária, mapas de calor, turnover por categoria, tempo de casa na saída, motivos 12 meses, "Agrupar por", sucessão e qualidade do cadastro. As seções 3–4b abaixo são o desenho original, mantido como referência.

> Ficha de desenho. Base: perfil estrutural do export `CNES-10-2026.xlsx` (perfilador LGPD, só agregados).
> 💡 = sugestão a confirmar · ❓ = significado a confirmar com a DIVGP.

## 1. Diagnóstico do arquivo

| Item | Achado |
|---|---|
| Linhas | 4.401 vínculos (2.471 **ativos** + 1.930 **desligados** desde 1988) |
| Granularidade | 1 linha por **vínculo** (matrícula única). CPF tem 4.198 distintos → ~200 pessoas com mais de um vínculo (readmissão, troca de regime) |
| Colunas | 76, cabeçalho na **linha 1** |
| Problema estrutural | **26 colunas chamadas "Descricao"** e 11 "Codigo" → não dá para ler por nome; mapear por posição **validando o vizinho** (ex.: a coluna antes de "DataDesligamentoFormatada" é a lotação) |
| Colunas vazias | 4, 6, 42, 51, 64, 73, 74 (sempre vazias) |
| Dados pessoais no arquivo | CPF, RG, PIS, CTPS, endereço completo, nome da mãe/pai, telefones, e-mails, login de rede |

### Mapa de colunas úteis (posição 1 = primeira)
| Pos. | Cabeçalho | Conteúdo | Usado hoje? |
|---|---|---|---|
| 1 | Nome | nome | sim |
| 2 | Matricula | chave do vínculo | não |
| 3 | DataNascimentoFormatada | → **faixa etária** | não |
| 7 | Descricao | **cargo + jornada** (ex.: "TÉCNICO EM ENFERMAGEM - 36 H"), 60 valores | sim (como cargo) |
| 8 | Descricao | **cargo/especialidade** (ex.: "Médico - Pediatria"), 235 valores | sim (especialidade) |
| 9 | Descricao | órgão de exercício (99% HUB) | não |
| 10 | Descricao | **lotação** (86 unidades) | sim |
| 11 | DataDesligamentoFormatada | vazio = ativo | sim |
| 12 | Descricao | **função de chefia** (Chefe de Unidade/Setor/Divisão, Gerente) | sim |
| 14 | DataIngRegimeFormatada | → **tempo de casa / admissões por ano** | não |
| 17 | Descricao | **vínculo** (Efetivo CLT, RJU, Temporário, Cedido, Aprendiz, Comissionado) | sim |
| 19–20 | Celular / Telefone | contato | sim (chefias) |
| 58 | Descricao | tipo de deficiência (Física/Visual/Auditiva…) | não |
| 62 | Descricao | **motivo do desligamento** (Rescisão, Demissão, Aposentadoria…) | não |
| 65 | TipoVaga | código 1–5, significado desconhecido → **não usado no painel** | não |
| 66 | DataTerminoContratoTrabalho | **fim do contrato temporário** | não |
| 69 | Descricao | categoria funcional (inclui **"Erro Cadastral": 27**) | não |
| 72 | PortadorDeficiencia | 1 = sim, 2 = não | sim |
| 75 | SexoFormatado | sexo | sim |

### Problemas encontrados no código atual
1. ~~Pula uma pessoa~~ — **não é bug**: a linha 2 do relatório de origem vem sempre vazia. A ingestão nova ignora qualquer linha sem nome/matrícula.
2. **Ignora a maior parte da informação útil:** idade, tempo de casa, motivo de desligamento, fim de contrato temporário.
3. **Copia o arquivo inteiro para a Planilha Mestre**, inclusive CPF, endereço, nome da mãe etc. → minimização LGPD: gravar só as ~15 colunas usadas.
4. Leitura por índice fixo (I6), agravada pelos cabeçalhos repetidos.

## 2. Retrato do hospital (ativos, out/2026)

| Dimensão | Achado |
|---|---|
| Força de trabalho | **2.471** vínculos ativos em **86 lotações** |
| Vínculo | Efetivo CLT **1.899 (77%)** · RJU **454 (18%)** · Temporário **91 (4%)** · Cedidos 25 · Aprendiz 12 |
| Sexo | Feminino **1.796 (73%)** · Masculino 673 (27%) |
| Idade | <35: 373 (15%) · 35–44: **961 (39%)** · 45–54: 762 (31%) · 55–64: 314 (13%) · 65+: 59 (2%) → **373 com 55+** |
| Composição | Enfermagem ≈ 1.100 (≈45%: técnicos 604, enfermeiros 341, auxiliares RJU 159) · Medicina ≈ 536 (≈22%) |
| Maiores lotações | Saúde da Mulher 206 · Criança e Adolescente 156 · Bloco Cirúrgico 135 · Especialidades Clínicas 124 · UTI Adulto 119 |
| Chefias | ≈ 70 funções (47 chefes de unidade, 15 de setor, 4 de divisão, 3 gerentes) → **≈ 35 pessoas por chefia** |
| PCD | ≈ 41 declarados (**≈ 1,7%**) |
| Temporários | **80 contratos terminam em 2027**, 7 ainda em 2026 |
| Desligamentos/ano | 2021: 258 · 2022: 256 · 2023: 156 · 2024: 141 · 2025: 174 · 2026 (até out): 119 |
| Motivo (histórico) | Rescisão 1.284 · Demissão 112 · Aposentadoria 49 · Devolução ao órgão 28 · Falecimento 19 |
| Qualidade | 27 vínculos "Erro Cadastral" · 27 ativos sem cargo · 4 ativos sem lotação |

## 3. Matriz de KPIs

| KPI | Fórmula | O que revela | Alerta 💡 |
|---|---|---|---|
| **Força de trabalho ativa** | nº vínculos sem data de desligamento (e por vínculo) | Tamanho e dependência de RJU/temporários | — |
| **Turnover anual** | desligamentos no ano ÷ média de ativos × 100 | Retenção — conta **todos** os desligamentos (motivo só como detalhe descritivo) | > 8% ao ano |
| **Risco de aposentadoria** | ativos ≥ 55 anos ÷ ativos × 100, por cargo e lotação | Onde haverá perda de conhecimento e vaga a repor | lotação com > 25% |
| **Contratos temporários a vencer** | temporários com fim de contrato em ≤ 180 dias | Necessidade de prorrogação ou reposição | qualquer um em ≤ 90 dias |
| **Amplitude de controle** | ativos da lotação ÷ chefias da lotação | Unidades sobrecarregadas ou sem chefia cadastrada | > 40 ou 0 chefias |
| **Diversidade** | % mulheres; % PCD | Inclusão e equidade, inclusive nas chefias | PCD < 5% ❓ (referência legal a confirmar) |
| *(complementar)* Tempo médio de casa | média(hoje − ingresso no regime) | Maturidade das equipes | — |

## 4. Painel (wireframe)

### Aba Painel
**Topo — 4 KPI cards:** Ativos (com quebra por vínculo) · Turnover 12 meses · 55+ anos (%) · Temporários vencendo em 180 dias.

| # | Gráfico | Eixos / métrica | Por que | Decisão que apoia |
|---|---|---|---|---|
| 1 | **Barra empilhada** — composição por vínculo | X: lotação (top 15) · Y: ativos · cor: vínculo | Mostra quais unidades dependem de RJU/temporários | Onde concentrar concurso/reposição |
| 2 | **Pirâmide etária** (barra horizontal dupla) | Y: faixa etária · X: ativos · lados: F/M | Leitura clássica de envelhecimento | Plano de sucessão |
| 3 | **Linha** — admissões × desligamentos | X: ano (10 anos) · Y: nº | Série temporal: o quadro cresce ou encolhe? | Política de reposição |
| 4 | **Barra horizontal** — desligamentos por motivo (12 meses) | X: nº · Y: motivo como vem do sistema | Mostra a composição das saídas, sem interpretar o motivo | Investigar motivos que crescem |
| 5 | **Mapa de calor** — lotação × faixa etária | célula = % de 55+ | Mostra risco concentrado | Priorizar unidades para sucessão |
| 6 | **Rosca** — categoria profissional (Enfermagem, Medicina, Multiprofissional, Administrativo, Outros) | 5 fatias | Parte-todo com poucas categorias | Visão rápida para a diretoria |

Filtros globais: Lotação · Vínculo · Categoria profissional.
Regra: célula ou barra com **menos de 3 pessoas** aparece como "< 3".

### Aba Dados
Tabela por **lotação** (não por pessoa): ativos, % mulheres, idade média, % 55+, nº temporários, chefias, amplitude. Busca + filtros + copiar.
Detalhe por pessoa só em listas operacionais (chefias, temporários a vencer), já existentes hoje.

### Aba Plano de Ação
| Gatilho | Ação | Para quem | Modelo |
|---|---|---|---|
| Temporário com contrato terminando em ≤ 180 / 90 dias | Avisar a chefia da lotação; abrir SEI de prorrogação ou reposição | Chefia + DIVGP | *Contrato temporário a vencer* · *Minuta SEI — prorrogação/reposição* |
| Lotação com > 25% de 55+ | Registrar plano de sucessão | Chefia da unidade | *Plano de sucessão* |
| Lotação sem chefia cadastrada ou amplitude > 40 | Verificar estrutura | Gerência | *Regularização de chefia* |
| Cadastro inconsistente (Erro Cadastral, sem cargo, sem lotação) | Corrigir no sistema de origem | UAP / cadastro | *Correção cadastral* (lista só matrícula) |

Status salvo na aba `PlanoAcao` (mesmo motor do Registros Manuais).

## 4b. Visão Desligados

O Quadro Geral ganha um seletor no topo: **[ Ativos | Desligados ]**. Cada visão tem as mesmas 3 abas (Painel · Dados · Plano de Ação). O arquivo traz o histórico completo (1.930 desligados desde 1988), então dá para reconstruir o **quadro em qualquer data** (`ingresso ≤ data` e `desligamento vazio ou > data`) e calcular taxas, não só contagens.

### Filtros (barra fixa)
| Filtro | Valores | Padrão |
|---|---|---|
| Período | Ano · **Semestre** (2026-S1, 2025-S2…) · intervalo livre | últimos 4 semestres |
| Lotação | 86 unidades + "Não informada na saída" | todas |
| Categoria profissional | Enfermagem · Medicina · Multiprofissional · Administrativo · Apoio operacional | todas |
| Cargo | cargo/especialidade (coluna 8) | todos |
| Vínculo | Efetivo CLT · RJU · Temporário · Cedido · Aprendiz | todos |
| Motivo | Rescisão · Demissão · Aposentadoria · Devolução · Falecimento · … | todos |

### KPIs (topo)
| KPI | Fórmula | Leitura |
|---|---|---|
| **Desligados no período** | nº com data de desligamento no período | ▲▼ vs. semestre anterior |
| **Turnover do semestre** | desligados no semestre ÷ quadro médio do semestre × 100 | Taxa, comparável entre unidades de tamanhos diferentes |
| **Desligamento precoce** | saídas com < 1 ano de casa ÷ desligados | Problema de seleção/integração |
| **Tempo médio de casa na saída** | média(desligamento − ingresso) | Perda de experiência |

> Todos os desligamentos contam juntos. Os motivos (Rescisão, Demissão, Aposentadoria…) aparecem exatamente como vêm do sistema, sem classificar em voluntário/involuntário — a DIVGP não confirmou o significado de Rescisão × Demissão.

### Gráficos
| # | Gráfico | Eixos / métrica | Decisão que apoia |
|---|---|---|---|
| 1 | **Barra empilhada por semestre** | X: semestre · Y: desligados · cor: motivo | A saída está crescendo? Por qual motivo? |
| 2 | **Linha — turnover semestral (%)** | X: semestre · Y: taxa · uma linha por categoria profissional | Qual categoria está perdendo mais gente, proporcionalmente |
| 3 | **Barra horizontal — lotações por taxa** | X: turnover % · Y: lotação (só com quadro médio ≥ 10) · rótulo: nº absoluto | Onde agir — sem punir unidade grande por ser grande |
| 4 | **Barra horizontal — cargos por taxa** | X: turnover % · Y: cargo (top 15) | Cargos difíceis de reter → revisar atratividade/concurso |
| 5 | **Mapa de calor — lotação × semestre** | célula = desligados (ou taxa) | Problema pontual ou crônico |
| 6 | **Barras — tempo de casa na saída** | faixas: < 1 · 1–2 · 2–5 · 5–10 · 10+ anos | Perda precoce × aposentadoria |

Todos os gráficos respeitam os filtros; clique numa barra filtra o resto do painel.

### Aba Dados (desligados)
1. **Tabela agregada** (padrão): Semestre · Lotação · Cargo · Vínculo · Motivo · Qtd · Tempo médio de casa. Grupos com < 3 pessoas aparecem como "< 3". Copiar para Excel.
2. **Lista nominal** (botão "Mostrar lista nominal", só para perfil autorizado quando a LGPD for implantada): Nome · Matrícula · Cargo · Lotação · Data · Motivo · Tempo de casa.

### Plano de Ação (desligados)
| Gatilho | Ação | Para quem | Modelo |
|---|---|---|---|
| Lotação com turnover do semestre > 💡 10% (e ≥ 3 saídas) | Reunião com a chefia; entrevista de desligamento | Chefia + DIVGP | *Alerta de rotatividade* |
| Cargo com desligamento precoce > 💡 30% | Revisar seleção/integração | UDP | *Revisão de integração* |
| Saída de temporário sem reposição | Abrir SEI de reposição | DIVGP | *Minuta SEI — reposição de vaga* |
| Desligamentos da lotação crescendo por 2 semestres seguidos | Pesquisa de clima / retenção | DIVGP / UDP | *Plano de retenção* |

### Qualidade dos dados dos desligados (do perfil)
- **Cargo:** a coluna 7 é apagada no desligamento (1.901 de 1.932 vazios) → usar a **coluna 8**, que tem cargo em 82% dos casos.
- **Lotação:** 381 desligados (20%) aparecem só como "HOSPITAL UNIVERSITARIO DE BRASILIA" → tratar como "Não informada na saída".
- **Motivo:** vazio em 424 (22%) → "Motivo não informado".

## 5. Implementação proposta
1. ✅ **Ingestão nova** (`src/DIVGP_QuadroGeral_Servidor.gs`, 10/10/2026): detecta o cabeçalho, mapeia 19 colunas por posição validada por nome, grava **só elas** na aba `Quadro-Geral` (20 colunas, inclui `Categoria`), arquivo inválido → `ERRO_` e aba intacta. Na primeira sincronização, a aba antiga (export bruto com CPF/endereço) é regravada no layout enxuto. O painel atual continua igual (mesmo formato de retorno).
2. ✅ **Servidor** (`getPainelQuadroGeral(filtros)`): só agregados, filtros no servidor; listas nominais só em `getDadosQuadroGeral` (chefias/especialidades/cargos) e `getListaDesligadosQuadroGeral` (sob demanda). Limites em `QG_LIMITES_`.
3. ✅ **Front** (`DIVGP_QuadroGeral_Tela.html`): seletor Ativos | Desligados, filtros (lotação, categoria, vínculo, semestres), 3 abas. Clique em barra de lotação filtra. Período em andamento marcado com `*`. Tabela de desligados reagrupável.
4. ✅ **Fixture sintética** `fixtures/quadro_geral_sintetico.xlsx` com o mesmo layout (76 colunas, cabeçalhos repetidos) para testar sem dado real.

## 6. Pendências
- [ ] Plano de Ação: notificação por e-mail, minuta SEI e status persistido (depende da Central de Comunicações)
- [x] TipoVaga: significado desconhecido → fora do painel (decisão 10/10/2026)
- [x] Rescisão × Demissão: significado desconhecido → todos os desligamentos contam juntos; motivo só descritivo (decisão 10/10/2026)
- [ ] 💡 Limiares de alerta da matriz de KPIs
- [x] Agrupamento dos cargos em 5 categorias (`categoriaProfissional_` em `DIVGP_QuadroGeral_Servidor.gs`; testado nos 292 cargos do arquivo, 0 em "Outros")
- [ ] 💡 Limiares da visão Desligados (turnover > 10% no semestre; precoce > 30%)
