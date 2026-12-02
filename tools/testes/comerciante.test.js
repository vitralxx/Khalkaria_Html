'use strict';
// js/kh-comerciante.js (o comerciante comum ao Bazar e ao Bestiário) sobre o data/bazar.json de verdade:
// só itens com Comerciante = 1 (D174), sorteio revezando as categorias, preço pela fórmula do item, link de ida e volta.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const K = require(path.join(__dirname, '..', '..', 'js', 'kh-comerciante.js'));
const ITENS = require(path.join(__dirname, '..', '..', 'data', 'bazar.json'));
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('bazar.json traz a coluna Comerciante do v27 (625 com 1, 102 com 0)', () => {
  assert.equal(ITENS.filter((x) => x.comerciante === true).length, 625);
  assert.equal(ITENS.filter((x) => x.comerciante === false).length, 102);
  assert.ok(!K.elegiveis(ITENS, ['Lixo']).length, 'Lixo nunca está à venda');
});

test('sorteio: só elegíveis, sem repetir, revezando as categorias do tipo', () => {
  const cats = ['Arma', 'Armadura', 'Escudo'];
  const lista = K.sortear(ITENS, cats, 9, Math.random);
  assert.equal(lista.length, 9);
  assert.equal(new Set(lista.map((x) => x.id)).size, 9);
  lista.forEach((x) => { assert.equal(x.comerciante, true); assert.ok(x.cats.some((c) => cats.includes(c)), x.id); });
  const porCat = {}; lista.forEach((x) => { const c = cats.find((k) => x.cats.includes(k)); porCat[c] = (porCat[c] || 0) + 1; });
  assert.deepEqual(porCat, { Arma: 3, Armadura: 3, Escudo: 3 });
  assert.equal(K.sortear(ITENS, ['Escudo'], 50).length, K.elegiveis(ITENS, ['Escudo']).length, 'acaba quando a categoria acaba');
});

test('preço: rola a fórmula do item (NdF+K)', () => {
  assert.deepEqual(K.rolarPreco('2d10+10', seq(0, 0.999)), { total: 1 + 10 + 10, dados: [1, 10], formula: '2d10+10' });
  const it = ITENS.find((x) => x.comerciante && x.raridade === 'Ordinário');
  const l = K.linha(it, () => 0);
  assert.equal(l.formula, it.valor);
  assert.ok(l.preco > 0);
});

test('link: ida e volta com acento; código inválido não quebra', () => {
  const loja = { nome: 'Brann, o Ferreiro da Árvore', tipo: 'Ferreiro', nivel: 2,
    itens: K.estoque(ITENS, ['Arma'], 3, Math.random) };
  const url = K.link('https://exemplo/pages/bazar.html?x=1', loja);
  assert.match(url, /^https:\/\/exemplo\/pages\/bazar\.html\?loja=[A-Za-z0-9_-]+$/);
  const d = K.decodificar(url.split('loja=')[1]);
  assert.equal(d.nome, loja.nome); assert.equal(d.tipo, 'Ferreiro'); assert.equal(d.nivel, 2);
  assert.deepEqual(d.ordem, loja.itens.map((x) => x.id));
  loja.itens.forEach((x) => assert.equal(d.precos[x.id], x.preco));
  assert.equal(K.decodificar('não-é-base64!'), null);
});
