# Ferramenta: Registros Manuais de Ponto — DIVGP

> **Implementado em 10/10/2026 (1ª versão).** Painel: Registros manuais (vs. mês anterior) · Pessoas com ajuste manual · Peso do ajuste manual (manual ÷ (manual + relógio), só entre quem teve ajuste — o arquivo não traz quem não teve) · Reincidentes (3 meses seguidos) | Quais unidades mais registram? (faixas Top 1–10/11–20/21–30/Demais) · Como evoluiu? · Quais cargos? | Dados: ranking de pessoas (botão "Só reincidentes"), **reincidentes por unidade** (unidades ordenadas pela quantidade de reincidentes, cada uma com as pessoas e os ajustes mês a mês da janela), evolução mensal unidade × cargo, resumo por cargo, detalhamento por unidade (todos com Copiar) | Plano de Ação: reunião, SEI e observação por unidade e mês, salvos na aba `Acoes-Registros`.
> Ainda não: limite de triagem, e-mail à chefia e minuta SEI (dependem da Central de Comunicações). As seções abaixo são o desenho original.

> Ficha de desenho (rascunho para validação). 💡 = sugestão a confirmar.
> Mesma estrutura vale para as próximas ferramentas (UAP: homologação de frequência; USOST: afastados INSS).

## 1. Objetivo
Reduzir ajustes manuais de ponto, identificando lotações e colaboradores com uso excessivo e acionando as chefias até a regularização.

## 2. Entrada de dados
| Item | Definição |
|---|---|
| Arquivo | CSV `;` exportado do sistema de ponto, 1 linha por colaborador por mês |
| Colunas | Sigla, Ano, Mes, Nome, Matricula, Cargo, Lotacao, Total_Biometrico, Total_Manual |
| Onde | Pasta `[02] DIVGP - Registros Manuais` → botão Sincronizar |
| Frequência | 💡 Mensal, até o dia 10 do mês seguinte |
| Reenvio do mesmo mês | 💡 Substitui o mês (não duplica) |

## 3. Painel (o que a gestão vê)
**KPIs (topo)**
| KPI | Fórmula | Alerta |
|---|---|---|
| Registros manuais no mês | Σ Total_Manual (mês) | ▲ vs. mês anterior |
| Conformidade biométrica | Σ Biométrico / (Σ Biométrico + Σ Manual) × 100 | 💡 < 90% |
| Lotações acima do limite | nº de lotações com manuais > limite | > 0 |
| Reincidentes | colaboradores com manuais em 3 meses seguidos | > 0 |

**Gráficos**
| Gráfico | Eixos | Decisão que apoia |
|---|---|---|
| Linha — evolução mensal | X: MM/AAAA · Y: total manual | A política está funcionando? |
| Barra horizontal — ranking de lotações | X: total manual · Y: lotação (top 15) | Onde agir primeiro |
| Mapa de calor — lotação × mês | célula = total manual | Problema pontual ou crônico? |
| Barra horizontal — por cargo | X: total · Y: cargo | Padrão por categoria (ex.: plantonistas) |

**Dados (aba de exploração):** tabela colaborador × mês com busca, filtros (Ano, Mês, Lotação, Cargo) e copiar para Excel.

## 4. Rotina pós-dados (Plano de Ação)
```
Sincroniza mês ──► Triagem ──► 1ª notificação ──► Acompanhamento (mês seguinte)
                    │              (chefia)            │
                    │                                  ├─ abaixo do limite 2 meses ──► RESOLVIDO
                    │                                  ├─ reincide ──► 2ª notificação / reunião
                    │                                  └─ reincide 3 meses ──► PROCESSO SEI
```
| Passo | Gatilho | Ação no app | Status |
|---|---|---|---|
| 1. Triagem | Lotação com manuais > 💡 limite configurável (ex.: 10/mês) | Entra na lista do Plano de Ação | Pendente |
| 2. 1ª notificação | DIVGP clica "Notificar chefia" | E-mail com modelo *Ajustes manuais — 1º aviso* (pré-visualizar → confirmar → enviar) | Notificado em dd/mm |
| 3. Acompanhamento | Próximo mês sincronizado | App compara: melhorou / reincidiu | — |
| 4. 2º aviso / reunião | Reincidência 2 meses | Modelo *2º aviso* ou registrar data da reunião | Reunião / 2º aviso |
| 5. Processo SEI | Reincidência 3 meses | Gera minuta SEI (copiar) → registra nº do processo | Em processo SEI |
| 6. Encerramento | 💡 2 meses abaixo do limite | Automático ou manual | Resolvido |

Tudo é salvo na aba `PlanoAcao` (lotação, período, status, datas, nº SEI, observação, quem fez).

## 5. Comunicações
| Modelo | Para | Campos | Conteúdo |
|---|---|---|---|
| Ajustes manuais — 1º aviso | Chefia da lotação | `{{CHEFIA}} {{LOTACAO}} {{PERIODO}} {{TOTAL}} {{LISTA_COLABORADORES}} {{PRAZO}}` | Informa o volume, 💡 lista **nome + quantidade** (sem matrícula), pede providências |
| Ajustes manuais — 2º aviso | Chefia | idem + `{{HISTORICO}}` | Reforço com evolução dos últimos meses |
| Minuta SEI — reincidência | Processo | idem | Texto para abrir processo/memorando |

Destinatário: 💡 aba `Chefias` (lotação → nome → e-mail), pré-preenchida com as chefias do Quadro Geral e completada à mão.

## 6. Indicadores da própria rotina
- % de lotações notificadas que melhoraram no mês seguinte
- Tempo médio até "Resolvido"
- nº de processos SEI abertos no período

## 7. Pendências antes de implementar
- [ ] Limite de manuais/mês para triagem
- [ ] Fonte dos e-mails das chefias
- [ ] Conteúdo do e-mail (com ou sem nomes)
- [ ] Prazo dado à chefia e regra de encerramento
- [ ] Texto-base dos modelos (pode ser rascunhado por mim e ajustado por vocês)
