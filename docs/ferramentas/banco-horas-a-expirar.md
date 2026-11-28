# Ferramenta: Banco de Horas a Expirar — UAP

> **Implementado em 12/10/2026 (1ª versão).** Relatório de origem: `bh-expirar-MM-AAAA.xlsx` (6 colunas: Sigla, Matricula, Nome, Lotacao, Cargo, Banco_Horas em texto h:mm). Mês de vencimento no nome do arquivo; matrícula repetida soma.
> - **Painel:** Pessoas a avisar · Horas positivas a vencer · Horas negativas a vencer · Avisar até (vencimento − 45 dias) | Onde estão os saldos? (lotações, barras divergentes) · Como evoluiu? (mês a mês) · Quem mais acumula? (soma nos meses, recorrentes em vermelho)
> - **Dados:** **ranking de unidades pelo somatório de horas** (cada unidade abre com os colaboradores e o saldo de cada um; Copiar por unidade e Copiar todas) + lista com saldo, mês anterior (↑↓), meses acima de 4h, marcas *recorrente* (≥3 meses) e *distorção* (≥24h), chefia avisada; distribuição por faixas.
> - **Plano de Ação:** uma linha por lotação → prévia, enviar, enviar todos os pendentes, reenviar; e-mail manual quando a lotação não tem chefia com e-mail no CNES. Envio registrado em `_LogNotificacoes`; não repete sem pedir.
> - E-mail vai para **todas as chefias cadastradas na lotação** (CNES). Se alguma não deve receber, cadastre o e-mail certo na aba `Chefias` (tem prioridade).
>
> Seções abaixo: desenho original.

## Objetivo
Avisar as chefias **com antecedência** sobre saldos de banco de horas (positivos e negativos) que vão expirar, para que façam a compensação a tempo e **não impactar o orçamento**.

## Decisões já tomadas (12/10/2026)
- Positivo e negativo são **um único relatório** ("Banco de Horas a Expirar"), pasta `UAP/1 Banco de Horas a Expirar` (Drive: Propriedade `PASTA_UAP_BANCO_HORAS_A_EXPIRAR`).
- **Limite mínimo para avisar: 4 horas** (em módulo, positivo ou negativo). Saldo menor não permite folga e não gera aviso. Valor configurável.
- Jornadas existentes no hospital: **4, 6, 8, 12 e 24 horas**. 💡 Se o relatório trouxer a jornada diária, a regra passa a ser: avisar quando o saldo **cobre ao menos uma jornada** (ex.: plantonista de 24 h com 10 h de saldo não entra; jornada de 8 h com 10 h entra).
- O cargo do CNES ("MEDICO - 24 H") é **carga semanal**, não duração do plantão — não serve para a regra acima.

## Destinatários 💡
- Chefia de cada lotação vinda do Quadro Geral (CNES): função de chefia + coluna **EMailInstitucional** (posição 61), guardando o e-mail **só das chefias** (minimização).
- Lotação sem chefia/e-mail cadastrado → lista "completar à mão" (aba `Chefias`).

## Notificação 💡
- Um e-mail **por chefia**, com as pessoas da equipe, saldo (positivo/negativo), prazo para compensar e o que fazer.
- Antecedência: alertas a **60, 30 e 15 dias** do vencimento; o mesmo aviso não se repete.
- Fluxo: prévia → confirmar → envio (MailApp, remetente = conta dona do script) → registro em `_LogNotificacoes` (data, chefia, lotação, quantidade de pessoas; sem dados de saúde).

## Pendências
- [ ] Relatório de origem (colunas, granularidade, se traz **data de vencimento** e **jornada diária**)
- [ ] Regra de vencimento, se o relatório não trouxer a data (ex.: X meses após a formação do saldo?)
- [ ] Dias de antecedência dos avisos
- [ ] Texto-base do e-mail
