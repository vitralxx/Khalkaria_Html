#!/usr/bin/env python3
# -*- coding: utf-8 -*-
# Gerador reverso de Condições (Rota 1): data/condicoes.json -> pages/condicoes.html
# Fonte da verdade = data/condicoes.json. NÃO editar pages/condicoes.html à mão.
# Template: templates/condicoes.template.html (placeholders {{CAT_<id>}} por categoria
# e {{IDX_<id>}} no índice "Navegação Rápida", gerado dos mesmos cards: condição
# nova no JSON aparece no índice sem edição à mão) e {{REGRA_<chave>}} para o texto
# de `regras` no JSON (tools/regras_pagina.py).
# Uso: python gerar_condicoes.py [repo_root]
import html, json, re, sys, os
from kf_marca import atributos, controles
import regras_pagina

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = sys.argv[1] if len(sys.argv) > 1 else RAIZ
TPL = f'{REPO}/templates/condicoes.template.html'
JSON_SRC = f'{REPO}/data/condicoes.json'
OUT = f'{REPO}/pages/condicoes.html'

def gen_card(cd):
    return (f'<div class="condicao-card" id="{cd["id"]}"{atributos("condicao", cd["id"])}>'
            f'{controles(cd["nome"])}\n'
            f'                        <h4>{cd["nome"]}</h4>\n'
            f'                        {cd["corpo"]}\n'
            f'                    </div>')

def gen_idx(cat):
    # um link por card, na ordem do JSON; o rótulo é o nome do card sem tags
    return ('\n' + ' ' * 28).join(
        f'<a href="#{cd["id"]}">{re.sub(r"<[^>]+>", "", cd["nome"])}</a>'
        for cd in cat['cards'])

def gen_visao(vr):
    # a tabela "Visão rápida" do topo da página do Notion; o nome leva ao card
    e = lambda t: html.escape(t, quote=False)
    pad = ' ' * 28
    linhas = ''.join(f'\n{pad}<tr><td><a href="#{x["id"]}" class="keyword-link">{e(x["nome"])}</a></td>'
                     f'<td>{e(x["efeito"])}</td><td>{e(x["acaba"])}</td></tr>' for x in vr)
    return (f'<table class="sistema-table cond-visao">\n{pad[:-4]}<thead><tr><th>Condição</th><th>Efeito</th>'
            f'<th>Como acaba</th></tr></thead>\n{pad[:-4]}<tbody>{linhas}\n{pad[:-4]}</tbody>\n{pad[:-8]}</table>')

def gen_cat(cat):
    return '\n                    \n                    '.join(gen_card(cd) for cd in cat['cards'])

def main():
    template = open(TPL, encoding='utf-8').read()
    data = json.load(open(JSON_SRC, encoding='utf-8'))
    page = regras_pagina.preenche(template, data['regras'], 'gerar_condicoes')
    if '{{VISAO_RAPIDA}}' not in page:
        raise SystemExit('placeholder {{VISAO_RAPIDA}} ausente no template')
    page = page.replace('{{VISAO_RAPIDA}}', gen_visao(data['visao_rapida']))
    total = 0
    for cat in data['categorias']:
        ph = f'{{{{CAT_{cat["id"]}}}}}'
        if ph not in page:
            raise SystemExit(f'placeholder {ph} ausente no template')
        page = page.replace(ph, gen_cat(cat))
        ph = f'{{{{IDX_{cat["id"]}}}}}'
        if ph not in page:
            raise SystemExit(f'placeholder {ph} ausente no template')
        page = page.replace(ph, gen_idx(cat))
        total += len(cat['cards'])
    open(OUT, 'w', encoding='utf-8').write(page)
    print(f'condicoes.html gerado: {total} condições -> {OUT}')

if __name__ == '__main__':
    main()
