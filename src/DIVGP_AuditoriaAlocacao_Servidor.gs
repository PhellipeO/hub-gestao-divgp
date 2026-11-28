/**
 * ============================================================================
 * DIVGP › Auditoria de Alocação (Lotacionograma) — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: importa o Lotacionograma e confere se a carga semanal contratada de cada pessoa foi toda distribuída nos setores
 *   (CH EXECUTADA = CH1+CH2+CH3). Situações: OK · Sem distribuição · Horas faltando · Horas a mais · CH contratada inválida.
 * Chamadas pela tela (google.script.run): getDadosLotacionograma
 * Abas da Planilha Mestre: Lotacionograma
 * Tela: Painel · Dados · Plano de Ação (lista para a DIVGP, sem aviso por e-mail). Nomes vão à tela só para quem acessa a DIVGP.
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */

// ---------------------------------------------------------------------------
// Painel (revisto em 02/11/2026 com o perfil do arquivo real)
// CH CONTRATADA e CH EXECUTADA são horas por SEMANA; CH EXECUTADA = CH1 + CH2 + CH3, ou seja, horas DISTRIBUÍDAS nos setores.
// CH EXECUTADA vazia = ninguém distribuiu as horas da pessoa ("sem distribuição"), não 0h trabalhadas.
// LOTAÇÃO ATUAL (unidade) e LOTAÇÃO 1–3 (setor) usam nomes diferentes: não dá para comparar uma com a outra.
// ---------------------------------------------------------------------------
function horasSemana_(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  const m = String(v).replace(',', '.').match(/^\s*(\d+(?:\.\d+)?)/);   // "36", "36H", "36 h"
  return m ? Number(m[1]) : null;
}

function getDadosLotacionograma_() {
  const aba = SpreadsheetApp.openById(ID_PLANILHA_DIVGP).getSheetByName('Lotacionograma');
  if (!aba) throw new Error("Aba 'Lotacionograma' não encontrada. Sincronize a pasta do Lotacionograma.");
  const dados = aba.getDataRange().getValues();
  if (dados.length <= 1) return null;

  const cab = dados[0].map(c => normalizarCab_(c)), col = n => cab.indexOf(normalizarCab_(n));
  const c = { nome: col('NOME'), mat: col('MATRÍCULA'), cargo: col('CARGO'), lot: col('LOTAÇÃO ATUAL'), ch: col('CH CONTRATADA'), dist: col('CH EXECUTADA'),
    obs: col('OBSERVAÇÕES'), l1: col('LOTAÇÃO 1'), l2: col('LOTAÇÃO 2'), l3: col('LOTAÇÃO 3') };
  const txt = (l, i) => i === -1 ? '' : String(l[i] === null || l[i] === undefined ? '' : l[i]).trim();

  const pessoas = [], unidades = {}, setores = { 0: 0, 1: 0, 2: 0, 3: 0 };
  dados.slice(1).forEach(l => {
    const nome = txt(l, c.nome); if (!nome) return;
    const ch = horasSemana_(l[c.ch]), dist = horasSemana_(l[c.dist]);
    const nLot = [c.l1, c.l2, c.l3].filter(i => txt(l, i)).length;
    let situacao;
    if (ch === null) situacao = 'CH contratada inválida';
    else if (dist === null) situacao = 'Sem distribuição';
    else if (dist < ch) situacao = 'Horas faltando';
    else if (dist > ch) situacao = 'Horas a mais';
    else situacao = 'OK';
    const lot = txt(l, c.lot) || 'NÃO INFORMADA';
    pessoas.push({ nome, matricula: txt(l, c.mat), cargo: txt(l, c.cargo), lotacao: lot, ch, dist,
      dif: ch !== null && dist !== null ? dist - ch : null, setores: nLot, situacao, obs: txt(l, c.obs) });
    setores[nLot]++;
    const u = unidades[lot] || (unidades[lot] = { nome: lot, pessoas: 0, ok: 0, sem: 0, faltando: 0, aMais: 0, invalida: 0 });
    u.pessoas++;
    u[{ 'OK': 'ok', 'Sem distribuição': 'sem', 'Horas faltando': 'faltando', 'Horas a mais': 'aMais', 'CH contratada inválida': 'invalida' }[situacao]]++;
  });

  const conta = s => pessoas.filter(p => p.situacao === s).length;
  return {
    total: pessoas.length, ok: conta('OK'), sem: conta('Sem distribuição'), faltando: conta('Horas faltando'),
    aMais: conta('Horas a mais'), invalida: conta('CH contratada inválida'), setores,
    unidades: Object.keys(unidades).map(k => unidades[k]).map(u => Object.assign(u, { pendentes: u.pessoas - u.ok }))
      .sort((a, b) => b.pendentes - a.pendentes),
    pessoas
  };
}
// ---------------------------------------------------------------------------
// Importação
// ---------------------------------------------------------------------------
function processarNovosXLSXLotacionograma_() {
  const pasta = DriveApp.getFolderById(ID_PASTA_LOTACIONOGRAMA);
  const planilhaMestre = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  
  // Verifica se a aba já existe. Se não, ele próprio cria.
  let abaMestre = planilhaMestre.getSheetByName('Lotacionograma');
  if (!abaMestre) abaMestre = planilhaMestre.insertSheet('Lotacionograma');
  
  const arquivos = pasta.getFiles();
  while (arquivos.hasNext()) {
    let arquivo = arquivos.next();
    let nomeArquivo = arquivo.getName();
    
    // Ignora ficheiros que já têm "PROCESSADO_" no nome
    if (nomeArquivo.indexOf('.xlsx') > -1 && nomeArquivo.indexOf('PROCESSADO_') === -1 && nomeArquivo.indexOf('ERRO_') === -1) {
      let dados = lerPlanilhaTemporaria_(arquivo, pasta);
      // Só substitui a base se as colunas usadas pelo painel existirem; depois renomeia com PROCESSADO_
      substituirAbaSeValido_(abaMestre, arquivo, dados, {
        cabecalhos: ['NOME', 'LOTAÇÃO ATUAL', 'CH CONTRATADA', 'CH EXECUTADA']
      });
    }
  }
}
