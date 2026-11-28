# Plano de 2 semanas — Estrutura, Acesso e Notificações

**Período:** 20/10 a 31/10/2026 (10 dias úteis) · **Escrito em:** 19/10/2026

**Objetivo:** ao fim das 2 semanas, o HUB:
- sabe **quem é chefe de quem** (organograma editável);
- sabe **quem está acessando e o que essa pessoa pode ver** (login + níveis de acesso);
- **notifica** colaborador + chefe imediato + chefe da divisão, com prévia e registro.

Os três temas dependem um do outro, nesta ordem:

```
1. ORGANOGRAMA  ──►  2. ACESSO (perfis usam a estrutura)  ──►  3. NOTIFICAÇÕES (destinatários vêm da estrutura)
   quem chefia o quê      quem vê o quê                            quem recebe o quê
```

---

## 0. Duas restrições que mudam o desenho (decidir já)

| # | Restrição | Consequência | O que proponho |
|---|---|---|---|
| R1 | O app pertence a uma conta **@gmail.com**. Para visitantes de outro domínio (ex.: @ebserh.gov.br), o Google **não informa o e-mail de quem acessa**. | "Ler o e-mail e conferir na planilha do colega" **não funciona sozinho**: o e-mail chega vazio. | **Login por código enviado ao e-mail** (sem senha): a pessoa digita o e-mail; se ele estiver na planilha de acesso, o app manda um código de 6 dígitos válido por 10 min; a sessão dura 8 h. Funciona já, com qualquer domínio. Quando houver conta institucional, troca-se pelo login automático do Google (LGPD.md, opção A). |
| R2 | Conta @gmail.com envia no máximo **~100 e-mails por dia** (MailApp). Conta Workspace institucional: ~1.500. | Os códigos de login e as notificações disputam essa cota. Uma rodada de avisos para 80 chefias já esgota o dia. | Na 1ª fase, envio **agrupado** (1 e-mail por chefia, com a lista dos colaboradores) e contador de cota visível na Central. **Pedir à TI uma conta institucional de setor** (ex.: divgp.hub@…) — destrava cota, remetente oficial e login automático. |

---

## 1. Organograma editável (chefias)

### Como fica
- Nova aba **`Estrutura`** na Planilha Mestre. É a fonte da verdade da hierarquia, editável pelo app.
- **Base vinda do CNES:** quem tem `FuncaoChefia` e em qual lotação está. O CNES traz **quem** chefia, mas não **acima de quem**.
- **Parte editada por você:** unidade-mãe, nível, substituto e e-mail de exceção.

| Coluna | Exemplo | Origem |
|---|---|---|
| `Unidade` | Unidade de Administração de Pessoal | nome da lotação no CNES |
| `Sigla` | UAP | você |
| `UnidadeMae` | Divisão de Gestão de Pessoas | **você** (monta a árvore) |
| `Nivel` | Superintendência · Gerência · Divisão · Setor · Unidade | você |
| `ChefeMatricula` | 123456 | CNES (sugestão) → você confirma |
| `SubstitutoMatricula` | 654321 | você |
| `EmailChefe` | institucional do CNES (col. BI) ou digitado | CNES / você |
| `LotacoesCNES` | lotações do CNES que pertencem a esta unidade (várias) | você |
| `Situacao` | ok · sem chefe · chefe divergente do CNES | calculado |

### Tela: DIVGP › Estrutura e Chefias (3 abas, padrão do HUB)
- **Painel:** organograma em árvore (expandir/recolher), com a cor do nó dizendo a situação: ok · sem chefe · divergente do CNES.
- **Dados:** lista editável. Clicar numa unidade abre um formulário para mudar unidade-mãe, nível, chefe, substituto e e-mail. Tem busca e Copiar.
- **Plano de Ação:**
  - unidades sem chefe;
  - chefe no CNES diferente do cadastrado;
  - lotação do CNES sem unidade na estrutura (lotação nova);
  - chefe sem e-mail.

### Regra para notificar
`chefeImediato(lotação)` = chefe da unidade que contém a lotação; se não houver, sobe para a unidade-mãe.
`chefeDivisao(lotação)` = sobe a árvore até o primeiro nó de nível **Divisão** (configurável).

**Preciso de você:** a estrutura do hospital que você já tem (organograma em PDF, imagem ou planilha). Eu monto a carga inicial da aba `Estrutura` a partir dela + CNES.

---

## 2. Autenticação e níveis de acesso

### Planilha do colega → aba `Usuarios`
A planilha (ou uma aba importada dela) precisa de:

| Coluna | Exemplo | Para quê |
|---|---|---|
| `Email` | fulano@ebserh.gov.br | login |
| `Nome` | Fulano | exibir |
| `Perfil` | ADMIN · AREA · CHEFIA · LEITOR | nível |
| `Areas` | UAP, USOST | quais áreas vê (para AREA) |
| `Unidade` | Unidade de Administração de Pessoal | escopo (para CHEFIA) |
| `Ativo` | sim/não | desligar acesso sem apagar |

### Níveis de acesso (proposta)

| Perfil | Vê | Dados pessoais (nomes) | Pode |
|---|---|---|---|
| **ADMIN** (DIVGP) | tudo | sim | Sincronizar, editar estrutura, usuários, modelos, enviar e-mails |
| **AREA** (UAP, USOST, UDP) | só os relatórios da(s) sua(s) área(s) | sim, da sua área | enviar avisos da sua área |
| **CHEFIA** | só a **sua unidade e as abaixo dela** (vem da `Estrutura`) | sim, só da sua equipe | consultar; no futuro, confirmar ciência |
| **LEITOR** | painéis com números agregados | **não** | só ver |
| *(fora da lista)* | tela "solicite acesso à DIVGP" | — | — |

Dado de saúde (CID por capítulo, INSS): só **ADMIN** e **AREA = USOST**.

### Como funciona por dentro
1. **Tela de login:** e-mail → código → sessão (token guardado no navegador; validade no servidor com `CacheService`, 8 h).
2. **Toda função chamada pelo navegador** começa com `exigirAcesso_(token, 'UAP')`. Sem permissão → erro, sem dados.
3. **Menu montado pelo perfil:** quem não tem a área nem vê o item.
4. **Filtro por escopo:** CHEFIA recebe só as linhas das lotações sob sua unidade.
5. **Log de acesso** (quem, quando, qual relatório), exigido pela LGPD.
6. Funções internas (`processarNovos…`, `sincronizar…`) passam a terminar com `_`, para não poderem ser chamadas pelo navegador (itens S1/S2 da auditoria).

---

## 3. Notificações (chefe X + chefe da divisão + colaborador)

### Matriz de destinatários (configurável por relatório, na Central)

| Relatório | Colaborador | Chefe imediato | Chefe da divisão | Área (cópia) |
|---|---|---|---|---|
| Banco de Horas a Expirar | ✅ | ✅ | ✅ se saldo ≥ 24 h | UAP |
| Afastados INSS (fim próximo) | ✅ | — | — | USOST |
| Registros Manuais (reincidentes) | — | ✅ | ✅ | DIVGP |
| *(próximos relatórios)* | escolhe | escolhe | escolhe | escolhe |

### Como é feito
- **E-mail do colaborador:** o CNES tem o e-mail institucional (coluna BI). Hoje ele só é guardado para chefias. Passa a ser guardado para todos, **só no servidor**: nunca vai ao navegador.
- **Um envio = três mensagens diferentes**, cada uma com seu modelo editável:
  - colaborador: só os dados dele;
  - chefe imediato: a lista da equipe;
  - chefe da divisão: resumo por unidade.
- **Fluxo:** escolher o relatório → prévia (quem recebe o quê, quantos e-mails, cota restante) → **enviar** → registro em `_LogNotificacoes`, que impede repetir o mesmo aviso no mês.
- **Modo teste obrigatório:** tudo vai para o seu e-mail, com a indicação "seria enviado para X", até você liberar.
- **Envio automático** (agendado) só depois da conta institucional (R2).

---

## 4. Cronograma (10 dias úteis)

### Semana 1 — Estrutura + Acesso

| Dia | Entrega | Você precisa |
|---|---|---|
| **Seg 20/10** | Decisões D1–D6 (abaixo). Receber a estrutura do hospital e o modelo da planilha de usuários. | enviar estrutura + planilha (só cabeçalhos ou exemplo inventado) |
| **Ter 21/10** | Aba `Estrutura` + carga inicial (CNES + estrutura recebida) + funções `chefeImediato_` / `chefeDivisao_` testadas com dados sintéticos | conferir 5–10 unidades |
| **Qua 22/10** | Tela **Estrutura e Chefias**: árvore + lista editável + Plano de Ação | prévia → publicar |
| **Qui 23/10** | Login por código + aba `Usuarios` + sessão + tela de acesso negado | ID da planilha do colega |
| **Sex 24/10** | Perfis aplicados em **todas** as funções; menu por perfil; log de acesso. Teste com 2–3 colegas. | lista inicial de usuários e perfis |

### Semana 2 — Notificações + endurecimento

| Dia | Entrega | Você precisa |
|---|---|---|
| **Seg 27/10** | E-mail do colaborador no CNES (só servidor) + matriz de destinatários na Central | aprovar a matriz |
| **Ter 28/10** | Motor de envio em 3 níveis (colaborador / chefe / divisão) + modo teste + cota | revisar os 3 modelos de texto |
| **Qua 29/10** | Banco de Horas usando o motor novo (primeiro caso real, em modo teste) | conferir os e-mails recebidos |
| **Qui 30/10** | Escopo CHEFIA (chefe vê só a própria equipe) + mascaramento LGPD nas telas | testar com um chefe |
| **Sex 31/10** | Revisão de segurança, `AUDITORIA.md`/`LGPD.md` atualizados, guia de uso, nova implantação `/exec` | liberar 1º envio real (se quiser) |

**Folga:** se algo atrasar, o escopo CHEFIA (30/10) passa para a semana seguinte. O resto é base para tudo.

---

## 5. Decisões (respondidas em 19/10/2026)

| ID | Decisão |
|---|---|
| D1 | ✅ Login: a pessoa digita o e-mail e recebe um **código (token)** no e-mail. |
| D2 | ❌ **Não haverá conta institucional.** Login por código e cota de ~100 e-mails/dia passam a ser **permanentes** → fila escalonada obrigatória (seção 7). |
| D3 | ✅ Perfis ADMIN · AREA · CHEFIA · LEITOR. |
| D4 | ✅ Chefe da divisão = primeiro nível Divisão acima (se já estiver na divisão, sobe para a Gerência). **Organograma precisa ser muito bem estruturado** → reservar o dia 21/10 inteiro para montá-lo com você. |
| D5 | ✅ Guardar e-mail institucional **só dos ativos**, só no servidor. |
| D6 | ✅ Lista de usuários numa **aba `Usuarios` da Planilha Mestre** (o projeto do colega é separado; foi só referência de boa prática). O usuário toca o projeto sozinho. |

### Perguntas originais

| ID | Pergunta | Minha sugestão |
|---|---|---|
| D1 | Login por **código no e-mail** até existir conta institucional? | Sim |
| D2 | Pedir à TI uma **conta institucional de setor** para o app e os envios? | Sim, já na segunda |
| D3 | Os 4 perfis (ADMIN, AREA, CHEFIA, LEITOR) atendem? | Sim |
| D4 | "Chefe da divisão" = primeiro nível **Divisão** acima da unidade? E se a pessoa já estiver na divisão, sobe para a Gerência? | Sim / sim |
| D5 | Guardar o e-mail institucional de **todos** os ativos (só no servidor) para notificar colaboradores? | Sim |
| D6 | A planilha do colega fica **separada** (o app só lê) ou vira a aba `Usuarios` na Mestre? | Separada, só leitura (o colega continua editando) |

## 6. Riscos

| Risco | Efeito | Mitigação |
|---|---|---|
| Cota de 100 e-mails/dia (permanente, D2) | aviso não sai | fila escalonada com orçamento diário e prioridades (seção 7) |
| Estrutura do hospital desatualizada | e-mail vai para chefe errado | Plano de Ação "divergente do CNES" + modo teste |
| App já compartilhado (ANYONE) sem login | quem tem o link vê tudo **hoje** | o login (23–24/10) é a 1ª entrega de segurança; até lá, não repassar o link |
| E-mail do colaborador errado/vazio no CNES | aviso não chega | relatório "sem e-mail" no Plano de Ação da Estrutura |

---

## 6b. Estrutura recebida (19/10/2026)
- PDF "Chefias Estrutura" (página pública "Quem é Quem" do HUB, 40 páginas escaneadas) → lido por OCR → **77 unidades em 4 níveis** com unidade-mãe, chefe, cargo e **e-mail da unidade** (`sigla@exemplo.gov.br`).
- Arquivo: `DIVGP/0 Estrutura/estrutura_inicial.csv` (fora do `src/`). Vira a carga inicial da aba `Estrutura`.
- **Avisos vão para a caixa da unidade** (não para o e-mail pessoal do chefe): sobrevive à troca de chefia e de substituto.
- A conferir: Gerências, Auditoria e Ouvidoria postas abaixo da Superintendência; UDP com e-mail `udp.hub@` (sem "-unb"?); Auditoria e Farmácia Clínica sem e-mail de unidade.

## 7. Plano escalonado de notificações (cota de ~100 e-mails/dia)

Sem conta institucional, cada e-mail conta. Regra: **nada é enviado direto; tudo entra numa fila** (aba `_FilaEnvios`), e a fila é despachada dentro de um **orçamento diário**.

### Orçamento diário (ajustável na Central)
| Reserva | E-mails/dia | Para quê |
|---|---|---|
| Login (códigos) | 20 | nunca usada por avisos — ninguém fica sem entrar |
| Avisos | 70 | despachados por prioridade |
| Margem | 10 | reenvios/testes |

### Prioridade na fila
1. **Urgente com prazo** (vence em ≤ 15 dias: banco de horas, fim de afastamento INSS).
2. **Prazo médio** (≤ 45 dias).
3. **Rotina / informativo** (reincidência, relatórios mensais).
Dentro da mesma prioridade: o prazo mais próximo vai primeiro. O que sobra passa para o dia seguinte, e a Central mostra quando cada item deve sair ("previsto para 23/10").

### Economia de e-mails
- **Agrupar sempre:** 1 e-mail por destinatário por dia, juntando todos os relatórios (o chefe recebe 1 resumo, não 5 avisos).
- **Calendário fixo por relatório** (definido com você a cada aba de ação), espalhando a carga no mês. Exemplo:

| Semana do mês | Relatório |
|---|---|
| 1ª | Banco de Horas a Expirar (45 dias antes) |
| 2ª | Registros Manuais (mês anterior) |
| 3ª | Afastamentos / INSS |
| 4ª | folga para reenvios e relatórios novos |

- Colaborador só recebe quando há providência dele; quando é só ciência, a informação vai no e-mail do chefe.
- **Despacho automático:** um gatilho diário (ex.: 8h) envia a fila do dia dentro do orçamento — funciona na conta @gmail, só não aumenta a cota.

### Calendário de envios (datas definidas — consultar antes de ligar qualquer aviso)
| Dia do mês | Relatório | Para quem | E-mails estimados | Prioridade dentro do dia | Decisão |
|---|---|---|---|---|---|
| a definir (1ª semana; aviso 45 dias antes do vencimento) | UAP › Banco de Horas a Expirar | chefias das lotações com saldo ≥ 4h | ~40–60 | prazo mais curto primeiro | D7, CLAUDE.md |
| **20** (continua nos dias úteis seguintes se a cota não der) | DIVGP › Registros Manuais | todas as unidades com ajuste manual (unidade + chefe; divisão se reincidente/Top 10) | ~60–80 | reincidentes → Top 10 → demais | D61–D66 |
| a definir | USOST › Afastados INSS | colaborador (e-mail a definir) | poucos | fim do benefício mais próximo | — |
| **20** (proposta D67) | Resumo mensal de frequência (Registros + Sem Registro + Faltas + Homologação + Horas Extras) | 1 e-mail por unidade | ~80 no total, em vez de ~5× | reincidência primeiro | proposta |

Reserva fixa: **10 e-mails/dia** para links de acesso (D55). Cota restante aparece na tela de avisos de cada relatório.

### Regra de trabalho
**Toda aba nova ou revisada que tenha ação** (Plano de Ação, aviso, minuta) só é implementada depois de perguntar ao usuário: **quem notificar, quando (antecedência/semana do mês), com que prioridade e se é agrupável.** A resposta entra no calendário acima.
