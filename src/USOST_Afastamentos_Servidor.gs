/**
 * ============================================================================
 * USOST › Afastamentos — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: lê a planilha de afastamentos da USOST e devolve os registros ANONIMIZADOS
 *   para o painel: o nome vira um código (S1, S2…) só para contar pessoas; o CID nunca sai — vai só o CAPÍTULO,
 *   e só para quem tem autorização. Lista nominal de afastados pelo INSS: só para autorizados.
 * Chamadas pela tela (google.script.run): getAfastamentosUSOST_(forcar), getAfastadosINSS
 * Grava cópia ANONIMIZADA na aba Afastamentos-Geral da Planilha Mestre (Sincronizar / "Atualizar dados"); o painel lê dessa aba.
 * Abas usadas: Afastamentos-Geral (Planilha Mestre). Pode rodar sincronizarAfastamentosGeral pelo editor.
 * Origem: planilha da USOST (Propriedade do Script USOST_AFASTAMENTOS_PLANILHA ou o ID abaixo), colunas A:K:
 *   A Lotacao | B Nome | C CargoEfetivo | D Sexo | E Idade | F Ingresso | G Afastamento | H Inicio | I Fim | J Dias | K CID1
 * Autorizados a ver capítulo do CID e a lista do INSS: admin GERAL/USOST, Superintendência e Gerências, + e-mails na Propriedade USOST_AUTORIZADOS (usostAutorizado_).
 * Dado de saúde (LGPD): nada de nome ou CID no navegador de quem não é autorizado.
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */

const USOST_AFAST_PLANILHA_PADRAO_ = 'ID_DA_PLANILHA_USOST';
const USOST_AFAST_GID_ = 0;            // aba (número depois de "gid=" na URL)
const USOST_AFAST_ANO_INICIAL_ = 2025; // afastamentos iniciados antes disso não entram no painel

function usostPlanilhaId_() {
  return PropertiesService.getScriptProperties().getProperty('USOST_AFASTAMENTOS_PLANILHA') || USOST_AFAST_PLANILHA_PADRAO_;
}

// Dado de saúde (D35): admin GERAL ou USOST, Superintendência e Gerências, ou e-mails em USOST_AUTORIZADOS. u = usuário da sessão (HUB_Acesso).
function usostAutorizado_(u) {
  if (!u) return false;
  if (u.admin === 'GERAL' || u.admin === 'USOST') return true;
  if (['SUP', 'GAD', 'GAS', 'GEP'].indexOf(u.unidade) !== -1) return true;
  const lista = (PropertiesService.getScriptProperties().getProperty('USOST_AUTORIZADOS') || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  return lista.indexOf(String(u.email || '').toLowerCase()) !== -1;
}

function dataIsoUsost_(v, tz) {
  if (v instanceof Date && !isNaN(v.getTime())) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  const s = String(v || '').trim();
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : '';
}

function tipoAfastamento_(a) {
  const s = String(a || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  if (s.indexOf('ODONTO') > -1) return 'Atestado odontológico';
  if (s.indexOf('ACIDENTE') > -1) return 'Acidente de trabalho';
  if (s.indexOf('AUXILIO') > -1 || s.indexOf('INSS') > -1) return 'Auxílio-doença (INSS)';
  if (s.indexOf('ATESTADO MEDICO') > -1) return 'Atestado médico';
  return 'Outros';
}

// Só o capítulo do CID-10 sai do servidor (nunca o código)
function capituloCid_(c) {
  const l = String(c || '').trim().charAt(0).toUpperCase();
  if (!l) return 'Sem CID informado';
  const m = { A: 'Infecciosas (A/B)', B: 'Infecciosas (A/B)', C: 'Neoplasias (C/D)', D: 'Neoplasias (C/D)', E: 'Endócrinas (E)', F: 'Mentais e comportamentais (F)',
    G: 'Sistema nervoso (G)', H: 'Olho e ouvido (H)', I: 'Circulatório (I)', J: 'Respiratório (J)', K: 'Digestivo e dentário (K)', L: 'Pele (L)',
    M: 'Osteomuscular (M)', N: 'Geniturinário (N)', O: 'Gravidez e parto (O)', R: 'Sintomas e sinais (R)', S: 'Lesões e causas externas (S/T/W/Y)',
    T: 'Lesões e causas externas (S/T/W/Y)', W: 'Lesões e causas externas (S/T/W/Y)', Y: 'Lesões e causas externas (S/T/W/Y)', Z: 'Contato com serviços de saúde (Z)' };
  return m[l] || 'Outros (U/Q/P/V/X)';
}

// Lê A:K da aba de origem; devolve linhas brutas (uso interno) com início ≥ ano inicial
function lerAfastamentosUsost_() {
  const tz = Session.getScriptTimeZone();
  const ss = SpreadsheetApp.openById(usostPlanilhaId_());
  const aba = ss.getSheets().filter(s => s.getSheetId() === USOST_AFAST_GID_)[0] || ss.getSheets()[0];
  const ultima = aba.getLastRow();
  if (ultima < 2) return [];
  return aba.getRange(2, 1, ultima - 1, 11).getValues().map(r => ({
    lotacao: String(r[0] || '').trim() || '(sem lotação)', nome: String(r[1] || '').trim(),
    cargo: String(r[2] || '').replace(/\s*-\s*\d+\s*H.*$/i, '').trim() || '(não informado)', sexo: String(r[3] || '').trim() || '(n/i)',
    idade: Number(r[4]) || 0, ingresso: dataIsoUsost_(r[5], tz), afastamento: String(r[6] || '').trim(),
    inicio: dataIsoUsost_(r[7], tz), fim: dataIsoUsost_(r[8], tz), dias: Number(r[9]) || 0, cid: String(r[10] || '').trim()
  })).filter(x => x.inicio && Number(x.inicio.slice(0, 4)) >= USOST_AFAST_ANO_INICIAL_);
}

/**
 * Painel: registros anonimizados. Cada linha:
 * [lotação, código da pessoa, cargo, sexo, idade, tipo, início, fim, dias, capítulo do CID ('' se não autorizado)]
 */
function getAfastamentosUSOST_(forcar, u) {
  const autorizado = usostAutorizado_(u);
  const base = forcar ? sincronizarAfastamentosGeral_() : lerAbaAfastamentosGeral_() || sincronizarAfastamentosGeral_();
  // Capítulo do CID só sai para autorizados
  const noEscopo = base.rows.filter(r => dentroDoEscopo_(r[0]));   // E2.3: só a área da pessoa
  const rows = autorizado ? noEscopo : noEscopo.map(r => r.slice(0, 9).concat(['']));
  return { rows, autorizado, anoInicial: USOST_AFAST_ANO_INICIAL_, atualizado: base.atualizado };
}

// ---------------------------------------------------------------- aba Afastamentos-Geral (Planilha Mestre)
// Cópia ANONIMIZADA (sem nome, sem CID completo; com capítulo do CID — decisão do usuário 13/10/2026) da planilha da USOST.
// Atualizada pelo Sincronizar e pelo botão "Atualizar dados"; o painel lê daqui (rápido).
const USOST_ABA_GERAL_ = 'Afastamentos-Geral';
const USOST_CAB_GERAL_ = ['Lotacao', 'CodigoPessoa', 'Cargo', 'Sexo', 'Idade', 'Tipo', 'Inicio', 'Fim', 'Dias', 'CapituloCID', 'AtualizadoEm'];

function sincronizarAfastamentosGeral() { soEditor_(); return sincronizarAfastamentosGeral_().rows.length + ' afastamentos gravados na aba ' + USOST_ABA_GERAL_; }

function sincronizarAfastamentosGeral_() {
  const codigos = {}; let k = 0;
  const rows = lerAfastamentosUsost_().map(x => {
    const chave = x.nome.toUpperCase();
    if (!(chave in codigos)) codigos[chave] = 'S' + (++k);
    return [x.lotacao, codigos[chave], x.cargo, x.sexo, x.idade, tipoAfastamento_(x.afastamento), x.inicio, x.fim, x.dias, capituloCid_(x.cid)];
  });
  const atualizado = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
    const aba = ss.getSheetByName(USOST_ABA_GERAL_) || ss.insertSheet(USOST_ABA_GERAL_);
    aba.clearContents();
    const dados = [USOST_CAB_GERAL_].concat(rows.map(r => r.concat([atualizado])));
    formatarColunasTexto_(aba, dados.length, [7, 8, 11]); // datas em texto AAAA-MM-DD (o Google converteria)
    aba.getRange(1, 1, dados.length, USOST_CAB_GERAL_.length).setValues(dados);
    aba.setFrozenRows(1);
  } finally { lock.releaseLock(); }
  return { rows, atualizado };
}

// Lê a aba por nome de cabeçalho; null se ainda não existe/está vazia
function lerAbaAfastamentosGeral_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName(USOST_ABA_GERAL_);
  if (!aba || aba.getLastRow() < 2) return null;
  const v = aba.getDataRange().getValues(), cab = v[0].map(c => String(c).trim()), ix = {};
  USOST_CAB_GERAL_.forEach(c => ix[c] = cab.indexOf(c));
  if (USOST_CAB_GERAL_.some(c => ix[c] < 0)) return null;
  const tz = Session.getScriptTimeZone();
  const rows = v.slice(1).filter(r => r[ix.CodigoPessoa]).map(r => [String(r[ix.Lotacao]), String(r[ix.CodigoPessoa]), String(r[ix.Cargo]), String(r[ix.Sexo]),
    Number(r[ix.Idade]) || 0, String(r[ix.Tipo]), dataIsoUsost_(r[ix.Inicio], tz), dataIsoUsost_(r[ix.Fim], tz), Number(r[ix.Dias]) || 0, String(r[ix.CapituloCID])]);
  const at = v[1][ix.AtualizadoEm];
  return { rows, atualizado: at instanceof Date ? Utilities.formatDate(at, tz, 'dd/MM/yyyy HH:mm') : String(at) };
}

// Plano de Ação: afastados pelo INSS em curso (fim hoje ou depois, ou sem fim) — NOMES, só para autorizados
function getAfastadosINSS_(u) {
  if (!usostAutorizado_(u)) throw new Error('acesso restrito: lista nominal disponível só para pessoas autorizadas da USOST');
  const hoje = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  return lerAfastamentosUsost_().filter(x => tipoAfastamento_(x.afastamento) === 'Auxílio-doença (INSS)' && (!x.fim || x.fim >= hoje))
    .map(x => ({ nome: x.nome, lotacao: x.lotacao, cargo: x.cargo, inicio: x.inicio, fim: x.fim,
      diasParaFim: x.fim ? Math.round((new Date(x.fim) - new Date(hoje)) / 86400000) : null }))
    .sort((a, b) => (a.diasParaFim === null ? 1e9 : a.diasParaFim) - (b.diasParaFim === null ? 1e9 : b.diasParaFim));
}
