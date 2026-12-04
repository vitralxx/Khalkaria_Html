'use strict';
// Ficha de jogador feita fora do site (contratos/ficha-jogador.md no khalkaria-contexto, 2026-12-04): o arquivo
// traz só ids, números e o snapshot dos itens; o import completa o resto e reconcilia com o catálogo.
const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('./estado-apoio.js');
const E = require('../../js/ficha/kh-estado.js');
const { validar } = require('./esquema-min.js');
const SCH = require('../../data/ficha.schema.json');
const BZ = require('../../data/bazar.json');

const IDX = E.indiceCatalogo(A.entradasCatalogo(), 'teste-minimo');
const SNAP = ['nome', 'categoria', 'raridade', 'arquetipo', 'arte', 'efeito', 'valor', 'inv'];
const item = (it, qtd) => Object.assign({ id: it.id, qtd }, ...SNAP.map((k) => (it[k] != null ? { [k]: it[k] } : {})));

function minima() {
  const arma = BZ.find((x) => /Arma/.test(x.categoria));
  return {
    schemaVersion: '3.0',
    meta: { nome: 'Teste Mínimo', jogador: 'Fulano', nivel: 2, xp: 150 },
    identidade: { raca: { id: 'raca-anao' }, classe: { id: 'classe-alquimista' }, origem: { id: 'origem-ferreiro' } },
    atributos: { base: { FOR: 15, DES: 12, CON: 17, INT: 16, SAB: 10 }, migradoTotal: true, nivelMigrado: 2 },
    pericias: { atacar: 1, medicina: 2, 'oficio-alquimia': 1 },
    periciasMigracao: { migradoTotal: true, nivelMigrado: 2 },
    recursos: { saude: { atual: 18 } },
    entradas: [{ tipo: 'magia', id: 'magia-fagulha' }, { tipo: 'carta', id: 'limiar-alma-resiliente', nome: 'Alma Resiliente' },
               { tipo: 'tecnica', id: 'nao-existe-mais', nome: 'Técnica do Notion' }],
    inventario: { sins: 120, equipamentos: [item(arma, 1)], bugigangas: [{ avulso: true, nome: 'Carta da mãe' }] },
    lore: { historia: 'Nasceu na forja.' }
  };
}

test('ficha mínima: importa, fica válida no schema e reconcilia com o catálogo', () => {
  const lido = E.lerImport(minima(), { catalogo: IDX });
  assert.equal(lido.erros.length, 0);
  const f = lido.fichas[0].ficha;
  assert.deepEqual(validar(SCH, f), []);
  assert.equal(f.identidade.raca.nome, 'Anão');
  assert.equal(f.identidade.classe.nome, 'Alquimista');
  const [mag, carta, orfa] = f.entradas;
  assert.equal(mag.cache.nome, 'Fagulha'); assert.ok(mag.uid); assert.deepEqual(mag.estado, { intensidade: null, sustentando: false });
  assert.equal(carta.cache.nome, 'Alma Resiliente'); assert.equal(carta.nome, undefined);
  assert.equal(orfa.orfao.motivo, 'sumiu'); assert.equal(orfa.cache.nome, 'Técnica do Notion');   // nunca some
  assert.equal(f.inventario.sins, 120);
  assert.ok(f.inventario.equipamentos[0].uid); assert.ok(f.inventario.equipamentos[0].nome);
  assert.equal(f.inventario.bugigangas[0].nome, 'Carta da mãe');
  assert.equal(f.pericias.medicina, 2); assert.equal(f.pericias.vontade, 0);
});

test('ficha mínima em pacote fichas/1, duas de uma vez', () => {
  const lido = E.lerImport({ schema: 'fichas/1', fichas: [minima(), Object.assign(minima(), { meta: { nome: 'Outra' } })] }, { catalogo: IDX });
  assert.deepEqual(lido.fichas.map((x) => x.ficha.meta.nome), ['Teste Mínimo', 'Outra']);
  assert.notEqual(lido.fichas[0].ficha.id, lido.fichas[1].ficha.id);
});

test('ficha já completa passa pelo import sem mudar as entradas nem o inventário', () => {
  const f = E.lerImport(minima(), { catalogo: IDX }).fichas[0].ficha;
  const de = E.lerImport(JSON.parse(JSON.stringify(f)), { catalogo: IDX }).fichas[0].ficha;
  assert.deepEqual(de.entradas, f.entradas);
  assert.deepEqual(de.inventario, f.inventario);
});
