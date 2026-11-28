# HUB de Gestão — DIVGP

Painéis de Gestão de Pessoas para hospital universitário, feitos em **Google Apps Script**. O HUB lê as planilhas operacionais da Divisão de Gestão de Pessoas (quadro de pessoal, ponto, banco de horas, afastamentos, lotacionograma) e as transforma em telas simples: **Painel · Dados · Plano de Ação**.

Desenvolvido para a DIVGP do HU-UnB (Rede Ebserh). Este repositório traz **só o código e a documentação**: nenhum dado real, e os IDs de planilhas, pastas e e-mails foram trocados por marcadores.

## O que tem

| Área | Relatório | O que mostra |
|---|---|---|
| DIVGP | Quadro Geral | Ativos e desligados por lotação, cargo e vínculo; chefias e especialidades |
| DIVGP | Quantitativo por Vínculo | Contagem por vínculo e especialidade |
| DIVGP | Registros Manuais + Meta AOC | Ajustes manuais de ponto, reincidentes, evolução rumo à meta de 5% e cenários "e se atuarmos?" |
| DIVGP | Auditoria de Alocação | Carga semanal contratada × horas distribuídas nos setores (Lotacionograma) |
| UAP | Banco de Horas a Expirar | Saldos que vencem, com aviso às chefias |
| USOST | Afastamentos | Afastamentos anonimizados (CID só para autorizados) |
| Comum | Organograma e acessos · Central de Comunicações · Legislação e Normas | Estrutura, login por link pessoal, modelos de e-mail, busca nas normas públicas do gov.br |

## Como funciona

- **Stack:** Apps Script (V8, HtmlService) · Bootstrap 5.3 · Bootstrap Icons · Chart.js 4 · [clasp](https://github.com/google/clasp). Sem build: `src/` é exatamente o que vai ao Apps Script.
- **Drop & Sync:** cada relatório tem uma pasta no Drive. O arquivo (.xlsx, .xls, .csv) é validado pelo cabeçalho, gravado numa aba da Planilha Mestre e renomeado com `PROCESSADO_`.
- **Acesso:** login por link pessoal e um "porteiro" único (`rpc` + `ROTAS_` em `HUB_Acesso_Servidor.gs`). Toda função de dados termina em `_` e só é alcançável por uma rota com permissão.
- **LGPD:** dado pessoal/sensível só sai do servidor depois da checagem de acesso; grupos com menos de 3 pessoas aparecem como "<3". Plano completo em [`LGPD.md`](LGPD.md).

## Estrutura

```
src/          código do Apps Script (ÁREA_Relatório_Servidor.gs + ÁREA_Relatório_Tela.html)
scripts/      perfilar.py — mostra só a estrutura de uma planilha (sem ler valores pessoais)
fixtures/     planilhas sintéticas (pessoas fictícias) para testes
docs/         backlog, fichas de cada relatório, mapa do sistema
ARQUITETURA.md  mapa dos arquivos e roteiro para criar relatório novo
MEMORIA.md      diário e decisões do projeto
```

## Como usar

1. Crie um projeto no Apps Script e uma Planilha Mestre no Google Drive.
2. Instale o clasp (`npm i -g @google/clasp`), faça `clasp login` e crie um `.clasp.json` com o `scriptId` do seu projeto e `"rootDir": "src"`.
3. Troque os marcadores (`ID_DA_PLANILHA_MESTRE`, `ID_DA_PASTA_...`, `ID_DA_PLANILHA_USOST`, `ID_DA_IMAGEM_DO_LOGO`, e-mails `@exemplo...`) pelos seus valores — estão no topo de `src/HUB_Servidor.gs`, `src/UAP_Pastas_Servidor.gs`, `src/USOST_Afastamentos_Servidor.gs` e `src/Index.html`.
4. `clasp push`, depois **Implantar → Nova implantação → App da Web**.
5. Rode uma função pelo editor uma vez para autorizar os escopos (Drive, Planilhas, e-mail, acesso a sites externos).

As colunas esperadas de cada planilha estão nas fichas em `docs/ferramentas/` e no `CLAUDE.md`.

## Dados

**Nunca versione dados reais.** O `.gitignore` bloqueia as pastas `DIVGP/`, `UAP/`, `UDP/`, `USOST/` e planilhas fora de `fixtures/`. Para testar, use as planilhas sintéticas de `fixtures/`.

## Licença

[MIT](LICENSE).
