# Plano de trabalho — HUB de Gestão DIVGP

Atualizado em 12/10/2026. Meta: **cerca de 25 a 30 relatórios** distribuídos nas 4 áreas — UAP (~8), USOST (~8), DIVGP e UDP (menos).

## Onde estamos

| Área | Pronto (padrão novo) | Formato antigo | Planejado |
|---|---|---|---|
| **DIVGP** | Quadro Geral · Registros Manuais | Auditoria de Alocação | a definir |
| **UAP** | Banco de Horas a Expirar | — | Horas Extras · Férias a Vencer · Redução de Carga Horária · PCD · Faltas Injustificadas · Sem Registro no Ponto · Sobreaviso · Pontos Homologados |
| **UDP** | — | — | a definir |
| **USOST** | Afastamentos (lê direto a planilha da USOST) | — | ~7 a definir |

Base já pronta: navegação por área (topo + barra lateral), peças de tela (`PainelBase`), nomes por área (`ARQUITETURA.md`), leitura de .xlsx/.xls/.csv (inclusive Strict e XML 2003), perfilador LGPD, e-mail às chefias com prévia e registro, prévia local com dados sintéticos.

## Estratégia: 3 modelos de relatório

Fazer cada relatório do zero não escala para 30. Quase todos cabem em um de três modelos; cada modelo vira um "motor" reaproveitável (servidor + tela configuráveis). Relatório novo = **configuração + ajustes**, não código novo.

| Modelo | Pergunta que responde | Já existe como | Candidatos |
|---|---|---|---|
| **A. Prazo + aviso** | O que vence e quem precisa ser avisado? | Banco de Horas a Expirar | Férias a Vencer · Redução de Carga Horária · (USOST) exames/atestados a vencer |
| **B. Ocorrência mensal** | Onde acontece, quem repete, está melhorando? | Registros Manuais | Horas Extras · Faltas Injustificadas · Sem Registro no Ponto · Sobreaviso · Pontos Homologados · (USOST) afastamentos, atestados |
| **C. Retrato** | Como é o quadro hoje? | Quadro Geral | PCD · Auditoria de Alocação · (UDP) capacitação/lotação |

Todos seguem o padrão de tela: até 4 números · 3 perguntas · Dados (listas prontas, ranking por unidade com colaboradores) · Plano de Ação.

## Fases

### Fase 1 — Base para escalar (fazer antes dos próximos relatórios)
| # | Entrega | Por quê |
|---|---|---|
| 1.1 | ✅ (12/10/2026) **Central de Comunicações v1**: aba `Modelos` com textos de e-mail e minuta SEI editáveis pelo app, cadastro de chefias, um único motor de envio com prévia e registro | Todo relatório tem aviso; hoje o texto do Banco de Horas está fixo no código |
| 1.2 | **Motor A** (prazo + aviso) extraído do Banco de Horas | Férias a Vencer e afins saem por configuração |
| 1.3 | **Motor B** (ocorrência mensal) extraído do Registros Manuais | 5+ relatórios da UAP e da USOST |
| 1.4 | **Importação genérica** (`sincronizarPasta_(config)`, item P4) com pastas nas Propriedades do Script (S5) | Pasta nova = 1 linha de configuração |

### Fase 2 — UAP (8 relatórios)
Ordem sugerida (agrupada por modelo, para ganhar velocidade):

| # | Relatório | Modelo | Observação |
|---|---|---|---|
| 1 | Horas Extras | B | Impacto direto no orçamento; casa com o Banco de Horas |
| 2 | Férias a Vencer | A | Mesmo fluxo do Banco de Horas (prazo + e-mail à chefia) |
| 3 | Faltas Injustificadas | B | Reincidência por unidade |
| 4 | Sem Registro no Ponto Eletrônico | B | Cruza com Registros Manuais |
| 5 | Sobreaviso | B | |
| 6 | Pontos Homologados | B | Chefias que não homologam → aviso |
| 7 | Redução de Carga Horária | A ou C | Depende do relatório (prazo de vigência?) |
| 8 | PCD | C | Dado de saúde: só agregados; exige LGPD antes de abrir |

### Fase 3 — USOST (~8 relatórios)
- ✅ **Afastamentos** migrado (13/10/2026), lendo direto a planilha da USOST. Levantar os demais relatórios.
- Dado de saúde em quase todos: painéis só com agregados, grupos < 3 suprimidos; **controle de acesso (LGPD.md) obrigatório antes de abrir para a equipe**.

### Fase 4 — DIVGP e UDP
- DIVGP: migrar **Auditoria de Alocação** para o padrão novo + relatórios novos (lista a definir).
- UDP: lista a definir.

### Fase 5 — Abrir para as equipes
- Implementar o `LGPD.md`: quem acessa, perfis por área (UAP vê UAP, USOST vê USOST, DIVGP vê tudo), mascaramento.
- Implantação oficial (URL `/exec`) e guias de uso por área.

## Ciclo de cada relatório
1. **Você:** coloca o arquivo em `ÁREA/<n> Nome/` e diz o objetivo (o que a gestão precisa decidir e quem precisa ser avisado).
2. **Eu:** perfil do arquivo (sem ver dados pessoais) + proposta de tela no padrão (ficha em `docs/ferramentas/`).
3. **Você:** aprova ou ajusta.
4. **Eu:** implemento, testo com dados sintéticos e mostro a prévia.
5. **Push** com sua confirmação → você valida no `/dev` com os dados reais → ajustes.

Com os motores da Fase 1, um relatório do mesmo modelo cabe num ciclo curto; relatórios de modelo novo levam mais.

## Preciso de você
- [ ] **Lista dos relatórios da USOST** (~8), da **UDP** e os novos da **DIVGP**, com uma linha sobre o objetivo de cada um.
- [ ] **Prioridade**: confirmar a ordem da UAP acima ou trocar.
- [ ] Para cada relatório: o arquivo de exemplo e o que acontece depois (avisar quem? abrir SEI? com que antecedência?).
- [ ] Quando abrir para a equipe: decidir com a TI a conta institucional (LGPD.md, seção 2).

## Rotina
- Um relatório por vez; cada um com ficha em `docs/ferramentas/` e cabeçalho padrão nos arquivos.
- Publicar só com confirmação; validar no `/dev`; produção (`/exec`) só quando a área estiver pronta.
- Auditoria de riscos: `AUDITORIA.md`. Mapa do código: `ARQUITETURA.md`.
