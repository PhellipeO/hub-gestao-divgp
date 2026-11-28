/**
 * ============================================================================
 * HUB › Comunicações — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: Central de Comunicações — modelos de texto editáveis (e-mail e minuta SEI), remetente/responder-para,
 *   envio genérico com registro, histórico de envios e e-mails das chefias (CNES ou digitado à mão).
 * Chamadas pela tela (google.script.run): getModelosComunicacao, previaModeloComunicacao, salvarModeloComunicacao,
 *   restaurarModeloPadrao, getConfigComunicacoes, salvarConfigComunicacoes, getEnviosComunicacao, getChefiasComunicacao, salvarEmailChefia
 * Abas da Planilha Mestre: Modelos (textos editados), Chefias (e-mails digitados), _LogNotificacoes (registro de envios).
 * Configurações: Propriedades do Script COM_NOME_REMETENTE e COM_RESPONDER_PARA.
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */
const LOG_NOTIF_ABA_ = '_LogNotificacoes';

const CHEFIAS_ABA_ = 'Chefias';

// ------------------------------------------------------------------ chefias e log de avisos
// Destinatários da lotação: e-mails digitados na aba "Chefias" têm prioridade; senão, chefias do CNES (Quadro Geral)
function destinatariosLotacao_(lotacao, chefiasCnes, manuais) {
  if (manuais[lotacao] && manuais[lotacao].email) return [{ nome: manuais[lotacao].nome || 'Chefia', email: manuais[lotacao].email, origem: 'manual' }];
  return (chefiasCnes[lotacao] || []).filter(c => c.email).map(c => ({ nome: c.nome, email: c.email, funcao: c.funcao, origem: 'CNES' }));
}

function chefiasManuais_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName(CHEFIAS_ABA_);
  const r = {};
  if (aba && aba.getLastRow() > 1) aba.getRange(2, 1, aba.getLastRow() - 1, 3).getValues().forEach(l => { if (l[0]) r[String(l[0])] = { nome: String(l[1]), email: String(l[2]).trim() }; });
  return r;
}

function abaLogNotificacoes_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(LOG_NOTIF_ABA_);
  if (!aba) { aba = ss.insertSheet(LOG_NOTIF_ABA_); aba.getRange(1, 1, 1, 6).setValues([['Data', 'Relatorio', 'Chave', 'Destinatarios', 'Pessoas', 'EnviadoPor']]); }
  return aba;
}

function avisosEnviados_(relatorio) {
  const aba = abaLogNotificacoes_(), r = {};
  if (aba.getLastRow() > 1) aba.getRange(2, 1, aba.getLastRow() - 1, 4).getValues().forEach(l => {
    if (l[1] === relatorio) r[l[2]] = { data: l[0] instanceof Date ? l[0].toISOString() : String(l[0]), para: String(l[3]) };
  });
  return r;
}

// E-mail digitado à mão para uma lotação (sobrepõe o do CNES)
function salvarEmailChefia_(lotacao, nome, email) {
  email = String(email || '').trim().toLowerCase();
  if (!lotacao) throw new Error('lotação obrigatória');
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('e-mail inválido');
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(CHEFIAS_ABA_);
  if (!aba) { aba = ss.insertSheet(CHEFIAS_ABA_); aba.getRange(1, 1, 1, 4).setValues([['Lotacao', 'NomeChefia', 'Email', 'AtualizadoEm']]); }
  const n = aba.getLastRow() - 1;
  const lots = n > 0 ? aba.getRange(2, 1, n, 1).getValues().map(l => String(l[0])) : [];
  const i = lots.indexOf(String(lotacao));
  aba.getRange(i === -1 ? aba.getLastRow() + 1 : i + 2, 1, 1, 4).setValues([[String(lotacao), String(nome || 'Chefia'), email, new Date()]]);
  return true;
}

// ============================================================================
// CENTRAL DE COMUNICAÇÕES — modelos editáveis, remetente, envio genérico, histórico
// ============================================================================
// Linguagem dos modelos (fácil de editar, sem HTML):
//   {{CAMPO}}  → valor do campo (ver "campos" de cada modelo) · {{TABELA}} → lista de pessoas
//   **texto**  → negrito · linha em branco → novo parágrafo · linha começando com "- " → item de lista
const MODELOS_ABA_ = 'Modelos';
const MODELOS_CAB_ = ['Id', 'Relatorio', 'Tipo', 'Nome', 'Assunto', 'Corpo', 'AtualizadoEm', 'AtualizadoPor'];
const RELATORIOS_NOMES_ = { BANCO_HORAS: 'UAP › Banco de Horas a Expirar', REGISTROS: 'DIVGP › Registros Manuais', ACESSO: 'Acesso ao HUB (link pessoal)' };

// Modelos padrão (usados enquanto não forem editados; "Restaurar padrão" volta a eles)
const MODELOS_PADRAO_ = [
  { id: 'REG_AVISO_CHEFIA', relatorio: 'DIVGP › Registros Manuais', tipo: 'email', nome: 'Aviso à chefia — registros manuais de ponto',
    assunto: '[Gestão DIVGP] Registros manuais de ponto — {{LOTACAO}} — {{MES}}',
    corpo: 'Prezada chefia de **{{LOTACAO}}**,\n\nEm **{{MES}}**, a unidade teve **{{TOTAL}}** ajuste(s) manual(is) de ponto ({{VARIACAO}} em relação ao mês anterior). Os ajustes manuais representaram **{{PESO}}** das marcações de quem teve ajuste.\n\n**Como evoluiu nos últimos meses:**\n\n{{CURVA}}\n\n**Quais cargos mais ajustaram no mês:**\n\n{{CARGOS}}\n\n**{{QTD_REINCIDENTES}}** pessoa(s) tiveram ajuste manual nos últimos {{MESES_REINCIDENCIA}} meses seguidos (reincidentes):\n\n{{TABELA}}\n\n- Oriente a equipe a registrar o ponto no relógio (reconhecimento facial).\n- Para os reincidentes, verifique a causa (esquecimento, falha do equipamento, escala) e registre a providência.\n\nDúvidas: DIVGP.',
    campos: { LOTACAO: 'Nome da unidade', MES: 'Mês de referência (ex.: set/2026)', TOTAL: 'Ajustes manuais no mês', VARIACAO: 'Variação vs. mês anterior (ex.: +12%)', PESO: 'Peso do ajuste manual (ex.: 18%)', CURVA: 'Gráfico dos últimos 6 meses', CARGOS: 'Tabela de cargos e ajustes', QTD_REINCIDENTES: 'Quantidade de reincidentes', MESES_REINCIDENCIA: 'Meses seguidos que definem reincidência', TABELA: 'Reincidentes: nome, cargo e ajustes por mês' } },
  { id: 'REG_MINUTA_SEI', relatorio: 'DIVGP › Registros Manuais', tipo: 'sei', nome: 'Minuta SEI — reincidência em registros manuais',
    assunto: 'Registros manuais de ponto reincidentes — {{LOTACAO}} — {{MES}}',
    corpo: 'À Chefia da {{LOTACAO}},\n\nEncaminhamos a relação de empregados dessa unidade com ajustes manuais de ponto nos últimos {{MESES_REINCIDENCIA}} meses seguidos, até {{MES}}:\n\n{{TABELA}}\n\nSolicitamos verificar as causas e informar as providências adotadas para que o registro passe a ser feito no relógio biométrico.\n\nAtenciosamente,\nDivisão de Gestão de Pessoas',
    campos: { LOTACAO: 'Nome da unidade', MES: 'Mês de referência', MESES_REINCIDENCIA: 'Meses seguidos', TABELA: 'Lista: nome — cargo — ajustes por mês' } },
  { id: 'ACESSO_LINK', relatorio: 'Acesso ao HUB', tipo: 'email', nome: 'Link pessoal de acesso',
    assunto: '[HUB DIVGP] Seu link de acesso',
    corpo: 'Olá, {{NOME}}.\n\nEste é o **seu link pessoal** para entrar no HUB de Gestão DIVGP:\n\n{{LINK}}\n\n- **Guarde este e-mail:** para entrar de novo, é só clicar no link (vale até {{VALIDADE}}).\n- **Não repasse:** o link identifica você.\n- O acesso no navegador encerra após 1 hora sem uso. Em computador compartilhado, clique em **Sair** ao terminar.\n\nPerdeu o link ou não pediu este e-mail? Fale com {{CONTATO}}.',
    campos: { NOME: 'Nome da pessoa', LINK: 'Link pessoal de acesso', VALIDADE: 'Data em que o link vence', CONTATO: 'Contato da DIVGP' } },
  { id: 'BH_AVISO_CHEFIA', relatorio: 'UAP › Banco de Horas a Expirar', tipo: 'email', nome: 'Aviso à chefia — banco de horas a vencer',
    assunto: '[Gestão DIVGP] Banco de horas a vencer em {{MES}} — {{LOTACAO}}',
    corpo: 'Prezada chefia de **{{LOTACAO}}**,\n\n**{{QTD_PESSOAS}}** empregado(s) da sua equipe têm saldo de banco de horas que **vence em {{VENCIMENTO}}**:\n\n{{TABELA}}\n\n- **Saldo positivo:** programe folgas compensatórias até o vencimento, para que as horas não precisem ser pagas.\n- **Saldo negativo:** ajuste a escala para que as horas sejam repostas até o vencimento.\n\nSaldos abaixo de {{LIMITE}} não são listados. Dúvidas: DIVGP/UAP.',
    campos: { LOTACAO: 'Nome da lotação', CHEFIA: 'Nome(s) da(s) chefia(s)', MES: 'Mês de vencimento (ex.: nov/2026)', VENCIMENTO: 'Data de vencimento (ex.: 30/11/2026)', QTD_PESSOAS: 'Quantidade de pessoas listadas', LIMITE: 'Saldo mínimo para entrar no aviso (ex.: 4h)', TABELA: 'Tabela com nome, cargo e saldo' } },
  { id: 'BH_MINUTA_SEI', relatorio: 'UAP › Banco de Horas a Expirar', tipo: 'sei', nome: 'Minuta SEI — compensação de banco de horas',
    assunto: 'Compensação de banco de horas — {{LOTACAO}} — vencimento em {{VENCIMENTO}}',
    corpo: 'À Chefia da {{LOTACAO}},\n\nEncaminhamos a relação de empregados dessa unidade com saldo de banco de horas que vence em {{VENCIMENTO}}, para adoção das providências de compensação (saldo positivo) ou reposição (saldo negativo) até a referida data, a fim de evitar impacto orçamentário.\n\n{{TABELA}}\n\nSolicitamos manifestação sobre as providências adotadas.\n\nAtenciosamente,\nDivisão de Gestão de Pessoas — Unidade de Administração de Pessoal',
    campos: { LOTACAO: 'Nome da lotação', CHEFIA: 'Nome(s) da(s) chefia(s)', MES: 'Mês de vencimento', VENCIMENTO: 'Data de vencimento', QTD_PESSOAS: 'Quantidade de pessoas', LIMITE: 'Saldo mínimo', TABELA: 'Lista: nome — cargo — saldo' } }
];
// Valores de exemplo para a prévia (fictícios)
const EXEMPLO_MODELO_ = { valores: { TOTAL: '42', VARIACAO: '+12%', PESO: '18%', QTD_REINCIDENTES: '3', MESES_REINCIDENCIA: '3',
    _blocos: { CURVA: { html: '<i>[gráfico dos últimos 6 meses]</i>', texto: '[gráfico]' }, CARGOS: { html: '<i>[tabela de cargos]</i>', texto: '[cargos]' } }, NOME: 'Pessoa Exemplo', LINK: 'https://script.google.com/macros/s/EXEMPLO/exec?k=...', VALIDADE: '30/04/2027', CONTATO: 'a DIVGP', LOTACAO: 'UNIDADE EXEMPLO', CHEFIA: 'Chefia Exemplo', MES: 'nov/2026', VENCIMENTO: '30/11/2026', QTD_PESSOAS: '3', LIMITE: '4h' },
  colunas: ['Nome', 'Cargo', 'Saldo'], linhas: [['Pessoa Exemplo A', 'ENFERMEIRO - 36 H', '+12:30'], ['Pessoa Exemplo B', 'MEDICO - 24 H', '+6:00'], ['Pessoa Exemplo C', 'TECNICO EM ENFERMAGEM - 36 H', '-8:15']] };

// ------------------------------------------------------------------ motor de texto
// valores._blocos = { CAMPO: { html, texto } } → campos que viram um bloco pronto (gráfico/tabela extra), sem escape
function substituirCampos_(texto, valores, escapar) {
  const blocos = valores._blocos || {};
  return String(texto || '').replace(/\{\{\s*([A-Z_]+)\s*\}\}/g, (m, c) => c === 'TABELA' ? m : blocos[c] ? (escapar ? blocos[c].html : blocos[c].texto) : (valores[c] === undefined ? m : (escapar ? escHtml_(valores[c]) : String(valores[c]))));
}
function camposDesconhecidos_(texto, campos) {
  return Array.from(new Set((String(texto || '').match(/\{\{\s*([A-Z_]+)\s*\}\}/g) || []).map(m => m.replace(/[{}\s]/g, '')).filter(c => !campos[c])));
}
// tabela = { colunas: [...], linhas: [[...]], destaque?: (linha) => cor }
function tabelaHtml_(tabela) {
  const th = tabela.colunas.map((c, i) => `<th style="padding:6px 10px;text-align:${i === tabela.colunas.length - 1 ? 'right' : 'left'}">${escHtml_(c)}</th>`).join('');
  const tr = tabela.linhas.map(l => '<tr>' + l.map((v, i) => { const ult = i === l.length - 1, cor = ult && /^-/.test(String(v)) ? '#c0392b' : (ult ? '#164b9b' : '#212529');
    return `<td style="padding:6px 10px;border-bottom:1px solid #e9ecef;${ult ? `text-align:right;font-weight:600;color:${cor}` : ''}">${escHtml_(v)}</td>`; }).join('') + '</tr>').join('');
  return `<table style="border-collapse:collapse;width:100%;background:#fff;margin:8px 0 8px"><thead><tr style="background:#164b9b;color:#fff">${th}</tr></thead><tbody>${tr}</tbody></table>`;
}
function tabelaTexto_(tabela) { return tabela.linhas.map(l => l.join(' — ')).join('\n'); }

// Corpo em texto simples → HTML do e-mail (com a moldura do HUB)
function corpoParaHtml_(corpo, valores, tabela) {
  const blocos = String(corpo || '').replace(/\r/g, '').split(/\n\s*\n/);
  const html = blocos.map(b => {
    if (/^\s*\{\{\s*TABELA\s*\}\}\s*$/.test(b)) return tabelaHtml_(tabela);
    const soCampo = b.match(/^\s*\{\{\s*([A-Z_]+)\s*\}\}\s*$/);
    if (soCampo && valores._blocos && valores._blocos[soCampo[1]]) return valores._blocos[soCampo[1]].html;
    const linhas = b.split('\n').map(l => substituirCampos_(escHtml_(l), valores, true).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\{\{\s*TABELA\s*\}\}/g, () => tabelaHtml_(tabela)));
    if (linhas.every(l => /^\s*-\s+/.test(l))) return '<ul style="margin:8px 0;padding-left:20px">' + linhas.map(l => `<li style="margin:4px 0">${l.replace(/^\s*-\s+/, '')}</li>`).join('') + '</ul>';
    return `<p style="margin:0 0 12px">${linhas.join('<br>')}</p>`;
  }).join('');
  return `<div style="font-family:Arial,sans-serif;font-size:14px;color:#212529;max-width:680px"><div style="border-left:5px solid #164b9b;background:#f8f9fa;padding:16px 20px">${html}
    <hr style="border:0;border-top:3px solid #34a549;margin:16px 0 8px"><small style="color:#6c757d">Mensagem do HUB de Gestão DIVGP — HU-UnB/EBSERH.</small></div></div>`;
}
function corpoParaTexto_(corpo, valores, tabela) {
  return substituirCampos_(corpo, valores, false).replace(/\*\*([^*]+)\*\*/g, '$1').replace(/\{\{\s*TABELA\s*\}\}/g, () => tabelaTexto_(tabela));
}

// ------------------------------------------------------------------ modelos (aba "Modelos")
function abaModelos_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(MODELOS_ABA_);
  if (!aba) { aba = ss.insertSheet(MODELOS_ABA_); aba.getRange(1, 1, 1, MODELOS_CAB_.length).setValues([MODELOS_CAB_]); }
  return aba;
}
function modelosEditados_() {
  const aba = abaModelos_(), r = {};
  if (aba.getLastRow() > 1) aba.getRange(2, 1, aba.getLastRow() - 1, MODELOS_CAB_.length).getValues().forEach(l => {
    if (l[0]) r[String(l[0])] = { assunto: String(l[4]), corpo: String(l[5]), atualizadoEm: l[6] instanceof Date ? l[6].toISOString() : String(l[6] || ''), atualizadoPor: String(l[7] || '') };
  });
  return r;
}
// Modelo vigente (editado, se houver; senão o padrão)
function modelo_(id) {
  const p = MODELOS_PADRAO_.find(m => m.id === id);
  if (!p) throw new Error('modelo desconhecido: ' + id);
  const e = modelosEditados_()[id];
  return Object.assign({}, p, e ? { assunto: e.assunto, corpo: e.corpo, atualizadoEm: e.atualizadoEm, atualizadoPor: e.atualizadoPor, editado: true } : { editado: false });
}
// Monta assunto + corpo (html para e-mail, texto para SEI) a partir de um modelo e dos valores reais
function renderizarModelo_(id, valores, tabela) {
  const m = modelo_(id);
  return { tipo: m.tipo, assunto: substituirCampos_(m.assunto, valores, false), html: m.tipo === 'email' ? corpoParaHtml_(m.corpo, valores, tabela) : null, texto: corpoParaTexto_(m.corpo, valores, tabela) };
}

function getModelosComunicacao_() {
  const ed = modelosEditados_();
  return MODELOS_PADRAO_.map(p => { const e = ed[p.id]; return { id: p.id, relatorio: p.relatorio, tipo: p.tipo, nome: p.nome, campos: p.campos,
    assunto: e ? e.assunto : p.assunto, corpo: e ? e.corpo : p.corpo, editado: !!e, atualizadoEm: e ? e.atualizadoEm : null, atualizadoPor: e ? e.atualizadoPor : null }; });
}
// Prévia com valores de exemplo (não salva)
function previaModeloComunicacao_(id, assunto, corpo) {
  const p = MODELOS_PADRAO_.find(m => m.id === id);
  if (!p) throw new Error('modelo desconhecido');
  const desconhecidos = camposDesconhecidos_(assunto + '\n' + corpo, p.campos);
  return { assunto: substituirCampos_(assunto, EXEMPLO_MODELO_.valores, false), html: p.tipo === 'email' ? corpoParaHtml_(corpo, EXEMPLO_MODELO_.valores, EXEMPLO_MODELO_) : null,
    texto: corpoParaTexto_(corpo, EXEMPLO_MODELO_.valores, EXEMPLO_MODELO_), desconhecidos };
}
function salvarModeloComunicacao_(id, assunto, corpo) {
  const p = MODELOS_PADRAO_.find(m => m.id === id);
  if (!p) throw new Error('modelo desconhecido');
  if (!String(assunto || '').trim() || !String(corpo || '').trim()) throw new Error('assunto e texto não podem ficar vazios');
  const desconhecidos = camposDesconhecidos_(assunto + '\n' + corpo, p.campos);
  if (desconhecidos.length) throw new Error('campo(s) que não existem neste modelo: ' + desconhecidos.map(c => '{{' + c + '}}').join(', '));
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) throw new Error('planilha ocupada; tente de novo');
  try {
    const aba = abaModelos_();
    const n = aba.getLastRow() - 1;
    const ids = n > 0 ? aba.getRange(2, 1, n, 1).getValues().map(l => String(l[0])) : [];
    const i = ids.indexOf(id), destino = i === -1 ? aba.getLastRow() + 1 : i + 2;
    aba.getRange(destino, 1, 1, 6).setNumberFormat('@'); // texto puro (evita "- ..." ou "= ..." virarem fórmula)
    aba.getRange(destino, 1, 1, MODELOS_CAB_.length).setValues([[id, p.relatorio, p.tipo, p.nome, String(assunto), String(corpo), new Date(), Session.getEffectiveUser().getEmail()]]);
    return true;
  } finally { lock.releaseLock(); }
}
function restaurarModeloPadrao_(id) {
  const aba = abaModelos_(), n = aba.getLastRow() - 1;
  if (n < 1) return true;
  const ids = aba.getRange(2, 1, n, 1).getValues().map(l => String(l[0]));
  const i = ids.indexOf(id);
  if (i !== -1) aba.deleteRow(i + 2);
  return true;
}

// ------------------------------------------------------------------ configurações (Propriedades do Script)
function configComunicacoes_() {
  const p = PropertiesService.getScriptProperties();
  return { nomeRemetente: p.getProperty('COM_NOME_REMETENTE') || 'HUB de Gestão DIVGP', responderPara: p.getProperty('COM_RESPONDER_PARA') || '', envioAutomatico: false };
}
function getConfigComunicacoes_() {
  return Object.assign(configComunicacoes_(), { contaQueEnvia: Session.getEffectiveUser().getEmail(), cotaRestante: MailApp.getRemainingDailyQuota() });
}
function salvarConfigComunicacoes_(cfg) {
  const nome = String(cfg && cfg.nomeRemetente || '').trim(), resp = String(cfg && cfg.responderPara || '').trim().toLowerCase();
  if (!nome) throw new Error('o nome do remetente não pode ficar vazio');
  if (resp && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(resp)) throw new Error('e-mail de resposta inválido');
  const p = PropertiesService.getScriptProperties();
  p.setProperty('COM_NOME_REMETENTE', nome);
  if (resp) p.setProperty('COM_RESPONDER_PARA', resp); else p.deleteProperty('COM_RESPONDER_PARA');
  return true;
}

// ------------------------------------------------------------------ envio genérico (todos os relatórios usam)
// opcoes = { para: [emails], assunto, html, relatorio: 'BANCO_HORAS', chave: 'mes|lotacao', pessoas: n }
function enviarEmail_(opcoes) {
  if (!opcoes.para || !opcoes.para.length) throw new Error('sem destinatário');
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('cota diária de e-mails esgotada; tente amanhã');
  const cfg = configComunicacoes_();
  const msg = { to: opcoes.para.join(','), subject: opcoes.assunto, htmlBody: opcoes.html, name: cfg.nomeRemetente };
  if (cfg.responderPara) msg.replyTo = cfg.responderPara;
  MailApp.sendEmail(msg);
  abaLogNotificacoes_().appendRow([new Date(), opcoes.relatorio, opcoes.chave, opcoes.para.join(', '), opcoes.pessoas || '', Session.getEffectiveUser().getEmail()]);
  return { enviadoEm: new Date().toISOString(), para: opcoes.para.join(', ') };
}

// ------------------------------------------------------------------ histórico e chefias (telas da Central)
function getEnviosComunicacao_() {
  const aba = abaLogNotificacoes_();
  if (aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, 6).getValues().map(l => {
    const chave = String(l[2]).split('|');
    return { data: l[0] instanceof Date ? l[0].toISOString() : String(l[0]), relatorio: RELATORIOS_NOMES_[l[1]] || String(l[1]), referencia: chave[0], lotacao: chave.slice(1).join('|'),
      destinatarios: String(l[3]), pessoas: l[4], enviadoPor: String(l[5]) };
  }).reverse().slice(0, 1000);
}
function getChefiasComunicacao_() {
  const cnes = chefiasPorLotacao_(), manuais = chefiasManuais_();
  const lots = Array.from(new Set(Object.keys(cnes).concat(Object.keys(manuais)))).filter(Boolean).sort();
  return { emailsCarregados: quadroTemEmailChefia_(), lotacoes: lots.map(l => ({ lotacao: l, cnes: cnes[l] || [], manual: manuais[l] && manuais[l].email ? manuais[l] : null })) };
}
