# Arquitetura — HUB de Gestão DIVGP

Mapa de onde está cada coisa. Atualizado em 12/10/2026.

## Como o app funciona

```
Relatório (.xlsx/.csv) ──► Pasta no Drive ──► botão Sincronizar ──► *_Servidor.gs importa
                                                                      │  (valida → grava → renomeia PROCESSADO_)
                                                                      ▼
                                                           Aba na Planilha Mestre
                                                                      │
Navegador:  menu (HUB_Navegacao) ──► *_Tela.html ──google.script.run──► *_Servidor.gs calcula e devolve
```

- **Servidor** (`.gs`) roda no Google: lê pastas e planilhas, calcula, envia e-mail.
- **Tela** (`.html`) roda no navegador: monta a página com o que o servidor devolve.
- Tudo o que está em `src/` vai para o Apps Script no `clasp push` (que **substitui** o projeto remoto).

## Regra dos nomes

`ÁREA_Relatório_Servidor.gs` + `ÁREA_Relatório_Tela.html`

- **ÁREA:** `HUB` (comum a todos), `DIVGP`, `UAP`, `UDP`, `USOST`.
- O Apps Script não aceita dois arquivos com o mesmo nome (mesmo sendo `.gs` e `.html`), por isso os sufixos `_Servidor` e `_Tela`.
- No editor do Apps Script os arquivos aparecem em ordem alfabética, logo agrupados por área.
- Todo arquivo começa com um cabeçalho: o que faz, funções chamadas pela tela, abas que usa.

## Arquivos

### Comum (HUB)
| Arquivo | O que faz |
|---|---|
| `Index.html` | Estrutura da página: topo com as áreas, barra lateral de submenus, um `<div class="sub-page-content">` por relatório, includes das telas |
| `HUB_Estilo.html` | Identidade visual: cores `--hub-*`, paleta dos gráficos `--hub-cat-*`, fontes, barra lateral; `corHub()` |
| `HUB_Navegacao.html` | `esc()` (escape de texto), `Exportador` (Copiar), **`HUB_AREAS`** (áreas → submenus) e `AppController` (navegação, Sincronizar). Instância global `App` |
| `HUB_PecasDeTela.html` | `PainelBase`: `kpi`, `pergunta`, `barras`, `lista`, `acao`, `card`… Todo relatório estende |
| `HUB_Servidor.gs` | `doGet`, `include`, `atualizarTodosOsModulos` (Sincronizar), IDs da DIVGP/USOST, importação segura (`lerPlanilhaTemporaria_` — lê .xlsx comum via conversão do Google, **.xlsx Strict** direto do pacote (`lerXlsxDireto_`) e **.xls "Planilha XML 2003"** direto (`lerXmlPlanilha2003_`); `validarDados_`, `substituirAbaSeValido_`) e utilitários (`normalizarCab_`, `paraData_`, `chaveMes_`, `rotMes_`, `dataBR_`, `escHtml_`) |
| `HUB_Acesso_Servidor.gs` / `HUB_Acesso_Tela.html` | **Login** por link pessoal (aba `Usuarios`), sessões, porteiro `rpc` + `ROTAS_` (quem pode chamar o quê), menu por perfil, tela Usuários e acessos, `_LogAcesso` |
| `HUB_Organograma_Servidor.gs` / `HUB_Organograma_Tela.html` | **Organograma**: aba `Estrutura` (CNES + "Quem é Quem"), nível de acesso por unidade, chefes e e-mails editáveis, `_LogEstrutura` |
| `HUB_Comunicacoes_Servidor.gs` | **Central de Comunicações**: modelos de texto editáveis (`MODELOS_PADRAO_`, aba `Modelos`, motor `renderizarModelo_`), remetente/responder-para (Propriedades `COM_*`), envio genérico `enviarEmail_` (todo relatório usa), histórico (`_LogNotificacoes`), chefias (CNES ou digitado, aba `Chefias`) |
| `HUB_Comunicacoes_Tela.html` | Telas da Central (área **Comunicações** no topo): Modelos de texto (editor com prévia) · Envios · Chefias · Configurações |

### DIVGP — Divisão de Gestão de Pessoas
| Relatório | Servidor | Tela | Aba(s) | Ficha |
|---|---|---|---|---|
| Quadro Geral | `DIVGP_QuadroGeral_Servidor.gs` | `DIVGP_QuadroGeral_Tela.html` | `Quadro-Geral` | `docs/ferramentas/quadro-geral.md` |
| Meta AOC (aba dentro de Registros Manuais) | `DIVGP_RegistrosManuais_Servidor.gs` (`getMetaAoc_`) | `DIVGP_MetaAoc_Tela.html` (`carregarEm('reg-aoc', filtros)`) | `Registros-Manuais` | usa os dados e os filtros dos Registros |
| Registros Manuais | `DIVGP_RegistrosManuais_Servidor.gs` | `DIVGP_RegistrosManuais_Tela.html` | `Registros-Manuais`, `Acoes-Registros` | `docs/ferramentas/registros-manuais.md` |
| Auditoria de Alocação | `DIVGP_AuditoriaAlocacao_Servidor.gs` | `DIVGP_AuditoriaAlocacao_Tela.html` | `Lotacionograma` | — (formato antigo) |

### UAP — Unidade de Administração de Pessoal
| Relatório | Servidor | Tela | Aba(s) | Ficha |
|---|---|---|---|---|
| (pastas no Drive) | `UAP_Pastas_Servidor.gs` | — | — | `configurarPastasUAP` roda pelo editor |
| Banco de Horas a Expirar | `UAP_BancoHoras_Servidor.gs` | `UAP_BancoHoras_Tela.html` | `UAP-Banco-Horas` (+ `Chefias`, `_LogNotificacoes`) | `docs/ferramentas/banco-horas-a-expirar.md` |

### UDP — Unidade de Desenvolvimento de Pessoal
Sem relatórios ainda.

### USOST — Unidade de Saúde Ocupacional e Segurança do Trabalhador
| Relatório | Servidor | Tela | Aba(s) | Observação |
|---|---|---|---|---|
| Afastamentos | `USOST_Afastamentos_Servidor.gs` | `USOST_Afastamentos_Tela.html` | — (lê **direto** a planilha da USOST, sem Sincronizar) | Nomes nunca saem; CID só por capítulo e só para autorizados (dono + `USOST_AUTORIZADOS`); lista do INSS só autorizados. Ficha: `docs/ferramentas/afastamentos.md` |

## Como criar um relatório novo
1. **Dados:** colocar o arquivo real em `ÁREA/<n> Nome/` (fica fora do `src/`, não sobe) e rodar o perfilador: `python3 -I scripts/perfilar.py <arquivo>`. Criar fixture sintética em `fixtures/`.
2. **Desenho:** ficha em `docs/ferramentas/<relatorio>.md` (4 números, 3 perguntas, Dados, Plano de Ação) e aprovação do usuário.
3. **Servidor:** `ÁREA_Relatorio_Servidor.gs` com cabeçalho padrão — importação (`processarNovos…`, chamada em `atualizarTodosOsModulos`) e `getPainel…(filtros)`.
4. **Tela:** `ÁREA_Relatorio_Tela.html` com `class Modulo… extends PainelBase` e `load()`.
4b. **Avisos e minutas:** acrescentar o(s) modelo(s) em `MODELOS_PADRAO_` (campos + texto padrão) e o nome do relatório em `RELATORIOS_NOMES_`; montar com `renderizarModelo_(id, valores, tabela)` e enviar com `enviarEmail_` — o texto fica editável em Comunicações › Modelos de texto.
4c. **Rota:** função de dados termina em `_` e ganha uma linha em `ROTAS_` (`HUB_Acesso_Servidor.gs`) com a área e `acao: true` se escrever.
5. **Ligar:** 1 item em `HUB_AREAS` (`HUB_Navegacao.html`), 1 `<div class="sub-page-content">` e 1 `include` no `Index.html` (antes de `HUB_Navegacao` se o módulo for criado na carga).
6. **Testar** com a prévia local (dados sintéticos) e só então `clasp push` (com confirmação).

## Pastas do projeto (fora do `src/`)
| Pasta | Conteúdo |
|---|---|
| `DIVGP/`, `UAP/`, `UDP/`, `USOST/` | Arquivos reais (LGPD: só pelo perfilador; não sobem no push; ignorados no git) |
| `fixtures/` | Dados sintéticos para testes |
| `scripts/perfilar.py` | Perfilador: estrutura e agregados de planilhas, sem expor dados pessoais |
| `docs/ferramentas/` | Fichas de desenho de cada relatório |
| `.claude/` | Skills e comandos do Claude Code |
