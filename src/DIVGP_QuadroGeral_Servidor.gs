/**
 * ============================================================================
 * DIVGP › Quadro Geral (CNES) — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: importa o export do CNES (76 colunas, lidas por posição validada) gravando só 21 colunas; calcula o painel Ativos | Desligados; listas de chefias/especialidades/cargos; e-mail das chefias para os avisos.
 * Chamadas pela tela (google.script.run): getPainelQuadroGeral, getDadosQuadroGeral, getListaQuadroGeral, getQuadroPorVinculo, salvarQuadroVinculoManual, getQuadroPorEspecialidade
 * Propriedades do Script: QG_QTD_MS, QG_QTD_SES (quantitativos digitados — não vêm no CNES)
 * Abas da Planilha Mestre: Quadro-Geral
 * Ficha: docs/ferramentas/quadro-geral.md
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */

// ---------------------------------------------------------------------------
// Importação do CNES
// ---------------------------------------------------------------------------
// O export do CNES tem 76 colunas e 26 delas se chamam "Descricao", então a leitura é por
// POSIÇÃO, validada por colunas âncora com nome único. Só as colunas usadas pelo painel são
// gravadas na aba 'Quadro-Geral' (minimização LGPD — S8): nada de CPF, RG, endereço, filiação.
// Posições no export (1 = primeira coluna) e o cabeçalho esperado em cada uma
const CNES_COLUNAS_ = {
  nome:              { pos: 1,  cab: 'NOME' },
  matricula:         { pos: 2,  cab: 'MATRICULA' },
  nascimento:        { pos: 3,  cab: 'DATANASCIMENTOFORMATADA' },
  cargo:             { pos: 7,  cab: 'DESCRICAO' },   // cargo + jornada (vazio para a maioria dos desligados)
  cargoDetalhe:      { pos: 8,  cab: 'DESCRICAO' },   // cargo/especialidade (preenchido também nos desligados)
  lotacao:           { pos: 10, cab: 'DESCRICAO' },
  desligamento:      { pos: 11, cab: 'DATADESLIGAMENTOFORMATADA' },
  funcaoChefia:      { pos: 12, cab: 'DESCRICAO' },
  ingresso:          { pos: 14, cab: 'DATAINGREGIMEFORMATADA' },
  vinculo:           { pos: 17, cab: 'DESCRICAO' },
  celular:           { pos: 19, cab: 'CELULAR' },
  telefone:          { pos: 20, cab: 'TELEFONE' },
  tipoDeficiencia:   { pos: 58, cab: 'DESCRICAO' },
  motivoDesligamento:{ pos: 62, cab: 'DESCRICAO' },
  tipoVaga:          { pos: 65, cab: 'TIPOVAGA' },
  fimContrato:       { pos: 66, cab: 'DATATERMINOCONTRATOTRABALHO' },
  emailInstitucional:{ pos: 61, cab: 'EMAILINSTITUCIONAL' }, // guardado SÓ para chefias (avisos por e-mail)
  situacaoCadastro:  { pos: 69, cab: 'DESCRICAO' },
  pcd:               { pos: 71, cab: 'PORTADORDEFICIENCIAFORMATADO' },
  sexo:              { pos: 75, cab: 'SEXOFORMATADO' }
};

// Layout da aba 'Quadro-Geral' (lida por NOME de cabeçalho)
const QG_CABECALHO_ = ['Matricula', 'Nome', 'DataNascimento', 'Cargo', 'CargoDetalhe', 'Categoria',
  'Lotacao', 'Vinculo', 'FuncaoChefia', 'DataIngresso', 'DataDesligamento', 'MotivoDesligamento',
  'FimContrato', 'TipoVaga', 'PCD', 'TipoDeficiencia', 'Sexo', 'SituacaoCadastro', 'Celular', 'Telefone', 'EmailChefia'];

// Agrupa as ~300 descrições de cargo do CNES em 5 categorias profissionais
function categoriaProfissional_(cargo) {
  const c = String(cargo || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  if (!c.trim()) return 'Não informado';
  if (/TECNOLOGO EM GESTAO|GESTAO HOSPITALAR/.test(c)) return 'Administrativo / Apoio técnico';
  if (/ENFERM|INSTRUMENTADOR/.test(c)) return 'Enfermagem';
  if (/^MEDIC[OA]\b/.test(c)) return 'Medicina';
  if (/FISIOTERAP|FONOAUD|NUTRICION|PSICOLOG|TERAPEUTA OCUP|ASSISTENTE SOCIAL|FARMAC|BIOMEDIC|BIOLOG|DENTIST|ODONTO|FISICO|EDUCACAO FISICA|ANALISES CLINICAS|RADIOLOG|LABORAT|PATOLOG|CITOPAT|HISTOLOG|TECNICO EM SAUDE|HEMOTERAP|NECROPS|OPTICA|ORTOPTI|PERFUSION|PROTESE|IMOBILIZ|NUTRICAO|SAUDE BUCAL|TECNOLOGO|EQUIPAMENTO MEDICO/.test(c)) return 'Multiprofissional / Diagnóstico';
  if (/ADMINISTRAT|ANALISTA|ADVOGAD|ARQUITET|ENGENHEIR|JORNALIST|PEDAGOG|CONTAD|CONTAB|ECONOMIST|ESTATIST|SECRETARI|INFORMATICA|BIBLIOTEC|AUDITOR|COMUNICACAO|ARQUIVIST|ADMINISTRADOR|APRENDIZ|SEGURANCA DO TRABALHO|EDIFICAC|ELETROTEC|MANUTENC|ELETRONIC|MECANIC|TELECOM/.test(c)) return 'Administrativo / Apoio técnico';
  if (/SERVICOS GERAIS|OPERACIONAL|VIGILANCIA|MOTORISTA|COPEIR|COZINH|LAVANDER|PORTEIR|MAQUEIR|ALMOXARIF|TELEFONIST|RECEPCION|ATENDENTE|ZELADOR|ELETRICISTA|PEDREIRO|ENCANADOR|PINTOR|JARDINEIRO/.test(c)) return 'Apoio operacional';
  return 'Outros';
}

// Converte o export bruto do CNES (array 2D) para o layout enxuto. Lança erro se o layout não bater.
function transformarCNES_(dados) {
  // Cabeçalho: primeira linha (entre as 5 primeiras) com NOME na coluna 1 e MATRICULA na 2
  let idxCab = -1;
  for (let i = 0; i < Math.min(5, dados.length); i++) {
    if (normalizarCab_(dados[i][0]) === 'NOME' && normalizarCab_(dados[i][1]) === 'MATRICULA') { idxCab = i; break; }
  }
  if (idxCab === -1) throw new Error('cabeçalho do CNES não encontrado (esperava "Nome" e "Matricula" nas colunas 1 e 2)');

  const cab = dados[idxCab].map(normalizarCab_);
  const divergentes = Object.keys(CNES_COLUNAS_).filter(k => cab[CNES_COLUNAS_[k].pos - 1] !== CNES_COLUNAS_[k].cab)
    .map(k => `coluna ${CNES_COLUNAS_[k].pos} deveria ser "${CNES_COLUNAS_[k].cab}" (${k})`);
  if (divergentes.length > 0) throw new Error('layout do CNES mudou: ' + divergentes.join('; '));

  const v = (linha, k) => { const x = linha[CNES_COLUNAS_[k].pos - 1]; return x === null || x === undefined ? '' : x; };
  const t = (linha, k) => String(v(linha, k)).trim();

  const saida = [QG_CABECALHO_];
  for (let i = idxCab + 1; i < dados.length; i++) {
    const l = dados[i];
    if (!t(l, 'nome') || !t(l, 'matricula')) continue;
    const cargoDetalhe = t(l, 'cargoDetalhe');
    const cargo = t(l, 'cargo');
    saida.push([
      t(l, 'matricula'), t(l, 'nome'), paraData_(v(l, 'nascimento')),
      cargo, cargoDetalhe, categoriaProfissional_(cargoDetalhe || cargo),
      t(l, 'lotacao'), t(l, 'vinculo'), t(l, 'funcaoChefia'),
      paraData_(v(l, 'ingresso')), paraData_(v(l, 'desligamento')), t(l, 'motivoDesligamento'),
      paraData_(v(l, 'fimContrato')), t(l, 'tipoVaga'),
      /^s/i.test(t(l, 'pcd')) ? 'Sim' : 'Não', t(l, 'tipoDeficiencia'),
      t(l, 'sexo'), t(l, 'situacaoCadastro'), t(l, 'celular'), t(l, 'telefone'),
      t(l, 'funcaoChefia') ? t(l, 'emailInstitucional').toLowerCase() : ''
    ]);
  }
  if (saida.length < 2) throw new Error('arquivo sem colaboradores');
  return saida;
}

// Lê a aba 'Quadro-Geral' como objetos. Se ainda estiver no layout bruto antigo, converte em memória.
function lerQuadroGeral_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName('Quadro-Geral');
  if (!aba || aba.getLastRow() < 2) return [];
  let dados = aba.getDataRange().getValues();
  if (normalizarCab_(dados[0][0]) !== 'MATRICULA') dados = transformarCNES_(dados); // layout legado
  const cab = dados[0];
  return dados.slice(1).map(l => { const o = {}; cab.forEach((c, j) => o[c] = l[j]); return o; }).filter(o => dentroDoEscopo_(o.Lotacao));   // E2.3
}

function processarNovosXLSXQuadroGeral_() {
  const pasta = DriveApp.getFolderById(ID_PASTA_QUADRO_GERAL);
  const planilhaMestre = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let abaMestre = planilhaMestre.getSheetByName('Quadro-Geral');
  if (!abaMestre) abaMestre = planilhaMestre.insertSheet('Quadro-Geral');

  const arquivos = pasta.getFiles();
  while (arquivos.hasNext()) {
    const arquivo = arquivos.next();
    const nomeArquivo = arquivo.getName();
    if (nomeArquivo.indexOf('.xlsx') === -1 || /^(PROCESSADO_|ERRO_|TEMP_)/.test(nomeArquivo)) continue;

    let enxuto;
    try {
      enxuto = transformarCNES_(lerPlanilhaTemporaria_(arquivo, pasta));
    } catch (e) {
      arquivo.setName('ERRO_' + nomeArquivo);
      throw new Error(`${nomeArquivo}: ${e.message}. A aba 'Quadro-Geral' não foi alterada.`);
    }
    substituirAbaSeValido_(abaMestre, arquivo, enxuto, { cabecalhos: ['MATRICULA', 'LOTACAO', 'CATEGORIA'], colunasTexto: [1] });
  }

  // Migração única: se a aba ainda guarda o export bruto (com CPF, endereço...), regrava no layout enxuto
  if (abaMestre.getLastRow() > 1 && normalizarCab_(abaMestre.getRange(1, 1).getValue()) !== 'MATRICULA') {
    const enxuto = transformarCNES_(abaMestre.getDataRange().getValues());
    abaMestre.clear();
    formatarColunasTexto_(abaMestre, enxuto.length, [1]); // Matricula
    abaMestre.getRange(1, 1, enxuto.length, enxuto[0].length).setValues(enxuto);
  }

  // Atualização de layout: a aba foi gravada antes de existir a coluna EmailChefia (avisos por e-mail) →
  // reimporta automaticamente o CNES mais recente já processado, sem precisar renomear nada no Drive.
  const cab = abaMestre.getLastRow() > 0 ? abaMestre.getRange(1, 1, 1, abaMestre.getLastColumn()).getValues()[0].map(normalizarCab_) : [];
  if (cab.length && cab.indexOf('EMAILCHEFIA') === -1) {
    let maisRecente = null;
    const todos = pasta.getFiles();
    while (todos.hasNext()) {
      const f = todos.next();
      if (/^PROCESSADO_.*\.xlsx$/i.test(f.getName()) && (!maisRecente || f.getDateCreated() > maisRecente.getDateCreated())) maisRecente = f;
    }
    if (maisRecente) {
      const enxuto = transformarCNES_(lerPlanilhaTemporaria_(maisRecente, pasta));
      abaMestre.clear();
      formatarColunasTexto_(abaMestre, enxuto.length, [1]); // Matricula
      abaMestre.getRange(1, 1, enxuto.length, enxuto[0].length).setValues(enxuto);
    }
  }
}
// ---------------------------------------------------------------------------
// Listas da aba Dados (Ativos) e chefias para avisos
// ---------------------------------------------------------------------------
function getDadosQuadroGeral_(lotacaoFiltro) {
  const vazio = { ativos: 0, desligados: 0, mulheres: 0, homens: 0, pcd: 0, lotacoesDisponiveis: [], aggLotacao: {}, aggRegime: {}, chefias: [], especialidades: [], mapaCargos: {} };
  const registros = lerQuadroGeral_();
  if (registros.length === 0) return vazio;

  const todos = !lotacaoFiltro || lotacaoFiltro === 'Todos';
  let ativos = 0, desligados = 0, mulheres = 0, homens = 0, pcd = 0;
  const aggLotacao = {}, aggRegime = {}, chefiasList = [], especialidadesList = [], mapaCargos = {};
  const listaLotacoesDisponiveis = new Set();

  registros.forEach(r => {
    const lotacao = r.Lotacao || 'Não Informada';
    if (r.DataDesligamento) { if (todos) desligados++; return; }

    ativos++;
    listaLotacoesDisponiveis.add(lotacao);
    aggLotacao[lotacao] = (aggLotacao[lotacao] || 0) + 1;
    if (!todos && lotacao !== lotacaoFiltro) return;

    const cargo = r.Cargo || 'CARGO NÃO INFORMADO';
    if (!mapaCargos[cargo]) mapaCargos[cargo] = { total: 0, lotacoes: {} };
    mapaCargos[cargo].total++;
    (mapaCargos[cargo].lotacoes[lotacao] = mapaCargos[cargo].lotacoes[lotacao] || []).push(r.Nome);

    if (/^f/i.test(r.Sexo)) mulheres++; else if (/^m/i.test(r.Sexo)) homens++;
    if (r.PCD === 'Sim') pcd++;
    const regime = r.Vinculo || 'Não Informado';
    aggRegime[regime] = (aggRegime[regime] || 0) + 1;

    if (r.FuncaoChefia) {
      chefiasList.push({ nome: r.Nome, cargo, funcao: r.FuncaoChefia, lotacao, telefone: r.Celular || r.Telefone || 'Não informado' });
    }
    if (r.CargoDetalhe) especialidadesList.push({ nome: r.Nome, especialidade: r.CargoDetalhe, cargo, lotacao });
  });

  return {
    ativos: todos ? ativos : (aggLotacao[lotacaoFiltro] || 0),
    desligados, mulheres, homens, pcd,
    lotacoesDisponiveis: Array.from(listaLotacoesDisponiveis).sort(),
    aggLotacao, aggRegime, chefias: chefiasList, especialidades: especialidadesList, mapaCargos
  };
}

// Chefias ativas por lotação, com e-mail institucional (para avisos). { lotacao: [{ nome, funcao, email }] }
// true se a aba Quadro-Geral já guarda o e-mail das chefias (coluna EmailChefia)
function quadroTemEmailChefia_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName('Quadro-Geral');
  if (!aba || aba.getLastRow() < 1) return false;
  return aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(normalizarCab_).indexOf('EMAILCHEFIA') !== -1;
}

function chefiasPorLotacao_() {
  const hoje = new Date(), r = {};
  lerQuadroGeral_().forEach(p => {
    if (!p.FuncaoChefia) return;
    const deslig = paraData_(p.DataDesligamento);
    if (deslig && deslig <= hoje) return;
    const lot = String(p.Lotacao || '').trim();
    (r[lot] = r[lot] || []).push({ nome: p.Nome, funcao: p.FuncaoChefia, email: String(p.EmailChefia || '').trim() });
  });
  return r;
}
// ---------------------------------------------------------------------------
// Painel Ativos | Desligados (só agregados)
// ---------------------------------------------------------------------------
// Padrão de tela: até 4 números, até 3 gráficos, uma lista de pessoas, um Plano de Ação.
// O painel recebe só AGREGADOS; nomes vêm apenas por getListaQuadroGeral_ (aba Dados) e no Plano de Ação.
const QG_LIMITES_ = {
  pct55Lotacao: 25,        // % de ativos com 55+ na lotação (destaque na tabela por lotação)
  diasContrato: 180,       // temporários vencendo
  amplitudeMax: 40,        // ativos por chefia
  turnoverSemestre: 10,    // % no semestre → alerta de rotatividade
  minSaidasAlerta: 3,
  precocePct: 30,          // % de saídas com < 1 ano de casa
  minSaidasPrecoce: 5,
  quadroMinimoTaxa: 10     // só calcula taxa para lotação com quadro médio >= 10
};

const LOTACAO_GENERICA_ = /^HOSPITAL UNIVERSITARIO DE BRASILIA$/i;

function semestreDe_(d) { return d.getFullYear() + '-S' + (d.getMonth() < 6 ? 1 : 2); }

function limitesSemestre_(sem) {
  const ano = Number(sem.slice(0, 4)), s = Number(sem.slice(-1));
  return { ini: new Date(ano, s === 1 ? 0 : 6, 1), fim: new Date(ano, s === 1 ? 6 : 12, 1) }; // fim exclusivo
}

function anosEntre_(a, b) { return (b - a) / (365.25 * 24 * 3600 * 1000); }

function cargoBase_(r) {
  return String(r.CargoDetalhe || r.Cargo || 'Cargo não informado').replace(/\s*\((RJU|Temporario|Temporário)\)\s*/gi, ' ').trim();
}

function vinculoCurto_(v) {
  const s = String(v || '');
  if (/^Efetivo/i.test(s)) return 'Efetivo CLT';
  if (/^RJU/i.test(s)) return 'RJU';
  if (/^Temporario/i.test(s)) return 'Temporário';
  if (/^Cedido/i.test(s)) return 'Cedido';
  if (/^Aprendiz/i.test(s)) return 'Aprendiz';
  if (/^Comissionado/i.test(s)) return 'Comissionado';
  return s || 'Não informado';
}

function inc_(obj, k) { obj[k] = (obj[k] || 0) + 1; }

function ranking_(obj) { return Object.keys(obj).map(k => ({ nome: k, total: obj[k] })).sort((a, b) => b.total - a.total); }

// Lê a aba, normaliza e aplica os filtros. Base comum do painel e das listas.
function prepararQuadro_(filtros) {
  filtros = filtros || {};
  const hoje = new Date();
  const todos = lerQuadroGeral_().map(r => {
    const lot = String(r.Lotacao || '').trim();
    return {
      nome: r.Nome, matricula: String(r.Matricula || ''), funcao: r.FuncaoChefia || '',
      lotacao: !lot || LOTACAO_GENERICA_.test(lot) ? 'Não informada' : lot,
      categoria: r.Categoria || categoriaProfissional_(r.CargoDetalhe || r.Cargo),
      cargo: cargoBase_(r), vinculo: vinculoCurto_(r.Vinculo), sexo: /^f/i.test(r.Sexo) ? 'F' : /^m/i.test(r.Sexo) ? 'M' : '?',
      nasc: paraData_(r.DataNascimento), ingresso: paraData_(r.DataIngresso), deslig: paraData_(r.DataDesligamento),
      motivo: r.MotivoDesligamento || 'Motivo não informado', fimContrato: paraData_(r.FimContrato), pcd: r.PCD === 'Sim'
    };
  });
  const opcoes = { lotacoes: new Set(), categorias: new Set(), vinculos: new Set(), semestres: new Set() };
  todos.forEach(p => {
    opcoes.lotacoes.add(p.lotacao); opcoes.categorias.add(p.categoria); opcoes.vinculos.add(p.vinculo);
    if (p.deslig) opcoes.semestres.add(semestreDe_(p.deslig));
  });
  const semestres = Array.from(opcoes.semestres).sort();
  if (semestres.indexOf(semestreDe_(hoje)) === -1) semestres.push(semestreDe_(hoje));

  let periodo = semestres.filter(s => (!filtros.semIni || s >= filtros.semIni) && (!filtros.semFim || s <= filtros.semFim));
  if (!filtros.semIni && !filtros.semFim) periodo = semestres.slice(-4);

  const ok = (campo) => !filtros[campo] || filtros[campo] === 'Todos';
  const base = todos.filter(p => (ok('lotacao') || p.lotacao === filtros.lotacao) &&
    (ok('categoria') || p.categoria === filtros.categoria) && (ok('vinculo') || p.vinculo === filtros.vinculo));
  return {
    hoje, todos, base, semestres, periodo,
    opcoes: { lotacoes: Array.from(opcoes.lotacoes).sort(), categorias: Array.from(opcoes.categorias).sort(), vinculos: Array.from(opcoes.vinculos).sort(), semestres }
  };
}

function eAtivo_(p, hoje) { return !p.deslig || p.deslig > hoje; }

function noPeriodo_(p, periodo) { return p.deslig && periodo.indexOf(semestreDe_(p.deslig)) !== -1; }

function getPainelQuadroGeral_(filtros) {
  const q = prepararQuadro_(filtros);
  if (q.todos.length === 0) return null;
  return { geradoEm: q.hoje.toISOString(), limites: QG_LIMITES_, opcoes: q.opcoes,
    ativos: painelAtivos_(q.base, q.hoje), desligados: painelDesligados_(q.base, q.hoje, q.semestres, q.periodo) };
}

function painelAtivos_(base, hoje) {
  const ativos = base.filter(p => eAtivo_(p, hoje));
  const r = { total: ativos.length, porVinculo: {}, porCategoria: {}, n55: 0, temporarios180: 0, temporarios90: 0, admDesl: {},
    sexo: { F: 0, M: 0 }, chefiasSexo: { F: 0, M: 0 }, pcd: 0, clt: 0, pcdClt: 0 };   // diversidade (só contagens agregadas); clt = efetivos + temporários (cota PCD)
  const porLot = {}, chefiasPorLot = {}, temporarios = [];
  ativos.forEach(p => {
    inc_(r.porVinculo, p.vinculo); inc_(r.porCategoria, p.categoria); inc_(porLot, p.lotacao);
    if (p.sexo === 'F' || p.sexo === 'M') { r.sexo[p.sexo]++; if (p.funcao) r.chefiasSexo[p.sexo]++; }
    if (p.pcd) r.pcd++;
    if (p.vinculo === 'Efetivo CLT' || p.vinculo === 'Temporário') { r.clt++; if (p.pcd) r.pcdClt++; }
    if (p.funcao) inc_(chefiasPorLot, p.lotacao);
    if (p.nasc && anosEntre_(p.nasc, hoje) >= 55) r.n55++;
    if (p.fimContrato && p.fimContrato >= hoje) {
      const dias = Math.ceil((p.fimContrato - hoje) / 86400000);
      if (dias <= QG_LIMITES_.diasContrato) {
        r.temporarios180++; if (dias <= 90) r.temporarios90++;
        temporarios.push({ nome: p.nome, cargo: p.cargo, lotacao: p.lotacao, fim: p.fimContrato.toISOString().slice(0, 10), dias });
      }
    }
  });
  r.porLotacao = ranking_(porLot);

  // Indicadores por lotação (aba Dados)
  const ind = {};
  ativos.forEach(p => {
    const L = ind[p.lotacao] = ind[p.lotacao] || { lotacao: p.lotacao, ativos: 0, mulheres: 0, somaIdade: 0, nIdade: 0, n55: 0, temporarios: 0, chefias: 0 };
    L.ativos++; if (p.sexo === 'F') L.mulheres++;
    if (p.nasc) { const idade = anosEntre_(p.nasc, hoje); L.somaIdade += idade; L.nIdade++; if (idade >= 55) L.n55++; }
    if (p.vinculo === 'Temporário') L.temporarios++;
    if (p.funcao) L.chefias++;
  });
  r.tabelaLotacao = Object.keys(ind).map(k => { const L = ind[k]; return { lotacao: L.lotacao, ativos: L.ativos,
    pctMulheres: Math.round(L.mulheres / L.ativos * 100), idadeMedia: L.nIdade ? Math.round(L.somaIdade / L.nIdade) : null,
    pct55: Math.round(L.n55 / L.ativos * 100), temporarios: L.temporarios, chefias: L.chefias,
    amplitude: L.chefias ? Math.round(L.ativos / L.chefias) : null }; }).sort((a, b) => b.ativos - a.ativos);

  // Admissões × desligamentos por ano (10 anos)
  for (let a = hoje.getFullYear() - 9; a <= hoje.getFullYear(); a++) r.admDesl[a] = { admissoes: 0, desligamentos: 0 };
  base.forEach(p => {
    if (p.ingresso && r.admDesl[p.ingresso.getFullYear()]) r.admDesl[p.ingresso.getFullYear()].admissoes++;
    if (p.deslig && p.deslig <= hoje && r.admDesl[p.deslig.getFullYear()]) r.admDesl[p.deslig.getFullYear()].desligamentos++;
  });

  r.gatilhos = {
    temporarios: temporarios.sort((a, b) => a.dias - b.dias),
    chefia: r.porLotacao.filter(l => l.nome !== 'Não informada' && l.total >= QG_LIMITES_.quadroMinimoTaxa &&
      (!chefiasPorLot[l.nome] || l.total / chefiasPorLot[l.nome] > QG_LIMITES_.amplitudeMax))
      .map(l => ({ lotacao: l.nome, ativos: l.total, chefias: chefiasPorLot[l.nome] || 0, amplitude: chefiasPorLot[l.nome] ? Math.round(l.total / chefiasPorLot[l.nome]) : null }))
  };
  return r;
}

function quadroMedio_(lista, sem, hoje) {
  const l = limitesSemestre_(sem), fim = l.fim > hoje ? hoje : l.fim;
  const em = d => lista.filter(p => (!p.ingresso || p.ingresso < d) && (!p.deslig || p.deslig >= d)).length;
  return (em(l.ini) + em(fim)) / 2;
}

function painelDesligados_(base, hoje, semestres, periodo) {
  const deslig = base.filter(p => noPeriodo_(p, periodo));
  const r = { semestres: periodo, semestreAtual: semestreDe_(hoje), total: deslig.length, porSemestre: {} };
  periodo.forEach(s => r.porSemestre[s] = 0);

  // Período anterior de mesmo tamanho (para a variação)
  const i0 = semestres.indexOf(periodo[0]);
  const anteriores = i0 > 0 ? semestres.slice(Math.max(0, i0 - periodo.length), i0) : [];
  r.totalAnterior = anteriores.length ? base.filter(p => noPeriodo_(p, anteriores)).length : null;

  // Turnover médio por semestre = saídas por semestre ÷ quadro médio
  const qm = periodo.reduce((a, s) => a + quadroMedio_(base, s, hoje), 0) / (periodo.length || 1);
  r.turnover = qm ? Math.round(deslig.length / (periodo.length || 1) / qm * 1000) / 10 : 0;

  // Turnover ano a ano (24/10/2026): independe do filtro de semestres; respeita lotação/categoria/vínculo.
  // taxa = desligamentos no ano ÷ quadro médio do ano (média entre 1º/jan e 31/dez, ou hoje) × 100. Últimos 10 anos; ano atual = parcial.
  const anoAtual = hoje.getFullYear(), emData = d => base.filter(p => (!p.ingresso || p.ingresso < d) && (!p.deslig || p.deslig >= d)).length;
  r.anual = [];
  for (let ano = anoAtual - 9; ano <= anoAtual; ano++) {
    const ini = new Date(ano, 0, 1), fimAno = new Date(ano, 11, 31, 23, 59), fim = fimAno > hoje ? hoje : fimAno;
    const saidas = base.filter(p => p.deslig && p.deslig >= ini && p.deslig <= fim).length, q = (emData(ini) + emData(fim)) / 2;
    if (q >= 1) r.anual.push({ ano, saidas, quadroMedio: Math.round(q), taxa: Math.round(saidas / q * 1000) / 10, parcial: ano === anoAtual });
  }

  const porLot = {}, porCargo = {}, precoce = {};
  let somaCasa = 0, nCasa = 0, cedo = 0;
  deslig.forEach(p => {
    r.porSemestre[semestreDe_(p.deslig)]++;
    if (p.ingresso) { const anos = anosEntre_(p.ingresso, p.deslig); somaCasa += anos; nCasa++; if (anos < 1) cedo++; }
    inc_(porLot, p.lotacao); inc_(porCargo, p.cargo);
    if (p.ingresso) { const c = precoce[p.cargo] = precoce[p.cargo] || { n: 0, cedo: 0 }; c.n++; if (anosEntre_(p.ingresso, p.deslig) < 1) c.cedo++; }
  });
  r.lotacoes = ranking_(porLot);
  r.cargos = ranking_(porCargo);
  r.tempoCasaMedio = nCasa ? Math.round(somaCasa / nCasa * 10) / 10 : null;   // anos entre ingresso e saída
  r.precocePct = nCasa ? Math.round(cedo / nCasa * 100) : null;               // % que saiu com < 1 ano

  // Gatilhos: rotatividade por lotação (taxa) e saída precoce por cargo
  const grupos = {}; base.forEach(p => (grupos[p.lotacao] = grupos[p.lotacao] || []).push(p));
  r.gatilhos = {
    rotatividade: r.lotacoes.filter(l => l.nome !== 'Não informada' && l.total >= QG_LIMITES_.minSaidasAlerta).map(l => {
      const q = periodo.reduce((a, s) => a + quadroMedio_(grupos[l.nome], s, hoje), 0) / (periodo.length || 1);
      return { lotacao: l.nome, saidas: l.total, quadroMedio: Math.round(q), taxa: q >= QG_LIMITES_.quadroMinimoTaxa ? Math.round(l.total / periodo.length / q * 1000) / 10 : null };
    }).filter(x => x.taxa !== null && x.taxa > QG_LIMITES_.turnoverSemestre).sort((a, b) => b.taxa - a.taxa),
    precoce: Object.keys(precoce).filter(c => precoce[c].n >= QG_LIMITES_.minSaidasPrecoce && precoce[c].cedo / precoce[c].n * 100 > QG_LIMITES_.precocePct)
      .map(c => ({ cargo: c, saidas: precoce[c].n, precocePct: Math.round(precoce[c].cedo / precoce[c].n * 100) })).sort((a, b) => b.precocePct - a.precocePct)
  };
  return r;
}

// Lista de pessoas para a aba Dados. visao = 'ativos' | 'desligados' (desligados: só do período).
function getListaQuadroGeral_(filtros, visao) {
  const q = prepararQuadro_(filtros);
  if (visao === 'desligados') {
    return q.base.filter(p => noPeriodo_(p, q.periodo)).sort((a, b) => b.deslig - a.deslig).map(p => ({
      nome: p.nome, matricula: p.matricula, cargo: p.cargo, lotacao: p.lotacao, vinculo: p.vinculo,
      data: p.deslig.toISOString().slice(0, 10), motivo: p.motivo,
      tempoCasa: p.ingresso ? Math.round(anosEntre_(p.ingresso, p.deslig) * 10) / 10 : null
    }));
  }
  return q.base.filter(p => eAtivo_(p, q.hoje)).sort((a, b) => a.lotacao.localeCompare(b.lotacao) || String(a.nome).localeCompare(String(b.nome)))
    .map(p => ({ nome: p.nome, matricula: p.matricula, cargo: p.cargo, lotacao: p.lotacao, vinculo: p.vinculo, funcao: p.funcao }));
}

// ---------------------------------------------------------------------------
// Quantitativo por tipo de vínculo (formato do "Quadro 8" de relatórios institucionais)
// ---------------------------------------------------------------------------
// Conta os ATIVOS do hospital inteiro (ignora filtros) pelo vínculo completo do CNES. MS e SES não vêm no CNES:
// são digitados na tela e guardados nas Propriedades do Script (QG_QTD_MS, QG_QTD_SES).
const QG_VINCULOS_QUADRO_ = [
  { rotulo: 'Aprendiz - Lei 10.097/2000', teste: /^Aprendiz/i },
  { rotulo: 'Cedido - RJU (Ocupante de Função)', teste: /^Cedido\s*-\s*RJU/i },
  { rotulo: 'Comissionado (Sem vínculo) - CLT', teste: /^Comissionado/i },
  { rotulo: 'Efetivo Ebserh', teste: /^Efetivo/i },
  { rotulo: 'FUB', teste: /^RJU/i },
  { rotulo: 'MS', manual: 'QG_QTD_MS' },
  { rotulo: 'SES', manual: 'QG_QTD_SES' },
  { rotulo: 'Temporário - CLT - Art. 12 Lei 12.550/2011', teste: /^Tempor/i }
];

function getQuadroPorVinculo_() {
  const hoje = new Date(), props = PropertiesService.getScriptProperties();
  const cont = {}, outros = {};
  lerQuadroGeral_().forEach(r => {
    const d = paraData_(r.DataDesligamento);
    if (d && d <= hoje) return; // só ativos
    const v = String(r.Vinculo || '').trim() || 'Não informado';
    const item = QG_VINCULOS_QUADRO_.filter(x => x.teste && x.teste.test(v))[0];
    if (item) cont[item.rotulo] = (cont[item.rotulo] || 0) + 1; else outros[v] = (outros[v] || 0) + 1;
  });
  const linhas = QG_VINCULOS_QUADRO_.map(x => ({ vinculo: x.rotulo, qtd: x.manual ? (props.getProperty(x.manual) === null ? null : Number(props.getProperty(x.manual))) : (cont[x.rotulo] || 0), manual: !!x.manual }));
  // Os RJU do CNES incluem os servidores do MS e da SES: FUB = RJU − MS − SES (24/10/2026). O total não dobra.
  const pega = v => linhas.filter(l => l.vinculo === v)[0], fub = pega('FUB');
  const descontar = ((pega('MS') || {}).qtd || 0) + ((pega('SES') || {}).qtd || 0);
  if (fub && descontar) { fub.rjuCnes = fub.qtd; fub.qtd = Math.max(0, fub.qtd - descontar); }
  Object.keys(outros).sort().forEach(v => linhas.push({ vinculo: v, qtd: outros[v], manual: false, foraDoModelo: true }));
  return { linhas, mesFonte: Utilities.formatDate(hoje, Session.getScriptTimeZone(), 'MM/yyyy') };
}

// MS e SES digitados na tela (números inteiros ≥ 0; vazio = apaga)
function salvarQuadroVinculoManual_(ms, ses) {
  const props = PropertiesService.getScriptProperties();
  [['QG_QTD_MS', ms], ['QG_QTD_SES', ses]].forEach(([k, v]) => {
    if (v === '' || v === null || v === undefined) { props.deleteProperty(k); return; }
    const n = Math.floor(Number(v));
    if (!(n >= 0)) throw new Error('quantidade inválida: ' + v);
    props.setProperty(k, String(n));
  });
  return getQuadroPorVinculo_();
}

// Quantitativo por cargo/especialidade (coluna H do CNES = CargoDetalhe, ex.: "Medico - Psiquiatria").
// situacao: 'ativos' | 'desligados'; vinculo: '' (todos) | 'ebserh' (CLT Ebserh: efetivos + temporários) | 'rju' (RJU/FUB, inclusive cedidos RJU)
function getQuadroPorEspecialidade_(situacao, vinculo) {
  const hoje = new Date(), desl = situacao === 'desligados', cont = {};
  const filtroV = { ebserh: v => /^(Efetivo|Tempor)/i.test(v), rju: v => /^RJU/i.test(v) || /^Cedido\s*-\s*RJU/i.test(v) }[vinculo] || (() => true);
  lerQuadroGeral_().forEach(r => {
    const d = paraData_(r.DataDesligamento), ativo = !d || d > hoje;
    if (ativo === desl || !filtroV(String(r.Vinculo || '').trim())) return;
    const c = String(r.CargoDetalhe || r.Cargo || '').trim() || 'Não informado';
    cont[c] = (cont[c] || 0) + 1;
  });
  return { situacao: desl ? 'desligados' : 'ativos', vinculo: vinculo === 'ebserh' || vinculo === 'rju' ? vinculo : '', linhas: Object.keys(cont).sort((a, b) => cont[b] - cont[a] || a.localeCompare(b, 'pt-BR')).map(k => ({ cargo: k, qtd: cont[k] })) };
}
