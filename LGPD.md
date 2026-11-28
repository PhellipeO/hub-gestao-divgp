# Plano — Autenticação, Autorização e LGPD

> Status: **adiado** (decidido em 10/10/2026). Hoje o app está implantado com acesso `MYSELF` (só o dono abre), então não há exposição. **Este plano precisa estar concluído antes de abrir o acesso para qualquer outra pessoa.**
> Itens da auditoria cobertos: S1, S2, S4, S5, S6, S7, I7.

## 1. Situação atual

| Ponto | Hoje | Risco |
|---|---|---|
| Implantação | `executeAs: USER_DEPLOYING`, `access: MYSELF` | Nenhum enquanto só o dono acessa |
| Dono do projeto | Conta pessoal `@gmail.com` | Ver seção 2: impede identificar usuários de outro domínio |
| Checagem de acesso | Nenhuma função valida quem chama | Ao abrir o acesso, todos veem tudo |
| Funções expostas | Todas as globais (inclusive `processarNovos*`, `atualizarTodosOsModulos`) | Qualquer usuário dispara a ingestão pelo console do navegador |
| Dados enviados ao navegador | Quadro Geral: nome, telefone, sexo, PCD. Registros: nome, matrícula. Quadro Geral → Cargos: lista de nomes por lotação | Dado pessoal e sensível (PCD é dado de saúde, art. 5º, II, da LGPD) |
| Escape de HTML | Não existe (`innerHTML` com dado da planilha) | XSS a partir de uma célula da planilha |
| IDs de planilha/pastas | Constantes no topo de `Código.gs` | Vazam se o código for compartilhado |

## 2. Decisão-chave: como identificar o usuário (S7)

O Apps Script só informa o e-mail de quem acessa (`Session.getActiveUser().getEmail()`) em alguns cenários. **Se o dono do script e o visitante estão em domínios diferentes (ex.: script em `@gmail.com`, servidor em `@ebserh.gov.br`), o e-mail vem vazio** quando o app executa como o dono. Sem e-mail, não dá para autorizar.

| Opção | Como funciona | Prós | Contras |
|---|---|---|---|
| **A. Projeto em conta institucional** *(recomendada)* | Transferir o projeto, a planilha mestre e as pastas para uma conta do domínio EBSERH (de preferência uma conta de serviço/setor, não pessoal). Implantar com `executeAs: USER_DEPLOYING` e `access: DOMAIN` | `getActiveUser()` funciona dentro do domínio; usuários **não** precisam de acesso à planilha; dá para mascarar no servidor | Depende da TI liberar Apps Script no domínio; exige migração de propriedade |
| B. Executar como quem acessa | `executeAs: USER_ACCESSING` | E-mail sempre disponível | Cada usuário precisa de acesso de leitura à planilha mestre, ou seja, **pode abrir a planilha crua** e o mascaramento perde o sentido |
| C. Login próprio (senha/código) | Tela de login no app, sessão em `CacheService` | Independe de domínio | Gestão de senhas, mais superfície de ataque, não recomendado |

**Pré-requisito:** perguntar à TI do HU-UnB/EBSERH se o Google Workspace institucional permite Apps Script e web apps internos, e qual é a política sobre uso de IA com código (pendência do PLANO.md).

## 3. Modelo de perfis

Perfis guardados em **Script Properties** (Projeto → Configurações → Propriedades do script), nunca no código:

| Propriedade | Conteúdo | Vê |
|---|---|---|
| `PERFIL_ADMIN` | e-mails separados por vírgula | Tudo + botão Sincronizar + logs |
| `PERFIL_DIVGP` | e-mails | Quadro Geral, Registros, Auditoria de Alocação com nomes |
| `PERFIL_USOST` | e-mails | Módulo USOST (só agregados) |
| *(qualquer outro e-mail do domínio)* | — | Acesso negado (tela "solicite acesso à DIVGP") |

Regras:
- E-mail vazio = **negado** (nunca "liberado por padrão").
- Um e-mail pode ter mais de um perfil.
- Perfil sem permissão para um módulo não recebe nem a aba no menu, nem os dados.

## 4. Implementação (ordem sugerida)

### Etapa 3.1 — Base de acesso (S1, S2)
1. Criar `Acesso.gs` com:
   - `usuarioAtual_()` → e-mail em minúsculas ou `''`.
   - `perfisDe_(email)` → lê as Script Properties (com `CacheService` por 10 min).
   - `assertPerfil_(...perfis)` → lança erro `"Acesso negado"` se o usuário não tiver nenhum dos perfis.
   - `getContextoUsuario()` (pública) → `{ email, perfis }` para o front montar o menu.
2. Renomear com `_` no final tudo o que **não** é chamado pelo front: `processarNovos*` → `processarNovos*_`, `include` fica (é usado no template, mas não expõe dado).
3. Colocar `assertPerfil_` na **primeira linha** de cada função pública:
   - `getDadosQuadroGeral`, `getDadosRegistrosManuais`, `getDadosLotacionograma` → `DIVGP`, `ADMIN`
   - `getDadosAfastamentos` → `USOST`, `ADMIN`
   - `atualizarTodosOsModulos` → `ADMIN`
4. `doGet`: se o usuário não tem nenhum perfil, devolver uma página simples de "acesso negado" (sem incluir os módulos).

### Etapa 3.2 — Minimização e mascaramento (S1, S6)
1. Criar `Lgpd.gs` com `mascararNome_`, `mascararMatricula_`, `mascararTelefone_`.
2. Por módulo:
   - **Quadro Geral:** sexo e PCD só como **contagem** (já é assim nos KPIs); garantir que nunca sai por pessoa. Telefone das chefias só para `DIVGP`/`ADMIN`.
   - **Registros:** matrícula mascarada (`***.456-*`) salvo para `ADMIN`.
   - **USOST:** suprimir ou agrupar em "Outras" as células com **menos de 3** ocorrências (lotação/cargo com 1 afastamento identifica a pessoa).
3. Regra geral: se a tela não usa o campo, **não envie**, nem mascarado.

### Etapa 3.3 — Front seguro (S4)
1. Criar `esc()` em `JS_Core.html` (troca `& < > " '`).
2. Aplicar em **todo** template com dado de planilha, inclusive `<option value="...">`.
3. Menu de topo e abas montados a partir de `getContextoUsuario()` (esconder o que o perfil não acessa; a proteção real continua no servidor).

### Etapa 3.4 — Configuração e rastreio (S5, I7)
1. Mover `ID_PLANILHA_DIVGP` e os `ID_PASTA_*` para Script Properties (`Config.gs` com `cfg_('ID_PLANILHA_DIVGP')`).
2. Criar aba `_LogAcesso` (data, e-mail, função chamada) e `_LogIngestao` (data, e-mail, arquivo, linhas). **Sem** dado pessoal de terceiros no log.
3. Revisar o compartilhamento no Drive: planilha mestre e pastas [01]–[04] só com o dono/conta de serviço e ADMIN.

## 5. Testes antes de abrir o acesso
Com uma implantação de **teste** (não a de produção) e dados de `fixtures/`:

| Cenário | Esperado |
|---|---|
| E-mail sem perfil | Página "acesso negado"; chamar `google.script.run.getDadosQuadroGeral()` pelo console devolve erro |
| Perfil `USOST` | Só vê USOST; chamadas às funções DIVGP falham |
| Perfil `DIVGP` | Vê módulos DIVGP; não vê botão Sincronizar; `atualizarTodosOsModulos()` pelo console falha |
| `ADMIN` | Vê tudo e sincroniza |
| Célula com `<img src=x onerror=alert(1)>` no nome (fixture) | Texto aparece literal, nada executa |
| USOST com lotação de 1 afastamento | Não aparece isolada |

## 6. Abertura do acesso (checklist final)
- [ ] Decisão da seção 2 tomada e migração feita (se opção A)
- [ ] Etapas 3.1 a 3.4 concluídas e testes da seção 5 passando
- [ ] Listas de perfis preenchidas nas Script Properties
- [ ] Compartilhamento do Drive revisado
- [ ] Nova implantação com `access: DOMAIN` (ou equivalente)
- [ ] Itens S1, S2, S4, S5, S6, S7, I7 marcados na `AUDITORIA.md`
- [ ] Registro simples do tratamento de dados (finalidade, base legal: execução de políticas públicas / obrigação legal, responsáveis) para o encarregado de dados (DPO) da EBSERH

## Decisões em aberto
1. Opção A, B ou C da seção 2 (depende da TI).
2. Quem são os ADMIN e quem entra em cada perfil.
3. Limite de supressão da USOST (sugestão: menos de 3).
4. Se o telefone das chefias deve continuar no painel.
