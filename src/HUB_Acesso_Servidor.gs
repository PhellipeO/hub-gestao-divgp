/**
 * ============================================================================
 * HUB › Acesso — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: login por LINK PESSOAL (D55), sessões, permissões e o PORTEIRO único (rpc) por onde passa toda chamada da tela.
 *   - A pessoa pede o link (pedirLinkAcesso): se o e-mail estiver ativo na aba Usuarios, o link vai PARA A CAIXA DELA.
 *     O link vale 6 meses e é reutilizável; limite 1 pedido/7 dias por pessoa e 10 links/dia no total (cota de ~100 e-mails/dia).
 *   - Abrir o link cria uma sessão (CacheService): expira com 1 h sem uso e no máximo em 8 h (PCs compartilhados). Botão Sair.
 *   - Toda função de dados é privada (termina em _) e só é alcançável por rpc(nome, args, sessao), que confere a permissão (ROTAS_).
 * Chamadas pela tela (google.script.run): rpc, pedirLinkAcesso, entrarComChave, sairDoHub, solicitarAcesso, getUnidadesParaPedido
 * Abas da Planilha Mestre: Usuarios (LISTA ÚNICA de quem entra; o papel "Chefe" define o chefe de cada unidade no organograma — D59),
 *   PedidosAcesso (quem pediu e não estava na lista — D60), _LogAcesso (entradas e relatórios abertos; 6 meses — D37)
 * Decisões: docs/BACKLOG.md (D20–D21, D26, D31–D39, D55). Funções terminadas em _ são privadas.
 * Mapa completo do projeto: ARQUITETURA.md
 */

const USU_ABA_ = 'Usuarios';
const USU_CAB_ = ['Email', 'Nome', 'Unidade', 'Papel', 'Admin', 'Ativo', 'NivelPessoal', 'ChaveHash', 'ChaveCriadaEm', 'UltimoPedidoLink', 'UltimoAcesso', 'Observacao'];
const LOG_ACESSO_ABA_ = '_LogAcesso';
const PEDIDOS_ABA_ = 'PedidosAcesso';
const PEDIDOS_CAB_ = ['Data', 'Email', 'Nome', 'Unidade', 'Papel', 'Situacao', 'DecididoPor', 'DecididoEm'];
// Papel na lista (D59): o chefe mostrado no organograma e usado nos avisos vem daqui (interino tem prioridade sobre titular)
const USU_PAPEIS_ = { INTERINO: 'Chefe interino', TITULAR: 'Chefe titular', EQUIPE: 'Equipe', OUTRO: 'Outro' };
const ACESSO_ADMINS_ = ['GERAL', 'UAP', 'UDP', 'USOST'];    // GERAL = tudo (o usuário); UAP/UDP/USOST = relatórios e avisos da própria área (D36, D39)
const ACESSO_LINK_DIAS_ = 180;                              // link vale 6 meses
const ACESSO_PEDIDO_DIAS_ = 7;                              // 1 pedido de link por pessoa a cada 7 dias
const ACESSO_LINKS_DIA_ = 10;                               // teto de links por dia (protege a cota dos avisos)
const ACESSO_SESSAO_INATIVA_S_ = 3600;                      // 1 h sem uso
const ACESSO_SESSAO_MAX_MS_ = 8 * 3600 * 1000;              // 8 h no máximo
const ACESSO_CONTATO_ = 'a DIVGP (divgp@exemplo.gov.br)';

// Áreas do menu (HUB_AREAS) → quem vê. Relatórios só aparecem para quem tem nível "total" ou é admin da área
// enquanto o filtro por unidade (escopo) não estiver pronto em cada relatório (E2.3): ver escopoPronto.
const ACESSO_AREAS_ = {
  DIVGP: { admin: 'GERAL' }, UAP: { admin: 'UAP' }, UDP: { admin: 'UDP' }, USOST: { admin: 'USOST' },
  Organograma: { soAdmin: ['GERAL'] }, 'Comunicações': { soAdmin: ACESSO_ADMINS_ },
  Normas: { todos: true }   // Legislação e Normas: página pública do gov.br, sem dado pessoal → todo usuário logado
};

// Rotas: nome que a tela chama → função privada + quem pode. area = área do menu; acao = escrita (só admin da área ou GERAL)
const ROTAS_ = {
  getContextoAcesso:          { fn: (u) => contextoPublico_(u), livre: true },
  atualizarTodosOsModulos:    { fn: () => atualizarTodosOsModulos_(), admin: ACESSO_ADMINS_ },
  // Legislação e Normas (todos)
  getNormas:                  { fn: () => getNormas_(), area: 'Normas', log: 'Legislação e Normas' },
  atualizarNormas:            { fn: () => atualizarNormas_(false), area: 'Normas' },   // relê o site no máximo a cada 30 min
  // DIVGP
  getPainelQuadroGeral:       { fn: (u, f) => getPainelQuadroGeral_(f), area: 'DIVGP', log: 'Quadro Geral', escopo: true },
  getDadosQuadroGeral:        { fn: (u, l) => getDadosQuadroGeral_(l), area: 'DIVGP', escopo: true },
  getListaQuadroGeral:        { fn: (u, a, b, c) => getListaQuadroGeral_(a, b, c), area: 'DIVGP', escopo: true },
  getQuadroPorVinculo:        { fn: () => getQuadroPorVinculo_(), area: 'DIVGP', log: 'Quantitativo por Vínculo' },
  getQuadroPorEspecialidade:  { fn: (u, s, v) => getQuadroPorEspecialidade_(s, v), area: 'DIVGP' },
  salvarQuadroVinculoManual:  { fn: (u, ms, ses) => salvarQuadroVinculoManual_(ms, ses), area: 'DIVGP', acao: true },
  getPainelRegistros:         { fn: (u, f) => getPainelRegistros_(f), area: 'DIVGP', log: 'Registros Manuais', escopo: true },
  getAcoesRegistros:          { fn: (u, p) => getAcoesRegistros_(p), area: 'DIVGP' },
  salvarAcaoRegistros:        { fn: (u, a, b, c, d) => salvarAcaoRegistros_(a, b, c, d), area: 'DIVGP', acao: true },
  getMetaAoc:                 { fn: (u, f) => getMetaAoc_(f), area: 'DIVGP', log: 'Meta AOC', escopo: true },
  getAvisosRegistros:         { fn: (u, m) => getAvisosRegistros_(m), area: 'DIVGP' },
  previaEmailRegistros:       { fn: (u, a, b) => previaEmailRegistros_(a, b), area: 'DIVGP', acao: true },
  enviarEmailRegistros:       { fn: (u, a, b, c) => enviarEmailRegistros_(a, b, c), area: 'DIVGP', acao: true },
  minutaSeiRegistros:         { fn: (u, a, b) => minutaSeiRegistros_(a, b), area: 'DIVGP', acao: true },
  getDadosLotacionograma:     { fn: () => getDadosLotacionograma_(), area: 'DIVGP', log: 'Auditoria de Alocação' },
  // UAP
  getPainelBancoHoras:        { fn: (u, f) => getPainelBancoHoras_(f), area: 'UAP', log: 'Banco de Horas', escopo: true },
  minutaSeiBancoHoras:        { fn: (u, a, b) => minutaSeiBancoHoras_(a, b), area: 'UAP', acao: true },
  previaEmailBancoHoras:      { fn: (u, a, b) => previaEmailBancoHoras_(a, b), area: 'UAP', acao: true },
  getAuditoriaBancoHoras:     { fn: (u, m) => lerAuditoria_(BH_ABA_AUDITORIA_, m), area: 'UAP' },
  salvarAuditoriaBancoHoras:  { fn: (u, item) => salvarAuditoria_(BH_ABA_AUDITORIA_, item, u), area: 'UAP', acao: true },
  enviarEmailBancoHoras:      { fn: (u, a, b, c) => enviarEmailBancoHoras_(a, b, c), area: 'UAP', acao: true },
  // USOST
  getAfastamentosUSOST:       { fn: (u, f) => getAfastamentosUSOST_(f, u), area: 'USOST', log: 'Afastamentos Geral', escopo: true },
  getAfastadosINSS:           { fn: (u) => getAfastadosINSS_(u), area: 'USOST' },
  // Comunicações (só admins)
  salvarEmailChefia:          { fn: (u, a, b, c) => salvarEmailChefia_(a, b, c), area: 'Comunicações', acao: true },
  getModelosComunicacao:      { fn: () => getModelosComunicacao_(), area: 'Comunicações' },
  previaModeloComunicacao:    { fn: (u, a, b, c) => previaModeloComunicacao_(a, b, c), area: 'Comunicações' },
  salvarModeloComunicacao:    { fn: (u, a, b, c) => salvarModeloComunicacao_(a, b, c), area: 'Comunicações', acao: true },
  restaurarModeloPadrao:      { fn: (u, a) => restaurarModeloPadrao_(a), area: 'Comunicações', acao: true },
  getConfigComunicacoes:      { fn: () => getConfigComunicacoes_(), area: 'Comunicações' },
  salvarConfigComunicacoes:   { fn: (u, a) => salvarConfigComunicacoes_(a), admin: ['GERAL'] },
  getEnviosComunicacao:       { fn: () => getEnviosComunicacao_(), area: 'Comunicações' },
  getChefiasComunicacao:      { fn: () => getChefiasComunicacao_(), area: 'Comunicações' },
  // Organograma e usuários (só GERAL)
  getOrganograma:             { fn: () => getOrganograma_(), admin: ['GERAL'] },
  salvarNoOrganograma:        { fn: (u, a, b) => salvarNoOrganograma_(a, b, u), admin: ['GERAL'] },
  getUsuarios:                { fn: () => getUsuarios_(), admin: ['GERAL'] },
  salvarUsuario:              { fn: (u, a) => salvarUsuario_(a, u), admin: ['GERAL'] },
  salvarUsuariosEmLote:       { fn: (u, a) => salvarUsuariosEmLote_(a, u), admin: ['GERAL'] },
  decidirPedidoAcesso:        { fn: (u, a, b) => decidirPedidoAcesso_(a, b, u), admin: ['GERAL'] },
  gerarLinkUsuario:           { fn: (u, a) => gerarLinkUsuario_(a, u), admin: ['GERAL'] }
};

// ============================================================================ porteiro
// ============================================================================ escopo (E2.3): o que cada pessoa enxerga, pelo organograma
// null = hospital inteiro (admin GERAL ou nível total). Senão, lista das lotações do CNES da unidade (e das de baixo, se "área").
let ESCOPO_ = null;   // vale só durante a chamada atual (cada chamada do navegador é uma execução separada no Google)
function escopoDoUsuario_(u) {
  if (u.admin === 'GERAL' || u.nivel === 'total') return null;
  const nos = estruturaGarantida_(), filhos = {};
  nos.forEach(n => (filhos[n.Mae] = filhos[n.Mae] || []).push(n.Id));
  let ids = [];
  if (u.nivel === 'area') { const pilha = [u.unidade]; while (pilha.length) { const id = pilha.pop(); if (ids.indexOf(id) === -1) { ids.push(id); (filhos[id] || []).forEach(f => pilha.push(f)); } } }
  else if (u.nivel === 'unidade') ids = [u.unidade];
  const lots = [];
  nos.filter(n => ids.indexOf(n.Id) !== -1).forEach(n => String(n.Lotacoes || '').split(' | ').filter(Boolean).forEach(l => lots.push(orgNorm_(l))));
  return lots;
}
// Usado pelas leituras dos relatórios (Quadro Geral, Registros, Banco de Horas, Afastamentos)
function dentroDoEscopo_(lotacao) { return !ESCOPO_ || ESCOPO_[orgNorm_(lotacao)] === true; }

function rpc(nome, args, sessao) {
  const rota = ROTAS_[nome];
  if (!rota) throw new Error('função inexistente: ' + nome);
  const u = sessaoValida_(sessao);
  if (!u) throw new Error('SESSAO_EXPIRADA');
  if (u.lotacoes === undefined) u.lotacoes = escopoDoUsuario_(u);   // sessões antigas
  ESCOPO_ = null;
  if (u.lotacoes) { ESCOPO_ = {}; u.lotacoes.forEach(l => ESCOPO_[l] = true); }
  if (!rota.livre && !podeRota_(u, rota)) throw new Error('acesso negado: seu perfil não permite esta ação');
  if (rota.log) registrarAcesso_(u.email, rota.log);
  return rota.fn.apply(null, [u].concat(args || []));
}

function podeRota_(u, rota) {
  if (u.admin === 'GERAL') return true;
  if (rota.admin) return rota.admin.indexOf(u.admin) !== -1;
  const area = ACESSO_AREAS_[rota.area];
  if (!area) return false;
  if (area.todos) return true;
  if (area.soAdmin) return area.soAdmin.indexOf(u.admin) !== -1;
  if (rota.acao) return u.admin === area.admin;               // escrita: admin da própria área
  if (u.nivel === 'total' || u.admin === area.admin) return true;   // leitura: nível total (D20/D26) ou admin da área
  return !!(rota.escopo && u.lotacoes && u.lotacoes.length);       // leitura filtrada pela unidade (E2.3)
}

// Menu que a pessoa vê (a tela esconde o resto; o servidor bloqueia de qualquer forma)
function areasPermitidas_(u) {
  return Object.keys(ACESSO_AREAS_).filter(a => {
    if (u.admin === 'GERAL') return true;
    const c = ACESSO_AREAS_[a];
    if (c.todos) return true;
    if (c.soAdmin) return c.soAdmin.indexOf(u.admin) !== -1;
    if (u.nivel === 'total' || u.admin === c.admin) return true;
    // restrito à unidade: só áreas com relatório filtrado por unidade
    return !!(u.lotacoes && u.lotacoes.length && Object.keys(ROTAS_).some(k => ROTAS_[k].area === a && ROTAS_[k].escopo));
  });
}

function contextoPublico_(u) {
  return { email: u.email, nome: u.nome, unidade: u.unidadeNome, nivel: u.nivel, admin: u.admin, areas: areasPermitidas_(u), restrito: !!u.lotacoes,
    expiraEm: new Date(u.criadoEm + ACESSO_SESSAO_MAX_MS_).toISOString(), contato: ACESSO_CONTATO_ };
}

// ============================================================================ aba Usuarios
function abaUsuarios_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(USU_ABA_);
  if (!aba) { aba = ss.insertSheet(USU_ABA_); aba.getRange(1, 1, 1, USU_CAB_.length).setValues([USU_CAB_]); aba.setFrozenRows(1); return aba; }
  // Cabeçalho antigo (coluna nova, ex.: Papel) → regrava na ordem atual, lendo por nome
  const v = aba.getDataRange().getValues(), cab = (v[0] || []).map(String);
  if (cab.slice(0, USU_CAB_.length).join('|') !== USU_CAB_.join('|')) {
    const linhas = v.slice(1).map(l => USU_CAB_.map(c => { const j = cab.indexOf(c); return j === -1 ? '' : l[j]; }));
    aba.clearContents();
    aba.getRange(1, 1, linhas.length + 1, USU_CAB_.length).setValues([USU_CAB_].concat(linhas));
    aba.setFrozenRows(1);
  }
  return aba;
}
function lerUsuarios_() {
  const aba = abaUsuarios_();
  if (aba.getLastRow() < 2) return [];
  const v = aba.getDataRange().getValues(), cab = v[0].map(String);
  return v.slice(1).map((l, i) => { const o = { _linha: i + 2 }; USU_CAB_.forEach(c => { const j = cab.indexOf(c); o[c] = j === -1 ? '' : (l[j] instanceof Date ? l[j].toISOString() : String(l[j]).trim()); }); return o; })
    .filter(o => o.Email);
}
function gravarUsuario_(o) {
  const aba = abaUsuarios_(), linha = o._linha || aba.getLastRow() + 1;
  aba.getRange(linha, 1, 1, USU_CAB_.length).setValues([USU_CAB_.map(c => o[c] === undefined ? '' : o[c])]);
}
// Chefe de cada unidade segundo a lista (D59): interino ativo > titular ativo. { idUnidade: {nome, email, papel} }
function chefesDaLista_() {
  const r = {};
  lerUsuarios_().filter(o => usuarioAtivo_(o) && (o.Papel === 'INTERINO' || o.Papel === 'TITULAR') && o.Unidade).forEach(o => {
    const atual = r[o.Unidade];
    if (!atual || (atual.papel === 'TITULAR' && o.Papel === 'INTERINO')) r[o.Unidade] = { nome: o.Nome || o.Email, email: emailNorm_(o.Email), papel: o.Papel };
  });
  return r;
}
function usuarioAtivo_(o) { return o && /^(sim|s|true|1|ativo)$/i.test(String(o.Ativo || '')); }
function emailNorm_(e) { return String(e || '').trim().toLowerCase(); }
function hash_(t) { return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t), Utilities.Charset.UTF_8)); }
function novaChave_() { return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''); }
function urlApp_() { try { return ScriptApp.getService().getUrl() || ''; } catch (e) { return ''; } }

// Nível efetivo: pessoal (se houver) ou o da unidade no organograma (D21)
function nivelDoUsuario_(o) {
  if (o.NivelPessoal && ORG_NIVEIS_[o.NivelPessoal]) return { nivel: o.NivelPessoal, unidadeNome: o.Unidade };
  const no = estruturaGarantida_().filter(n => n.Id === o.Unidade)[0];
  if (!no) return { nivel: 'nenhum', unidadeNome: o.Unidade || '(sem unidade)' };
  return { nivel: no.NivelAcesso || nivelRegra_(no), unidadeNome: no.Unidade };
}

// ============================================================================ link pessoal (D55)
// Público (sem sessão). Resposta igual exista ou não o e-mail, para não revelar quem está cadastrado.
function pedirLinkAcesso(email) {
  const e = emailNorm_(email), generico = { ok: true, podeSolicitar: true, msg: 'Se este e-mail estiver liberado, o link chega em alguns minutos (procure "HUB DIVGP", veja também o lixo eletrônico). Se não chegar, seu acesso ainda não foi liberado: clique em "Solicitar acesso".' };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('digite um e-mail válido');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const u = lerUsuarios_().filter(o => emailNorm_(o.Email) === e)[0];
    if (!usuarioAtivo_(u)) return generico;
    const agora = new Date();
    if (u.UltimoPedidoLink && (agora - new Date(u.UltimoPedidoLink)) < ACESSO_PEDIDO_DIAS_ * 86400000)
      return { ok: false, msg: `Seu link já foi enviado em ${Utilities.formatDate(new Date(u.UltimoPedidoLink), Session.getScriptTimeZone(), 'dd/MM/yyyy')}. Procure "HUB DIVGP" no seu e-mail. Se não encontrar, fale com ${ACESSO_CONTATO_}.` };
    const props = PropertiesService.getScriptProperties(), chaveDia = 'ACESSO_LINKS_' + Utilities.formatDate(agora, Session.getScriptTimeZone(), 'yyyyMMdd');
    const hoje = Number(props.getProperty(chaveDia) || 0);
    if (hoje >= ACESSO_LINKS_DIA_ || MailApp.getRemainingDailyQuota() < 5)
      return { ok: false, msg: `O limite de envios de hoje foi atingido. Tente amanhã ou fale com ${ACESSO_CONTATO_}.` };
    const chave = novaChave_();
    u.ChaveHash = hash_(chave); u.ChaveCriadaEm = agora.toISOString(); u.UltimoPedidoLink = agora.toISOString();
    gravarUsuario_(u);
    const r = renderizarModelo_('ACESSO_LINK', { NOME: u.Nome || u.Email, LINK: urlApp_() + '?k=' + chave, VALIDADE: Utilities.formatDate(new Date(agora.getTime() + ACESSO_LINK_DIAS_ * 86400000), Session.getScriptTimeZone(), 'dd/MM/yyyy'), CONTATO: ACESSO_CONTATO_ }, { colunas: [], linhas: [] });
    enviarEmail_({ para: [u.Email], assunto: r.assunto, html: r.html, relatorio: 'ACESSO', chave: 'link|' + e, pessoas: 1 });
    props.setProperty(chaveDia, String(hoje + 1));
  } finally { lock.releaseLock(); }
  return generico;
}

// Admin: gera um link novo (invalida o anterior) para mandar por Outlook/Teams — não gasta cota
function gerarLinkUsuario_(email, quem) {
  const e = emailNorm_(email), u = lerUsuarios_().filter(o => emailNorm_(o.Email) === e)[0];
  if (!u) throw new Error('usuário não encontrado');
  if (!usuarioAtivo_(u)) throw new Error('ative o usuário antes de gerar o link');
  const chave = novaChave_();
  u.ChaveHash = hash_(chave); u.ChaveCriadaEm = new Date().toISOString();
  gravarUsuario_(u); encerrarSessoesDe_(e);
  registrarAcesso_(quem.email, 'gerou link para ' + e);
  return { link: urlApp_() + '?k=' + chave, validade: Utilities.formatDate(new Date(Date.now() + ACESSO_LINK_DIAS_ * 86400000), Session.getScriptTimeZone(), 'dd/MM/yyyy') };
}

// Abrir o link → sessão. Devolve o token da sessão (a tela guarda só na aba do navegador).
function entrarComChave(chave) {
  if (!/^[a-f0-9]{40,80}$/i.test(String(chave || ''))) throw new Error('link inválido');
  const h = hash_(chave), u = lerUsuarios_().filter(o => o.ChaveHash === h)[0];
  if (!u) throw new Error('link inválido ou substituído por um mais novo. Peça um novo link.');
  if (!usuarioAtivo_(u)) throw new Error('acesso desativado. Fale com ' + ACESSO_CONTATO_ + '.');
  if (!u.ChaveCriadaEm || (Date.now() - new Date(u.ChaveCriadaEm)) > ACESSO_LINK_DIAS_ * 86400000) throw new Error('link vencido (vale 6 meses). Peça um novo link.');
  const nv = nivelDoUsuario_(u);
  const s = { email: emailNorm_(u.Email), nome: u.Nome || u.Email, unidade: u.Unidade, unidadeNome: nv.unidadeNome, nivel: nv.nivel,
    admin: ACESSO_ADMINS_.indexOf(String(u.Admin).toUpperCase()) !== -1 ? String(u.Admin).toUpperCase() : '', criadoEm: Date.now() };
  s.lotacoes = escopoDoUsuario_(s);
  const token = novaChave_(), cache = CacheService.getScriptCache();
  cache.put('sess_' + token, JSON.stringify(s), ACESSO_SESSAO_INATIVA_S_);
  const lista = JSON.parse(cache.get('sessdo_' + s.email) || '[]'); lista.push(token);
  cache.put('sessdo_' + s.email, JSON.stringify(lista.slice(-20)), 21600);
  u.UltimoAcesso = new Date().toISOString(); gravarUsuario_(u);
  registrarAcesso_(s.email, 'entrou');
  return { sessao: token, contexto: contextoPublico_(s) };
}

function sessaoValida_(token) {
  if (!/^[a-f0-9]{40,80}$/i.test(String(token || ''))) return null;
  const cache = CacheService.getScriptCache(), bruto = cache.get('sess_' + token);
  if (!bruto) return null;
  const s = JSON.parse(bruto);
  if (Date.now() - s.criadoEm > ACESSO_SESSAO_MAX_MS_) { cache.remove('sess_' + token); return null; }
  cache.put('sess_' + token, bruto, ACESSO_SESSAO_INATIVA_S_); // renova: mais 1 h a partir de agora
  return s;
}
function sairDoHub(token) { if (/^[a-f0-9]{40,80}$/i.test(String(token || ''))) CacheService.getScriptCache().remove('sess_' + token); return true; }
function encerrarSessoesDe_(email) {
  const cache = CacheService.getScriptCache(), k = 'sessdo_' + emailNorm_(email);
  JSON.parse(cache.get(k) || '[]').forEach(t => cache.remove('sess_' + t)); cache.remove(k);
}

// ============================================================================ tela Usuários (admin GERAL)
function getUsuarios_() {
  const nos = estruturaGarantida_(), nomes = {}; nos.forEach(n => nomes[n.Id] = n.Unidade);
  return { usuarios: lerUsuarios_().map(o => { const nv = nivelDoUsuario_(o);
      return { email: o.Email, nome: o.Nome, unidade: o.Unidade, unidadeNome: nomes[o.Unidade] || '', papel: o.Papel, admin: o.Admin, ativo: usuarioAtivo_(o), nivelPessoal: o.NivelPessoal,
        nivel: nv.nivel, temLink: !!o.ChaveHash, linkCriadoEm: o.ChaveCriadaEm, ultimoAcesso: o.UltimoAcesso, obs: o.Observacao }; }),
    unidades: nos.filter(n => n.Mae || n.Tipo === 'Superintendência').map(n => ({ id: n.Id, nome: n.Unidade })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    niveis: ORG_NIVEIS_, admins: [''].concat(ACESSO_ADMINS_), papeis: USU_PAPEIS_,
    pedidos: lerPedidos_().filter(p => p.Situacao === 'PENDENTE').map(p => ({ linha: p._linha, data: p.Data, email: p.Email, nome: p.Nome, unidade: p.Unidade, unidadeNome: nomes[p.Unidade] || p.Unidade, papel: p.Papel })) };
}
function salvarUsuario_(d, quem) {
  const e = emailNorm_(d.email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('e-mail inválido');
  if (d.admin && ACESSO_ADMINS_.indexOf(d.admin) === -1) throw new Error('perfil de admin inválido');
  if (d.nivelPessoal && !ORG_NIVEIS_[d.nivelPessoal]) throw new Error('nível inválido');
  if (d.papel && !USU_PAPEIS_[d.papel]) throw new Error('papel inválido');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const todos = lerUsuarios_(), u = todos.filter(o => emailNorm_(o.Email) === e)[0] || { Email: e };
    if (emailNorm_(quem.email) === e && u.Admin === 'GERAL' && (d.admin !== 'GERAL' || !d.ativo)) throw new Error('você não pode tirar o seu próprio acesso de administrador');
    u.Nome = String(d.nome || '').trim(); u.Unidade = String(d.unidade || ''); u.Papel = d.papel || 'OUTRO'; u.Admin = d.admin || ''; u.Ativo = d.ativo ? 'Sim' : 'Não';
    u.NivelPessoal = d.nivelPessoal || ''; u.Observacao = String(d.obs || '').trim();
    gravarUsuario_(u);
    if (!d.ativo) encerrarSessoesDe_(e);   // desativar corta o acesso na hora (D55)
    registrarAcesso_(quem.email, 'salvou usuário ' + e);
  } finally { lock.releaseLock(); }
  return getUsuarios_();
}

// Colar várias linhas de uma planilha: e-mail ⇥ nome ⇥ unidade (sigla ou nome) ⇥ papel (titular/interino/equipe/outro)
function salvarUsuariosEmLote_(texto, quem) {
  const nos = estruturaGarantida_(), acha = t => { const k = orgNorm_(t); return nos.filter(n => orgNorm_(n.Id) === k || orgNorm_(n.Sigla) === k || orgNorm_(n.Unidade) === k)[0]; };
  const papelDe = t => { const k = orgNorm_(t); return k.indexOf('INTERIN') === 0 ? 'INTERINO' : (k.indexOf('TITULAR') === 0 || k === 'CHEFE') ? 'TITULAR' : k.indexOf('EQUIPE') === 0 ? 'EQUIPE' : 'OUTRO'; };
  const erros = [], ok = [];
  String(texto || '').split(/\r?\n/).map(l => l.split(/\t|;/).map(x => x.trim())).filter(c => c[0]).forEach((c, i) => {
    const e = emailNorm_(c[0]), no = c[2] ? acha(c[2]) : null;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) { erros.push(`linha ${i + 1}: e-mail inválido (${c[0]})`); return; }
    if (c[2] && !no) { erros.push(`linha ${i + 1}: unidade não encontrada (${c[2]})`); return; }
    ok.push({ Email: e, Nome: c[1] || '', Unidade: no ? no.Id : '', Papel: papelDe(c[3] || ''), Ativo: 'Sim' });
  });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { ok.forEach(o => salvarUsuarioDireto_(o)); } finally { lock.releaseLock(); }
  registrarAcesso_(quem.email, 'colou ' + ok.length + ' usuário(s)');
  return Object.assign(getUsuarios_(), { lote: { salvos: ok.length, erros } });
}

// ============================================================================ pedidos de acesso (D60)
function abaPedidos_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(PEDIDOS_ABA_);
  if (!aba) { aba = ss.insertSheet(PEDIDOS_ABA_); aba.getRange(1, 1, 1, PEDIDOS_CAB_.length).setValues([PEDIDOS_CAB_]); aba.setFrozenRows(1); }
  return aba;
}
function lerPedidos_() {
  const aba = abaPedidos_();
  if (aba.getLastRow() < 2) return [];
  return aba.getRange(2, 1, aba.getLastRow() - 1, PEDIDOS_CAB_.length).getValues()
    .map((l, i) => { const o = { _linha: i + 2 }; PEDIDOS_CAB_.forEach((c, j) => o[c] = l[j] instanceof Date ? l[j].toISOString() : String(l[j])); return o; }).filter(o => o.Email);
}
// Público (sem sessão): só grava o pedido; não envia e-mail
function solicitarAcesso(email, nome, unidade, papel) {
  const e = emailNorm_(email);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('digite um e-mail válido');
  if (!String(nome || '').trim()) throw new Error('informe o seu nome');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const recente = lerPedidos_().filter(p => emailNorm_(p.Email) === e && (Date.now() - new Date(p.Data)) < 7 * 86400000)[0];
    if (recente) return { ok: true, msg: 'Seu pedido já foi registrado e está com a DIVGP. Quando for liberado, clique de novo em "Receber meu link".' };
    const aba = abaPedidos_();
    aba.getRange(aba.getLastRow() + 1, 1, 1, PEDIDOS_CAB_.length).setValues([[new Date().toISOString(), e, String(nome).trim().slice(0, 120), String(unidade || '').slice(0, 80), USU_PAPEIS_[papel] ? papel : 'OUTRO', 'PENDENTE', '', '']]);
  } finally { lock.releaseLock(); }
  return { ok: true, msg: 'Pedido registrado. Quando a DIVGP liberar, clique de novo em "Receber meu link".' };
}
// Lista de unidades para o formulário de pedido (estrutura do hospital é pública: só nomes)
function getUnidadesParaPedido() {
  return estruturaGarantida_().filter(n => n.Mae || n.Tipo === 'Superintendência').map(n => ({ id: n.Id, nome: n.Unidade })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
function decidirPedidoAcesso_(linha, liberar, quem) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const p = lerPedidos_().filter(x => x._linha === Number(linha))[0];
    if (!p || p.Situacao !== 'PENDENTE') throw new Error('pedido não encontrado ou já decidido');
    if (liberar) salvarUsuarioDireto_({ Email: emailNorm_(p.Email), Nome: p.Nome, Unidade: p.Unidade, Papel: p.Papel, Ativo: 'Sim' });
    abaPedidos_().getRange(p._linha, 6, 1, 3).setValues([[liberar ? 'LIBERADO' : 'RECUSADO', quem.email, new Date().toISOString()]]);
    registrarAcesso_(quem.email, (liberar ? 'liberou ' : 'recusou ') + p.Email);
  } finally { lock.releaseLock(); }
  return getUsuarios_();
}

// ============================================================================ registro de acesso (D37: 6 meses)
function registrarAcesso_(email, oque) {
  try {
    const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
    let aba = ss.getSheetByName(LOG_ACESSO_ABA_);
    if (!aba) { aba = ss.insertSheet(LOG_ACESSO_ABA_); aba.getRange(1, 1, 1, 3).setValues([['Data', 'Email', 'O que']]); }
    aba.appendRow([new Date(), email, oque]);
  } catch (e) { /* o registro nunca impede o uso */ }
}

// ============================================================================ uso pelo editor (dono)
// 1ª vez: cadastra a CONTA DONA (divgpcontroles) como admin GERAL. Rode no editor (Executar → criarPrimeiroAdmin).
// Depois, pelo app (Organograma › Usuários e acessos), cadastre o seu e-mail e o dos colegas.
// Seguro mesmo se chamada pelo navegador: não recebe parâmetros e só cadastra a própria conta dona do app.
function criarPrimeiroAdmin() {
  const email = Session.getEffectiveUser().getEmail();
  salvarUsuarioDireto_({ Email: email, Nome: 'Conta da DIVGP', Unidade: 'DIVGP', Admin: 'GERAL', Ativo: 'Sim' });
  Logger.log('Admin criado: ' + email + '. Abra o app, clique em "Receber meu link" e use este e-mail.');
}
function salvarUsuarioDireto_(o) {
  const u = lerUsuarios_().filter(x => emailNorm_(x.Email) === emailNorm_(o.Email))[0] || {};
  gravarUsuario_(Object.assign(u, o));
}
// Bloqueia funções de editor quando chamadas pelo navegador de outra pessoa
function soEditor_() {
  let ativo = '', dono = '';
  try { ativo = Session.getActiveUser().getEmail(); dono = Session.getEffectiveUser().getEmail(); } catch (e) { }
  if (!ativo || ativo.toLowerCase() !== String(dono).toLowerCase()) throw new Error('esta função só pode ser rodada pelo editor do Apps Script (conta ativa: ' + (ativo || 'não identificada') + ')');
}
