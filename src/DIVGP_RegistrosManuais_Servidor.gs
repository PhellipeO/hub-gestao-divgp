/**
 * ============================================================================
 * DIVGP › Registros Manuais de Ponto — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: importa um CSV por mês (reenvio substitui o mês), calcula painel/ranking/reincidentes e salva o Plano de Ação por unidade.
 * Avisos às chefias (dia 20): getAvisosRegistros, previaEmailRegistros, enviarEmailRegistros, minutaSeiRegistros (modelos REG_* na Central).
 * Chamadas pela tela (google.script.run): getPainelRegistros, getAcoesRegistros, salvarAcaoRegistros
 * Abas da Planilha Mestre: Registros-Manuais, Acoes-Registros
 * Ficha: docs/ferramentas/registros-manuais.md
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */
// Um CSV por mês (export do ponto, separador ';'): 1 linha por pessoa que teve AO MENOS 1 ajuste manual.
// Total_Biometrico = marcações no relógio (facial) · Total_Manual = ajustes manuais.
// Rotina: a cada mês um arquivo novo na pasta → Sincronizar → o mês é incluído (reenvio SUBSTITUI o mês).
const REG_ABA_ = 'Registros-Manuais';

const REG_CABECALHO_ = ['Sigla', 'Ano', 'Mes', 'Nome', 'Matricula', 'Cargo', 'Lotacao', 'Total_Biometrico', 'Total_Manual'];

const REG_FAIXAS_ = [{ ate: 10, nome: 'Top 1–10' }, { ate: 20, nome: 'Top 11–20' }, { ate: 30, nome: 'Top 21–30' }];

const REG_MESES_REINCIDENCIA_ = 3; // meses seguidos com ajuste manual
const REG_META_AOC_ = 0.05;         // meta do AOC (Acordo Organizativo de Compromissos): 5% de ajuste manual
// ---------------------------------------------------------------------------
// Importação mensal
// ---------------------------------------------------------------------------
// ------------------------------------------------------------------ ingestão
function processarNovosCSVRegistrosManuais_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('outra sincronização está em andamento; tente de novo em instantes');
  try {
    const pasta = DriveApp.getFolderById(ID_PASTA_REGISTROS);
    const arquivos = pasta.getFilesByType(MimeType.CSV);
    const avisos = [];
    while (arquivos.hasNext()) {
      const arquivo = arquivos.next();
      const nome = arquivo.getName();
      if (/^(PROCESSADO_|ERRO_)/.test(nome)) continue;
      try {
        const r = incluirMesRegistros_(arquivo.getBlob().getDataAsString('UTF-8'));
        arquivo.setName('PROCESSADO_' + nome);
        if (r.descartadas) avisos.push(`${nome}: ${r.descartadas} linha(s) inválida(s) ignorada(s)`);
      } catch (e) {
        arquivo.setName('ERRO_' + nome);
        throw new Error(`${nome}: ${e.message}. Nenhum dado foi alterado.`);
      }
    }
    if (avisos.length) Logger.log(avisos.join(' | '));
  } finally {
    lock.releaseLock();
  }
}

// Valida o CSV, remove da aba os meses que o arquivo traz e grava as linhas novas
function incluirMesRegistros_(texto) {
  const linhas = Utilities.parseCsv(String(texto).replace(/^﻿/, ''), ';');
  if (!linhas.length) throw new Error('arquivo vazio');
  const cab = linhas[0].map(normalizarCab_);
  const esperado = REG_CABECALHO_.map(normalizarCab_);
  const faltando = esperado.filter(c => cab.indexOf(c) === -1);
  if (faltando.length) throw new Error('faltam as colunas: ' + faltando.join(', '));
  const idx = esperado.map(c => cab.indexOf(c));

  let descartadas = 0;
  const novas = [];
  linhas.slice(1).forEach(l => {
    if (!l.join('').trim()) return;
    const v = idx.map(i => String(l[i] === undefined ? '' : l[i]).trim());
    const ano = Number(v[1]), mes = Number(v[2]);
    if (!ano || !mes || mes > 12 || !v[4]) { descartadas++; return; }
    novas.push([v[0], ano, mes, v[3], v[4], v[5], v[6], Number(v[7]) || 0, Number(v[8]) || 0]);
  });
  if (!novas.length) throw new Error('nenhuma linha válida');

  const meses = {}; novas.forEach(l => meses[chaveMes_(l[1], l[2])] = true);
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName(REG_ABA_) || SpreadsheetApp.openById(ID_PLANILHA_DIVGP).insertSheet(REG_ABA_);
  const mantidas = lerLinhasRegistros_(aba).filter(l => !meses[chaveMes_(l[1], l[2])]);
  const tudo = [REG_CABECALHO_].concat(mantidas, novas);
  aba.clearContents();
  formatarColunasTexto_(aba, tudo.length, [5]); // Matricula
  aba.getRange(1, 1, tudo.length, REG_CABECALHO_.length).setValues(tudo);
  return { incluidas: novas.length, descartadas };
}

// Linhas de dados da aba (posições fixas). Aceita o layout antigo, que não tinha cabeçalho na linha 1.
function lerLinhasRegistros_(aba) {
  if (!aba || aba.getLastRow() < 1) return [];
  const dados = aba.getDataRange().getValues();
  const temCab = normalizarCab_(dados[0][1]) === 'ANO';
  return dados.slice(temCab ? 1 : 0).filter(l => l[1] && l[2] && l[4]);
}

// Registros como objetos, deduplicados por mês + matrícula (o último vence)
function lerRegistros_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName(REG_ABA_);
  const unicos = {};
  lerLinhasRegistros_(aba).forEach(l => {
    const mes = chaveMes_(l[1], l[2]);
    unicos[mes + '|' + String(l[4]).trim()] = {
      mes, nome: String(l[3]).trim(), matricula: String(l[4]).trim(), cargo: String(l[5]).trim() || 'Cargo não informado',
      lotacao: String(l[6]).trim() || 'Lotação não informada', bio: Number(l[7]) || 0, manual: Number(l[8]) || 0
    };
  });
  return Object.keys(unicos).map(k => unicos[k]).filter(r => dentroDoEscopo_(r.lotacao));   // E2.3
}
// ---------------------------------------------------------------------------
// Painel e Dados
// ---------------------------------------------------------------------------
// ------------------------------------------------------------------ painel + dados
// filtros = { mes: 'AAAA-MM' | 'Todos' | '' (= último mês), lotacao, cargo }
function getPainelRegistros_(filtros) {
  filtros = filtros || {};
  const todos = lerRegistros_();
  if (!todos.length) return null;

  const meses = Array.from(new Set(todos.map(r => r.mes))).sort();
  const mesSel = filtros.mes === 'Todos' ? 'Todos' : (filtros.mes && meses.indexOf(filtros.mes) !== -1 ? filtros.mes : meses[meses.length - 1]);
  const ok = (v, f) => !f || f === 'Todos' || v === f;
  const base = todos.filter(r => ok(r.lotacao, filtros.lotacao) && ok(r.cargo, filtros.cargo)); // todos os meses
  const doMes = mesSel === 'Todos' ? base : base.filter(r => r.mes === mesSel);

  const soma = (lista, campo) => lista.reduce((a, r) => a + r[campo], 0);
  const agrupa = (lista, campo) => { const g = {}; lista.forEach(r => (g[r[campo]] = g[r[campo]] || []).push(r)); return g; };

  // Mês anterior (para a variação) — só quando um mês específico está selecionado
  const iMes = meses.indexOf(mesSel);
  const mesAnterior = iMes > 0 ? meses[iMes - 1] : null;
  const totalAnterior = mesAnterior ? soma(base.filter(r => r.mes === mesAnterior), 'manual') : null;

  // Reincidentes: manual nos N meses que terminam no mês selecionado (ou no último)
  const fimJanela = mesSel === 'Todos' ? meses.length - 1 : iMes;
  const janela = fimJanela >= REG_MESES_REINCIDENCIA_ - 1 ? meses.slice(fimJanela - REG_MESES_REINCIDENCIA_ + 1, fimJanela + 1) : [];
  const mesesPorPessoa = {};
  base.forEach(r => (mesesPorPessoa[r.matricula] = mesesPorPessoa[r.matricula] || {})[r.mes] = r.manual);
  const reincidentes = janela.length ? Object.keys(mesesPorPessoa).filter(m => janela.every(j => mesesPorPessoa[m][j] > 0)) : [];
  const reinc = {}; reincidentes.forEach(m => reinc[m] = true);

  // Ranking de unidades com faixas Top 1–10 / 11–20 / 21–30 / demais
  const porUnidade = agrupa(doMes, 'lotacao');
  const unidades = Object.keys(porUnidade).map(u => ({ nome: u, total: soma(porUnidade[u], 'manual'), pessoas: porUnidade[u].length }))
    .sort((a, b) => b.total - a.total);
  unidades.forEach((u, i) => { const f = REG_FAIXAS_.find(x => i < x.ate); u.posicao = i + 1; u.faixa = f ? f.nome : 'Demais'; });
  const faixaDe = {}; unidades.forEach(u => faixaDe[u.nome] = u.faixa);

  const porCargo = agrupa(doMes, 'cargo');
  const cargos = Object.keys(porCargo).map(c => ({ nome: c, total: soma(porCargo[c], 'manual'), pessoas: porCargo[c].length })).sort((a, b) => b.total - a.total);

  // Pessoas (ranking de quem mais registra no período)
  const porPessoa = agrupa(doMes, 'matricula');
  const pessoas = Object.keys(porPessoa).map(m => {
    const l = porPessoa[m], ultimo = l[l.length - 1];
    return { nome: ultimo.nome, matricula: m, cargo: ultimo.cargo, lotacao: ultimo.lotacao, faixa: faixaDe[ultimo.lotacao] || 'Demais',
      manual: soma(l, 'manual'), mesesComManual: Object.keys(mesesPorPessoa[m] || {}).length, reincidente: !!reinc[m] };
  }).sort((a, b) => b.manual - a.manual || a.nome.localeCompare(b.nome));

  // Evolução mensal (todos os meses) e pivot unidade × cargo × mês
  const evolucao = meses.map(m => { const l = base.filter(r => r.mes === m); return { mes: m, manual: soma(l, 'manual'), pessoas: l.length }; });
  const pivot = {};
  base.forEach(r => {
    const k = r.lotacao + '|' + r.cargo;
    const p = pivot[k] = pivot[k] || { lotacao: r.lotacao, cargo: r.cargo, porMes: {}, total: 0 };
    p.porMes[r.mes] = (p.porMes[r.mes] || 0) + r.manual; p.total += r.manual;
  });

  // Reincidentes agrupados pela unidade atual (do mês mais recente da janela), unidades com mais reincidentes primeiro
  const ultimoRegistro = {};
  base.forEach(r => { if (janela.indexOf(r.mes) !== -1 && (!ultimoRegistro[r.matricula] || r.mes > ultimoRegistro[r.matricula].mes)) ultimoRegistro[r.matricula] = r; });
  const reincPorUnidade = {};
  reincidentes.forEach(m => {
    const r = ultimoRegistro[m];
    const porMes = janela.map(j => mesesPorPessoa[m][j] || 0);
    (reincPorUnidade[r.lotacao] = reincPorUnidade[r.lotacao] || []).push({ nome: r.nome, matricula: m, cargo: r.cargo, porMes, total: porMes.reduce((a, b) => a + b, 0) });
  });
  const reincidentesPorUnidade = Object.keys(reincPorUnidade).map(u => {
    const pessoas = reincPorUnidade[u].sort((a, b) => b.total - a.total || a.nome.localeCompare(b.nome));
    return { nome: u, qtd: pessoas.length, total: pessoas.reduce((a, x) => a + x.total, 0), pessoas };
  }).sort((a, b) => b.qtd - a.qtd || b.total - a.total);

  const manual = soma(doMes, 'manual'), bio = soma(doMes, 'bio');
  // Meta AOC (24/10/2026): 5% de ajuste manual. Simulação: cada reincidente baixa os próprios ajustes do mês para 5% das marcações dele.
  let manualReinc = 0, manualReincMeta = 0;
  doMes.filter(r => reinc[r.matricula]).forEach(r => { manualReinc += r.manual; manualReincMeta += Math.min(r.manual, REG_META_AOC_ * (r.manual + r.bio)); });
  const pesoPrevisto = manual + bio ? Math.round((manual - manualReinc + manualReincMeta) / (manual + bio) * 1000) / 10 : 0;
  return {
    meses, mesSel, mesAnterior, faixas: REG_FAIXAS_.map(f => f.nome).concat(['Demais']), mesesReincidencia: REG_MESES_REINCIDENCIA_, janela,
    opcoes: { lotacoes: Array.from(new Set(todos.map(r => r.lotacao))).sort(), cargos: Array.from(new Set(todos.map(r => r.cargo))).sort() },
    kpis: { manual, totalAnterior, pessoas: doMes.length, pesoManual: manual + bio ? Math.round(manual / (manual + bio) * 1000) / 10 : 0, reincidentes: reincidentes.length,
      metaAoc: REG_META_AOC_ * 100, pesoPrevisto, reincNoMes: doMes.filter(r => reinc[r.matricula]).length },
    evolucao, unidades, cargos, pessoas, reincidentesPorUnidade,
    pivot: Object.keys(pivot).map(k => pivot[k]).sort((a, b) => a.lotacao.localeCompare(b.lotacao) || b.total - a.total),
    detalhe: unidades.map(u => ({ nome: u.nome, faixa: u.faixa, total: u.total,
      pessoas: porUnidade[u.nome].map(r => ({ nome: r.nome, matricula: r.matricula, cargo: r.cargo, manual: r.manual })).sort((a, b) => b.manual - a.manual) }))
  };
}
// ---------------------------------------------------------------------------
// Plano de Ação (salvo na planilha)
// ---------------------------------------------------------------------------
const REG_ABA_ACOES_ = 'Acoes-Registros';

// ------------------------------------------------------------------ Plano de Ação (persistido)
const REG_ACOES_CAB_ = ['Periodo', 'Lotacao', 'Concluido', 'DataReuniao', 'ProcessoSEI', 'Observacao', 'AtualizadoEm'];

function abaAcoesRegistros_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(REG_ABA_ACOES_);
  if (!aba) { aba = ss.insertSheet(REG_ABA_ACOES_); aba.getRange(1, 1, 1, REG_ACOES_CAB_.length).setValues([REG_ACOES_CAB_]); }
  return aba;
}

function getAcoesRegistros_(periodo) {
  const aba = abaAcoesRegistros_();
  if (aba.getLastRow() < 2) return {};
  const r = {};
  aba.getRange(2, 1, aba.getLastRow() - 1, REG_ACOES_CAB_.length).getValues().forEach(l => {
    if (mesTexto_(l[0]) !== String(periodo)) return;
    r[l[1]] = { concluido: l[2] === true || l[2] === 'TRUE', dataReuniao: l[3] instanceof Date ? Utilities.formatDate(l[3], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(l[3] || ''),
      processoSEI: String(l[4] || ''), observacao: String(l[5] || '') };
  });
  return r;
}

// item = { periodo, lotacao, concluido, dataReuniao, processoSEI, observacao }
function salvarAcaoRegistros_(item) {
  if (!item || !item.periodo || !item.lotacao) throw new Error('período e lotação são obrigatórios');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('planilha ocupada; tente de novo');
  try {
    const aba = abaAcoesRegistros_();
    const linha = [String(item.periodo), String(item.lotacao), !!item.concluido, String(item.dataReuniao || ''),
      String(item.processoSEI || '').slice(0, 100), String(item.observacao || '').slice(0, 1000), new Date()];
    const n = aba.getLastRow() - 1;
    const chaves = n > 0 ? aba.getRange(2, 1, n, 2).getValues() : [];
    const i = chaves.findIndex(c => mesTexto_(c[0]) === linha[0] && String(c[1]) === linha[1]);
    const destino = i === -1 ? aba.getLastRow() + 1 : i + 2;
    aba.getRange(destino, 1, 1, 1).setNumberFormat('@'); // Periodo 'AAAA-MM' como texto
    aba.getRange(destino, 1, 1, linha.length).setValues([linha]);
    return true;
  } finally {
    lock.releaseLock();
  }
}

// ---------------------------------------------------------------------------
// Avisos às chefias (D61–D66): 1 e-mail por unidade com manual no mês; envio no dia 20 (manual agora, automático depois)
// ---------------------------------------------------------------------------
const REG_MESES_CURVA_ = 6;

// Lista do Plano de Ação: unidades do mês na ordem de prioridade (reincidentes → Top 10 → demais) e se já foram avisadas
function getAvisosRegistros_(mes) {
  const p = getPainelRegistros_({ mes: mes || '' });
  if (!p) return null;
  const reinc = {}; p.reincidentesPorUnidade.forEach(u => reinc[u.nome] = u.qtd);
  const enviados = avisosEnviados_('REGISTROS');
  const avisos = p.unidades.filter(u => u.total > 0).map(u => {
    const dest = destinatariosUnidade_(u.nome, (reinc[u.nome] || 0) > 0 || u.posicao <= 10);
    const env = enviados[p.mesSel + '|' + u.nome];
    return { lotacao: u.nome, total: u.total, pessoas: u.pessoas, posicao: u.posicao, faixa: u.faixa, reincidentes: reinc[u.nome] || 0,
      prioridade: reinc[u.nome] ? 1 : u.posicao <= 10 ? 2 : 3, destinatarios: dest.map(d => d.email).join(', '), semEmail: !dest.length,
      enviadoEm: env ? new Date(env.data).toISOString() : null };
  }).sort((a, b) => a.prioridade - b.prioridade || b.reincidentes - a.reincidentes || a.posicao - b.posicao);
  return { mes: p.mesSel, meses: p.meses, avisos, cota: MailApp.getRemainingDailyQuota(), diaEnvio: 20 };
}

// Gráfico de barras em HTML simples (o Outlook mostra tabelas; imagens podem ser bloqueadas)
function curvaHtml_(serie) {
  const max = Math.max.apply(null, serie.map(s => s.valor).concat([1]));
  const linhas = serie.map(s => `<tr><td style="padding:2px 8px 2px 0;font-size:12px;color:#6c757d;white-space:nowrap">${escHtml_(s.rotulo)}</td>
    <td style="padding:2px 0;width:100%"><div style="background:#164b9b;height:14px;width:${Math.max(2, Math.round(s.valor / max * 100))}%"></div></td>
    <td style="padding:2px 0 2px 8px;font-size:12px;font-weight:600;text-align:right">${s.valor}</td></tr>`).join('');
  return `<table style="border-collapse:collapse;width:100%;max-width:520px;margin:4px 0 12px">${linhas}</table>`;
}

function dadosModeloRegistros_(mes, lotacao) {
  const p = getPainelRegistros_({ mes: mes, lotacao: lotacao });
  if (!p || !p.kpis.manual) throw new Error('a unidade não teve registro manual no mês');
  const iMes = p.meses.indexOf(p.mesSel), ultimos = p.meses.slice(Math.max(0, iMes - REG_MESES_CURVA_ + 1), iMes + 1);
  const serie = ultimos.map(m => ({ rotulo: rotMes_(m), valor: (p.evolucao.filter(e => e.mes === m)[0] || { manual: 0 }).manual }));
  const cargos = p.cargos.slice(0, 10);
  const reinc = (p.reincidentesPorUnidade[0] || { pessoas: [] }).pessoas;
  const varia = p.kpis.totalAnterior ? Math.round((p.kpis.manual - p.kpis.totalAnterior) / p.kpis.totalAnterior * 100) : null;
  const geral = getPainelRegistros_({ mes: p.mesSel }), posicaoGeral = ((geral.unidades.filter(u => u.nome === lotacao)[0]) || { posicao: 99 }).posicao;
  const tabCargos = { colunas: ['Cargo', 'Pessoas', 'Ajustes'], linhas: cargos.map(c => [c.nome, String(c.pessoas), String(c.total)]) };
  return {
    pessoas: reinc.length, reincidentes: reinc.length,
    dest: destinatariosUnidade_(lotacao, reinc.length > 0 || posicaoGeral <= 10),   // chefia da divisão: só reincidência ou Top 10 (D43)
    valores: { LOTACAO: lotacao, MES: rotMes_(p.mesSel), TOTAL: String(p.kpis.manual), VARIACAO: varia === null ? 'sem mês anterior para comparar' : (varia > 0 ? '+' : '') + varia + '%',
      PESO: String(p.kpis.pesoManual).replace('.', ',') + '%', QTD_REINCIDENTES: String(reinc.length), MESES_REINCIDENCIA: String(REG_MESES_REINCIDENCIA_),
      _blocos: { CURVA: { html: curvaHtml_(serie), texto: serie.map(s => s.rotulo + ': ' + s.valor).join(' · ') },
                 CARGOS: { html: tabelaHtml_(tabCargos), texto: tabelaTexto_(tabCargos) } } },
    tabela: { colunas: ['Nome', 'Cargo'].concat(p.janela.map(rotMes_)), linhas: reinc.map(r => [r.nome, r.cargo].concat(r.porMes.map(String))) }
  };
}
function previaEmailRegistros_(mes, lotacao) {
  const d = dadosModeloRegistros_(mes, lotacao), r = renderizarModelo_('REG_AVISO_CHEFIA', d.valores, d.tabela), cfg = configComunicacoes_();
  return { para: d.dest.map(x => `${x.nome} <${x.email}>`).join(', '), de: cfg.nomeRemetente, responderPara: cfg.responderPara, assunto: r.assunto, html: r.html, pessoas: d.pessoas };
}
function minutaSeiRegistros_(mes, lotacao) {
  const d = dadosModeloRegistros_(mes, lotacao);
  if (!d.reincidentes) throw new Error('a unidade não tem reincidentes no período — minuta SEI só para reincidência');
  const r = renderizarModelo_('REG_MINUTA_SEI', d.valores, d.tabela);
  return { assunto: r.assunto, texto: r.texto };
}
// Não reenvia o mesmo mês/unidade, a menos que reenviar = true. Mantém 10 e-mails de reserva da cota (links de acesso).
function enviarEmailRegistros_(mes, lotacao, reenviar) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('outro envio em andamento; tente de novo');
  try {
    const chave = mes + '|' + lotacao;
    const anterior = avisosEnviados_('REGISTROS')[chave];
    if (anterior && !reenviar) throw new Error(`esta unidade já foi avisada em ${dataBR_(new Date(anterior.data))}`);
    if (MailApp.getRemainingDailyQuota() <= 10) throw new Error('COTA: cota de hoje reservada para links de acesso; continue amanhã');
    const d = dadosModeloRegistros_(mes, lotacao);
    if (!d.dest.length) throw new Error('unidade sem e-mail — cadastre o e-mail da unidade no organograma ou o chefe na lista de Usuários');
    const r = renderizarModelo_('REG_AVISO_CHEFIA', d.valores, d.tabela);
    return enviarEmail_({ para: d.dest.map(x => x.email), assunto: r.assunto, html: r.html, relatorio: 'REGISTROS', chave, pessoas: d.pessoas });
  } finally { lock.releaseLock(); }
}

// ---------------------------------------------------------------------------
// Meta do AOC (Acordo Organizativo de Compromissos): 5% de ajuste manual — tela própria DIVGP › Meta AOC (24/10/2026)
// Índice = ajustes manuais ÷ (manuais + relógio), entre quem está no arquivo do ponto (só quem teve ≥ 1 ajuste no mês).
// filtros = { mes: 'AAAA-MM' | '' (último), lotacao }
// ---------------------------------------------------------------------------
function getMetaAoc_(filtros) {
  filtros = filtros || {};
  const todos = lerRegistros_().filter(r => !filtros.lotacao || filtros.lotacao === 'Todos' || r.lotacao === filtros.lotacao);
  if (!todos.length) return null;
  const meses = Array.from(new Set(todos.map(r => r.mes))).sort();
  const mesSel = filtros.mes && meses.indexOf(filtros.mes) !== -1 ? filtros.mes : meses[meses.length - 1];
  const meta = REG_META_AOC_;
  const idx = (m, b) => m + b ? m / (m + b) : 0;
  const r1 = v => Math.round(v * 1000) / 10;   // fração → % com 1 casa

  // Evolução mês a mês
  const evolucao = meses.map(m => { const l = todos.filter(r => r.mes === m), man = l.reduce((a, r) => a + r.manual, 0), bio = l.reduce((a, r) => a + r.bio, 0);
    return { mes: m, manual: man, bio, indice: r1(idx(man, bio)) }; });

  // Mês analisado
  const doMes = todos.filter(r => r.mes === mesSel), manual = doMes.reduce((a, r) => a + r.manual, 0), bio = doMes.reduce((a, r) => a + r.bio, 0), total = manual + bio;
  const iMes = meses.indexOf(mesSel), janela = iMes >= REG_MESES_REINCIDENCIA_ - 1 ? meses.slice(iMes - REG_MESES_REINCIDENCIA_ + 1, iMes + 1) : [];
  const porPessoa = {}; todos.forEach(r => (porPessoa[r.matricula] = porPessoa[r.matricula] || {})[r.mes] = r.manual);
  const reinc = {}; if (janela.length) Object.keys(porPessoa).forEach(m => { if (janela.every(j => porPessoa[m][j] > 0)) reinc[m] = true; });
  const porUnidade = {}; doMes.forEach(r => porUnidade[r.lotacao] = (porUnidade[r.lotacao] || 0) + r.manual);
  const top10 = {}; Object.keys(porUnidade).sort((a, b) => porUnidade[b] - porUnidade[a]).slice(0, 10).forEach(u => top10[u] = true);

  // Onde atuar: unidades pelo excesso de ajustes acima de 5% (quantos ajustes precisariam deixar de existir)
  const excesso = {};
  doMes.forEach(r => { const e = Math.max(0, r.manual - meta * (r.manual + r.bio)); const u = excesso[r.lotacao] = excesso[r.lotacao] || { nome: r.lotacao, manual: 0, bio: 0, excesso: 0, reinc: 0 };
    u.manual += r.manual; u.bio += r.bio; u.excesso += e; if (reinc[r.matricula]) u.reinc++; });
  const ondeAtuar = Object.keys(excesso).map(k => excesso[k]).map(u => ({ nome: u.nome, indice: r1(idx(u.manual, u.bio)), excesso: Math.round(u.excesso), reincidentes: u.reinc }))
    .sort((a, b) => b.excesso - a.excesso).slice(0, 15);
  const onde10 = {}; ondeAtuar.slice(0, 10).forEach(u => onde10[u.nome] = true);

  // Cenário: quem "atua" passa a ter no máximo 5% das próprias marcações em ajuste manual (o resto vira relógio; o total não muda)
  const cenario = alvo => { let novo = 0, pessoas = 0; doMes.forEach(r => { if (alvo(r)) { novo += Math.min(r.manual, meta * (r.manual + r.bio)); pessoas++; } else novo += r.manual; });
    return { pessoas, indice: r1(idx(novo, total - novo)), ajustesEvitados: Math.round(manual - novo) }; };
  const atual = r1(idx(manual, bio));
  const cenarios = [
    Object.assign({ id: 'reinc', nome: 'Reincidentes chegam a 5%', detalhe: `as pessoas com ajuste em ${REG_MESES_REINCIDENCIA_} meses seguidos` }, cenario(r => reinc[r.matricula])),
    Object.assign({ id: 'top10', nome: 'As 10 unidades que mais ajustam chegam a 5%', detalhe: 'todas as pessoas dessas unidades' }, cenario(r => top10[r.lotacao])),
    Object.assign({ id: 'reinc_top10', nome: 'Reincidentes + 10 unidades que mais ajustam', detalhe: 'as duas ações juntas' }, cenario(r => reinc[r.matricula] || top10[r.lotacao])),
    Object.assign({ id: 'todos', nome: 'Todos acima de 5% chegam a 5%', detalhe: 'o máximo possível com este arquivo' }, cenario(() => true)),
    Object.assign({ id: 'onde10', nome: 'As 10 unidades de "Onde atuar primeiro" chegam a 5%', detalhe: 'todas as pessoas dessas unidades', unidades: ondeAtuar.slice(0, 10).length }, cenario(r => onde10[r.lotacao])),
    Object.assign({ id: 'reinc_onde10', nome: 'Reincidentes + as 10 principais unidades', detalhe: 'as duas ações juntas' }, cenario(r => reinc[r.matricula] || onde10[r.lotacao]))
  ];

  // Ritmo: tendência dos últimos até 6 meses (reta por mínimos quadrados) → em quantos meses chega a 5%
  const ult = evolucao.slice(Math.max(0, iMes - 5), iMes + 1);
  let ritmo = null, previsao = null;
  if (ult.length >= 3) {
    const n = ult.length, xs = ult.map((_, i) => i), ys = ult.map(e => e.indice), mx = (n - 1) / 2, my = ys.reduce((a, v) => a + v, 0) / n;
    ritmo = Math.round(xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) * (x - mx), 0) * 100) / 100;   // pontos por mês
    if (ritmo < 0 && atual > meta * 100) {
      const nMeses = Math.ceil((atual - meta * 100) / -ritmo), [a, m] = mesSel.split('-').map(Number), d = new Date(a, m - 1 + nMeses, 1);
      previsao = { meses: nMeses, mes: chaveMes_(d.getFullYear(), d.getMonth() + 1) };
    }
  }

  return { meses, mesSel, meta: meta * 100, atual, manual, total, reincidentes: Object.keys(reinc).filter(m => doMes.some(r => r.matricula === m)).length,
    ajustesParaMeta: Math.max(0, Math.round(manual - meta * total)), evolucao, cenarios, ritmo, previsao, ondeAtuar,
    lotacoes: Array.from(new Set(lerRegistros_().map(r => r.lotacao))).sort() };
}
