#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Motor de diff de snapshots do Notion — economia de tokens na sincronização.

Buscar do Notion exige a ferramenta MCP `notion-fetch` (só o Claude chama). Este
script NÃO busca — ele COMPARA. Fluxo recorrente:

  1. Claude busca cada página e salva em  notion_cache/<slug>.new.md
  2. python sync_notion.py report     -> mostra só as páginas que MUDARAM + hunks
     (páginas iguais = custo ~0; páginas sem .base = seed automático do baseline)
  3. Claude aplica as mudanças em data/*.json e roda os geradores
  4. python sync_notion.py accept     -> promove todos os .new -> .base (novo baseline)

Comandos:
  status   quais slugs têm .base / .new
  seed     copia .new -> .base para quem ainda não tem baseline (sem diff)
  report   diff normalizado .base vs .new (só mudanças). Novos viram baseline.
  accept [slug]   promove .new -> .base (todos, ou um slug)
  cobertura [slug] Notion atual x página gerada: trechos do Notion que o site não
                  publica (resumo, omissão, divergência antiga). Rodar em TODO sync,
                  junto com o report: o report só compara Notion com Notion.
"""
import sys, os, re, json, difflib

TOOLS = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(TOOLS)
CACHE = os.path.join(ROOT, 'notion_cache')
PAGES = {k: v for k, v in json.load(open(os.path.join(CACHE, 'pages.json'), encoding='utf-8')).items()
         if not k.startswith('_')}

def path(slug, kind):
    """Caminho do snapshot. Layout canônico = subpasta (notion_cache/classes/monge.new.md).
    Aceita o layout antigo achatado (classes__monge.new.md) se já existir em disco,
    para não invalidar baselines gravados antes da padronização."""
    sub = os.path.join(CACHE, *slug.split('/')) + f'.{kind}.md'
    flat = os.path.join(CACHE, slug.replace('/', '__') + f'.{kind}.md')
    if not os.path.exists(sub) and os.path.exists(flat):
        return flat
    os.makedirs(os.path.dirname(sub), exist_ok=True)
    return sub

def norm(t):
    """Normaliza p/ diff estável: tira o que muda a cada busca sem o conteúdo ter
    mudado — timestamp, URLs S3, o verbo da ferramenta MCP, metadados de ícone,
    variação tipográfica de aspas e o dialeto do corpo (markdown ou HTML, ver
    _dialeto). Preserva integralmente texto e valores."""
    try:
        t = json.loads(t)['text']          # snapshot = resposta crua do notion-fetch
    except (ValueError, TypeError, KeyError):
        t = t.replace('\\n', '\n').replace('\\t', ' ').replace('\\"', '"')
    t = re.sub(r'as of \d{4}-\d\d-\d\dT[0-9:.\-]+Z?', 'as of <ts>', t)
    t = re.sub(r'https://prod-files-secure\.s3[^\s")]+', '<img-s3>', t)
    # o preâmbulo já veio como 'view' e como 'fetch' conforme a versão do MCP
    t = re.sub(r'(Here is the result of )"\w+"', r'\1"<op>"', t)
    # <iconMetadata> passou a ser emitido em 2026; é metadado, não conteúdo
    t = re.sub(r'<iconMetadata>.*?</iconMetadata>\s*', '', t, flags=re.S)
    # aspas/apóstrofos curvos vs retos não são divergência (CLAUDE.md §6)
    t = t.translate(str.maketrans({'‘': "'", '’': "'", '“': '"', '”': '"'}))
    t = _dialeto(t)
    t = re.sub(r'[ \t]+', ' ', t)
    return '\n'.join(l.strip() for l in t.splitlines() if l.strip())

# ---------------------------------------------------------------------------
# Dialeto do corpo. Até 2026-09 o notion-fetch devolvia markdown indentado por
# tab (**x**, *x*, <span underline="true">, célula <td>x</td> numa linha só,
# <empty-block/>, citação com ">"); em 2026-10 passou a devolver HTML (<b>, <i>,
# <u>, <td> quebrado em linhas, <p />, <quote>, <ul><li>). As duas formas viram
# uma só: estrutura reescrita para a forma do markdown e a ênfase recalculada
# como conjunto de estilos por caractere, emitida numa ordem fixa — assim
# "<span underline>**x**</span>" e "<b><u>x</u></b>" saem idênticos.
# ---------------------------------------------------------------------------
_ORDEM_ESTILO = ('cor', 'u', 'b', 'i', 's', 'code')
_TAG_ESTILO = {'b': 'b', 'strong': 'b', 'i': 'i', 'em': 'i', 'u': 'u', 's': 's', 'code': 'code'}

def _dialeto(t):
    t = re.sub(r'\$`([^`\n]*)`\$', r'$\1$', t)                 # LaTeX inline: $`x`$ -> $x$
    t = re.sub(r'<empty-block\s*/>|<p\s*/>', '\n', t)            # bloco vazio
    t = re.sub(r'</?(?:quote|ul|ol|p)>', '\n', t)                 # contêineres sem texto próprio
    t = re.sub(r'(?m)^[ \t]*>[ \t]?', '', t)                      # citação markdown
    t = re.sub(r'<li>\s*', '- ', t)
    t = re.sub(r'\s*</li>', '', t)
    t = re.sub(r'<(td|th|page)((?:\s[^>]*)?)>\s*', r'<\1\2>', t)  # célula/subpágina quebrada em linhas
    t = re.sub(r'\s*</(td|th|page)>', r'</\1>', t)
    t = re.sub(r'<(?!/)(?!(?:span|b|strong|i|em|u|s|code)\b)([\w-]+)([^<>]*?)\s*/?>', _tag, t)
    return '\n'.join(_enfase(l) for l in t.split('\n'))

def _tag(m):
    """Tag estrutural canônica: atributos em ordem alfabética, sem '/>'."""
    attrs = sorted(re.findall(r'[\w-]+="[^"]*"', m.group(2)))
    return '<' + ' '.join([m.group(1)] + attrs) + '>'

def _enfase(linha):
    """Reemite a ênfase da linha em forma canônica. Espaço e tag estrutural são
    neutros (a ênfase só muda antes de caractere visível; o fechamento vem antes
    do espaço, a abertura depois). Estado zera a cada linha: um bloco do Notion
    é uma linha, e marcador desbalanceado não contamina o resto da página."""
    pilha, md = [], set()          # pilha: (tag, estilos) do HTML; md: ** e * abertos
    aberto, saida, neutro = [], [], ''
    for tok in re.findall(r'\\.|\*\*|\*|<[^<>]+>|\s+|[^\\*<\s]+|.', linha):
        m = re.match(r'<(/?)(span|b|strong|i|em|u|s|code)\b([^>]*)>$', tok)
        if m:
            fecha, nome, attrs = m.groups()
            if fecha:
                for k in range(len(pilha) - 1, -1, -1):
                    if pilha[k][0] == nome:
                        del pilha[k]
                        break
            elif nome == 'span':
                est = {'cor=' + c for c in re.findall(r'color="([^"]*)"', attrs)}
                if 'underline="true"' in attrs:
                    est.add('u')
                pilha.append(('span', est))
            else:
                pilha.append((nome, {_TAG_ESTILO[nome]}))
            continue
        if tok in ('**', '*'):
            md ^= {'b' if tok == '**' else 'i'}
            continue
        if tok.isspace() or tok.startswith('<'):
            neutro += tok
            continue
        if tok.startswith('\\'):
            tok = tok[1:]          # escape do markdown (\* \< \>): o HTML só escapa parte deles
        quer = set(md).union(*(e for _, e in pilha))
        quer = sorted(quer, key=lambda e: (_ORDEM_ESTILO.index(e.split('=')[0] if '=' not in e else 'cor'), e))
        comum = 0
        while comum < min(len(aberto), len(quer)) and aberto[comum] == quer[comum]:
            comum += 1
        saida += [_fecha(e) for e in reversed(aberto[comum:])] + [neutro] + [_abre(e) for e in quer[comum:]]
        aberto, neutro = quer, ''
        saida.append(tok)
    saida += [_fecha(e) for e in reversed(aberto)] + [neutro]
    return ''.join(saida)

def _abre(e):
    return f'<span color="{e[4:]}">' if e.startswith('cor=') else f'<{e}>'

def _fecha(e):
    return '</span>' if e.startswith('cor=') else f'</{e}>'

def read(slug, kind):
    p = path(slug, kind)
    return norm(open(p, encoding='utf-8').read()) if os.path.exists(p) else None

def cmd_status():
    for slug in PAGES:
        b = 'base' if os.path.exists(path(slug, 'base')) else '  —  '
        n = 'new'  if os.path.exists(path(slug, 'new'))  else ' — '
        print(f'  [{b}] [{n}]  {slug}')

def cmd_seed():
    for slug in PAGES:
        if os.path.exists(path(slug, 'new')) and not os.path.exists(path(slug, 'base')):
            open(path(slug, 'base'), 'w', encoding='utf-8').write(open(path(slug, 'new'), encoding='utf-8').read())
            print('seed baseline:', slug)

def cmd_report():
    mudou = 0
    for slug in PAGES:
        base, new = read(slug, 'base'), read(slug, 'new')
        if new is None:
            continue
        if base is None:
            open(path(slug, 'base'), 'w', encoding='utf-8').write(open(path(slug, 'new'), encoding='utf-8').read())
            print(f'\n=== {slug}: baseline criado (1ª vez, sem diff) ===')
            continue
        if base == new:
            continue
        mudou += 1
        diff = difflib.unified_diff(base.splitlines(), new.splitlines(),
                                    fromfile=f'{slug}.base', tofile=f'{slug}.new', lineterm='', n=1)
        hunks = [l for l in diff if l and l[0] in '+-@' and not l.startswith(('+++', '---'))]
        print(f'\n=== {slug}: MUDOU ({len([h for h in hunks if h[0] in "+-"])} linhas) ===')
        print('\n'.join(hunks))
    print(f'\n---\nPáginas com .new: {sum(os.path.exists(path(s,"new")) for s in PAGES)} | mudaram: {mudou}')

def cmd_accept(slug=None):
    alvos = [slug] if slug else list(PAGES)
    for s in alvos:
        if os.path.exists(path(s, 'new')):
            open(path(s, 'base'), 'w', encoding='utf-8').write(open(path(s, 'new'), encoding='utf-8').read())
            print('baseline atualizado:', s)

# ---------------------------------------------------------------------------
# cobertura: Notion atual x SITE (não snapshot x snapshot).
# O `report` só enxerga o que mudou no Notion entre duas buscas; texto que o site
# já tinha resumido, omitido ou deixado para trás passa calado. Aqui cada linha,
# célula e sentença do snapshot mais recente tem de aparecer na página gerada.
# ---------------------------------------------------------------------------
import html as _html

def pagina(slug):
    """slug do manifesto -> página gerada que publica aquele conteúdo."""
    topo, _, sub = slug.partition('/')
    if topo in ('origens',):
        return os.path.join(ROOT, 'pages', 'origens.html')
    if topo == 'criacao':
        return os.path.join(ROOT, 'pages', 'criacao.html')
    if sub:
        return os.path.join(ROOT, 'pages', topo, sub + '.html')
    return os.path.join(ROOT, 'pages', topo + '.html')

# Blocos do Notion que o site NÃO publica por decisão registrada.
FORA = {
    # D11/D33: efeito de carta rara só entra pelo script de revelação.
    # O "Resumo" diz FOR 14+ e o catálogo diz 16+ (CLAUDE.md §9): vale o catálogo.
    'limiar': [(r'^## ⭐ Cartas Raras', r'^## (?:<span underline="true">|<u>)O Abismo')],   # o fetch de 2026-12 manda <u>
}

def _nz(s, virgula=True):
    s = _html.unescape(s)
    s = s.translate(str.maketrans({'‘': "'", '’': "'", '“': '"', '”': '"', ' ': ' ', '−': '-'}))
    s = re.sub(r'<[^>]+>', ' ', s)
    s = s.replace('\\', '').replace('*', '').replace('`', '')
    s = re.sub(r'\s+', ' ', s).strip().lower()
    s = re.sub(r'\s*([()+×/=])\s*', r'\1', s)
    s = re.sub(r'(\d)\s+m\b', r'\1m', s)
    s = re.sub(r'\s+([.,;:)])', r'\1', s)
    return _vg(s) if virgula else s

def _vg(s):
    # Espaço depois da vírgula não é conteúdo: chip de stats
    # (<span>Médio</span><span class="sep">,</span><span>15 HP</span>) vira
    # "Médio , 15 HP" ao trocar tag por espaço, e o Notion escreve "Médio,15 HP".
    # Só vale DEPOIS do filtro de tamanho (cmd_cobertura): tirar o espaço antes
    # encurta a sentença e a joga abaixo do limiar de 25 sem conferir nada.
    return re.sub(r'\s*,\s*', ',', s)

_ABREV = r'(?<!mod\.)(?<!max\.)(?<!máx\.)(?<!ex\.)(?<!min\.)'

def fragmentos(slug):
    p = path(slug, 'new')
    if not os.path.exists(p):
        p = path(slug, 'base')
    t = open(p, encoding='utf-8').read()
    t = t.replace('\\n', '\n').replace('\\t', '\t').replace('\\"', '"')
    t = t.split('<content>', 1)[-1].split('</content>', 1)[0]
    for ini, fim in FORA.get(slug, []):
        t = re.sub(ini + r'.*?(?=' + fim + ')', '', t, flags=re.S | re.M)
    # tabela em barras (o notion-fetch de 2026-12 devolve "| a | b |"): uma célula por linha; o separador sai
    linhas = []
    for l in t.split('\n'):
        s = l.strip()
        if s.startswith('|') and s.endswith('|'):
            if re.fullmatch(r'\|(\s*:?-{3,}:?\s*\|)+', s):
                continue
            linhas += [c.strip() for c in re.split(r'(?<!\\)\|', s[1:-1])]
        else:
            linhas.append(l)
    t = '\n'.join(linhas)
    t = re.sub(r'<(td|/td|tr[^>]*|/tr|br|summary|/summary|details|/details|li|/li|p|/p)\s*/?>', '\n', t)
    # ênfase do dialeto HTML (2026-10) cai sem espaço: "<b>F</b>urtividade" é uma palavra
    t = re.sub(r'</?(?:b|i|u|s|strong|em|code|span)\b[^>]*>', '', t)
    t = re.sub(r'<[^>]+>', ' ', t)
    out = []
    for linha in t.split('\n'):
        linha = re.sub(r'^[#>\-\s]+', '', linha.strip())
        linha = re.sub(r'!?\[([^\]]*)\]\([^)]*\)', r'\1', linha)
        linha = re.sub(r'^`?Modulações aplicáveis:\s*', '', linha)   # o site dá rótulo próprio à lista
        if len(linha) < 25 or linha.startswith('$') or linha.endswith(':'):
            continue          # títulos, rótulos e fórmulas LaTeX (o site as reescreve em <code>)
        out.append(linha)
    return out

def cmd_cobertura(slug=None):
    alvos = [slug] if slug else [s for s in PAGES if os.path.exists(path(s, 'new')) or os.path.exists(path(s, 'base'))]
    total = 0
    for s in alvos:
        pg = pagina(s)
        if not os.path.exists(pg):
            print(f'\n=== {s}: página {os.path.relpath(pg, ROOT)} não existe ===')
            continue
        site = open(pg, encoding='utf-8').read()
        site = _nz(re.sub(r'<script.*?</script>|<style.*?</style>', ' ', site, flags=re.S))
        faltam = []
        for f in fragmentos(s):
            nf = _nz(f, virgula=False)
            if _vg(nf) in site:
                continue
            # limiar de 25 medido com o espaço da vírgula ainda no lugar (ver _vg)
            sents = [x for x in re.split(_ABREV + r'(?<=[.!?])\s+', nf) if len(x) >= 25]
            ruins = [x for x in sents if _vg(x) not in site]
            if ruins:
                faltam.append((f, ruins))
        total += len(faltam)
        if faltam:
            print(f'\n=== {s}: {len(faltam)} trecho(s) do Notion fora de {os.path.relpath(pg, ROOT)} ===')
            for f, ruins in faltam:
                print('  -', f[:220])
    print(f'\n---\nTrechos do Notion sem correspondência no site: {total}'
          '\n(abreviação de estilo também aparece aqui; divergência é mudança de número ou regra)')

if __name__ == '__main__':
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except AttributeError:
        pass
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'report'
    arg = sys.argv[2] if len(sys.argv) > 2 else None
    {'status': cmd_status, 'seed': cmd_seed, 'report': cmd_report,
     'accept': lambda: cmd_accept(arg),
     'cobertura': lambda: cmd_cobertura(arg)}.get(cmd, cmd_report)()
