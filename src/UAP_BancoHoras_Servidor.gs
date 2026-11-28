/**
 * ============================================================================
 * UAP › Banco de Horas a Expirar — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: importa o relatório mensal (mês de vencimento no nome do arquivo), calcula painel com histórico e envia os avisos por e-mail às chefias.
 * Chamadas pela tela (google.script.run): getPainelBancoHoras, previaEmailBancoHoras, enviarEmailBancoHoras, minutaSeiBancoHoras
 *   (textos vêm dos modelos BH_AVISO_CHEFIA e BH_MINUTA_SEI da Central de Comunicações)
 * Abas da Planilha Mestre: UAP-Banco-Horas (+ Chefias e _LogNotificacoes)
 * Ficha: docs/ferramentas/banco-horas-a-expirar.md
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */
// Relatório puxado ~2 meses antes do vencimento; o mês de vencimento vem do NOME do arquivo (bh-expirar-MM-AAAA).
// Colunas: Sigla, Matricula, Nome, Lotacao, Cargo, Banco_Horas (texto h:mm, negativo com "-"). Matrícula repetida → soma.
// Aviso às chefias: só saldos com |saldo| >= 4h, com 45 dias de antecedência do vencimento.
const BH_ABA_ = 'UAP-Banco-Horas';
const BH_ABA_AUDITORIA_ = 'Acoes-BancoHoras';   // Plano de Auditoria (D69): reunião, SEI, observação, feito por mês + lotação

const BH_CABECALHO_ = ['MesVencimento', 'Matricula', 'Nome', 'Lotacao', 'Cargo', 'SaldoMinutos'];

const BH_LIMITE_MIN_ = 4 * 60;      // abaixo disso não dá folga → não entra no aviso

const BH_ANTECEDENCIA_DIAS_ = 45;   // tempo para a chefia ajustar a escala

const BH_RECORRENTE_MESES_ = 3;     // saldo acima do limite em N meses (até o mês analisado) → recorrente

const BH_DISTORCAO_MIN_ = 24 * 60;  // |saldo| >= 24h → distorção

const BH_FAIXAS_ = [[-1e9, -1440, '≤ -24h'], [-1440, -480, '-24h a -8h'], [-480, -240, '-8h a -4h'], [-240, 0, '-4h a 0'],
  [0, 240, '0 a 4h'], [240, 480, '4h a 8h'], [480, 720, '8h a 12h'], [720, 1440, '12h a 24h'], [1440, 1e9, '≥ 24h']];
// ---------------------------------------------------------------------------
// Formatos (saldo h:mm, mês do nome do arquivo)
// ---------------------------------------------------------------------------
// Saldo em minutos a partir de texto "h:mm" (com sinal), número (fração de dia) ou Date (duração convertida pelo Sheets)
function saldoMinutos_(v) {
  if (v instanceof Date) return Math.round((v.getTime() - new Date(1899, 11, 30).getTime()) / 60000);
  if (typeof v === 'number') return Math.round(v * 24 * 60);
  const m = String(v || '').trim().match(/^([+-]?)\s*(\d{1,5}):([0-5]\d)(?::[0-5]\d)?$/);
  if (!m) return null;
  const min = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === '-' ? -min : min;
}

function hm_(min) { const a = Math.abs(min); return (min < 0 ? '-' : '+') + Math.floor(a / 60) + ':' + String(a % 60).padStart(2, '0'); }

function mesDoNomeBH_(nome) { const m = String(nome).match(/(\d{1,2})[-_.](\d{4})/); return m && Number(m[1]) >= 1 && Number(m[1]) <= 12 ? chaveMes_(m[2], m[1]) : null; }

function vencimentoBH_(mes) { const [a, m] = mes.split('-').map(Number); return new Date(a, m, 0); } // último dia do mês
// ---------------------------------------------------------------------------
// Importação mensal
// ---------------------------------------------------------------------------
// ------------------------------------------------------------------ ingestão
function processarNovosBancoHoras_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('outra sincronização está em andamento; tente de novo em instantes');
  try {
    const pasta = DriveApp.getFolderById(idPastaUAP_('BANCO_HORAS_A_EXPIRAR'));
    const arquivos = pasta.getFiles();
    while (arquivos.hasNext()) {
      const arquivo = arquivos.next();
      const nome = arquivo.getName();
      if (/^(PROCESSADO_|ERRO_|TEMP_)/.test(nome) || !/\.(xlsx|xls|csv)$/i.test(nome)) continue;
      try {
        const mes = mesDoNomeBH_(nome);
        if (!mes) throw new Error('o nome precisa trazer o mês de vencimento, ex.: bh-expirar-11-2026.xls');
        const dados = /\.csv$/i.test(nome)
          ? Utilities.parseCsv(arquivo.getBlob().getDataAsString('UTF-8').replace(/^﻿/, ''), /;/.test(arquivo.getBlob().getDataAsString('UTF-8').split('\n')[0]) ? ';' : ',')
          : lerPlanilhaTemporaria_(arquivo, pasta);
        incluirMesBancoHoras_(transformarBancoHoras_(dados, mes), mes);
        arquivo.setName('PROCESSADO_' + nome);
      } catch (e) {
        arquivo.setName('ERRO_' + nome);
        throw new Error(`${nome}: ${e.message}. Nenhum dado foi alterado.`);
      }
    }
  } finally {
    lock.releaseLock();
  }
}

// Valida e converte para linhas da aba (soma matrículas repetidas)
function transformarBancoHoras_(dados, mes) {
  let ic = -1;
  for (let i = 0; i < Math.min(5, dados.length); i++) {
    const c = dados[i].map(normalizarCab_);
    if (c.indexOf('MATRICULA') !== -1 && c.indexOf('BANCOHORAS') !== -1) { ic = i; break; }
  }
  if (ic === -1) throw new Error('cabeçalho não encontrado (esperava as colunas Matricula e Banco_Horas)');
  const cab = dados[ic].map(normalizarCab_);
  const col = n => cab.indexOf(n);
  const faltando = ['MATRICULA', 'NOME', 'LOTACAO', 'CARGO', 'BANCOHORAS'].filter(n => col(n) === -1);
  if (faltando.length) throw new Error('faltam as colunas: ' + faltando.join(', '));

  const porMatricula = {};
  let invalidas = 0;
  dados.slice(ic + 1).forEach(l => {
    const mat = String(l[col('MATRICULA')] || '').trim();
    if (!mat) return;
    const min = saldoMinutos_(l[col('BANCOHORAS')]);
    if (min === null) { invalidas++; return; }
    const p = porMatricula[mat] = porMatricula[mat] || [mes, mat, String(l[col('NOME')]).trim(), String(l[col('LOTACAO')]).trim(), String(l[col('CARGO')]).trim(), 0];
    p[5] += min;
  });
  const linhas = Object.keys(porMatricula).map(k => porMatricula[k]);
  if (!linhas.length) throw new Error('nenhuma linha válida');
  if (invalidas > linhas.length * 0.1) throw new Error(`${invalidas} saldos fora do formato h:mm`);
  return linhas;
}

function incluirMesBancoHoras_(novas, mes) {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  const aba = ss.getSheetByName(BH_ABA_) || ss.insertSheet(BH_ABA_);
  const atuais = aba.getLastRow() > 1 ? aba.getRange(2, 1, aba.getLastRow() - 1, BH_CABECALHO_.length).getValues() : [];
  const tudo = [BH_CABECALHO_].concat(atuais.filter(l => mesTexto_(l[0]) !== mes), novas);
  aba.clearContents();
  formatarColunasTexto_(aba, tudo.length, [1, 2]); // MesVencimento e Matricula
  aba.getRange(1, 1, tudo.length, BH_CABECALHO_.length).setValues(tudo);
}

function lerBancoHoras_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName(BH_ABA_);
  if (!aba || aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, BH_CABECALHO_.length).getValues().map(l => ({
    mes: mesTexto_(l[0]), matricula: String(l[1]), nome: String(l[2]), lotacao: String(l[3]) || 'Lotação não informada',
    cargo: String(l[4]) || 'Cargo não informado', min: Number(l[5]) || 0 })).filter(r => dentroDoEscopo_(r.lotacao));   // E2.3
}
// ---------------------------------------------------------------------------
// Painel, Dados e Plano de Ação
// ---------------------------------------------------------------------------
// ------------------------------------------------------------------ painel
// filtros = { mes: 'AAAA-MM' | '' (próximo a vencer), lotacao, cargo, tipo: 'Todos' | 'Positivo' | 'Negativo' }
function getPainelBancoHoras_(filtros) {
  filtros = filtros || {};
  const todos = lerBancoHoras_();
  if (!todos.length) return null;
  const hoje = new Date();
  const meses = Array.from(new Set(todos.map(r => r.mes))).sort();
  const atual = chaveMes_(hoje.getFullYear(), hoje.getMonth() + 1);
  const mesSel = filtros.mes && meses.indexOf(filtros.mes) !== -1 ? filtros.mes : (meses.find(m => m >= atual) || meses[meses.length - 1]);
  const ok = (v, f) => !f || f === 'Todos' || v === f;
  const doMes = todos.filter(r => r.mes === mesSel);
  const base = doMes.filter(r => ok(r.lotacao, filtros.lotacao) && ok(r.cargo, filtros.cargo) &&
    (!filtros.tipo || filtros.tipo === 'Todos' || (filtros.tipo === 'Positivo' ? r.min > 0 : r.min < 0)));
  const entra = r => Math.abs(r.min) >= BH_LIMITE_MIN_;
  const aviso = base.filter(entra);

  const venc = vencimentoBH_(mesSel);
  const prazo = new Date(venc.getTime() - BH_ANTECEDENCIA_DIAS_ * 86400000);
  const dias = Math.ceil((prazo - hoje) / 86400000);

  const agrupa = (lista, campo) => { const g = {}; lista.forEach(r => { const x = g[r[campo]] = g[r[campo]] || { nome: r[campo], pos: 0, neg: 0, pessoas: 0 }; if (r.min > 0) x.pos += r.min; else x.neg += r.min; x.pessoas++; }); return Object.keys(g).map(k => g[k]).sort((a, b) => (b.pos - b.neg) - (a.pos - a.neg)); };

  const chefiasCnes = chefiasPorLotacao_(), manuais = chefiasManuais_(), enviados = avisosEnviados_('BANCO_HORAS');
  const nomesChefia = lot => destinatariosLotacao_(lot, chefiasCnes, manuais).map(d => d.nome).join(', ');

  // Plano de Ação: uma linha por lotação com gente acima do limite (sem filtro de tipo/cargo: o e-mail vai completo)
  const doMesAviso = doMes.filter(entra).filter(r => ok(r.lotacao, filtros.lotacao));
  const lotacoesAviso = agrupa(doMesAviso, 'lotacao').map(l => {
    const dest = destinatariosLotacao_(l.nome, chefiasCnes, manuais);
    const env = enviados[mesSel + '|' + l.nome];
    return { lotacao: l.nome, pessoas: l.pessoas, pos: l.pos, neg: l.neg, destinatarios: dest,
      chefiasSemEmail: (chefiasCnes[l.nome] || []).filter(c => !c.email).map(c => c.nome), enviadoEm: env ? env.data : null, enviadoPara: env ? env.para : null };
  });

  // Histórico (meses até o analisado): evolução, recorrência por pessoa e quem mais acumula
  const ate = todos.filter(r => r.mes <= mesSel && ok(r.lotacao, filtros.lotacao) && ok(r.cargo, filtros.cargo));
  const mesesAte = meses.filter(m => m <= mesSel);
  const mesAnterior = mesesAte.length > 1 ? mesesAte[mesesAte.length - 2] : null;
  const evolucao = mesesAte.map(m => { const l = ate.filter(r => r.mes === m && entra(r));
    return { mes: m, pos: l.filter(r => r.min > 0).reduce((a, r) => a + r.min, 0), neg: l.filter(r => r.min < 0).reduce((a, r) => a + r.min, 0), pessoas: l.length }; });
  const hist = {};
  ate.forEach(r => { const h = hist[r.matricula] = hist[r.matricula] || { nome: r.nome, lotacao: r.lotacao, cargo: r.cargo, porMes: {}, acima: 0, somaPos: 0, somaNeg: 0 };
    h.porMes[r.mes] = r.min; if (entra(r)) h.acima++; if (r.min > 0) h.somaPos += r.min; else h.somaNeg += r.min; if (r.mes === mesSel) { h.lotacao = r.lotacao; h.cargo = r.cargo; } });
  const acumuladores = Object.keys(hist).map(m => ({ matricula: m, nome: hist[m].nome, lotacao: hist[m].lotacao, somaPos: hist[m].somaPos, somaNeg: hist[m].somaNeg,
    acima: hist[m].acima, recorrente: hist[m].acima >= BH_RECORRENTE_MESES_ })).filter(x => x.somaPos > 0).sort((a, b) => b.somaPos - a.somaPos).slice(0, 15);

  return {
    meses, mesSel, mesAnterior, mesesAte: mesesAte.length, recorrenteMeses: BH_RECORRENTE_MESES_, distorcaoMin: BH_DISTORCAO_MIN_,
    evolucao, acumuladores,
    vencimento: venc.toISOString().slice(0, 10), prazoAviso: prazo.toISOString().slice(0, 10), diasParaPrazo: dias,
    limiteMin: BH_LIMITE_MIN_, antecedencia: BH_ANTECEDENCIA_DIAS_, emailsChefiaCarregados: quadroTemEmailChefia_(),
    opcoes: { lotacoes: Array.from(new Set(doMes.map(r => r.lotacao))).sort(), cargos: Array.from(new Set(doMes.map(r => r.cargo))).sort() },
    kpis: { total: base.length, aviso: aviso.length,
      horasPos: aviso.filter(r => r.min > 0).reduce((a, r) => a + r.min, 0), pessoasPos: aviso.filter(r => r.min > 0).length,
      horasNeg: aviso.filter(r => r.min < 0).reduce((a, r) => a + r.min, 0), pessoasNeg: aviso.filter(r => r.min < 0).length,
      lotacoesPendentes: lotacoesAviso.filter(l => !l.enviadoEm).length },
    lotacoes: agrupa(aviso, 'lotacao'), cargos: agrupa(aviso, 'cargo'),
    faixas: BH_FAIXAS_.map(f => ({ nome: f[2], abaixoLimite: f[1] <= BH_LIMITE_MIN_ && f[0] >= -BH_LIMITE_MIN_, qtd: base.filter(r => r.min > f[0] && r.min <= f[1] || (f[0] === -1e9 && r.min <= f[1])).length })),
    pessoas: base.slice().sort((a, b) => Math.abs(b.min) - Math.abs(a.min)).map(r => { const h = hist[r.matricula] || { porMes: {}, acima: 0 };
      const ant = mesAnterior && h.porMes[mesAnterior] !== undefined ? h.porMes[mesAnterior] : null;
      return { nome: r.nome, matricula: r.matricula, cargo: r.cargo, lotacao: r.lotacao, min: r.min, entra: entra(r), chefia: nomesChefia(r.lotacao),
        mesesAcima: h.acima, anterior: ant, recorrente: h.acima >= BH_RECORRENTE_MESES_, distorcao: Math.abs(r.min) >= BH_DISTORCAO_MIN_ }; }),
    avisos: lotacoesAviso
  };
}
// ---------------------------------------------------------------------------
// E-mail às chefias
// ---------------------------------------------------------------------------
// ------------------------------------------------------------------ e-mail
// Valores e tabela de uma lotação para os modelos da Central (BH_AVISO_CHEFIA e BH_MINUTA_SEI)
function dadosModeloBancoHoras_(mes, lotacao) {
  const pessoas = lerBancoHoras_().filter(r => r.mes === mes && r.lotacao === lotacao && Math.abs(r.min) >= BH_LIMITE_MIN_)
    .sort((a, b) => b.min - a.min);
  if (!pessoas.length) throw new Error('nenhum saldo acima do limite nessa lotação');
  const dest = destinatariosLotacao_(lotacao, chefiasPorLotacao_(), chefiasManuais_());
  return { pessoas: pessoas.length, dest,
    valores: { LOTACAO: lotacao, CHEFIA: dest.map(d => d.nome).join(', ') || 'Chefia', MES: rotMes_(mes), VENCIMENTO: dataBR_(vencimentoBH_(mes)),
      QTD_PESSOAS: String(pessoas.length), LIMITE: (BH_LIMITE_MIN_ / 60) + 'h' },
    tabela: { colunas: ['Nome', 'Cargo', 'Saldo'], linhas: pessoas.map(p => [p.nome, p.cargo, hm_(p.min)]) } };
}

function montarEmailBancoHoras_(mes, lotacao) {
  const d = dadosModeloBancoHoras_(mes, lotacao);
  const r = renderizarModelo_('BH_AVISO_CHEFIA', d.valores, d.tabela);
  return { assunto: r.assunto, html: r.html, pessoas: d.pessoas, dest: d.dest };
}

// Minuta SEI da lotação (texto para copiar e colar no SEI)
function minutaSeiBancoHoras_(mes, lotacao) {
  const d = dadosModeloBancoHoras_(mes, lotacao);
  const r = renderizarModelo_('BH_MINUTA_SEI', d.valores, d.tabela);
  return { assunto: r.assunto, texto: r.texto };
}

// Prévia (não envia)
function previaEmailBancoHoras_(mes, lotacao) {
  const e = montarEmailBancoHoras_(mes, lotacao), cfg = configComunicacoes_();
  return { para: e.dest.map(d => `${d.nome} <${d.email}>`).join(', '), de: cfg.nomeRemetente, responderPara: cfg.responderPara, assunto: e.assunto, html: e.html, pessoas: e.pessoas };
}

// Envia o aviso de uma lotação. Não reenvia o mesmo mês/lotação, a menos que reenviar = true.
function enviarEmailBancoHoras_(mes, lotacao, reenviar) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) throw new Error('outro envio em andamento; tente de novo');
  try {
    const chave = mes + '|' + lotacao;
    const anterior = avisosEnviados_('BANCO_HORAS')[chave];
    if (anterior && !reenviar) throw new Error(`esta lotação já foi avisada em ${dataBR_(new Date(anterior.data))}`);
    const e = montarEmailBancoHoras_(mes, lotacao);
    if (!e.dest.length) throw new Error('lotação sem e-mail de chefia — cadastre o e-mail no Plano de Ação ou em Comunicações › Chefias');
    return enviarEmail_({ para: e.dest.map(d => d.email), assunto: e.assunto, html: e.html, relatorio: 'BANCO_HORAS', chave, pessoas: e.pessoas });
  } finally {
    lock.releaseLock();
  }
}
