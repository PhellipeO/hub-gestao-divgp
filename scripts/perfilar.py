#!/usr/bin/env python3
"""
Perfilador LGPD-seguro de planilhas de RH (.xlsx / .csv).

Imprime SÓ estrutura e estatística agregada — nunca valores individuais de
colunas pessoais/sensíveis. Serve para o Claude desenhar painéis sem ver dados reais.

Uso:
  python3 -I scripts/perfilar.py <arquivo.xlsx|.csv> [--cabecalho N] [--aba NOME]
    --cabecalho N  linha do cabeçalho (1 = primeira). Padrão: detecta nas 5 primeiras.
    --aba NOME     perfila só essa aba (padrão: todas).
    --vazia N      só linhas em que a coluna N (1 = primeira) está vazia (ex.: ativos = sem data de desligamento).
    --preenchida N só linhas em que a coluna N está preenchida (ex.: desligados).
    --categorias N lista TODOS os valores distintos da coluna N (só se não for pessoal/saúde/endereço);
                   contagens abaixo de 3 aparecem como "<3". Útil para catálogos (cargos, lotações).

Somente biblioteca padrão (sem pandas/openpyxl). Lê .xlsx (inclusive Strict), .csv e .xls no formato 'Planilha XML 2003'.
.xls binário (Excel 97-2003): salve como .xlsx ou .csv.
"""
import csv
import datetime as dt
import io
import re
import sys
import unicodedata
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter

NS = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
      'r': 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'pr': 'http://schemas.openxmlformats.org/package/2006/relationships'}

MIN_GRUPO = 3          # categorias com menos ocorrências que isso não são exibidas
MAX_CATEGORIAS = 25    # até isso, sempre categórica
MAX_CAT_FRACAO = 0.10  # acima de 25, ainda é categórica se distintos <= 10% das linhas (ex.: lotação, cargo)
TOP_CATEGORIAS = 15

# Classificação por nome de coluna (sem acento, minúsculo)
# Prefixos (casam o início de uma palavra) e siglas curtas (palavra inteira, para "cid" não pegar "cidade")
PADROES = [
    ('IDENTIFICADOR', r'\b(nome|servidor|colaborador|empregad|funcionari|matric|siape|e ?mail|telefo|celular|fone|ender|logradouro|conjuge|usuario|ldap|pispasep)|\b(cpf|rg|pis|nit|cns|cep|tel|mae|pai|ct)\b'),
    ('ENDERECO',      r'\b(bairro|cidade|municipio|complemento|contato)'),
    ('SAUDE',         r'\b(doenc|diagnost|patolog|deficien|laudo|atestad|gestant)|\b(cid|pcd)\b'),
    ('FINANCEIRO',    r'\b(salari|remunera|vencimento|provento|desconto|valor|liquid|bruto|rubrica|custo)'),
    ('NASCIMENTO',    r'\b(nascimento|data nasc|dt nasc)'),
    ('TEXTO_LIVRE',   r'\b(observa|justificativ|comentari)|\bobs\b'),
]
RE_DURACAO = re.compile(r'^\s*([+-]?)\s*(\d{1,5}):([0-5]\d)(?::([0-5]\d))?\s*$')  # 12:30, -04:15, 120:00:00
RE_CPF = re.compile(r'^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$')
RE_EMAIL = re.compile(r'^[^@\s]+@[^@\s]+\.[^@\s]+$')
RE_TEL = re.compile(r'^\(?\d{2}\)?\s?9?\d{4}-?\d{4}$')


def normalizar(txt):
    # separa camelCase: DataNascimentoFormatada -> Data Nascimento Formatada; CPFFormatado -> CPF Formatado
    t = re.sub(r'(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])', ' ', str(txt))
    t = unicodedata.normalize('NFKD', t).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', t).strip()


def classificar(nome_coluna):
    n = normalizar(nome_coluna)
    for rotulo, padrao in PADROES:
        if re.search(padrao, n):
            return rotulo
    return ''


# ---------------------------------------------------------------- leitura XLSX
def _col_idx(ref):
    letras = re.match(r'[A-Z]+', ref).group()
    n = 0
    for ch in letras:
        n = n * 26 + ord(ch) - 64
    return n - 1


def _estilos_data(z):
    try:
        root = ET.fromstring(z.read('xl/styles.xml'))
    except KeyError:
        return set()
    fmt_data = set(range(14, 23)) | {45, 46, 47}
    for nf in root.findall('m:numFmts/m:numFmt', NS):
        code = nf.get('formatCode', '').lower()
        code = re.sub(r'"[^"]*"|\[[^\]]*\]', '', code)
        if re.search(r'[dmy]', code) and not re.search(r'[#0]', code):
            fmt_data.add(int(nf.get('numFmtId')))
    datas = set()
    for i, xf in enumerate(root.findall('m:cellXfs/m:xf', NS)):
        if int(xf.get('numFmtId', 0)) in fmt_data:
            datas.add(i)
    return datas


# Excel "Strict Open XML" usa outros namespaces; traduz para os do formato comum antes de ler
_STRICT = [(b'http://purl.oclc.org/ooxml/spreadsheetml/main', b'http://schemas.openxmlformats.org/spreadsheetml/2006/main'),
           (b'http://purl.oclc.org/ooxml/officeDocument/relationships', b'http://schemas.openxmlformats.org/officeDocument/2006/relationships')]


class _ZipNormalizado:
    def __init__(self, z): self.z = z
    def namelist(self): return self.z.namelist()
    def read(self, nome):
        dados = self.z.read(nome)
        for a, b in _STRICT:
            dados = dados.replace(a, b)
        return dados


def ler_xlsx(caminho):
    with zipfile.ZipFile(caminho) as zbruto:
        z = _ZipNormalizado(zbruto)
        compart = []
        if 'xl/sharedStrings.xml' in z.namelist():
            for si in ET.fromstring(z.read('xl/sharedStrings.xml')).findall('m:si', NS):
                compart.append(''.join(t.text or '' for t in si.iter('{%s}t' % NS['m'])))
        estilos_data = _estilos_data(z)
        wb = ET.fromstring(z.read('xl/workbook.xml'))
        rels = {r.get('Id'): r.get('Target') for r in
                ET.fromstring(z.read('xl/_rels/workbook.xml.rels')).findall('pr:Relationship', NS)}
        abas = []
        for sh in wb.findall('m:sheets/m:sheet', NS):
            alvo = rels[sh.get('{%s}id' % NS['r'])].lstrip('/')
            alvo = alvo if alvo.startswith('xl/') else 'xl/' + alvo
            linhas = []
            for row in ET.fromstring(z.read(alvo)).iter('{%s}row' % NS['m']):
                linha = {}
                for c in row.findall('m:c', NS):
                    t, v = c.get('t'), c.find('m:v', NS)
                    if t == 'inlineStr':
                        val = ''.join(x.text or '' for x in c.iter('{%s}t' % NS['m']))
                    elif v is None:
                        continue
                    elif t == 's':
                        val = compart[int(v.text)]
                    elif t in ('str', 'e'):
                        val = v.text or ''
                    elif t == 'b':
                        val = v.text == '1'
                    elif t == 'd':  # data ISO (comum no formato Strict)
                        try:
                            val = dt.datetime.fromisoformat(v.text.replace('Z', ''))
                        except ValueError:
                            val = v.text
                    else:
                        num = float(v.text)
                        if int(c.get('s', 0)) in estilos_data:
                            val = dt.datetime(1899, 12, 30) + dt.timedelta(days=num)
                        else:
                            val = int(num) if num.is_integer() else num
                    linha[_col_idx(c.get('r'))] = val
                if linha:
                    larg = max(linha) + 1
                    linhas.append([linha.get(i, '') for i in range(larg)])
                else:
                    linhas.append([])
            abas.append((sh.get('name'), linhas))
        return abas


def ler_xml2003(caminho):
    """'Planilha XML 2003' (SpreadsheetML), comum em .xls exportados por sistemas. Mesma lógica do leitor do servidor."""
    import html
    t = open(caminho, 'rb').read().decode('utf-8', 'replace')
    abas = []
    for ws in re.finditer(r'<(?:\w+:)?Worksheet\b([^>]*)>([\s\S]*?)</(?:\w+:)?Worksheet>', t):
        nome = (re.search(r'Name="([^"]*)"', ws.group(1)) or [None, 'Planilha'])[1]
        linhas = []
        for row in re.finditer(r'<(?:\w+:)?Row\b([^>]*?)(?:/>|>([\s\S]*?)</(?:\w+:)?Row>)', ws.group(2)):
            ri = re.search(r'Index="(\d+)"', row.group(1))
            if ri:
                while len(linhas) < int(ri.group(1)) - 1: linhas.append([])
            linha = []
            for cell in re.finditer(r'<(?:\w+:)?Cell\b([^>]*?)(?:/>|>([\s\S]*?)</(?:\w+:)?Cell>)', row.group(2) or ''):
                ci = re.search(r'Index="(\d+)"', cell.group(1))
                if ci:
                    while len(linha) < int(ci.group(1)) - 1: linha.append('')
                d = re.search(r'<(?:\w+:)?Data\b([^>]*)>([\s\S]*?)</(?:\w+:)?Data>', cell.group(2) or '')
                val = html.unescape(re.sub(r'<[^>]+>', '', d.group(2))).strip() if d else ''
                if d and 'Number' in d.group(1):
                    try: val = float(val); val = int(val) if val.is_integer() else val
                    except ValueError: pass
                linha.append(val)
                m = re.search(r'MergeAcross="(\d+)"', cell.group(1))
                if m: linha.extend([''] * int(m.group(1)))
            linhas.append(linha)
        abas.append((nome, linhas))
    return abas


def ler_csv(caminho):
    bruto = open(caminho, 'rb').read()
    for enc in ('utf-8-sig', 'latin-1'):
        try:
            texto = bruto.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    amostra = texto[:5000]
    delim = ';' if amostra.count(';') >= amostra.count(',') else ','
    return [('CSV', [r for r in csv.reader(io.StringIO(texto), delimiter=delim)])]


# ------------------------------------------------------------------- perfil
def tipo_valor(v):
    if isinstance(v, bool):
        return 'bool'
    if isinstance(v, (dt.datetime, dt.date)):
        return 'data'
    if isinstance(v, (int, float)):
        return 'numero'
    s = str(v).strip()
    if re.fullmatch(r'-?\d+([.,]\d+)?', s):
        return 'numero_texto'
    if re.fullmatch(r'\d{1,2}/\d{1,2}/\d{2,4}', s):
        return 'data_texto'
    return 'texto'


def detectar_cabecalho(linhas):
    melhor, idx = -1, 0
    for i, l in enumerate(linhas[:5]):
        textos = sum(1 for v in l if isinstance(v, str) and v.strip() and tipo_valor(v) == 'texto')
        if textos > melhor:
            melhor, idx = textos, i
    return idx


def _como_data(v):
    if isinstance(v, str):
        m = re.fullmatch(r'\s*(\d{1,2})/(\d{1,2})/(\d{4})(?:\s.*)?', v)
        if m:
            try:
                return dt.datetime(int(m.group(3)), int(m.group(2)), int(m.group(1)))
            except ValueError:
                return v
    return v


def anos_resumo(datas, ultimos=12):
    cont = Counter(d.year for d in datas)
    anos = sorted(cont)[-ultimos:]
    return ' '.join(f'{a}:{cont[a]}' for a in anos if cont[a] >= MIN_GRUPO)


def duracao_horas(v):
    m = RE_DURACAO.match(str(v))
    if not m:
        return None
    h = int(m.group(2)) + int(m.group(3)) / 60 + (int(m.group(4) or 0) / 3600)
    return -h if m.group(1) == '-' else h


def resumo_duracao(horas):
    faixas = [(-1e9, -24, '≤ -24h'), (-24, -8, '-24h a -8h'), (-8, -4, '-8h a -4h'), (-4, 0, '-4h a 0'), (0, 0, '0'),
              (0, 4, '0 a 4h'), (4, 8, '4h a 8h'), (8, 12, '8h a 12h'), (12, 24, '12h a 24h'), (24, 1e9, '≥ 24h')]
    cont = Counter()
    for h in horas:
        if h == 0:
            cont['0'] += 1
            continue
        for a, b, rot in faixas:
            if rot != '0' and a < h <= b if h > 0 else a <= h < b:
                cont[rot] += 1
                break
    partes = [f'{rot} ({cont[rot] if cont[rot] >= MIN_GRUPO else "<3"})' for _, _, rot in faixas if cont[rot]]
    neg = sum(1 for h in horas if h < 0)
    return f'DURAÇÃO h:mm · {neg} negativos / {len(horas) - neg} não negativos · mediana {fmt_num(round(mediana(horas), 1))}h · faixas: ' + '; '.join(partes)


def mediana(xs):
    xs = sorted(xs)
    n = len(xs)
    return xs[n // 2] if n % 2 else (xs[n // 2 - 1] + xs[n // 2]) / 2


def fmt_num(x):
    return f'{x:,.2f}'.replace(',', 'X').replace('.', ',').replace('X', '.') if isinstance(x, float) else f'{x:,}'.replace(',', '.')


def perfilar_aba(nome, linhas, cab_forcado=None, vazia=None, preenchida=None, categorias=None):
    linhas = [l for l in linhas]
    if not any(linhas):
        print(f'\n## Aba "{nome}": vazia')
        return
    ic = (cab_forcado - 1) if cab_forcado else detectar_cabecalho(linhas)
    cab = [str(c).strip() for c in linhas[ic]]
    dados = [l for l in linhas[ic + 1:] if any(str(v).strip() for v in l)]
    def _cel(l, n):
        return str(l[n - 1]).strip() if n - 1 < len(l) else ''
    if vazia:
        dados = [l for l in dados if _cel(l, vazia) == '']
    if preenchida:
        dados = [l for l in dados if _cel(l, preenchida) != '']
    larg = max([len(cab)] + [len(l) for l in dados]) if dados else len(cab)
    cab += [''] * (larg - len(cab))

    if categorias:
        col = cab[categorias - 1] if categorias - 1 < len(cab) else ''
        classe = classificar(col)
        if classe:
            print(f'Coluna {categorias} ({col}) é {classe}: listagem bloqueada.')
            return
        cont = Counter(str(l[categorias - 1]).strip() for l in dados if categorias - 1 < len(l) and str(l[categorias - 1]).strip())
        if len(cont) > len(dados) * 0.5:
            print(f'Coluna {categorias} ({col}) parece identificador (muitos valores únicos): listagem bloqueada.')
            return
        print(f'\n## Catálogo da coluna {categorias} ({col}) — {len(cont)} valores')
        for k, n in sorted(cont.items(), key=lambda x: (-x[1], x[0])):
            print(f'{n if n >= MIN_GRUPO else "<3":>5}  {k}')
        return
    print(f'\n## Aba "{nome}"')
    filtro = (f' · filtro: coluna {vazia} vazia' if vazia else '') + (f' · filtro: coluna {preenchida} preenchida' if preenchida else '')
    print(f'- Cabeçalho na linha {ic + 1} · {len(dados)} linhas de dados · {larg} colunas{filtro}')
    if ic > 0:
        print(f'- Linhas acima do cabeçalho: {ic} (título/mesclagem — a ingestão deve pulá-las)')
    dup = [c for c, n in Counter(c for c in cab if c).items() if n > 1]
    if dup:
        print(f'- ⚠ Cabeçalhos repetidos: {", ".join(dup)}')
    print()
    print('| # | Coluna | Classe | Tipo | Vazios | Distintos | Resumo (agregado) |')
    print('|---|---|---|---|---|---|---|')

    for j in range(larg):
        col = cab[j] or f'(sem nome {j + 1})'
        vals = [_como_data(l[j]) if j < len(l) else '' for l in dados]
        cheios = [v for v in vals if str(v).strip() != '']
        vazios = len(vals) - len(cheios)
        tipos = Counter(tipo_valor(v) for v in cheios)
        tipo = '/'.join(t for t, _ in tipos.most_common(2)) if tipos else '—'
        distintos = len(set(str(v).strip().upper() for v in cheios))
        classe = classificar(col)

        # Detecção pelo conteúdo, mesmo que o cabeçalho não denuncie
        txts = [str(v).strip() for v in cheios[:500]]
        if not classe and txts:
            if sum(bool(RE_CPF.match(t)) for t in txts) > len(txts) * .5: classe = 'IDENTIFICADOR'
            elif sum(bool(RE_EMAIL.match(t)) for t in txts) > len(txts) * .5: classe = 'IDENTIFICADOR'
            elif sum(bool(RE_TEL.match(t)) for t in txts) > len(txts) * .5: classe = 'IDENTIFICADOR'
        duracoes = [duracao_horas(v) for v in cheios]
        e_duracao = cheios and sum(d is not None for d in duracoes) >= len(cheios) * .8
        if not classe and not e_duracao and tipos.get('texto', 0) and distintos > MAX_CATEGORIAS and distintos > len(cheios) * .5:
            classe = 'TEXTO_LIVRE/ID'

        resumo = ''
        nums = [v for v in cheios if isinstance(v, (int, float)) and not isinstance(v, bool)]
        datas = [v for v in cheios if isinstance(v, (dt.datetime, dt.date))]
        if classe in ('IDENTIFICADOR', 'TEXTO_LIVRE', 'TEXTO_LIVRE/ID', 'ENDERECO'):
            resumo = 'oculto (pessoal/livre)'
        elif e_duracao:
            tipo = 'duração'
            resumo = resumo_duracao([d for d in duracoes if d is not None]) + (f' · {sum(d is None for d in duracoes)} fora do formato' if any(d is None for d in duracoes) else '')
        elif classe == 'SAUDE':
            resumo = f'oculto (saúde) · {distintos} categorias'
        elif classe == 'NASCIMENTO' and datas:
            hoje = dt.datetime.now()
            idades = [(hoje - d).days // 365 for d in datas]
            faixas = Counter(('<25' if i < 25 else '25-34' if i < 35 else '35-44' if i < 45 else '45-54' if i < 55 else '55-64' if i < 65 else '65+') for i in idades)
            resumo = 'idade: ' + '; '.join(f'{k} ({faixas[k]})' for k in ['<25', '25-34', '35-44', '45-54', '55-64', '65+'] if faixas[k] >= MIN_GRUPO)
        elif classe == 'FINANCEIRO' and nums:
            resumo = f'mediana {fmt_num(mediana(nums))} · n={len(nums)}'
        elif datas:
            resumo = f'{min(datas):%m/%Y} a {max(datas):%m/%Y} · por ano: {anos_resumo(datas)}'
        elif nums and len(nums) >= len(cheios) * .8:
            resumo = f'mín {fmt_num(min(nums))} · mediana {fmt_num(mediana(nums))} · máx {fmt_num(max(nums))}'
        elif cheios and (distintos <= MAX_CATEGORIAS or distintos <= len(cheios) * MAX_CAT_FRACAO):
            cont = Counter(str(v).strip() for v in cheios)
            vis = [(k, n) for k, n in cont.most_common() if n >= MIN_GRUPO][:TOP_CATEGORIAS]
            outros = len(cont) - len(vis)
            partes = [f'{k[:40]} ({n})' for k, n in vis]
            if outros:
                partes.append(f'+{outros} outras categorias (menores ou com menos de {MIN_GRUPO})')
            resumo = '; '.join(partes)
        elif cheios:
            resumo = f'{distintos} valores distintos (alta cardinalidade, não exibidos)'
        resumo = resumo.replace('|', '/')
        print(f'| {j + 1} | {col[:45]} | {classe or "—"} | {tipo} | {vazios} | {distintos} | {resumo} |')


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        sys.exit(1)
    caminho = args[0]
    cab = int(args[args.index('--cabecalho') + 1]) if '--cabecalho' in args else None
    so_aba = args[args.index('--aba') + 1] if '--aba' in args else None
    vazia = int(args[args.index('--vazia') + 1]) if '--vazia' in args else None
    preenchida = int(args[args.index('--preenchida') + 1]) if '--preenchida' in args else None
    categorias = int(args[args.index('--categorias') + 1]) if '--categorias' in args else None
    low = caminho.lower()
    if low.endswith('.xlsx') or low.endswith('.xlsm'):
        abas = ler_xlsx(caminho)
    elif low.endswith('.xls') and open(caminho, 'rb').read(64).lstrip(b'\xef\xbb\xbf \r\n\t')[:1] == b'<':
        abas = ler_xml2003(caminho)
    elif low.endswith('.csv') or low.endswith('.txt'):
        abas = ler_csv(caminho)
    else:
        sys.exit('Formato não suportado. Salve como .xlsx ou .csv.')
    print(f'# Perfil de "{caminho.split("/")[-1]}"')
    print(f'Abas: {", ".join(n for n, _ in abas)}')
    for nome, linhas in abas:
        if so_aba and nome != so_aba:
            continue
        perfilar_aba(nome, linhas, cab, vazia, preenchida, categorias)
    print('\n_Valores com menos de %d ocorrências e colunas pessoais/saúde/texto livre não são exibidos._' % MIN_GRUPO)


if __name__ == '__main__':
    main()
