/**
 * ============================================================================
 * HUB › Legislação e Normas — SERVIDOR (roda no Google)
 * ============================================================================
 * O que faz: lê a página PÚBLICA "Legislação e Normas de Gestão de Pessoas" do HU Brasil (gov.br), percorre os 13 temas
 *   (e as páginas de cada tema) e guarda uma lista: tema, nome da norma, assunto, data da última modificação e link.
 *   A tela busca por parte do nome/assunto/tema e mostra as últimas atualizações e o que é novo desde a leitura anterior.
 *   Não lê o texto dos PDFs. Sem dado pessoal: todos os usuários do HUB podem ver.
 * Chamadas pela tela (via rpc): getNormas, atualizarNormas
 * Aba da Planilha Mestre: Normas-GP. Também atualizada pelo Sincronizar.
 * Se o site do gov.br mudar o formato, a leitura falha com mensagem clara e a lista anterior é mantida.
 * Funções terminadas em _ são privadas. Mapa completo do projeto: ARQUITETURA.md
 */

const NORMAS_BASE_ = 'https://www.gov.br/hubrasil/pt-br/acesso-a-informacao/agentes-publicos/legislacao-e-normas-de-gestao-de-pessoas';
const NORMAS_ABA_ = 'Normas-GP';
const NORMAS_CAB_ = ['Tema', 'Titulo', 'Assunto', 'Modificado', 'ModificadoISO', 'Link', 'PrimeiroVisto', 'ColetadoEm'];
const NORMAS_MIN_ENTRE_LEITURAS_ = 30;   // "Atualizar agora" relê o site no máximo a cada 30 minutos

// O gov.br às vezes devolve, por um instante, a página "Estamos em manutenção": tenta de novo (até 5 vezes, com pausa)
function normasBaixar_(url) {
  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (HUB DIVGP)' } });
    const t = r.getResponseCode() === 200 ? r.getContentText('UTF-8') : '';
    if (t.indexOf('id="content-core"') !== -1) return t;
    Utilities.sleep(1500 * tentativa);
  }
  throw new Error('o site do gov.br não respondeu (manutenção ou fora do ar) em ' + url + '; a lista anterior foi mantida');
}
function normasLimpa_(t) {
  return String(t || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/\s+/g, ' ').trim();
}
// Temas: links da página principal que ficam um nível abaixo dela
function normasTemas_(html) {
  const esc = NORMAS_BASE_.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp('<a[^>]+href="(' + esc + '/[a-z0-9-]+)"[^>]*>([\\s\\S]*?)</a>', 'g'), vistos = {}, out = [];
  let m;
  while ((m = re.exec(html))) {
    const nome = normasLimpa_(m[2]);
    if (!nome || vistos[m[1]] || /compartilhe|copiar/i.test(nome)) continue;
    vistos[m[1]] = true; out.push({ nome, url: m[1] });
  }
  return out;
}
// Itens de uma página de tema: <article class="entry"> com link, nome, "última modificação" e assunto (descrição)
function normasItens_(html) {
  return html.split('<article class="entry">').slice(1).map(b => {
    b = b.split('</article>')[0];
    const a = b.match(/<a href="([^"]+)"[^>]*title="([^"]*)"[^>]*>([\s\S]*?)<\/a>/);
    const mod = b.match(/última modificação\s*([0-9]{2}\/[0-9]{2}\/[0-9]{4})\s*([0-9]{2})h([0-9]{2})?/);
    const d = b.match(/<p class="description[^"]*">([\s\S]*?)<\/p>/);
    if (!a) return null;
    return { link: a[1], tipo: a[2], titulo: normasLimpa_(a[3]), assunto: d ? normasLimpa_(d[1]) : '',
      modificado: mod ? mod[1] + (mod[2] ? ' ' + mod[2] + 'h' + (mod[3] || '00') : '') : '',
      modificadoISO: mod ? mod[1].split('/').reverse().join('-') + 'T' + (mod[2] || '00') + ':' + (mod[3] || '00') : '' };
  }).filter(Boolean);
}
// Lê um tema inteiro (todas as páginas, ?b_start=20, 40…); subpastas viram "Tema › Subpasta" (1 nível)
function normasLerTema_(nome, url, nivel) {
  const out = [];
  for (let inicio = 0; inicio < 400; inicio += 20) {
    const itens = normasItens_(normasBaixar_(inicio ? url + '?b_start=' + inicio : url));
    itens.forEach(i => {
      const pasta = i.tipo === 'Folder';
      if (pasta && (nivel || 0) < 1) normasLerTema_(nome + ' › ' + i.titulo, i.link.replace(/\/view$/, ''), 1).forEach(x => out.push(x));
      else out.push(Object.assign({ tema: nome }, i));
    });
    if (itens.length < 20) break;
  }
  return out;
}

// Lê o site todo e grava a aba. Mantém "PrimeiroVisto" de quem já existia (para mostrar o que é novo).
function atualizarNormas_(forcar) {
  const aba = abaNormas_(), antes = lerNormasAba_();
  if (!forcar && antes.coletadoEm && (Date.now() - new Date(antes.coletadoEm)) < NORMAS_MIN_ENTRE_LEITURAS_ * 60000) return getNormas_();
  const temas = normasTemas_(normasBaixar_(NORMAS_BASE_));
  if (!temas.length) throw new Error('não encontrei os temas na página do gov.br (o formato do site pode ter mudado); a lista anterior foi mantida');
  let itens = [];
  temas.forEach(t => { itens = itens.concat(normasLerTema_(t.nome, t.url, 0)); });
  if (!itens.length) throw new Error('nenhuma norma encontrada (o formato do site pode ter mudado); a lista anterior foi mantida');
  const agora = new Date().toISOString(), primeiro = {}, primeiraVez = !antes.itens.length;
  antes.itens.forEach(i => primeiro[i.link] = i.primeiroVisto);
  const linhas = itens.map(i => [i.tema, i.titulo, i.assunto, i.modificado, i.modificadoISO, i.link, primeiro[i.link] || (primeiraVez ? 'carga inicial' : agora), agora]);
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    aba.clearContents();
    aba.getRange(1, 1, 1, NORMAS_CAB_.length).setValues([NORMAS_CAB_]);
    aba.getRange(2, 1, linhas.length, 8).setNumberFormat('@').setValues(linhas);
  } finally { lock.releaseLock(); }
  return getNormas_();
}

function abaNormas_() {
  const ss = SpreadsheetApp.openById(ID_PLANILHA_DIVGP);
  let aba = ss.getSheetByName(NORMAS_ABA_);
  if (!aba) { aba = ss.insertSheet(NORMAS_ABA_); aba.getRange(1, 1, 1, NORMAS_CAB_.length).setValues([NORMAS_CAB_]); aba.setFrozenRows(1); }
  return aba;
}
function lerNormasAba_() {
  const aba = abaNormas_();
  if (aba.getLastRow() < 2) return { itens: [], coletadoEm: '' };
  const v = aba.getRange(2, 1, aba.getLastRow() - 1, NORMAS_CAB_.length).getValues();
  return { itens: v.map(l => ({ tema: String(l[0]), titulo: String(l[1]), assunto: String(l[2]), modificado: String(l[3]), modificadoISO: String(l[4]), link: String(l[5]), primeiroVisto: String(l[6]) })),
    coletadoEm: String(v[0][7] || '') };
}
// Lista para a tela. Se a aba estiver vazia, lê o site na hora.
function getNormas_() {
  let d = lerNormasAba_();
  if (!d.itens.length) return atualizarNormas_(true);
  return { itens: d.itens, coletadoEm: d.coletadoEm, fonte: NORMAS_BASE_ };
}
