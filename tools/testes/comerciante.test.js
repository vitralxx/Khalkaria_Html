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

const RAR = [{ nome: 'Lixo', nivel: null }, { nome: 'Ordinário', nivel: 1 }, { nome: 'Incomum', nivel: 2 },
  { nome: 'Exótico', nivel: 3 }, { nome: 'Luxária', nivel: 4 }];

test('nível dos jogadores: raridades liberadas pela tabela; sem nível = sem limite', () => {
  assert.deepEqual(K.raridadesAte(RAR, 2), ['Lixo', 'Ordinário', 'Incomum']);
  assert.deepEqual(K.raridadesAte(RAR, '5'), RAR.map((r) => r.nome));
  assert.equal(K.raridadesAte(RAR, 0), null);
  assert.equal(K.raridadesAte(RAR, ''), null);
});

test('filtro: só a região do comerciante e as raridades liberadas', () => {
  const cats = ['Arma', 'Armadura', 'Consumível', 'Material', 'Bugiganga', 'Item Mágico', 'Escudo', 'Munição'];
  const reg = K.elegiveis(ITENS, cats, { regiao: 'Costas Rochosas' });
  assert.ok(reg.length > 0);
  reg.forEach((it) => assert.equal(it.regiao, 'Costas Rochosas'));
  const est = K.estoque(ITENS, cats, 6, seq(0.1, 0.5, 0.9), { regiao: 'costas rochosas', raridades: K.raridadesAte(RAR, 2) });
  assert.ok(est.length > 0);
  est.forEach((l) => { const it = ITENS.find((x) => x.id === l.id); assert.equal(it.regiao, 'Costas Rochosas'); });
  // Região de Luxária com jogadores de nível 1: nada passa (a tela avisa).
  assert.deepEqual(K.estoque(ITENS, cats, 6, Math.random, { regiao: 'Ermo das Cinzas', raridades: K.raridadesAte(RAR, 1) }), []);
  // Sem filtro, nada muda.
  assert.equal(K.elegiveis(ITENS, ['Arma']).length, K.elegiveis(ITENS, ['Arma'], {}).length);
});

test('busca: sem acento, quem começa com o texto vem primeiro', () => {
  const r = K.buscar(ITENS, 'po', 50);
  assert.ok(r.length > 0);
  const i = r.findIndex((it) => !/^po/i.test(it.nome.normalize('NFD').replace(/[̀-ͯ]/g, '')));
  if (i >= 0) r.slice(i).forEach((it) => assert.ok(!/^po/i.test(it.nome.normalize('NFD').replace(/[̀-ͯ]/g, ''))));
  assert.deepEqual(K.buscar(ITENS, '   '), []);
  const alvo = ITENS.find((x) => /[áéíóúãõç]/i.test(x.nome));
  assert.ok(K.buscar(ITENS, alvo.nome.normalize('NFD').replace(/[̀-ͯ]/g, ''), 200).some((x) => x.id === alvo.id));
});

test('link: itens personalizados vão inteiros; o resto segue por id', () => {
  const bazar = K.estoque(ITENS, ['Arma'], 2, Math.random);
  const pers = [{ personalizado: true, id: 'p:1', nome: 'Lâmina de Âmbar', raridade: 'Exótico', preco: 250,
                  descricao: 'Forjada no Ermo.', efeitos: '+1 dado contra Corrompidos' },
                { personalizado: true, id: 'p:2', nome: '   ', preco: 9 }];   // sem nome: não vai
  const d = K.decodificar(K.link('https://x/bazar.html', { nome: 'Velha Ysa', tipo: 'Personalizado', nivel: 1, itens: [...bazar, ...pers] }).split('loja=')[1]);
  assert.deepEqual(d.ordem, bazar.map((x) => x.id));
  assert.deepEqual(d.personalizados, [{ id: 'p0', nome: 'Lâmina de Âmbar', raridade: 'Exótico', preco: 250,
                                        descricao: 'Forjada no Ermo.', efeitos: '+1 dado contra Corrompidos' }]);
  const so = K.decodificar(K.codificar({ nome: 'Só dela', itens: [pers[0]] }));
  assert.equal(so.ordem.length, 0); assert.equal(so.personalizados.length, 1);
  const velho = K.decodificar(K.codificar({ nome: 'Antigo', itens: bazar }));   // link de antes: sem p
  assert.deepEqual(velho.personalizados, []);
});
