/**
 * ============================================================================
 * HUB › Organograma — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: mantém a estrutura do hospital (árvore de unidades) e o NÍVEL DE ACESSO de cada nó.
 *   Base: lotações do CNES (aba Quadro-Geral) + hierarquia e e-mails de unidade do "Quem é Quem" (ORG_BASE_, só nomes de
 *   unidades e e-mails institucionais — nenhum nome de pessoa no código). Chefe vem da LISTA de Usuários (papel Chefe — D59); o CNES só sugere.
 * Chamadas pela tela (via rpc em HUB_Acesso_Servidor.gs): getOrganograma, salvarNoOrganograma — só admin GERAL
 * Abas da Planilha Mestre: Estrutura (uma linha por nó), _LogEstrutura (quem mudou o quê)
 * Decisões: docs/BACKLOG.md (D16–D29, D50). Regra de nível: nivelRegra_.
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */

const ORG_ABA_ = 'Estrutura';
const ORG_LOG_ABA_ = '_LogEstrutura';
const ORG_CAB_ = ['Id', 'Unidade', 'Sigla', 'Tipo', 'Mae', 'Lotacoes', 'EmailUnidade', 'ChefeNomeEditado', 'ChefeEmailEditado', 'NivelAcesso', 'AtualizadoEm', 'AtualizadoPor'];
const ORG_NIVEIS_ = { total: 'Acesso total', area: 'Área e abaixo', unidade: 'Só a unidade', nenhum: 'Sem acesso' };
const ORG_AREAS_TOTAL_ = ['DIVGP', 'UAP', 'UDP', 'USOST']; // D20/D26: DIVGP e as áreas transversais veem o hospital inteiro

// [Id, Unidade, Tipo, Mãe, E-mail da unidade] — fonte: página pública "Quem é Quem" do HUB-UnB (out/2026)
const ORG_BASE_ = [
  ["SUP", "Superintendência", "Superintendência", "", "sup@exemplo.gov.br"],
  ["SETISD", "Setor de Tecnologia da Informação e Saúde Digital", "Setor", "SUP", "setisd@exemplo.gov.br"],
  ["UISTI", "Unidade de Infraestrutura, Suporte e Segurança de Tecnologia da Informação", "Unidade", "SETISD", "uisti@exemplo.gov.br"],
  ["USID", "Unidade de Sistemas de Informação e Inteligência de Dados", "Unidade", "SETISD", "usid@exemplo.gov.br"],
  ["UCOM", "Unidade de Comunicação Regional 26", "Unidade", "SUP", "comunicacao@exemplo.gov.br"],
  ["STCOR", "Setor de Contratualização e Regulação", "Setor", "SUP", "stcor@exemplo.gov.br"],
  ["UCON", "Unidade de Contratualização", "Unidade", "STCOR", "ucon@exemplo.gov.br"],
  ["URA", "Unidade de Regulação Interna", "Unidade", "STCOR", "ura@exemplo.gov.br"],
  ["UPIA", "Unidade de Gestão e Processamento da Informação Assistencial", "Unidade", "STCOR", "upia@exemplo.gov.br"],
  ["STGQ", "Setor de Gestão da Qualidade", "Setor", "SUP", "stgq@exemplo.gov.br"],
  ["UVS", "Unidade de Vigilância em Saúde", "Unidade", "STGQ", "uvs@exemplo.gov.br"],
  ["UGQSP", "Unidade de Gestão da Qualidade e Segurança do Paciente", "Unidade", "STGQ", "ugqsp@exemplo.gov.br"],
  ["SEGOV", "Setor de Governança e Estratégia", "Setor", "SUP", "segov@exemplo.gov.br"],
  ["UPLAG", "Unidade de Gestão Estratégica, de Riscos e Controles Internos", "Unidade", "SEGOV", "uplag@exemplo.gov.br"],
  ["AUD", "Auditoria", "Auditoria", "SUP", ""],
  ["GAD", "Gerência Administrativa", "Gerência", "SUP", "gad@exemplo.gov.br"],
  ["DAF", "Divisão de Administração e Finanças", "Divisão", "GAD", "daf@exemplo.gov.br"],
  ["SAD", "Setor de Administração", "Setor", "DAF", "sad@exemplo.gov.br"],
  ["ULIC", "Unidade de Compras e Licitações", "Unidade", "SAD", "ulic@exemplo.gov.br"],
  ["UCONT", "Unidade de Contratos", "Unidade", "SAD", "ucont@exemplo.gov.br"],
  ["UPAT", "Unidade de Patrimônio", "Unidade", "SAD", "upat@exemplo.gov.br"],
  ["UFAC", "Unidade de Fiscalização Administrativa de Contratos", "Unidade", "SAD", "ufac@exemplo.gov.br"],
  ["SCONT", "Setor de Contabilidade", "Setor", "DAF", "scont@exemplo.gov.br"],
  ["SGOF", "Setor de Gestão Orçamentária e Financeira", "Setor", "DAF", "sgof@exemplo.gov.br"],
  ["UPGO", "Unidade de Planejamento e Gestão Orçamentária", "Unidade", "SGOF", "upgo@exemplo.gov.br"],
  ["UEOF", "Unidade de Execução Orçamentária e Financeira", "Unidade", "SGOF", "ueof@exemplo.gov.br"],
  ["DIVGP", "Divisão de Gestão de Pessoas", "Divisão", "GAD", "divgp@exemplo.gov.br"],
  ["USOST", "Unidade de Saúde Ocupacional e Segurança do Trabalhador", "Unidade", "DIVGP", "usost@exemplo.gov.br"],
  ["UDP", "Unidade de Desenvolvimento de Pessoal", "Unidade", "DIVGP", "udp@exemplo.gov.br"],
  ["UAP", "Unidade de Administração de Pessoal", "Unidade", "DIVGP", "uap@exemplo.gov.br"],
  ["DLIH", "Divisão de Logística e Infraestrutura", "Divisão", "GAD", "dlih@exemplo.gov.br"],
  ["STEC", "Setor de Engenharia Clínica", "Setor", "DLIH", "stec@exemplo.gov.br"],
  ["STHH", "Setor de Hotelaria Hospitalar", "Setor", "DLIH", "sthh@exemplo.gov.br"],
  ["SIF", "Setor de Infraestrutura Física", "Setor", "DLIH", "sif@exemplo.gov.br"],
  ["SAFS", "Setor de Abastecimento Farmacêutico e Suprimentos", "Setor", "DLIH", "safs@exemplo.gov.br"],
  ["UACE", "Unidade de Almoxarifado e Controle de Estoques", "Unidade", "SAFS", "uace@exemplo.gov.br"],
  ["UPDE", "Unidade de Planejamento e Dimensionamento de Estoques", "Unidade", "SAFS", "upde@exemplo.gov.br"],
  ["USOP", "Unidade de Suporte Operacional", "Unidade", "DLIH", "usop@exemplo.gov.br"],
  ["GAS", "Gerência de Atenção à Saúde", "Gerência", "SUP", "gas@exemplo.gov.br"],
  ["DADT", "Divisão de Apoio Diagnóstico e Terapêutico", "Divisão", "GAS", "dadt@exemplo.gov.br"],
  ["STDT", "Setor de Apoio Diagnóstico e Terapêutico", "Setor", "DADT", "stdt@exemplo.gov.br"],
  ["ULAC", "Unidade de Laboratório de Análises Clínicas", "Unidade", "STDT", "ulac@exemplo.gov.br"],
  ["UAPAT", "Unidade de Anatomia Patológica", "Unidade", "STDT", "uapat@exemplo.gov.br"],
  ["UDI", "Unidade de Diagnóstico por Imagem", "Unidade", "STDT", "udi@exemplo.gov.br"],
  ["UDE", "Unidade de Diagnósticos Especializados", "Unidade", "STDT", "ude@exemplo.gov.br"],
  ["UHH", "Unidade de Hematologia e Hemoterapia", "Unidade", "STDT", "uhh@exemplo.gov.br"],
  ["UMULTI", "Unidade Multiprofissional", "Unidade", "STDT", "umulti@exemplo.gov.br"],
  ["SFTD", "Setor de Farmácia Hospitalar", "Setor", "DADT", "sftd@exemplo.gov.br"],
  ["UFCDF", "Unidade de Farmácia Clínica e Dispensação Farmacêutica", "Unidade", "SFTD", ""],
  ["DENF", "Divisão de Enfermagem", "Divisão", "GAS", "denf@exemplo.gov.br"],
  ["UAMB", "Unidade de Ambulatório", "Unidade", "DENF", "uamb@exemplo.gov.br"],
  ["DGC", "Divisão de Gestão do Cuidado", "Divisão", "GAS", "dgc@exemplo.gov.br"],
  ["UONC", "Unidade de Oncologia", "Unidade", "DGC", "uonc@exemplo.gov.br"],
  ["UEC", "Unidade de Especialidades Clínicas", "Unidade", "DGC", "uec@exemplo.gov.br"],
  ["USBUC", "Unidade Saúde Bucal", "Unidade", "DGC", "usbuc@exemplo.gov.br"],
  ["UCA", "Unidade de Atenção à Criança e ao Adolescente", "Unidade", "DGC", "uca@exemplo.gov.br"],
  ["UCIR", "Unidade de Clínica Cirúrgica", "Unidade", "DGC", "ucir@exemplo.gov.br"],
  ["USME", "Unidade de Saúde Mental", "Unidade", "DGC", "usme@exemplo.gov.br"],
  ["UMUL", "Unidade de Saúde da Mulher", "Unidade", "DGC", "umul@exemplo.gov.br"],
  ["UBCPME", "Unidade de Bloco Cirúrgico e Processamento de Materiais Esterilizados", "Unidade", "DGC", "ubcpme@exemplo.gov.br"],
  ["DMED", "Divisão Médica", "Divisão", "GAS", "dmed@exemplo.gov.br"],
  ["STPC", "Setor de Paciente Crítico", "Setor", "DMED", "stpc@exemplo.gov.br"],
  ["UTIN", "Unidade de Terapia Intensiva Neonatal", "Unidade", "STPC", "utin@exemplo.gov.br"],
  ["USCV", "Unidade do Sistema Cardiovascular", "Unidade", "STPC", "uscv@exemplo.gov.br"],
  ["USUR", "Unidade do Sistema Urinário", "Unidade", "STPC", "usur@exemplo.gov.br"],
  ["UUE", "Unidade de Urgência e Emergência", "Unidade", "STPC", "uue@exemplo.gov.br"],
  ["UTIAD", "Unidade de Terapia Intensiva Adulto", "Unidade", "STPC", "utiad@exemplo.gov.br"],
  ["UTX", "Unidade de Transplante", "Unidade", "STPC", "utx@exemplo.gov.br"],
  ["GEP", "Gerência de Ensino e Pesquisa", "Gerência", "SUP", "gep@exemplo.gov.br"],
  ["SEGE", "Setor de Gestão do Ensino", "Setor", "GEP", "sege@exemplo.gov.br"],
  ["UGPOS", "Unidade de Gestão de Pós-Graduação", "Unidade", "SEGE", "ugpos@exemplo.gov.br"],
  ["UGETE", "Unidade de Gestão de Graduação, Ensino Técnico e Extensão", "Unidade", "SEGE", "ugete@exemplo.gov.br"],
  ["SGPITS", "Setor de Gestão da Pesquisa e Inovação Tecnológica em Saúde", "Setor", "GEP", "sgpits@exemplo.gov.br"],
  ["UGITS", "Unidade de Gestão da Inovação Tecnológica em Saúde", "Unidade", "SGPITS", "ugits@exemplo.gov.br"],
  ["UGPESG", "Unidade de Gestão da Pesquisa", "Unidade", "SGPITS", "ugpesg@exemplo.gov.br"],
  ["UES", "Unidade de e-Saúde", "Unidade", "GEP", "ues@exemplo.gov.br"],
  ["OUV", "Ouvidoria", "Ouvidoria", "SUP", "ouv@exemplo.gov.br"]
];

// Nome no CNES → nome no "Quem é Quem", quando diferem (normalizados: sem acento, maiúsculas)
const ORG_ALIAS_CNES_ = {
  'UNIDADE DA CRIANCA E DO ADOLESCENTE': 'UNIDADE DE ATENCAO A CRIANCA E AO ADOLESCENTE',
  'UNIDADE DE SISTEMA URINARIO': 'UNIDADE DO SISTEMA URINARIO',
  'UNIDADE DE TRANSPLANTES': 'UNIDADE DE TRANSPLANTE',
  'UNIDADE DE SAUDE OCUPACIONAL E SEGURANCA DO TRABALHO': 'UNIDADE DE SAUDE OCUPACIONAL E SEGURANCA DO TRABALHADOR',
  'UNIDADE DE SAUDE BUCAL': 'UNIDADE SAUDE BUCAL',
  'SETOR DE GESTAO DA PESQUISA E DA INOVACAO TECNOLOGICA EM SAUDE': 'SETOR DE GESTAO DA PESQUISA E INOVACAO TECNOLOGICA EM SAUDE',
  'DIVISAO DE LOGISTICA E INFRAESTRUTURA HOSPITALAR': 'DIVISAO DE LOGISTICA E INFRAESTRUTURA',
  'OUVIDORIA 23': 'OUVIDORIA',
  'AUDITORIA INTERNA REGIONAL 16': 'AUDITORIA'
};

function orgNorm_(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim(); }

function tipoPorNome_(nome) {
  const n = orgNorm_(nome);
  if (n.indexOf('SUPERINTEND') === 0) return 'Superintendência';
  if (n.indexOf('GERENCIA') === 0) return 'Gerência';
  if (n.indexOf('DIVISAO') === 0) return 'Divisão';
  if (n.indexOf('SETOR') === 0) return 'Setor';
  return 'Unidade';
}

// Nível pela regra (D20, D26, D28): Sup/Gerências/DIVGP/UAP/UDP/USOST = total; Divisão e Setor = área e abaixo; demais = só a unidade
function nivelRegra_(no) {
  if (ORG_AREAS_TOTAL_.indexOf(no.Id) !== -1) return 'total';
  if (no.Tipo === 'Superintendência' || no.Tipo === 'Gerência') return 'total';
  if (no.Tipo === 'Divisão' || no.Tipo === 'Setor') return 'area';
  return 'unidade';
}

// Ativos e chefias (CNES) por lotação
function orgDadosCnes_() {
  const hoje = new Date(), ativos = {}, chefes = {};
  lerQuadroGeral_().forEach(r => {
    const d = paraData_(r.DataDesligamento);
    if (d && d <= hoje) return;
    const lot = String(r.Lotacao || '').trim(); if (!lot) return;
    ativos[lot] = (ativos[lot] || 0) + 1;
    if (r.FuncaoChefia) (chefes[lot] = chefes[lot] || []).push({ nome: String(r.Nome || ''), funcao: String(r.FuncaoChefia), email: String(r.EmailChefia || '').trim() });
  });
  return { ativos, chefes };
}

function abaEstrutura_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(ORG_ABA_);
  if (!aba) { aba = ss.insertSheet(ORG_ABA_); aba.getRange(1, 1, 1, ORG_CAB_.length).setValues([ORG_CAB_]); aba.setFrozenRows(1); }
  return aba;
}

function lerEstrutura_() {
  const aba = abaEstrutura_();
  if (aba.getLastRow() < 2) return [];
  const v = aba.getDataRange().getValues(), cab = v[0].map(String);
  return v.slice(1).filter(l => l[0]).map(l => { const o = {}; ORG_CAB_.forEach(c => { const i = cab.indexOf(c); o[c] = i === -1 ? '' : (l[i] instanceof Date ? l[i].toISOString() : String(l[i])); }); return o; });
}

// 1ª carga (aba vazia) e lotações novas do CNES (D49): nó base do "Quem é Quem" casado por nome; o que não casa vira nó "sem lugar"
function sincronizarEstrutura_(nos, lotacoesCnes) {
  const porNome = {}; nos.forEach(n => porNome[orgNorm_(n.Unidade)] = n);
  const ligadas = {}; nos.forEach(n => String(n.Lotacoes || '').split(' | ').filter(Boolean).forEach(l => ligadas[l] = n.Id));
  let mudou = false;
  if (!nos.length) {
    ORG_BASE_.forEach(b => { const n = { Id: b[0], Unidade: b[1], Sigla: b[0], Tipo: b[2], Mae: b[3], Lotacoes: '', EmailUnidade: b[4], ChefeNomeEditado: '', ChefeEmailEditado: '', NivelAcesso: '', AtualizadoEm: '', AtualizadoPor: 'carga inicial' }; nos.push(n); porNome[orgNorm_(n.Unidade)] = n; });
    mudou = true;
  }
  lotacoesCnes.forEach(lot => {
    if (ligadas[lot]) return;
    const k = orgNorm_(lot), alvo = porNome[ORG_ALIAS_CNES_[k] || k];
    if (alvo) { alvo.Lotacoes = alvo.Lotacoes ? alvo.Lotacoes + ' | ' + lot : lot; }
    else nos.push({ Id: 'L-' + k.replace(/[^A-Z0-9]+/g, '-').slice(0, 40), Unidade: lot, Sigla: '', Tipo: tipoPorNome_(lot), Mae: '', Lotacoes: lot, EmailUnidade: '', ChefeNomeEditado: '', ChefeEmailEditado: '', NivelAcesso: '', AtualizadoEm: '', AtualizadoPor: 'CNES' });
    ligadas[lot] = true; mudou = true;
  });
  if (mudou) gravarEstrutura_(nos);
  return nos;
}

// Estrutura pronta para uso (cria na 1ª vez a partir do CNES + "Quem é Quem")
function estruturaGarantida_() {
  const nos = lerEstrutura_();
  if (nos.length) return nos;
  return sincronizarEstrutura_(nos, Object.keys(orgDadosCnes_().ativos));
}

function gravarEstrutura_(nos) {
  const aba = abaEstrutura_();
  aba.clearContents();
  const dados = [ORG_CAB_].concat(nos.map(n => ORG_CAB_.map(c => n[c] === undefined ? '' : n[c])));
  aba.getRange(1, 1, dados.length, ORG_CAB_.length).setValues(dados);
  aba.setFrozenRows(1);
}

/**
 * Árvore para a tela. Cada nó: id, nome, sigla, tipo, mae, lotacoes[], ativos (só do nó), emailUnidade,
 * chefeCnes {nome,email,funcao}|null (sugestão), chefe {nome,email,papel} (da lista de Usuários) | null, nivel, nivelRegra, ajustado, semLugar
 */
function getOrganograma_() {
  const cnes = orgDadosCnes_();
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  let nos;
  try { nos = sincronizarEstrutura_(lerEstrutura_(), Object.keys(cnes.ativos)); } finally { lock.releaseLock(); }
  const ids = {}; nos.forEach(n => ids[n.Id] = true);
  const daLista = chefesDaLista_();   // D59: o chefe vem da lista de Usuários (interino > titular)
  const lista = nos.map(n => {
    const lots = String(n.Lotacoes || '').split(' | ').filter(Boolean);
    const ch = lots.reduce((a, l) => a.concat(cnes.chefes[l] || []), []);
    // Chefe "do nó": quem tem função cujo texto cita o nome do nó; senão, o 1º com função na lotação
    const alvo = orgNorm_(n.Unidade).replace(/^(UNIDADE|SETOR|DIVISAO|GERENCIA) (DE |DO |DA )?/, '');
    const chefeCnes = ch.filter(c => orgNorm_(c.funcao).indexOf(alvo) !== -1)[0] || ch[0] || null;
    const chefe = daLista[n.Id] || null;   // sem chefe na lista → o CNES aparece só como sugestão (chefeCnes)
    const regra = nivelRegra_(n);
    return { id: n.Id, nome: n.Unidade, sigla: n.Sigla, tipo: n.Tipo, mae: ids[n.Mae] ? n.Mae : '', lotacoes: lots,
      ativos: lots.reduce((a, l) => a + (cnes.ativos[l] || 0), 0), emailUnidade: n.EmailUnidade, chefeCnes, chefe,
      divergente: false,
      nivel: n.NivelAcesso || regra, nivelRegra: regra, ajustado: !!n.NivelAcesso && n.NivelAcesso !== regra,
      semLugar: !n.Mae && n.Tipo !== 'Superintendência', atualizadoEm: n.AtualizadoEm, atualizadoPor: n.AtualizadoPor };
  });
  return { nos: lista, niveis: ORG_NIVEIS_, geradoEm: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm') };
}

// Edita um nó. campos: { NivelAcesso ('' = volta à regra), Mae, EmailUnidade }. O chefe é editado na lista de Usuários (D59).
function salvarNoOrganograma_(id, campos, u) {
  const permitidos = ['NivelAcesso', 'Mae', 'EmailUnidade'];
  campos = campos || {};
  if (campos.NivelAcesso && !ORG_NIVEIS_[campos.NivelAcesso]) throw new Error('nível inválido');
  ['ChefeEmailEditado', 'EmailUnidade'].forEach(c => { if (campos[c] && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(campos[c]).trim())) throw new Error('e-mail inválido: ' + campos[c]); });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const nos = lerEstrutura_(), no = nos.filter(n => n.Id === id)[0];
    if (!no) throw new Error('unidade não encontrada');
    if (campos.Mae !== undefined) {
      if (campos.Mae === id) throw new Error('uma unidade não pode ser mãe de si mesma');
      for (let m = campos.Mae; m; m = (nos.filter(n => n.Id === m)[0] || {}).Mae) if (m === id) throw new Error('isso criaria um ciclo na árvore');
    }
    const quem = (u && u.email) || 'app', agora = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');
    const log = [];
    permitidos.forEach(c => {
      if (campos[c] === undefined) return;
      const novo = String(campos[c]).trim();
      if (novo === String(no[c] || '')) return;
      log.push([agora, quem, id, c, String(no[c] || ''), novo]); no[c] = novo;
    });
    if (!log.length) return getOrganograma_();
    no.AtualizadoEm = agora; no.AtualizadoPor = quem;
    gravarEstrutura_(nos);
    const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
    let aba = ss.getSheetByName(ORG_LOG_ABA_);
    if (!aba) { aba = ss.insertSheet(ORG_LOG_ABA_); aba.getRange(1, 1, 1, 6).setValues([['Data', 'Quem', 'Id', 'Campo', 'Antes', 'Depois']]); }
    aba.getRange(aba.getLastRow() + 1, 1, log.length, 6).setValues(log);
  } finally { lock.releaseLock(); }
  return getOrganograma_();
}

// Destinatários de um aviso para uma LOTAÇÃO do CNES (D22, D43, D59): e-mail da unidade + chefe da lista;
// comDivisao = também a chefia da divisão acima (só casos graves/reincidentes). Sem nada no organograma → chefias do CNES/aba Chefias.
function destinatariosUnidade_(lotacao, comDivisao) {
  const nos = estruturaGarantida_(), porId = {}; nos.forEach(n => porId[n.Id] = n);
  const no = nos.filter(n => String(n.Lotacoes || '').split(' | ').indexOf(lotacao) !== -1)[0];
  const chefes = chefesDaLista_(), out = [], vistos = {};
  const add = (nome, email, papel) => { const e = String(email || '').trim().toLowerCase(); if (e && !vistos[e]) { vistos[e] = true; out.push({ nome: nome, email: e, papel: papel }); } };
  if (no) {
    add('Unidade ' + (no.Sigla || no.Unidade), no.EmailUnidade, 'unidade');
    if (chefes[no.Id]) add(chefes[no.Id].nome, chefes[no.Id].email, 'chefe');
    if (comDivisao) {
      let m = no.Tipo === 'Divisão' ? porId[no.Mae] : porId[no.Mae];
      while (m && m.Tipo !== 'Divisão' && !(no.Tipo === 'Divisão' && m.Tipo === 'Gerência')) m = porId[m.Mae];
      if (m && m.Id !== no.Id) { add('Unidade ' + (m.Sigla || m.Unidade), m.EmailUnidade, 'divisão'); if (chefes[m.Id]) add(chefes[m.Id].nome, chefes[m.Id].email, 'chefe da divisão'); }
    }
  }
  if (!out.length) destinatariosLotacao_(lotacao, chefiasPorLotacao_(), chefiasManuais_()).forEach(d => add(d.nome, d.email, 'CNES'));
  return out;
}
