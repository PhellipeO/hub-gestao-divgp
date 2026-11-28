# Relatórios planejados — uma ficha por pasta

> Ditado pelo usuário pasta a pasta (a partir de 29/10/2026). Cada ficha vira o ponto de partida quando o relatório for implementado.
> Regra do mapa do sistema: relatório novo usa **um arquivo só** e não cruza com outro, salvo pela lotação. Ideia que cruza arquivos fica marcada como **depende de decisão**.
> Status: 💡 ideia · 📝 em definição · ✅ já existe

---

## DIVGP › Registros Manuais — ✅ existe · ideia nova 💡

**O que já faz:** ajustes manuais de ponto por mês, reincidentes, Meta AOC de 5%, avisos às chefias no dia 20.

**Ideia ditada (29/10/2026):** o registro manual pode impactar o **absenteísmo**; ligar os dados desta pasta ao absenteísmo de alguma forma.

**A definir**
- [ ] Que relação se quer ver? Ex.: unidades com muito ajuste manual também têm muito afastamento? A mesma pessoa reincidente em ajuste também se afasta mais?
- [ ] ⚠️ **Cruza dois arquivos** (ponto × afastamentos). A planilha da USOST não tem matrícula (o HUB usa códigos, sem nomes); dá para cruzar **por unidade** (lotação), não por pessoa, a não ser com o arquivo de afastamentos do ponto (pausado), que tem matrícula.
- [ ] Sugestão: começar por unidade, um gráfico simples "ajuste manual × dias de afastamento por unidade", sem dados pessoais.

---

## DIVGP › Voluntários — 📝 em definição (menu "em construção")

**Objetivo (ditado 29/10/2026):** controlar o **prazo de vencimento** de cada voluntário e, **alguns meses antes**, mandar um e-mail para **reafirmar** se o voluntário continua ali e se há necessidade de continuar.

**O que deve aparecer (proposta)**
- Números: voluntários ativos · vencendo nos próximos meses · vencidos sem resposta.
- Lista por unidade com a data de vencimento, do mais próximo ao mais distante.
- Plano Auto: e-mail de reafirmação antes do vencimento. Plano de Auditoria: resposta (continua / encerra), data, observação.

**A definir**
- [ ] Que arquivo vai para a pasta Voluntários, de onde ele sai e com que frequência? Quais colunas (nome, unidade, data de início, data de fim, supervisor/responsável, e-mail)?
- [ ] Quem recebe o e-mail de reafirmação: o **supervisor/chefia da unidade**, o **próprio voluntário**, ou os dois?
- [ ] Com quantos meses de antecedência (1, 2, 3)? E em que dia do mês, para entrar no calendário de envios?
- [ ] Quem registra a resposta (continua ou encerra) e onde?
- [ ] Dados pessoais de voluntários: quem pode ver os nomes?

---

## UAP › Banco de Horas a Expirar — ✅ existe · ajuste de prazo 📝

**Objetivo (confirmado 29/10/2026):** monitorar sempre o que **vai vencer no futuro** e comunicar à chefia, para **não haver impacto orçamentário** e para a chefia **ajustar a escala**. Os colegas puxam relatórios **do futuro** (próximos vencimentos) e colocam na pasta.

**O que já faz:** um arquivo por mês de vencimento (`bh-expirar-MM-AAAA`), saldos de 4h ou mais (positivos e negativos), ranking de unidades, aviso às chefias com minuta SEI, Plano de Auditoria.

**A definir**
- [ ] Antecedência do aviso: hoje o HUB considera **45 dias** antes do vencimento. O ditado fala em **"alguns meses"**. Mudar para 2 ou 3 meses?
- [ ] Data fixa no calendário de envios (ainda "a definir" no `PLANO_2_SEMANAS.md` §7).
- [ ] Se os colegas colocarem **vários meses futuros de uma vez**, o painel mostra todos (já suportado: um arquivo por mês) — confirmar que é assim que vão fazer.

---

## UAP › Horas Extras — 💡 ideia (ditado 29/10/2026)

**Objetivo:** avaliar o relatório de horas extras e ver a **quantidade de hora extra por unidade**, apontar **quais unidades mais fazem hora extra** e calcular o **impacto orçamentário**.

**O que deve aparecer (proposta)**
- Números: total de horas extras no mês · custo estimado · unidade que mais fez · variação vs. mês anterior.
- Ranking de unidades por horas e por custo; evolução mês a mês; pessoas com mais horas (só para quem pode ver nomes).

**A definir no futuro**
- [ ] Arquivo e colunas (o relatório traz valor em R$ ou só horas? Se só horas, como estimar o custo: valor-hora por cargo/salário?).
- [ ] Gera aviso? Para quem e quando?
- [ ] Liga com Banco de Horas (unidade com hora extra e saldo positivo ao mesmo tempo)? ⚠️ cruza arquivos — depende de decisão.
- [x] **Sobreaviso entra aqui** (ditado 29/10/2026): plantão de sobreaviso e acionamento são tratados junto com as horas extras, na mesma tela (filtro ou bloco "Sobreaviso"). A **pasta 8 Sobreaviso fica sem uso por enquanto** (usuário, 29/10/2026).

---

## UAP › Férias a Vencer — 💡 ideia (ditado 29/10/2026)

**Objetivo:** ver as **próximas férias a vencer** e garantir que sejam **marcadas com pelo menos 6 meses de antecedência**. Avaliar a **escala**: filtro por unidade e ver **férias relacionadas** — conjuntas, nas mesmas datas, **sobrepostas**.

**O que deve aparecer (proposta)**
- Números: férias a vencer nos próximos 6 meses · ainda sem marcação · unidades com sobreposição.
- Linha do tempo (calendário) por unidade mostrando quem sai quando, com destaque para períodos em que várias pessoas da mesma unidade estão de férias juntas.
- Lista "marcar até": quem precisa marcar, com o prazo.
- Plano Auto: aviso à chefia/colaborador para marcar com 6 meses de antecedência.

**A definir no futuro**
- [ ] Arquivo e colunas (período aquisitivo, data limite, datas marcadas?).
- [ ] Quantas pessoas de férias ao mesmo tempo é "sobreposição demais" por unidade (número ou %)?
- [ ] Quem recebe o aviso e em que dia do mês.

---

## UAP › Redução de Carga Horária — 💡 ideia (ditado 29/10/2026)

**Objetivo:** a UAP controla numa planilha o **vencimento das reduções (ou aumentos) de carga horária**. Avisar o **colaborador** antes do vencimento para ele **renovar**. Monitorar **quantas pessoas** têm redução e o **impacto na carga horária contratada × executada**. Relacionar com **restrição laboral**.

**O que deve aparecer (proposta)**
- Números: pessoas com redução · horas reduzidas (contratada − executada) · vencendo nos próximos meses.
- Por unidade: pessoas com redução e quanto da carga horária da unidade isso representa.
- Plano Auto: aviso ao colaborador antes do vencimento para renovar.

**A definir no futuro**
- [ ] Arquivo e colunas (tipo: redução ou aumento; data de início/fim; motivo?).
- [ ] Antecedência do aviso e quem recebe (colaborador e/ou chefia).
- [ ] ⚠️ **Restrição laboral** é dado de saúde (USOST) e cruza arquivos — depende de decisão; só agregado.
- [ ] Carga horária contratada × executada: vem deste arquivo ou do Lotacionograma (CH contratada/executada)? Se do Lotacionograma, cruza arquivos.

---

## UAP › Redução de CH PCD (pasta 5) — 💡 ideia (ditado 29/10/2026)

**Objetivo:** mesma lógica da Redução de Carga Horária, para a **redução de jornada de PCD**: controlar o vencimento, avisar antes para renovar, monitorar quantas pessoas e o impacto na carga horária.

**A definir no futuro**
- [ ] Arquivo e colunas.
- [ ] ⚠️ **Dado de saúde (LGPD):** nomes só para a UAP; para as chefias, só agregado; grupos com menos de 3 → "<3".
- [ ] Pode ser a mesma tela da Redução de Carga Horária com um filtro "PCD"? (sugestão: sim, se o arquivo tiver o mesmo formato)

---

## UAP › Faltas Injustificadas (pasta 6) — 💡 ideia (ditado 29/10/2026)

**Objetivo:** identificar colaboradores com **falta injustificada no mês todo** (ou quase), criando uma **rotina para a chefia avaliar possível abandono de emprego**.

**O que deve aparecer (proposta)**
- Números: pessoas com falta injustificada no mês · com faltas em todos os dias úteis (ou acima de um limite) · unidades com mais casos.
- Lista "atenção: possível abandono" com dias seguidos de falta.
- Plano Auto: aviso à chefia; Plano de Auditoria: providência (contato, processo SEI, encaminhamento).

**A definir no futuro**
- [ ] Arquivo e colunas. Obs.: o export de afastamentos do ponto (`afastamentos-todos-cod.xlsx`) já traz o código **FALTA INJUSTIFICADA** (1.812 linhas em 2026) — pode ser a fonte, sem arquivo novo.
- [ ] Qual o limite para "possível abandono" (ex.: 30 dias corridos / todos os dias úteis do mês)? O RH tem uma regra?
- [ ] Quem recebe o aviso, com que urgência (este é mais urgente que os mensais).

---

## UAP › Pontos não homologados (pasta 7) — 📝 em definição (ditado 29/10/2026)

**Objetivo:** mostrar os pontos que a **chefia não homologou** naquele mês. (A pasta 7 era "Sem Registro no Ponto"; o usuário renomeou.)

**A definir**
- [ ] O restante do objetivo (a mensagem chegou cortada em "Isso é importante que eles…").
- [ ] Arquivo e colunas (no futuro).
- [ ] Quem recebe o aviso (a chefia que não homologou?) e quando.
- [ ] A pasta 9 "Pontos Homologados" continua existindo ou foi substituída por esta?

---

# USOST

> Quase tudo aqui é **dado de saúde/família (LGPD)**: nomes só para a equipe da USOST (e a UAP quando houver efeito na folha); chefias veem só números agregados, grupos com menos de 3 → "<3".

## USOST › Afastamentos Geral — ✅ existe

Bem configurado (usuário, 29/10/2026). Lê a planilha da USOST; painel, dados sem nomes, Fator de Bradford, Plano de Ação (INSS em curso, lotações acima do dobro da média).

---

## USOST › Licença Maternidade — 💡 ideia (ditado 29/10/2026)

**Objetivo:** existe um relatório com as pessoas afastadas por licença maternidade. Sinalizar à colaboradora o **prazo final** da licença (e o que fazer no retorno).

**O que deve aparecer (proposta)**
- Números: em licença hoje · retornos nos próximos 30/60 dias.
- Lista de retornos previstos (só USOST/UAP).
- Plano Auto: e-mail à colaboradora antes do fim da licença (ex.: 30 dias antes) com as orientações de retorno; aviso à chefia para preparar a escala (sem dado de saúde, só "retorno previsto").

**A definir no futuro**
- [ ] Arquivo e colunas (início, fim, prorrogação 120 + 60 dias?).
- [ ] E-mail da colaboradora: de onde vem (institucional do CNES?).
- [ ] Antecedência do aviso.

---

## USOST › Gestantes — 💡 ideia (ditado 29/10/2026)

**Objetivo:** controlar as **gestantes** para avaliar se estão em **lotação salubre ou não** (afastamento de atividade insalubre). Ainda **não há relatório específico** para isso.

**A definir no futuro**
- [ ] De onde virá a informação (relatório novo? o código "SALÁRIO MATERNIDADE (GESTANTE) ART. 394-A" do ponto ajuda?).
- [ ] Qual a lista de lotações insalubres (quem define; existe um laudo/planilha da USOST?). ⚠️ Cruzaria gestantes × lotação insalubre — depende de decisão.
- [ ] Dado muito sensível: só a USOST vê nomes.

---

## USOST › Lactantes — 💡 ideia (ditado 29/10/2026)

**Objetivo:** ver quais pessoas estão com **redução de carga horária por aleitamento**.

**A definir no futuro**
- [ ] Fonte: o export do ponto tem o código "REDUÇÃO JORNADA ALEITAMENTO - ART. 396" — pode servir, sem arquivo novo.
- [ ] Controlar o fim do direito (prazo) e avisar? Quem?
- [ ] Pode ficar junto da Licença Maternidade, numa tela "Maternidade" (licença, gestante, lactante)? (sugestão: sim, uma tela só, para não multiplicar telas)

---

## USOST › Afastamento pelo INSS — 📝 parte já existe (lista de INSS em curso) · aviso a definir (ditado 29/10/2026)

**Objetivo:** **avisar o colaborador** afastado pelo INSS. Caso sensível porque **impacta a folha de pagamento**.
- **Afastamento curto (poucos dias):** disparar o e-mail **logo**.
- **Afastamento longo:** avisar com **30 e 15 dias** de antecedência que ele precisa **retornar à saúde ocupacional** para **reafirmar o atestado** ou **retornar ao trabalho**.

**O que já existe:** Afastamentos Geral › Plano de Ação mostra os afastados pelo INSS em curso (nomes só para autorizados), ordenados pelo fim mais próximo; etiqueta vermelha = até 15 dias.

**A definir no futuro**
- [ ] O que é "curto" e "longo" em dias (ex.: curto ≤ 30 dias; longo > 30)?
- [ ] E-mail do colaborador: de onde vem (institucional do CNES — hoje o HUB só guarda o de chefias; precisaria guardar o de todos os ativos, decisão D5 já autoriza, só no servidor).
- [ ] Texto do e-mail (modelo editável na Central) e cópia para a UAP (efeito na folha)?
- [ ] Data no calendário de envios: estes são por prazo de cada pessoa, não mensais — rodam todo dia útil, com prioridade alta na fila.

---

# UDP

## UDP — 🚧 em construção (29/10/2026)

Ainda sem ideias de relatório. No app, a área UDP mostra "Esta área ainda não tem relatórios". Ideia já registrada em outra ficha: capacitação (códigos de capacitação no export do ponto) e saída precoce por cargo (Quadro Geral › Desligados).
