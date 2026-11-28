# Ferramenta (proposta): Afastamentos do Ponto — USOST (e base para UAP/UDP)

> Rascunho de desenho, 21/10/2026. Arquivo analisado só pelo perfilador (nenhum valor pessoal lido): `afastamentos-todos-cod.xlsx`.

## 1. Auditoria e diagnóstico

| Item | Achado |
|---|---|
| Tamanho | 17.777 linhas · 14 colunas · aba `Planilha1` · cabeçalho na linha 1 |
| Granularidade | **1 linha por ocorrência de afastamento** (código + Data Inicial/Final), com Ano/Mês de competência. Uma pessoa tem várias linhas |
| Período | Competência **jan–out/2026** (+ 148 de 2025 e 8 de 2024 — afastamentos longos que começaram antes). Data Inicial desde 03/2019; Data Final até 02/2036 (aposentadoria por invalidez, licenças longas) |
| Pessoas | ~1.999 matrículas distintas |
| Colunas | Ano · Mes · HU (Unidade) · Nome · Matricula · Idade · Cargo Efetivo · Cargo Comissao · Lotacao · Codigo · Afastamento · Data Inicial · Data Final · Cancelado |
| **Cancelado** | 570 linhas "Sim" → **excluir** de todo cálculo |
| **Lotação truncada** | O sistema corta em 40 caracteres ("UNIDADE DE BLOCO CIRURGICO E PROCESSAMEN"). Para o filtro por unidade (E2.3), casar pelo **início do nome** com as lotações do CNES |
| Cargo | Traz jornada e sufixo de temporário ("TECNICO EM ENFERMAGEM - 36 H - Temporari") → normalizar como no Quadro Geral |
| Cargo Comissão | Preenchido só para quem tem função (611 linhas) — identifica chefias |
| Sensível | Não tem CID (melhor que a planilha atual), mas o **tipo** (atestado, INSS, maternidade) é dado de saúde/família → mesmas regras do Afastamentos Geral (sem nomes fora da área; grupos < 3 → "<3") |
| Chave | Matrícula (liga ao CNES e aos Registros Manuais/Banco de Horas) |

### Os 57 códigos não são só de saúde
O arquivo é o **export de todas as ausências do ponto**. Proposta de agrupamento (cada grupo atende um relatório):

| Grupo | Códigos principais (linhas) | Relatório que alimenta |
|---|---|---|
| **Saúde do trabalhador** | Atestado médico até 15 dias (6.977) · odontológico (425) · INSS a partir do 16º dia (237) · acidente de trabalho/doença ocupacional (~13) · saúde ocupacional (14) · aposentadoria por invalidez (6) | **USOST** (absenteísmo-doença) |
| Saúde da família e preventiva | Exame preventivo de câncer (539) · tratamento de dependente (101) · pré-natal (15) · acompanhamento de filho/esposa (70) | USOST (separado, não é adoecimento do trabalhador) |
| Maternidade / paternidade | Licença e salário maternidade (~218) · paternidade (26) · aleitamento (33) | USOST/UAP (planejamento de escala) |
| **Falta injustificada** | 1.812 | **UAP › Faltas Injustificadas** |
| **Sobreaviso** | Plantão (1.200) · acionamento (444) | **UAP › Sobreaviso** |
| **Jornada extra** | Jornada extraordinária (347) · extensão de jornada (64) | **UAP › Horas Extras** |
| Abono e compensação | Abono ACT (2.362) · ausência com compensação (2.071) | UAP (frequência) |
| Capacitação | Nacional/internacional + trânsito (~250) | **UDP** |
| Legais e outros | Doação de sangue, júri, eleição, gala, luto, sindical, militar… | contexto (não gera ação) |

➡️ **Um único arquivo pode alimentar USOST, UAP (Faltas, Sobreaviso, Horas Extras) e UDP.** Isso reforça a D67 (resumo único de frequência por unidade).

## 2. KPIs propostos (USOST — saúde do trabalhador)

| KPI | Fórmula | Para a diretoria | Alerta sugerido |
|---|---|---|---|
| **Taxa de absenteísmo-doença** | dias de afastamento por saúde no mês ÷ (ativos do CNES × dias do mês) × 100 | Quanto da força de trabalho se perde por adoecimento | > 3% (referência hospitalar; ajustar) |
| Dias perdidos por saúde | Σ dias (recortados ao mês, só até hoje) | Tamanho do impacto na escala | ▲ > 20% vs. mês anterior |
| Atestados curtos (≤ 3 dias) | % dos atestados com até 3 dias | Os que mais desorganizam a escala | > 50% |
| Reincidência | pessoas com ≥ 3 atestados em 90 dias | Quem precisa de avaliação na USOST | > 0 por unidade |
| INSS / longa duração em curso | afastamentos ≥ 16º dia sem data final passada | Retorno a programar | prazo de fim ≤ 15 dias |

## 3. Painel (padrão do HUB)
- **Números:** taxa de absenteísmo-doença · dias perdidos · atestados curtos · reincidentes.
- **Gráficos (perguntas):** *Como evoluiu?* (linha, taxa por mês) · *Onde?* (barra horizontal, unidades por taxa — não por total, para não punir unidade grande) · *Que tipo?* (rosca: médico · odontológico · INSS · acidente).
- **Dados:** unidades (taxa, dias, pessoas) · cargos · tipos · duração · reincidentes (nomes só para quem é da área).
- **Plano Auto / Plano de Auditoria (D69):** reincidentes por unidade → aviso à chefia e convocação pela USOST; INSS com fim próximo. *Quem/quando notificar: a definir (regra D8).*

## 4. Perguntas antes de implementar
1. **Este arquivo × a planilha atual da USOST** (Afastamentos Geral, lida direto e com CID): este **substitui**, **complementa** (ex.: taxa e reincidência vêm deste; capítulo do CID vem da planilha da USOST) ou é **outro relatório**?
2. **Escopo agora:** só a parte de **saúde (USOST)**, deixando faltas/sobreaviso/horas extras para os relatórios da UAP depois, usando o mesmo arquivo?
3. **Como chega:** export mensal numa pasta do Drive (Drop & Sync, substituindo o mês) ou o arquivo acumulado do ano todo a cada vez?
4. **Saúde da família/preventiva e maternidade** entram no absenteísmo ou ficam à parte? (sugestão: à parte)
