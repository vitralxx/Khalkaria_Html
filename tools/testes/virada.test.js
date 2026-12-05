'use strict';
// A VIRADA (F4.7, Pedro 2026-12-04): a ficha nova (v3) é a dos jogadores.
// - KhEnsaio.virada(ls): o mesmo armazém nas chaves reais do localStorage (sem o prefixo do ensaio), ligado
//   sem prévia; a primeira ficha nasce da v2.1 (só lida, nunca apagada) ou em branco; "sair" não apaga nada.
// - A ponte: o js/ficha.js inteiro num vm, com localStorage, faz do window.KF (versao '3') a ponte do Bazar
//   para a ficha ativa v3; nada vai à chave da v2.1; a mudança feita pela ficha nova chega ao Bazar.
// O modo de antes (Ensaio + prévia + v2.1) segue testado com KH_VIRADA = false nos outros arquivos.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const A = require('./estado-apoio.js');
const DOM = require('./dom-mini.js');
const KhEnsaio = require('../../js/ficha/kh-ensaio.js');

const SRC = fs.readFileSync(path.join(A.RAIZ, 'js', 'ficha.js'), 'utf8');
const V2 = JSON.stringify({ schemaVersion: '2.0', rev: 3, meta: { nome: 'Antiga', jogador: 'P', nivel: 1, xp: 0 },
  atributos: { for: 12, des: 10, con: 10, int: 10, sab: 10 }, inventario: { sins: 7, bugigangas: [], equipamentos: [] } });
const copia = (x) => JSON.parse(JSON.stringify(x));

test('KhEnsaio na virada: chaves reais, ligado sem prévia; a 1ª ficha nasce da v2.1, que fica; sair não apaga', () => {
  const ls = A.armazenamento({ khalkaria_ficha: V2 }), ss = A.armazenamento({});
  assert.equal(KhEnsaio.real(), false, 'no node, desligada até alguém ligar');
  KhEnsaio.virada(ls);
  try {
    assert.equal(KhEnsaio.real(), true);
    assert.equal(KhEnsaio.ligado({ location: { search: '' } }), true, 'sem ?ficha=v3 e sem a chave da prévia');
    const r = KhEnsaio.entrar(ss, ls, {});
    assert.equal(r.ok, true); assert.equal(r.criada, 'migrada');
    const arm = KhEnsaio.armazem(ss);
    assert.equal(arm.listar().length, 1);
    assert.equal(arm.ler(r.id).meta.nome, 'Antiga');
    assert.equal(arm.ler(r.id).inventario.sins, 7);
    const chaves = [...ls.m.keys()];
    assert.ok(chaves.includes('khalkaria_fichas_v3') && chaves.includes('khalkaria_ficha_v3:' + r.id), 'as chaves reais');
    assert.ok(!chaves.some((k) => k.startsWith(KhEnsaio.PREFIXO)), 'nada com o prefixo do ensaio');
    assert.equal(ls.getItem('khalkaria_ficha'), V2, 'a v2.1 fica como estava');
    assert.equal(ss.getItem('khalkaria_ficha_ativa'), r.id, 'a ativa da aba no sessionStorage');
    assert.equal(KhEnsaio.entrar(ss, ls, {}).criada, null, 'entrar de novo não cria outra');
    assert.deepEqual(KhEnsaio.sair(ss).apagadas, []);
    assert.equal(arm.listar().length, 1, 'sair não apaga');
    assert.ok(KhEnsaio.uso(ss).bytes > 0);
    assert.equal(KhEnsaio.exportarEnsaio(ss).dados.fichas.length, 1);
  } finally { KhEnsaio.virada(null); }
});

test('KhEnsaio na virada, sem v2.1: a primeira ficha nasce em branco', () => {
  const ls = A.armazenamento({}), ss = A.armazenamento({});
  KhEnsaio.virada(ls);
  try {
    const r = KhEnsaio.entrar(ss, ls, {});
    assert.equal(r.ok, true); assert.equal(r.criada, 'branco');
    assert.equal(KhEnsaio.armazem(ss).listar().length, 1);
  } finally { KhEnsaio.virada(null); }
});

// o js/ficha.js inteiro, no Bazar, com a virada ligada (sem KH_VIRADA)
function janela(inicial) {
  const doc = DOM.documento({ body: { 'data-bazar': '' } });
  const ls = A.armazenamento(inicial || {}), ss = A.armazenamento({});
  const kf = [];
  class CustomEvent { constructor(t, o) { Object.assign(this, DOM.evento(t, { detail: o && o.detail })); } }
  const sb = {
    document: doc, URL, console, CustomEvent, localStorage: ls, sessionStorage: ss,
    location: { search: '', pathname: '/pages/bazar.html', hash: '', href: 'http://site.test/pages/bazar.html' },
    setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: (f) => f(),
    MutationObserver: class { observe() {} disconnect() {} },
    fetch: () => Promise.resolve({ ok: false, status: 404 }),
    addEventListener() {}, removeEventListener() {}
  };
  sb.window = sb;
  vm.createContext(sb);
  vm.runInContext(SRC, sb, { filename: 'ficha.js' });
  doc.addEventListener('kf:mudou', (e) => kf.push(e.detail));
  const arm = () => sb.KhEnsaio.armazem(ss);
  const ativa = () => arm().ler(arm().ativa());
  return { sb, doc, ls, ss, kf, arm, ativa };
}
const CORDA = { id: 'item-corda-5m', nome: 'Corda (5m)', categoria: 'Bugiganga', raridade: 'Ordinário' };

test('a ponte: KF versao 3; o 1º item cria a ficha v3 e vai para ela; nada na chave da v2.1', () => {
  const j = janela();
  assert.equal(j.sb.KhEnsaio.real(), true);
  assert.equal(j.sb.KF.versao, '3');
  assert.deepEqual(copia(j.sb.KF.inventario()), { sins: 0, bugigangas: [], equipamentos: [] });
  const uid = j.sb.KF.adicionar(CORDA);
  assert.ok(uid);
  assert.equal(j.arm().listar().length, 1, 'a primeira ficha nasceu');
  assert.deepEqual(copia(j.ativa().inventario.bugigangas.map((e) => [e.id, e.qtd])), [['item-corda-5m', 1]]);
  assert.equal(j.ls.getItem('khalkaria_ficha'), null, 'a v2.1 não é escrita');
  assert.ok(j.kf.length > 0, 'o Bazar foi avisado (kf:mudou)');
});

test('a ponte: Sins, lote e desfazer gravam na ficha v3', () => {
  const j = janela();
  j.sb.KF.definirSins(50);
  assert.equal(j.ativa().inventario.sins, 50);
  j.sb.KF.lote(() => { j.sb.KF.adicionar(CORDA); j.sb.KF.definirSins(40); });
  assert.equal(j.ativa().inventario.sins, 40);
  assert.equal(j.ativa().inventario.bugigangas.length, 1);
  assert.equal(j.sb.KF.desfazer(), true, 'o lote é um passo só');
  assert.equal(j.ativa().inventario.sins, 50);
  assert.equal(j.ativa().inventario.bugigangas.length, 0);
});

test('a ponte: a mudança feita pela ficha nova (drawer, página, Levar) chega ao KF e ao Bazar', () => {
  const j = janela();
  j.sb.KF.definirSins(10);
  const f = j.ativa();
  f.inventario.sins = 99;
  assert.equal(j.arm().gravar(f).ok, true);
  const antes = j.kf.length;
  j.sb.KhEnsaio.emitir(j.sb, ['ficha']);
  assert.equal(j.sb.KF.inventario().sins, 99);
  assert.ok(j.kf.length > antes, 'kf:mudou para o Bazar redesenhar');
  // e a próxima mutação do KF parte do estado novo (não desfaz o que a ficha nova fez)
  j.sb.KF.adicionar(CORDA);
  assert.equal(j.ativa().inventario.sins, 99);
  assert.equal(j.ativa().inventario.bugigangas.length, 1);
});

test('a ponte: outra ficha ativa (seletor) troca a vista e zera o desfazer', () => {
  const j = janela();
  j.sb.KF.definirSins(5);
  const r = j.arm().criar({ nome: 'Segunda' });
  assert.equal(r.ok, true);
  j.sb.KhEnsaio.emitir(j.sb, ['indice', 'ficha']);
  assert.equal(j.sb.KF.nome(), 'Segunda');
  assert.equal(j.sb.KF.inventario().sins, 0);
  assert.equal(j.sb.KF.desfazer(), false, 'o desfazer era da outra ficha');
});
