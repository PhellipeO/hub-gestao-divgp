/**
 * ============================================================================
 * HUB › Servidor comum — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: abre o app (doGet), monta a página (include), botão Sincronizar (chama a importação de cada relatório) e utilitários usados por todos.
 * Chamadas pela tela (google.script.run): atualizarTodosOsModulos
 * Abas da Planilha Mestre: — (cada relatório usa a sua)
 * IDs da Planilha Mestre e das pastas da DIVGP ficam aqui (meta S5: Propriedades do Script, como a UAP já faz).
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */

// ---------------------------------------------------------------------------
// IDs (Planilha Mestre e pastas de entrada)
// ---------------------------------------------------------------------------
const ID_PLANILHA_DIVGP = 'ID_DA_PLANILHA_MESTRE';

const ID_PASTA_REGISTROS = 'ID_DA_PASTA_REGISTROS';

const ID_PASTA_QUADRO_GERAL = 'ID_DA_PASTA_QUADRO_GERAL'; 

const ID_PASTA_LOTACIONOGRAMA = 'ID_DA_PASTA_LOTACIONOGRAMA';

// ---------------------------------------------------------------------------
// App e botão Sincronizar
// ---------------------------------------------------------------------------
function doGet(e) {
  const t = HtmlService.createTemplateFromFile('Index');
  const k = String((e && e.parameter && e.parameter.k) || '');
  t.chaveLink = /^[a-f0-9]{40,80}$/i.test(k) ? k : '';   // link pessoal (HUB_Acesso_Servidor.gs); validado depois por entrarComChave
  return t
      .evaluate()
      .setTitle('Gestão DIVGP')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function include(filename) {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function atualizarTodosOsModulos_() {
  let erros = [];
  try { processarNovosCSVRegistrosManuais_(); } catch (e) { erros.push("Registros: " + e.message); }
  try { processarNovosXLSXQuadroGeral_(); } catch (e) { erros.push("Quadro Geral: " + e.message); }
  try { processarNovosXLSXLotacionograma_(); } catch (e) { erros.push("Lotacionograma: " + e.message); }
  try { atualizarNormas_(true); } catch (e) { erros.push("Legislação e Normas (gov.br): " + e.message); }
  try { sincronizarAfastamentosGeral_(); } catch (e) { erros.push("Afastamentos Geral (USOST): " + e.message); }
  try { processarNovosBancoHoras_(); } catch (e) { erros.push("Banco de horas (UAP): " + e.message); }
  
  if (erros.length > 0) throw new Error("Erros: " + erros.join(" | "));
  return "Sincronização concluída com sucesso!";
}
// ---------------------------------------------------------------------------
// Importação de arquivos (Drop & Sync): leitura, validação e substituição segura
// Lê a 1ª aba de um .xls/.xlsx. Se for "Planilha XML 2003" (.xls que é texto XML, comum em exports de sistemas),
// lê o XML direto (o Google não converte esse formato). Senão, pede ao Drive uma cópia CONVERTIDA para Planilha Google (serviço avançado Drive v3);
// se o serviço não estiver disponível, cai no método antigo (cópia simples). A cópia TEMP_ é apagada mesmo com erro (I5).
function lerPlanilhaTemporaria_(arquivo, pasta) {
  const xml2003 = lerXmlPlanilha2003_(arquivo);
  if (xml2003) return xml2003;
  let idTemp = null;
  try {
    try {
      try {
        idTemp = Drive.Files.copy({ name: 'TEMP_' + arquivo.getName(), mimeType: MimeType.GOOGLE_SHEETS, parents: [pasta.getId()] }, arquivo.getId()).id;
      } catch (eConv) {
        if (typeof Drive !== 'undefined') throw eConv;
        idTemp = arquivo.makeCopy('TEMP_' + arquivo.getName(), pasta).getId(); // sem serviço avançado
      }
      return SpreadsheetApp.openById(idTemp).getSheets()[0].getDataRange().getValues();
    } catch (eGoogle) {
      // O Google não converte "Strict Open XML" (padrão de algumas instalações do Excel): lê o .xlsx direto
      if (/\.xlsx$/i.test(arquivo.getName())) {
        const direto = lerXlsxDireto_(arquivo.getBlob());
        if (direto) return direto;
      }
      throw new Error('o Google não conseguiu abrir o arquivo (' + eGoogle.message + '). Salve como "Pasta de Trabalho do Excel (.xlsx)" e envie de novo');
    }
  } finally {
    if (idTemp) { try { DriveApp.getFileById(idTemp).setTrashed(true); } catch (e) { /* já removida */ } }
  }
}

// "Planilha XML 2003" (SpreadsheetML): <Workbook><Worksheet><Table><Row><Cell ss:Index?><Data>valor</Data></Cell>...
// Devolve a 1ª Worksheet como array 2D (textos), ou null se o arquivo não for nesse formato.
function lerXmlPlanilha2003_(arquivo) {
  const blob = arquivo.getBlob();
  const inicio = blob.getBytes().slice(0, 512).map(b => String.fromCharCode(b < 0 ? b + 256 : b)).join('');
  if (!/^\s*(﻿|ï»¿)?<\?xml/.test(inicio) && !/<Workbook/.test(inicio)) return null;
  return parseXmlPlanilha2003_(blob.getDataAsString('UTF-8'));
}

// Lê a 1ª aba de um .xlsx abrindo o pacote (zip) — funciona com xlsx comum e "Strict Open XML".
// Devolve array 2D ou null. Números vêm como número; datas com formato de data, como Date.
function lerXlsxDireto_(blob) {
  let partes;
  try { partes = Utilities.unzip(blob.setContentType('application/zip')); } catch (e) { return null; }
  const ler = nome => { const p = partes.find(x => x.getName() === nome); return p ? p.getDataAsString('UTF-8') : null; };
  const des = v => v.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const wb = ler('xl/workbook.xml'), rels = ler('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) return null;
  // 1ª aba → arquivo da planilha
  const rid = (wb.match(/<(?:\w+:)?sheet\b[^>]*\br:id="([^"]+)"/) || wb.match(/<(?:\w+:)?sheet\b[^>]*\bid="([^"]+)"/) || [])[1];
  const alvo = ((rels.match(new RegExp('<Relationship\\b[^>]*Id="' + rid + '"[^>]*>')) || [''])[0].match(/Target="([^"]+)"/) || [])[1];
  if (!alvo) return null;
  const xmlAba = ler(alvo.replace(/^\//, '').replace(/^(?!xl\/)/, 'xl/'));
  if (!xmlAba) return null;
  const compart = [];
  const ss = ler('xl/sharedStrings.xml');
  if (ss) (ss.match(/<(?:\w+:)?si\b[\s\S]*?<\/(?:\w+:)?si>/g) || []).forEach(si => compart.push(des((si.match(/<(?:\w+:)?t\b[^>]*>[\s\S]*?<\/(?:\w+:)?t>/g) || []).join(''))));
  // estilos de data (numFmt 14–22, 45–47 ou formato com d/m/y)
  const estilos = ler('xl/styles.xml') || '', fmtData = {};
  [14, 15, 16, 17, 18, 19, 20, 21, 22, 45, 46, 47].forEach(n => fmtData[n] = true);
  (estilos.match(/<(?:\w+:)?numFmt\b[^>]*>/g) || []).forEach(f => { const id = Number((f.match(/numFmtId="(\d+)"/) || [])[1]); const c = ((f.match(/formatCode="([^"]*)"/) || [])[1] || '').toLowerCase().replace(/"[^"]*"|\[[^\]]*\]/g, ''); if (/[dmy]/.test(c) && !/[#0]/.test(c)) fmtData[id] = true; });
  const xfs = ((estilos.match(/<(?:\w+:)?cellXfs\b[\s\S]*?<\/(?:\w+:)?cellXfs>/) || [''])[0].match(/<(?:\w+:)?xf\b[^>]*>/g) || []).map(x => !!fmtData[Number((x.match(/numFmtId="(\d+)"/) || [0, 0])[1])]);
  const col = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  const linhas = [];
  (xmlAba.match(/<(?:\w+:)?row\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?row>)/g) || []).forEach(row => {
    const r = Number((row.match(/^<(?:\w+:)?row\b[^>]*\br="(\d+)"/) || [])[1] || linhas.length + 1);
    while (linhas.length < r - 1) linhas.push([]);
    const linha = [];
    (row.match(/<(?:\w+:)?c\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?c>)/g) || []).forEach(c => {
      const atr = c.match(/^<(?:\w+:)?c\b([^>]*)/)[1];
      const ref = (atr.match(/\br="([A-Z]+\d+)"/) || [])[1];
      const t = (atr.match(/\bt="(\w+)"/) || [])[1], s = Number((atr.match(/\bs="(\d+)"/) || [0, 0])[1]);
      const v = (c.match(/<(?:\w+:)?v\b[^>]*>([\s\S]*?)<\/(?:\w+:)?v>/) || [])[1];
      let val = '';
      if (t === 'inlineStr') val = des((c.match(/<(?:\w+:)?is\b[\s\S]*?<\/(?:\w+:)?is>/) || [''])[0]);
      else if (v === undefined) val = '';
      else if (t === 's') val = compart[Number(v)] || '';
      else if (t === 'str' || t === 'e') val = des(v);
      else if (t === 'b') val = v === '1';
      else if (t === 'd') val = new Date(v);
      else { const n = Number(v); val = xfs[s] ? new Date(Math.round((n - 25569) * 86400000) + new Date(1970, 0, 1).getTimezoneOffset() * 60000) : n; }
      const i = ref ? col(ref) : linha.length;
      while (linha.length < i) linha.push('');
      linha[i] = val;
    });
    linhas.push(linha);
  });
  const largura = Math.max(0, ...linhas.map(l => l.length));
  return linhas.map(l => l.concat(Array(largura - l.length).fill('')));
}

function parseXmlPlanilha2003_(texto) {
  const decodifica = v => v.replace(/<[^>]+>/g, '')            // rich text (<Font>, <B>...) dentro de <Data>
    .replace(/&#(\d+);/g, (m, n) => String.fromCharCode(Number(n))).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const planilha = (texto.match(/<(?:\w+:)?Worksheet\b[\s\S]*?<\/(?:\w+:)?Worksheet>/) || [texto])[0];
  const linhas = [];
  (planilha.match(/<(?:\w+:)?Row\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?Row>)/g) || []).forEach(row => {
    const ri = row.match(/\b(?:ss:)?Index="(\d+)"/);
    if (ri && /^<(?:\w+:)?Row\b[^>]*\bIndex=/.test(row)) while (linhas.length < Number(ri[1]) - 1) linhas.push([]);
    const linha = [];
    (row.match(/<(?:\w+:)?Cell\b[^>]*?(?:\/>|>[\s\S]*?<\/(?:\w+:)?Cell>)/g) || []).forEach(cell => {
      const abre = cell.match(/^<(?:\w+:)?Cell\b([^>]*)/)[1];
      const idx = abre.match(/\b(?:ss:)?Index="(\d+)"/);
      if (idx) while (linha.length < Number(idx[1]) - 1) linha.push('');
      const d = cell.match(/<(?:\w+:)?Data\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Data>/);
      linha.push(d ? decodifica(d[1]).trim() : '');
      const junta = abre.match(/\b(?:ss:)?MergeAcross="(\d+)"/);
      if (junta) for (let k = 0; k < Number(junta[1]); k++) linha.push('');
    });
    linhas.push(linha);
  });
  const largura = Math.max(0, ...linhas.map(l => l.length));
  return linhas.map(l => l.concat(Array(largura - l.length).fill('')));
}

// Valida os dados ANTES de tocar na aba (I1). Retorna '' se ok, ou a mensagem do problema.
//   regra.linhaCabecalho: índice da linha de cabeçalho (0 = primeira)
//   regra.minColunas: nº mínimo de colunas (para módulos lidos por índice fixo)
//   regra.cabecalhos: nomes obrigatórios (para módulos lidos por nome de coluna)
//   regra.colunasTexto: colunas (1 = primeira) gravadas como texto (ex.: matrícula), usado em substituirAbaSeValido_
function validarDados_(dados, regra) {
  const idxCab = regra.linhaCabecalho || 0;
  if (!dados || dados.length <= idxCab + 1) return 'arquivo sem linhas de dados';
  const cabecalho = dados[idxCab].map(c => String(c).trim().toUpperCase());
  if (regra.minColunas && cabecalho.length < regra.minColunas) {
    return `esperava pelo menos ${regra.minColunas} colunas, veio ${cabecalho.length} (layout mudou?)`;
  }
  if (regra.cabecalhos) {
    const faltando = regra.cabecalhos.filter(h => cabecalho.indexOf(h) === -1);
    if (faltando.length > 0) return 'faltam as colunas: ' + faltando.join(', ');
  }
  return '';
}

// Valida, só então substitui o conteúdo da aba e marca o arquivo. Arquivo inválido → ERRO_ e aba intacta.
function substituirAbaSeValido_(abaMestre, arquivo, dados, regra) {
  const nomeArquivo = arquivo.getName();
  const problema = validarDados_(dados, regra);
  if (problema) {
    arquivo.setName("ERRO_" + nomeArquivo);
    throw new Error(`${nomeArquivo}: ${problema}. A aba '${abaMestre.getName()}' não foi alterada.`);
  }
  abaMestre.clear();
  formatarColunasTexto_(abaMestre, dados.length, regra.colunasTexto);
  abaMestre.getRange(1, 1, dados.length, dados[0].length).setValues(dados);
  arquivo.setName("PROCESSADO_" + nomeArquivo);
}
// ---------------------------------------------------------------------------
// Utilitários (cabeçalhos, datas, meses, HTML)
// ---------------------------------------------------------------------------
function normalizarCab_(v) {
  return String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// Aceita Date (planilha convertida) ou texto dd/mm/aaaa; devolve Date ou ''
function paraData_(v) {
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v;
  const m = String(v || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : '';
}

function chaveMes_(ano, mes) { return Number(ano) + '-' + String(Number(mes)).padStart(2, '0'); }

// Marca colunas como TEXTO antes de gravar (Formatar → Texto sem formatação). Sem isso o Google Planilhas
// converte sozinho: matrícula '000123' vira 123 e mês '2026-11' vira data. colunas = números (1 = primeira).
function formatarColunasTexto_(aba, linhas, colunas) {
  (colunas || []).forEach(c => aba.getRange(1, c, Math.max(1, linhas), 1).setNumberFormat('@'));
}

// Mês 'AAAA-MM' lido de uma célula. O Google Planilhas converte o texto '2026-11' em DATA (1º/11/2026) ao gravar,
// então a leitura aceita as duas formas. Use sempre que ler um mês gravado na planilha.
function mesTexto_(v) {
  if (v instanceof Date && !isNaN(v.getTime())) return chaveMes_(v.getFullYear(), v.getMonth() + 1);
  return String(v === null || v === undefined ? '' : v).trim();
}
function rotMes_(mes) { const [a, m] = mes.split('-'); return ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][Number(m) - 1] + '/' + a; }

function dataBR_(d) { return Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd/MM/yyyy'); }

function escHtml_(v) { return String(v === null || v === undefined ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

// ---------------------------------------------------------------------------
// Plano de Auditoria genérico (D69): reunião, processo SEI, observação e "feito" por período + lotação, numa aba própria
// ---------------------------------------------------------------------------
const AUDITORIA_CAB_ = ['Periodo', 'Lotacao', 'Concluido', 'DataReuniao', 'ProcessoSEI', 'Observacao', 'AtualizadoEm', 'AtualizadoPor'];
function abaAuditoria_(nomeAba) {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(nomeAba);
  if (!aba) { aba = ss.insertSheet(nomeAba); aba.getRange(1, 1, 1, AUDITORIA_CAB_.length).setValues([AUDITORIA_CAB_]); aba.setFrozenRows(1); }
  return aba;
}
function lerAuditoria_(nomeAba, periodo) {
  const aba = abaAuditoria_(nomeAba), r = {};
  if (aba.getLastRow() < 2) return r;
  aba.getRange(2, 1, aba.getLastRow() - 1, AUDITORIA_CAB_.length).getValues().forEach(l => {
    if (mesTexto_(l[0]) !== String(periodo)) return;
    r[l[1]] = { concluido: l[2] === true || l[2] === 'TRUE', dataReuniao: l[3] instanceof Date ? Utilities.formatDate(l[3], Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(l[3] || ''),
      processoSEI: String(l[4] || ''), observacao: String(l[5] || '') };
  });
  return r;
}
// item = { periodo, lotacao, concluido, dataReuniao, processoSEI, observacao }
function salvarAuditoria_(nomeAba, item, quem) {
  if (!item || !item.periodo || !item.lotacao) throw new Error('período e lotação são obrigatórios');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('planilha ocupada; tente de novo');
  try {
    const aba = abaAuditoria_(nomeAba);
    const linha = [String(item.periodo), String(item.lotacao), !!item.concluido, String(item.dataReuniao || ''),
      String(item.processoSEI || '').slice(0, 100), String(item.observacao || '').slice(0, 1000), new Date(), String((quem && quem.email) || '')];
    const n = aba.getLastRow() - 1, chaves = n > 0 ? aba.getRange(2, 1, n, 2).getValues() : [];
    const i = chaves.findIndex(c => mesTexto_(c[0]) === linha[0] && String(c[1]) === linha[1]);
    const destino = i === -1 ? aba.getLastRow() + 1 : i + 2;
    aba.getRange(destino, 1, 1, 1).setNumberFormat('@');
    aba.getRange(destino, 1, 1, linha.length).setValues([linha]);
    return true;
  } finally { lock.releaseLock(); }
}
