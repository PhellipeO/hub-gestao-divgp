# Backlog: HUB de Gestão DIVGP — Estrutura, Acesso e Notificações

> Documento vivo, montado em rodadas de perguntas e respostas.
> Objetivo: deixar as regras explícitas para que a IA construa sem inventar.
> Status: **rodadas concluídas** (19/10/2026) → histórias em `docs/HISTORIAS.md`. Aguardando "pode começar". Nenhum código novo destes temas até o backlog fechar.
> Contexto: `PLANO_2_SEMANAS.md` (cronograma) · `MEMORIA.md` (estado do app) · `LGPD.md`.

## Visão

O HUB já transforma planilhas de RH em painéis. Esta etapa faz o app **saber quem é quem no hospital** e **agir**. Pilares:

1. **Estrutura:** organograma editável do HUB-UnB. Diz quem chefia o quê e acima de quem.
2. **Acesso:** cada pessoa entra com login próprio e vê só o que o perfil permite.
3. **Notificações:** avisos ao colaborador, ao chefe imediato e ao chefe da divisão, dentro da cota de ~100 e-mails/dia.

**Dor de origem:** o app foi compartilhado com algumas pessoas sem login (quem tem o link vê tudo). As notificações dependem de saber quem chefia cada unidade, e o CNES não diz a hierarquia. O usuário toca o projeto sozinho, sem conta institucional.

## O terreno (o que já existe e afeta o plano)

| Ponto | Situação hoje | Por que importa |
|---|---|---|
| Acesso | `ANYONE` + executa como o dono (@gmail) | Quem tem o link vê tudo, inclusive nomes e o capítulo do CID. O Google **não informa** o e-mail de visitantes @ebserh. |
| Cota de e-mail | ~100/dia (conta @gmail); `MailApp.getRemainingDailyQuota()` informa o saldo | Login e avisos disputam a mesma cota |
| Chefias | CNES: `FuncaoChefia` + `EmailChefia` (col. BI) só de chefias; aba `Chefias` com e-mail digitado por lotação | Diz **quem** é chefe, não **acima de quem** |
| Central de Comunicações | Modelos editáveis, envio com prévia, log `_LogNotificacoes` | Base do motor de notificações |
| Estrutura | PDF público "Quem é Quem" lido por OCR → 77 unidades, 4 níveis, e-mail de cada unidade (`DIVGP/0 Estrutura/estrutura_inicial.csv`) | Carga inicial do organograma |
| Lotações do CNES | 86 lotações com ativos | Os nomes **não** batem 1:1 com as 77 unidades do organograma → precisa de "de-para" |

---

## Rodada 0: decisões já tomadas (19/10/2026)

| # | Tema | Decisão |
|---|------|---------|
| D1 | Login | Por e-mail + código enviado ao e-mail (sem conta Google institucional). |
| D2 | Conta institucional | **Não haverá.** Cota de ~100 e-mails/dia e login próprio são permanentes. |
| D3 | Perfis | ADMIN · AREA (UAP/USOST/UDP) · CHEFIA (sua unidade e as abaixo) · LEITOR (só agregados). |
| D4 | Chefe da divisão | Primeiro nível **Divisão** acima da unidade; se a pessoa já é da divisão, sobe para a Gerência. O organograma precisa ser muito bem estruturado. |
| D5 | E-mail do colaborador | Guardar o institucional (CNES, col. BI) **só dos ativos**, só no servidor. |
| D6 | Lista de usuários | Aba `Usuarios` na Planilha Mestre. O usuário toca o projeto sozinho. |
| D7 | Notificações | Fila escalonada com orçamento diário e prioridade; calendário por semana do mês; um e-mail por destinatário por dia. |
| D8 | Regra de trabalho | Ao criar ou revisar aba com ação: **perguntar quem/quando/prioridade/agrupar** antes de implementar. |

### Consequências técnicas
- Toda função pública do servidor recebe e valida uma sessão; sem sessão válida → nenhum dado.
- A cota precisa ser medida antes de cada envio e ficar visível (Central).
- O motor de destinatários lê a aba `Estrutura`, nunca o CNES direto.

### Pendências
- [ ] P1. Login: senha pessoal criada no 1º acesso (1 código por pessoa, uma vez) **ou** código a cada entrada? *(Recomendação: senha, porque o login sai da cota.)* → Rodada 2
- [ ] P2. Avisos para a **caixa da unidade** (`sigla.hub-unb@`) ou para o e-mail pessoal do chefe? *(Recomendação: caixa da unidade, porque sobrevive à troca de chefia.)* → Rodada 1

---

## Rodada 1: Organograma (respondida em 19/10/2026)

### Decisões

| # | Tema | Decisão |
|---|------|---------|
| D16 | Topo | Superintendência é o nível mais alto. As Gerências ficam abaixo dela. |
| D17 | Base das unidades | As **86 lotações do CNES** são a base (o PDF pode estar desatualizado). O PDF serve só para montar a hierarquia e os e-mails de unidade. |
| D18 | Lotação sem unidade | Fica ligada à unidade-mãe mais próxima (ex.: posto de enfermagem → Divisão de Enfermagem). |
| D19 | Chefe: CNES × sistema | **O CNES é o mais atualizado e é a origem**, mas o nome e o e-mail do chefe (e o e-mail da unidade) são **editáveis no sistema**, de forma fácil. |
| D20 | Níveis de acesso pelo organograma | **Nível 1 (acesso total):** Superintendente, Gerências e DIVGP. **Nível 2:** Divisão → vê a divisão e os setores/unidades abaixo. **Nível 3:** Setor/Unidade → cada um vê o seu. **Auditoria e Ouvidoria:** só as próprias unidades. |
| D21 | Acesso editável por pessoa | O acesso é concedido **por pessoa (e-mail)** e precisa ser editável, para ir adaptando conforme o sistema cresce. O organograma sugere o nível; o admin pode mudar. |
| D22 | Destino dos avisos | **Os dois:** e-mail da unidade + e-mail do chefe. |
| D23 | Substitutos | Fica para o futuro. |
| D24 | Quem edita o organograma | Só ADMIN por enquanto. |
| D25 | E-mails de unidade | Manter como vieram (ex.: UDP = `udp@exemplo.gov.br`), todos editáveis na tela. |

### Consequências técnicas
- A aba `Estrutura` nasce das **86 lotações do CNES**: cada lotação recebe unidade-mãe, nível e e-mail de unidade (sugeridos a partir do PDF e conferidos pelo admin).
- Campos de chefe e de e-mail têm **dois valores**: o que veio do CNES e o editado. Mostra-se o editado quando existir, com aviso "diferente do CNES". (Ver P10: o que acontece na próxima importação.)
- **D3 revisada pela D20/D21:** os perfis deixam de ser só ADMIN/AREA/CHEFIA/LEITOR. O acesso tem **duas dimensões**: (1) **quais dados** (escopo no organograma: tudo · minha divisão · minha unidade); (2) **quais relatórios** (ver P9).
- Destinatários de um aviso = e-mail da unidade + e-mail do chefe, sem repetir o mesmo endereço (conta 1 na cota).

### Pendências
- [x] P9 → **D26.** Áreas que atendem o hospital inteiro: a UAP, a USOST e a UDP são unidades (nível 3), mas os relatórios delas (Banco de Horas, Afastamentos…) cobrem **o hospital todo**. Elas veem os relatórios da própria área com o hospital inteiro? *(Recomendação: sim, separando "quais relatórios" de "de quais unidades".)*
- [x] P10 → **D27.** Quando chegar um CNES novo e o chefe editado for diferente: manter o editado ou trocar pelo CNES? *(Recomendação: manter o editado e mostrar o alerta "CNES mudou: X → Y, aceitar?".)*
- [x] P11 → **D28.** "Setor/Unidade, cada um vê o seu": um **Setor** vê também as unidades abaixo dele (ex.: Setor de Paciente Crítico → UTIs)? *(Recomendação: sim, como a Divisão.)*
- [~] P12 → depois. Auditoria e Farmácia Clínica sem e-mail de unidade: ver depois.

---

## Rodada 2: Pessoas e acessos (respondida em 19/10/2026)

### Decisões

| # | Tema | Decisão |
|---|------|---------|
| D26 | Áreas transversais (P9) | **UAP, UDP e USOST veem o hospital inteiro** nos relatórios. |
| D27 | CNES novo × chefe editado (P10) | Mantém o editado e mostra o alerta "CNES mudou: X → Y, aceitar?". |
| D28 | Setor (P11) | O Setor vê as unidades abaixo dele. |
| D29 | Organograma também é **filtro** | Em todo relatório, filtrar por qualquer nó da árvore puxa ele e tudo abaixo (ex.: gerente escolhe a sua Gerência e vê todos os departamentos dela). O filtro só oferece os nós que a pessoa pode ver. |
| D30 | Login (P1) | **Nem senha nem código a cada entrada.** Buscar outra solução (P13). |
| D31 | Quem cadastra | Só o admin, na aba `Usuarios`. |
| D32 | CNES sugere acesso | Novo chefe no CNES → o sistema **sugere** o acesso; o admin confirma. |
| D33 | Saída | O CNES **sugere desativar** quem deixou a chefia ou foi desligado; o admin confirma. Nada é apagado: o histórico das ações fica. |
| D34 | Nomes | Chefe vê **nomes da própria área** (precisa controlar a equipe). Outras unidades: **anonimizadas**. |
| D35 | Dado de saúde (USOST) | Definir **relatório a relatório** com a USOST: o que é geral (todos veem), o que é só USOST e o que é ambos. Em tese, Superintendência e Gerências veem. |
| D36 | Administradores | O usuário + chefes da **UAP, UDP e USOST**. |
| D37 | Registro de acesso | Guardar **6 meses**. |

### Consequências técnicas
- Função única `escopoDe_(usuario)` → lista de lotações que a pessoa pode ver (nó da árvore + descendentes). Todo relatório filtra por ela **no servidor**, antes de devolver dados.
- O seletor de filtro do organograma é o mesmo componente em todas as telas.
- Anonimização fora do escopo: nome → código, como no Afastamentos Geral.
- Admin de área (chefes UAP/UDP/USOST): administra **os relatórios e avisos da própria área**; organograma e usuários continuam com o usuário (D24) — confirmar (P14).
- Cada relatório novo da USOST nasce com a pergunta "geral / só USOST / ambos" (D35), assim como a pergunta de notificação (D8).

### Pendências
- [~] P13 → **D38** (com alerta P15). Login sem senha e sem código (D30): ver opções na conversa. *(Recomendação: **link pessoal de acesso**.)*
- [x] P14 → **D39.** Os chefes da UAP/UDP/USOST como admin: podem também mexer no organograma e nos usuários, ou só nos relatórios e avisos da própria área? *(Recomendação: só da própria área; organograma e usuários com você.)*

---

## Rodada 3: Notificações e cota (respondida em 19/10/2026)

### Decisões

| # | Tema | Decisão |
|---|------|---------|
| D38 | Login (P13) | **Link de acesso** + aba `Usuarios` com quem está liberado. Como o usuário descreveu: quem tem o link e informa um e-mail liberado (pessoal ou da unidade) entra. **Ver alerta P15.** |
| D39 | Admins de área (P14) | Chefes da UAP/UDP/USOST administram **só os relatórios e avisos da própria área**. Organograma e usuários: com o usuário. (Na conversa o usuário cogitou deixá-los mexer no organograma; decisão final: só a própria área, combinando antes.) |
| D40 | Disparo | **Duas opções por relatório:** "Enviar" (com prévia e revisão) e "Automático". Começa no manual; o automático é ligado relatório a relatório. |
| D41 | Horário | Automático às **8h, em dias úteis**. |
| D42 | Destinatários flexíveis | Para **cada relatório/menu** se define quem recebe: só o chefe, chefe + colaborador, ou outros. Configurável, não fixo no código. |
| D43 | Chefe da divisão | Recebe **só os graves ou reincidentes**. |
| D44 | Cota | Escalonar **antes**: cada relatório tem data/semana própria no calendário, para nunca cair tudo no mesmo dia. |
| D45 | Lembretes | **Fora por enquanto.** Um aviso por vez; lembretes depois. |
| D46 | Respostas | Lidas no Gmail comum por enquanto. |
| D47 | Prioridade | Definida relatório a relatório, cada um com **prazo bem definido** (entra na pergunta de notificação, D8). |

### Consequências técnicas
- Configuração de notificação **por relatório** (aba `ConfigAvisos`): destinatários (unidade/chefe/colaborador/chefe da divisão se grave), modo (manual/automático), semana do mês ou antecedência, prioridade, critério de "grave".
- Gatilho diário às 8h (dias úteis) que só despacha os relatórios em modo automático e a fila pendente, dentro do orçamento.
- Calendário de envios visível na Central (o que sai em cada dia e quanto da cota usa), para escalonar antes de ligar um relatório novo.

### Pendências
- [ ] P15. **Alerta de segurança sobre D38:** se bastar o link + um e-mail da lista, qualquer pessoa com o link entra digitando um e-mail **público** (os e-mails das unidades estão no site "Quem é Quem"). Isso não protege os nomes nem os dados de saúde. *(Recomendação: **link pessoal secreto** — cada pessoa recebe um link só dela, que já a identifica; não digita e-mail. Repassou o link? Você revoga e gera outro num clique.)*

---

## Rodada 4: Manutenção, LGPD e escopo (respondida em 19/10/2026)

### Decisões

| # | Tema | Decisão |
|---|------|---------|
| D48 | CNES | Atualizado **mensalmente**. |
| D49 | Lotação nova | Nada provisório: toda lotação vem do CNES; a que não tiver lugar na árvore aparece no Plano de Ação do organograma para o admin encaixar. |
| D50 | Histórico do organograma | Guardar **data e autor** de cada alteração (sem versões completas). |
| D51 | Aviso de privacidade | Texto curto na entrada: acesso restrito, uso interno da gestão, acessos registrados. |
| D52 | Desligados em relatórios antigos | Aparecem **pelo nome** para quem tem acesso à área (histórico de gestão). |
| D53 | Fora desta etapa | **Substitutos** (relatórios de substituição são muito quebrados), lembretes, ciência no app, resposta automática, relatórios novos. |
| D54 | Ordem e prazos | **Migração até qui 23/10** · **fim de semana 25–26/10: organograma + login** · **semana de 27/10: notificações**. (Revisa D11 e o cronograma do `PLANO_2_SEMANAS.md`.) |

### Pendências
- [x] P15 → **D55 (confirmada 19/10/2026, com 1 h de inatividade).** Login = **link pessoal pedido pela própria pessoa**:
  - Admin (ou admin de área) só cadastra o e-mail em `Usuarios`. A pessoa clica em "Receber meu link", digita o e-mail; se estiver na lista, o link vai para **a caixa dela** (e-mail público digitado por terceiro não dá acesso: o link chega na caixa do dono).
  - **O link fica no Outlook da pessoa e vale 6 meses, reutilizável**: entrar de novo = clicar no mesmo e-mail (cota zero).
  - **Computadores compartilhados (navegador não é limpo):** a sessão no navegador **expira após 1 h sem uso** e no máximo em 8 h; botão **Sair** visível. Reentrar = clicar no link do Outlook, sem gastar cota.
  - **Proteção da cota:** 1 pedido de link por pessoa a cada 7 dias (senão: "procure 'HUB DIVGP' no seu e-mail") + teto de 10 links/dia; avisos nunca ficam sem cota.
  - Saída sem cota: "Copiar link" na aba `Usuarios` para mandar pelo Outlook/Teams.
  - Desativar na lista corta o acesso na hora.
  - **Perdeu o e-mail com o link:** pedir de novo (limite acima) **ou** falar com a DIVGP (administradora do sistema), que usa "Copiar link" e envia pelo Outlook/Teams. A tela de entrada mostra esse contato.

---

## Tema extra: Migração para o e-mail comum (registrado em 19/10/2026)

**Fato:** o usuário criou um **e-mail comum** para as chefias. Até agora, tudo roda na conta **pessoal** dele: o projeto Apps Script, a Planilha Mestre, as pastas do Drive, os envios, o `clasp` e o acesso à planilha da USOST. Em algum momento, tudo isso vai para a conta comum.

| # | Tema | Decisão |
|---|------|---------|
| D9 | Migração | A conta pessoal deixa de ser dona do HUB; a dona passa a ser a conta comum. Data a definir. |

| ~~D10~~ | ~~Tipo da conta comum~~ | ~~Outlook~~ → **revisada pela D15** (eu tinha entendido errado). |
| D11 | Quando | Migrar **neste fim de semana** (24–26/10/2026). (P4) |
| D12 | Papel | A conta comum (Gmail) é **dona de tudo e remetente**. (P5) |
| D13 | Senha | Alguns colegas terão a senha da conta comum. (P6) |
| D14 | Planilha da USOST | Também passa para a conta nova. Transferência feita pelo dono atual da planilha. |
| D15 | Fluxo de e-mail | **A conta comum é um Gmail.** Tudo fica nele (Drive, Planilha Mestre, Apps Script, envio). Os **destinatários** (chefias e colaboradores) usam e-mail **@ebserh.gov.br / @hubrasil.gov.br, que é Outlook**. O fluxo é Gmail → Outlook. (19/10/2026) |

### Consequências de D11–D15
- Conta Google comum = dona de tudo; sem risco de "falsificar" o domínio @ebserh (o remetente é o próprio @gmail.com). O teste de entrega (P7) vira só uma conferência: 1 e-mail para um colega @ebserh para ver se não cai no lixo eletrônico do Outlook.
- Cota continua ~100/dia (Gmail comum, D2 mantida); login próprio continua (D1 mantida).
- Respostas das chefias voltam para o Gmail comum.
- **Senha compartilhada (D13):** quem fez o quê vem do **login do app (D1)**, com o e-mail de cada colega na aba `Usuarios`. Ativar verificação em duas etapas no Gmail comum; trocar a senha quando alguém sair da equipe.
- Conteúdo dos e-mails pensado para o **Outlook**: HTML simples (tabelas, sem CSS avançado), assunto claro, nome do remetente "HUB DIVGP", para não cair no lixo eletrônico.

### O que muda de dono (inventário)
| Item | Como migra | Cuidado |
|---|---|---|
| Projeto Apps Script | transferir a propriedade ou recriar com `clasp` na conta nova | **a URL `/exec` muda** se a implantação for refeita → avisar quem usa |
| Planilha Mestre (`1-Nk6U0…`) | transferir a propriedade no Drive | o ID não muda; o código continua apontando para ela |
| Pastas do Drive (DIVGP [01]–[03], UAP 1–9) | transferir a propriedade | o ID não muda |
| Planilha da USOST | **não é nossa**: pedir à USOST para compartilhar com a conta comum | sem isso, o Afastamentos Geral para de atualizar |
| Propriedades do Script (IDs da UAP, `USOST_AUTORIZADOS`, MS/SES, remetente) | conferir/copiar se o projeto for recriado | se o projeto for transferido, elas vão junto |
| Gatilhos (o envio diário da fila, quando existir) | recriar na conta nova | gatilhos são da pessoa, não do projeto |
| Autorizações (Drive, Gmail, Planilhas) | autorizar de novo com a conta comum | na 1ª execução |
| `clasp` | `clasp login` com a conta comum | no computador de quem publica |
| Remetente dos e-mails | passa a ser a conta comum | é o principal ganho: e-mail institucional da equipe, não pessoal |
| Cota de e-mail | se for @gmail: continua ~100/dia; se for Google Workspace: ~1.500 | muda D2/P1 se for Workspace |
| "Dono" nas regras de acesso | hoje o dono vira autorizado automaticamente (ex.: USOST) | com login próprio (D1), o dono deixa de ser exceção |

- [ ] P7. Conferência de entrega: do Gmail comum, 1 e-mail de teste para 2–3 colegas @ebserh. Chegou na Caixa de Entrada ou no Lixo Eletrônico do Outlook?

### Consequências técnicas
- Nada pode estar "preso" à conta pessoal no código: IDs em Propriedades do Script (item S5 da auditoria), sem e-mail pessoal fixo.
- Construir login, fila e gatilhos **pensando na troca de dono**: um roteiro de migração testado (`docs/MIGRACAO.md`) faz parte da entrega.
- Melhor migrar **antes** de abrir para mais pessoas e de ligar envios automáticos: menos URLs para trocar e menos gatilhos para recriar.

### Pendências
- [x] P3 → **D10.** Tipo da conta comum: @gmail.com, @ebserh.gov.br (Google Workspace) ou outra (Outlook/Exchange)? *(Muda tudo: se for Workspace do domínio EBSERH, voltam o login automático do Google e a cota maior.)*
- [x] P4 → **D11.** Quando migrar? *(Recomendação: na 1ª semana, antes do login e das notificações, porque evita fazer duas vezes.)*
- [x] P5 → **D12.** A conta comum é **dona de tudo** ou só **remetente** dos e-mails (o app fica na pessoal)? *(Recomendação: dona de tudo; app de equipe não pode depender de conta pessoal.)*
- [x] P6 → **D13.** Quem mais tem a senha da conta comum? *(Afeta a auditoria: o log precisa dizer **quem** agiu, não só "a conta comum".)*

---

## Decisões durante a construção

| # | Tema | Decisão |
|---|------|---------|
| D56 | Organograma × Comunicações (20/10/2026) | **O organograma é a base** de chefes e e-mails (unidade e chefe). **Comunicações continua** como lugar da comunicação em si (modelos, envios, histórico). A tela Comunicações › Chefias passa a **mostrar os dados do organograma** (com atalho "editar no organograma"), sem cadastro próprio; o que já foi digitado na aba `Chefias` migra para o organograma. Cada menu/relatório mantém a sua ação (D42). Fazer junto com E3. |
| D58 | Quem entra (21/10/2026, aprovada) | Acesso **por pessoa**, pelo e-mail pessoal. **Caixa da unidade não dá acesso** (colaboradores também a usam). CNES não é a lista de acesso (interinos fora do CNES, rotatividade alta, CNES sem regularidade) — revisa D32/D33. |
| D59 | Lista única (21/10/2026, aprovada) | **A aba `Usuarios` é o único lugar de edição** (mais fácil mexer em lista). Cada linha: e-mail, nome, unidade, **papel** (Chefe titular · Chefe interino · Equipe · Outro), ativo. **O organograma reflete a lista:** o chefe mostrado em cada unidade e o e-mail usado nos avisos vêm da linha "Chefe" daquela unidade (o CNES só sugere quando não houver). |
| D60 | Pedido de acesso (21/10/2026, aprovada) | Quem não está na lista recebe mensagem clara e pode **Solicitar acesso** (nome, unidade, papel); o pedido aparece em Usuários e acessos › Pedidos (Liberar/Recusar), sem gastar e-mail; 1 pedido por e-mail por semana. |
| D61 | Registros Manuais — conteúdo do aviso (21/10/2026) | No modelo do Banco de Horas: 1 e-mail por unidade com **curva dos últimos 6 meses**, **tabela de cargos × ajustes** e **lista nominal dos reincidentes** (foco). Modelos `REG_AVISO_CHEFIA` e `REG_MINUTA_SEI` editáveis na Central. |
| D62 | Registros Manuais — quem recebe | E-mail da unidade + chefe da lista; chefia da divisão só com reincidentes ou Top 10 (D43). |
| D63 | Registros Manuais — quais unidades | **Todas** as que tiveram registro manual no mês (1 e-mail por unidade). |
| D64 | Registros Manuais — quando | **Dia 20** de cada mês. Se a cota não der, continua nos dias úteis seguintes. Calendário geral em `PLANO_2_SEMANAS.md` §7. |
| D65 | Registros Manuais — modo e prioridade | Prévia + Enviar agora; automático depois (E3). Ordem: reincidentes → Top 10 → demais. Reserva de 10 e-mails/dia para links de acesso. |
| D66 | Registros Manuais — minuta SEI | Sim, para unidades com reincidentes. |
| D68 | Quadro Geral — chefias no Plano de Ação (21/10/2026) | "Lotações sem chefia" e "mais de 40 pessoas por chefia" são **só acompanhamento, sem aviso por e-mail**. |
| D69 | Duas abas de ação (21/10/2026) | Relatório com ação tem **Plano Auto** (avisos às chefias: prévia, envio, data registrada sozinha) e **Plano de Auditoria** (processos: reunião, SEI, observações, feito). Aplicado em Registros Manuais. |
| D70 | Fator de Bradford (22/10/2026) | No Afastamentos Geral (planilha atual da USOST), aba Dados: B = S² × D, últimos 12 meses até o fim do período, só atestado médico e odontológico, atestados emendados = 1 episódio; faixas Normal ≤50 · Atenção 51–200 · Alto 201–500 · Crítico >500. **Só dado, sem nomes, sem plano de ação** (planos no futuro). Uso: triagem para acolhimento pela USOST. |
| D71 | Arquivo do ponto × Afastamentos Geral (23/10/2026) | O export de afastamentos do ponto **complementa** a planilha da USOST (que segue com CID/capítulo). E3 (fila/automático): **prazos a avaliar depois**. |
| D67 | Consolidar frequência (proposta) | Avisos ligados à **frequência** (Registros Manuais, Sem Registro no Ponto, Faltas Injustificadas, Pontos Homologados, Horas Extras) podem virar **um único "Resumo mensal de frequência" por unidade no dia 20**, com uma seção por relatório — 1 e-mail por unidade em vez de até 5. Banco de Horas fica separado (data própria). Decidir quando o 2º relatório de frequência entrar. |
| D57 | Visual do organograma (20/10/2026) | Superintendência no topo, "ligados direto" numa faixa, Gerências lado a lado; seletor de nível como botão colorido (azul total, verde área, amarelo só a unidade) à direita; sem "✓". |

---

## Ideias para depois da v1
- Chefe confirmar ciência do aviso dentro do app.
- Organograma visual exportável (PDF/imagem) para apresentações.

## Próximo passo
Fechadas as rodadas → `docs/HISTORIAS.md` (épicos e histórias em ordem de construção).
