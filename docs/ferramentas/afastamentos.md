# Ferramenta: Afastamentos — USOST

> **Implementado em 13/10/2026.** Substitui o "Afastamentos" antigo (aba `Afastamentos` + pasta [04], que podem ser apagadas) e porta para o padrão do HUB o "Painel de Absenteísmo" da USOST.

## Fonte
- **Aba `Afastamentos-Geral` (Planilha Mestre):** cópia anonimizada (código S#, sem nome/CID completo, com capítulo do CID), regravada no Sincronizar e no botão "Atualizar dados". O painel lê dessa aba; se estiver vazia, lê a planilha da USOST na hora.
- Lê **direto** a planilha da USOST (sem Sincronizar). ID: Propriedade do Script `USOST_AFASTAMENTOS_PLANILHA` (se vazia, usa o ID do painel original). Aba `gid=0`.
- Colunas A:K: Lotacao · Nome · CargoEfetivo · Sexo · Idade · Ingresso · Afastamento · Inicio · Fim · Dias · CID1. Só afastamentos iniciados a partir de **2025**.

## LGPD
- O **nome nunca sai do servidor**: vira código (S1, S2…) só para contar pessoas.
- **CID nunca sai**: só o **capítulo** (ex.: "Osteomuscular (M)"), e só para **autorizados** (dono do script + e-mails em `USOST_AUTORIZADOS`). Melhoria em relação ao painel original, que enviava o CID completo.
- Lista nominal de afastados pelo INSS (Plano de Ação): só autorizados, carregada sob demanda.

## Regras de cálculo (mantidas do painel original — números conferidos idênticos em 4 períodos)
- Registro entra no período pela **data de início**; dias recortados ao período e **só até hoje**.
- Tipo: odontológico · acidente de trabalho · auxílio-doença (INSS) · atestado médico · outros. Cargo sem a jornada ("- 36 H").

## Tela
- **Filtros:** período (6 m · 12 m · ano atual · tudo · personalizado), lotação, tipo, cargo, sexo.
- **Painel (exceção ao padrão, pedido do usuário 13/10):** os 6 números e 8 gráficos do original — Registros · Dias · Servidores · Média de dias por registro · Registros por servidor · Curtos (≤3 dias) | Como evoluiu? (dias + registros/mês) · Por quê? (tipo) · Onde? (lotações) · Em quais cargos? · Quanto duram? · Quem se afasta? (idade × sexo) · Por quais doenças? (CID por capítulo, só autorizados) · Quem se afasta repetidamente? (frequência).
- **Dados (sem nomes):** lotações, cargos, tipos, duração, faixa etária × sexo, frequência por servidor, CID por capítulo (autorizados). Copiar em todas.
- **Plano de Ação:** afastados pelo INSS em curso (contato para novo atestado/retorno; ≤15 dias para o fim em vermelho) · lotações acima do dobro da média de dias.

## Próximos passos
- [ ] E-mail ao servidor afastado pelo INSS (modelo na Central; requer e-mail do servidor — definir fonte).
- [ ] Demais relatórios da USOST.
