/**
 * ============================================================================
 * UAP › Pastas no Drive — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: cria/renomeia as pastas de entrada da UAP no Drive e guarda os IDs nas Propriedades do Script (PASTA_UAP_<CHAVE>).
 * Chamadas pela tela (google.script.run): — (configurarPastasUAP é executada pelo EDITOR, não pela tela)
 * Abas da Planilha Mestre: —
 * Funções terminadas em _ são privadas (não podem ser chamadas pelo navegador).
 * Mapa completo do projeto: ARQUITETURA.md
 */
// Relatórios planejados (12/10/2026). Cada um terá uma pasta de entrada no Drive.
// Os IDs das pastas ficam nas Propriedades do Script (chave = PASTA_UAP_<CHAVE>), não no código (S5).
const UAP_PASTA_MAE_ID_ = 'ID_DA_PASTA_MAE_UAP'; // pasta indicada pelo usuário; a pasta "UAP" é criada dentro dela

// "antigos" = nomes anteriores no Drive: a pasta é RENOMEADA (mantém o ID e os arquivos), não recriada.
// 12/10/2026: Banco de Horas Positivo + Negativo viraram "Banco de Horas a Expirar" e a lista foi renumerada.
const UAP_PASTAS_ = [
  { chave: 'BANCO_HORAS_A_EXPIRAR', nome: '1 Banco de Horas a Expirar', antigos: ['1 Banco de Horas Positivo'] },
  { chave: 'HORAS_EXTRAS', nome: '2 Horas Extras', antigos: ['3 Horas Extras'] },
  { chave: 'FERIAS_A_VENCER', nome: '3 Férias a Vencer', antigos: ['4 Férias a Vencer'] },
  { chave: 'REDUCAO_CARGA_HORARIA', nome: '4 Redução de Carga Horária', antigos: ['5 Redução de Carga Horária'] },
  { chave: 'PCD', nome: '5 PCD', antigos: ['6 PCD'] },
  { chave: 'FALTAS_INJUSTIFICADAS', nome: '6 Faltas Injustificadas', antigos: ['7 Faltas Injustificadas'] },
  { chave: 'SEM_REGISTRO_PONTO', nome: '7 Sem Registro no Ponto Eletrônico', antigos: ['8 Sem Registro no Ponto Eletrônico'] },
  { chave: 'SOBREAVISO', nome: '8 Sobreaviso', antigos: ['9 Sobreaviso'] },
  { chave: 'PONTOS_HOMOLOGADOS', nome: '9 Pontos Homologados', antigos: ['10 Pontos Homologados'] }
];

// Pastas que saíram da lista: a função só avisa no log (não apaga nada)
const UAP_PASTAS_DESCONTINUADAS_ = [{ chave: 'BANCO_HORAS_NEGATIVO', nome: '2 Banco de Horas Negativo' }, { chave: 'BANCO_HORAS_POSITIVO' }];

// Pasta com esse nome dentro de "mae". Se só existir com um nome antigo, renomeia; se não existir, cria.
// Devolve { pasta, acao: 'criada' | 'renomeada' | 'existente' }.
function obterOuCriarPasta_(mae, nome, antigos) {
  const existentes = mae.getFoldersByName(nome);
  if (existentes.hasNext()) return { pasta: existentes.next(), acao: 'existente' };
  for (const antigo of (antigos || [])) {
    const it = mae.getFoldersByName(antigo);
    if (it.hasNext()) { const p = it.next(); p.setName(nome); return { pasta: p, acao: 'renomeada' }; }
  }
  return { pasta: mae.createFolder(nome), acao: 'criada' };
}

// Cria UAP + subpastas (renomeia as de nome antigo, pula as que já existem) e grava os IDs nas Propriedades do Script.
function configurarPastasUAP() {
  soEditor_(); // só pelo editor do Apps Script
  const mae = DriveApp.getFolderById(UAP_PASTA_MAE_ID_);
  const props = PropertiesService.getScriptProperties();
  const log = [];

  // Conferência: a pasta indicada é a mesma pasta-mãe das pastas que o app já usa?
  try {
    const paisQG = DriveApp.getFolderById(ID_PASTA_QUADRO_GERAL).getParents();
    const mesmaMae = paisQG.hasNext() && paisQG.next().getId() === mae.getId();
    log.push(`Pasta-mãe: "${mae.getName()}"${mesmaMae ? ' (mesma da pasta do Quadro Geral)' : ' (diferente da pasta-mãe do Quadro Geral)'}`);
  } catch (e) {
    log.push(`Pasta-mãe: "${mae.getName()}"`);
  }

  const rotulo = { criada: 'Criada', renomeada: 'Renomeada', existente: 'Já existia' };
  const uap = obterOuCriarPasta_(mae, 'UAP');
  props.setProperty('PASTA_UAP', uap.pasta.getId());
  log.push(`${rotulo[uap.acao]}: UAP`);

  UAP_PASTAS_.forEach(p => {
    const r = obterOuCriarPasta_(uap.pasta, p.nome, p.antigos);
    props.setProperty('PASTA_UAP_' + p.chave, r.pasta.getId());
    log.push(`${rotulo[r.acao]}: UAP/${p.nome}${r.acao === 'renomeada' ? ` (era "${p.antigos.join('" ou "')}")` : ''}`);
  });

  UAP_PASTAS_DESCONTINUADAS_.forEach(p => {
    props.deleteProperty('PASTA_UAP_' + p.chave);
    if (!p.nome) return;
    const it = uap.pasta.getFoldersByName(p.nome);
    if (it.hasNext()) {
      const vazia = !it.next().getFiles().hasNext();
      log.push(`ATENÇÃO: a pasta "UAP/${p.nome}" saiu da lista${vazia ? ' e está vazia — pode apagá-la no Drive' : ' mas TEM ARQUIVOS — mova-os para "1 Banco de Horas a Expirar" e apague a pasta'}`);
    }
  });

  const resumo = log.join('\n') + `\n\nPronto: ${UAP_PASTAS_.length} pastas da UAP configuradas. Link: ${uap.pasta.getUrl()}`;
  Logger.log(resumo);
  return resumo;
}

// ID da pasta de um relatório da UAP (ex.: idPastaUAP_('HORAS_EXTRAS')). Erro claro se ainda não foi configurada.
function idPastaUAP_(chave) {
  const id = PropertiesService.getScriptProperties().getProperty('PASTA_UAP_' + chave);
  if (!id) throw new Error(`pasta da UAP "${chave}" não configurada — execute configurarPastasUAP no editor do Apps Script`);
  return id;
}
