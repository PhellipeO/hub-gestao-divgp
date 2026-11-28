# Histórias — Estrutura, Acesso e Notificações

> Fonte: `docs/BACKLOG.md` (decisões D1–D54). Uma história por vez; cada uma cita os D# que a sustentam.

## Regras para quem constrói
1. **Uma história por vez.** Prévia local com dados sintéticos → confirmação → `clasp push` → teste no `/dev`.
2. **Segurança no servidor:** todo dado é filtrado pelo escopo da pessoa **antes** de sair do servidor; o navegador nunca recebe o que a pessoa não pode ver.
3. **Nada importante se apaga:** usuários são desativados; alterações do organograma guardam data e autor.
4. **Sem e-mail fixo no código:** todo texto vem dos modelos da Central; todo envio passa pela fila e pela cota.
5. **Regra faltando → perguntar**, não inventar. Aba com ação → perguntar quem/quando/prioridade (D8).
6. Dados reais só pelo perfilador; testes com `fixtures/`. Sem git (decisão do usuário).

## Ordem de construção (D54)

| Épico | Quando | Por quê nesta ordem |
|---|---|---|
| E0 Migração | até qui 23/10 | Tudo o que vier depois (gatilhos, links de acesso) já nasce na conta comum; evita fazer duas vezes |
| E1 Organograma | sáb–dom 25–26/10 | Acesso e notificações dependem de "quem está acima de quem" |
| E2 Acesso | sáb–dom 25–26/10 | Fecha a exposição atual (app aberto a quem tem o link) |
| E3 Notificações | semana de 27/10 | Precisa de organograma (destinatários) e de acesso (quem configura) |

---

## E0 — Migração para o Gmail comum (D9, D11–D15)
- **E0.1 Roteiro executado** (`docs/MIGRACAO.md`). *Dado* a conta comum com acesso, *quando* a propriedade de projeto, Mestre, pastas e planilha da USOST for transferida e o app reimplantado, *então* Sincronizar, os 5 relatórios e um e-mail de teste funcionam na conta nova.
- **E0.2 Nada preso à conta pessoal** (S5). IDs de pastas/planilhas em Propriedades do Script; nenhuma regra de acesso baseada em "dono do script".

## E1 — Organograma (D16–D19, D24–D25, D27–D29, D48–D50)
- **E1.1 Aba `Estrutura` a partir do CNES.** *Dado* as 86 lotações ativas do CNES e o CSV do PDF, *quando* o admin gerar a estrutura, *então* cada lotação tem nó, nível, unidade-mãe e e-mail de unidade sugeridos (sugestão por semelhança de nome), e as sem correspondência ficam marcadas.
- **E1.2 Tela Estrutura e Chefias** (3 abas). Painel = árvore expansível com situação por nó; Dados = lista editável (unidade-mãe, nível, nome/e-mail do chefe, e-mail da unidade) só para ADMIN; Plano de Ação = sem chefe · sem lugar na árvore · divergente do CNES · sem e-mail.
- **E1.3 Chefe: CNES × editado** (D19, D27). *Dado* chefe editado ≠ CNES novo, *então* vale o editado e aparece "CNES mudou: X → Y, aceitar?".
- **E1.4 Funções de árvore.** `descendentes_(nó)`, `chefeImediato_(lotação)`, `chefeDivisao_(lotação)` (1º Divisão acima; se já é Divisão, Gerência). Casos de teste obrigatórios abaixo.
- **E1.5 Filtro por organograma em todos os relatórios** (D29). Seletor em árvore; escolher um nó = ele + descendentes.
- **E1.6 Histórico de alterações** (D50): data, autor, campo, valor anterior → aba `_LogEstrutura`.

## E2 — Acesso (D20–D21, D26, D31–D39, D51–D52; P15 pendente)
- **E2.1 Aba `Usuarios`** (Email, Nome, Nó do organograma, Nível, Relatórios, Admin de área, Ativo, Link/Chave, Criado/Revogado em). Só ADMIN edita.
- **E2.2 Entrada** (D55): "Receber meu link" → link pessoal na caixa da pessoa (6 meses, reutilizável); sessão no navegador expira com 1 h sem uso / 8 h; botão Sair; limite 1 pedido/7 dias por pessoa e 10/dia; "Copiar link" para o admin; tela de entrada com o contato da DIVGP para quem perdeu o link; aviso de privacidade (D51). Sem permissão → tela "solicite acesso à DIVGP".
- **E2.3 Escopo no servidor.** `escopoDe_(usuario)`: nível 1 (Sup, Gerências, DIVGP) e UAP/UDP/USOST (D26) = tudo; Divisão/Setor = nó + descendentes; Unidade/Auditoria/Ouvidoria = só o seu. Toda função pública valida sessão e aplica o escopo.
- **E2.4 Nomes fora do escopo anonimizados** (D34); desligados pelo nome no histórico da área (D52).
- **E2.5 Menu por relatório e admin de área** (D36, D39).
- **E2.6 Sugestões do CNES** (D32–D33): novo chefe → sugerir acesso; saiu da chefia/desligado → sugerir desativar.
- **E2.7 Registro de acesso** 6 meses (D37).
- **E2.8 Funções internas privadas** (S1/S2): `processarNovos…`/`sincronizar…` terminam em `_`.

## E3 — Notificações (D7–D8, D22, D40–D47)
- **E3.1 `ConfigAvisos` por relatório:** destinatários (unidade · chefe · colaborador · chefe da divisão se grave), modo (manual/automático), calendário (semana do mês / antecedência), prioridade, critério de grave.
- **E3.2 Fila + orçamento** (`_FilaEnvios`): 1 e-mail por destinatário por dia; cota lida de `MailApp.getRemainingDailyQuota()`; o que não couber vai para o próximo dia útil.
- **E3.3 Calendário na Central:** o que sai em cada dia e quanta cota usa; bloqueia ligar um relatório que estoure um dia.
- **E3.4 Gatilho 8h dias úteis** (D41) só para relatórios em automático.
- **E3.5 Banco de Horas no motor novo** (primeiro caso real, em modo teste para o próprio Gmail comum).
- **E3.0 Comunicações lê o organograma** (D56): destinatários dos avisos = e-mail da unidade + chefe do organograma; Comunicações › Chefias vira consulta com atalho para editar no organograma; migrar a aba `Chefias` para o organograma.
- **E3.6 E-mail do colaborador** (D5): institucional do CNES, só ativos, só no servidor.

---

## Regras críticas (com casos de teste obrigatórios)

### chefeDivisao_(lotação) — D4
```
nó = unidadeDa(lotação)
se nó.tipo == 'Divisão'  → subir até o 1º nó tipo 'Gerência' e devolver
senão subir até o 1º nó tipo 'Divisão' → devolver
se não achar Divisão → devolver a Gerência acima; se não houver → Superintendência
```
| Caso | Esperado |
|---|---|
| lotação da UAP | Divisão de Gestão de Pessoas |
| lotação da UTI Adulto (Unidade → Setor de Paciente Crítico → Divisão Médica) | Divisão Médica |
| lotação da própria DIVGP | Gerência Administrativa |
| lotação do Setor de Governança (direto na Superintendência) | Superintendência |

### escopoDe_(usuario) — D20, D26, D28
| Caso | Esperado |
|---|---|
| Gerente de Atenção à Saúde | tudo (nível 1) |
| Chefe da UAP | tudo nos relatórios da UAP (D26) |
| Chefe da Divisão Médica | Divisão Médica + Setor de Paciente Crítico + UTIs… |
| Chefe do Setor de Paciente Crítico | o setor + as 6 unidades abaixo |
| Chefe da Unidade de Saúde Mental | só ela |
| Ouvidoria | só a Ouvidoria |
| Usuário desativado | nada (tela de acesso negado) |

## Checklist antes de abrir para as chefias
- [ ] Migração feita; nenhuma regra depende da conta pessoal.
- [ ] Toda função pública com sessão + escopo (testado com 1 usuário de cada nível).
- [ ] Link antigo (sem login) desativado; nova implantação `/exec`.
- [ ] Aviso de privacidade na entrada; registro de acesso funcionando.
- [ ] Modo teste das notificações desligado só relatório a relatório, com calendário sem estourar a cota.
