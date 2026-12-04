/* KhComerciante: o comerciante do Sistema, comum ao Bazar do site e ao Bestiário (Etapa 4, 2026-12).
 *
 * Puro: não toca na página. Recebe o catálogo do Bazar (data/bazar.json) e devolve estoque, preço e link.
 * - Sorteio por categoria entre os itens com Comerciante = 1 (D174; coluna 13 do CSV, bazar/CONTRATO.md).
 * - Preço "rolado conforme a faixa de preço da raridade do item" (Sistema, "Comerciantes"): a fórmula da
 *   coluna Valor (Sins) do próprio item (ex.: 2d10+10).
 * - O link leva o estoque (ids e preços já rolados) ao Bazar do site: os jogadores abrem no celular e
 *   adicionam à ficha dali.
 * O Bestiário recebe uma cópia gerada por script (ferramentas/gerar_regras.py); a fonte é esta.
 */
(function (raiz) {
  'use strict';

  function semAcento(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function catsDe(it) { return it.cats || String(it.categoria || '').split(/\s*,\s*/).filter(Boolean); }

  // filtro (opcional): { regiao: só os itens dessa região do Bazar ('' = todas),
  //                      raridades: só essas raridades (null = todas; ver raridadesAte) }
  function chave(s) { return semAcento(s).toLowerCase().trim(); }
  function passaFiltro(it, filtro) {
    if (!filtro) return true;
    if (filtro.regiao && chave(it.regiao) !== chave(filtro.regiao)) return false;
    if (filtro.raridades && filtro.raridades.map(chave).indexOf(chave(it.raridade)) < 0) return false;
    return true;
  }

  // Itens que o comerciante pode vender: Comerciante = 1, uma das categorias pedidas e o filtro.
  function elegiveis(itens, categorias, filtro) {
    var alvo = (categorias || []).map(semAcento);
    return (itens || []).filter(function (it) {
      if (!it.comerciante || !passaFiltro(it, filtro)) return false;
      return catsDe(it).some(function (c) { return alvo.indexOf(semAcento(c)) >= 0; });
    });
  }

  // As raridades que o nível dos jogadores libera: a coluna "Nvl." da tabela de raridades do Sistema (tabela:
  // [{nome, nivel}]). A raridade sem nível (Lixo) fica sempre. Nível vazio ou 0 = sem limite (null).
  function raridadesAte(tabela, nivel) {
    nivel = parseInt(nivel, 10);
    if (!nivel) return null;
    return (tabela || []).filter(function (r) { return r.nivel == null || r.nivel <= nivel; }).map(function (r) { return r.nome; });
  }

  // Busca pelo nome, sem acento: primeiro os que começam com o texto, depois os que o contêm.
  function buscar(itens, texto, limite) {
    var q = chave(texto);
    if (!q) return [];
    var ini = [], meio = [];
    (itens || []).forEach(function (it) {
      var i = chave(it.nome).indexOf(q);
      if (i === 0) ini.push(it); else if (i > 0) meio.push(it);
    });
    return ini.concat(meio).slice(0, limite || 12);
  }

  // Rola NdF+K (ou NdF-K, ou só um número). Devolve { total, dados, formula }.
  function rolarPreco(formula, rng) {
    rng = rng || Math.random;
    var f = String(formula || '').replace(/\s+/g, '');
    var m = f.match(/^(\d*)d(\d+)([+-]\d+)?$/i);
    if (!m) { var n = parseInt(f, 10); return { total: isNaN(n) ? 0 : n, dados: [], formula: f }; }
    var q = parseInt(m[1] || '1', 10), faces = parseInt(m[2], 10), k = parseInt(m[3] || '0', 10), dados = [];
    for (var i = 0; i < q; i++) dados.push(1 + Math.floor(rng() * faces));
    return { total: dados.reduce(function (a, b) { return a + b; }, 0) + k, dados: dados, formula: f };
  }

  // Sorteia `quantidade` itens diferentes, revezando as categorias (Ferreiro: Arma, Armadura, Escudo,
  // Arma...), sem repetir. Categoria sem item sobrando sai da roda.
  function sortear(itens, categorias, quantidade, rng, excluir, filtro) {
    rng = rng || Math.random;
    var fora = {}; (excluir || []).forEach(function (id) { fora[id] = true; });
    var porCat = (categorias || []).map(function (c) {
      return elegiveis(itens, [c], filtro).filter(function (it) { return !fora[it.id]; });
    });
    var out = [], vistos = {}, i = 0, n = Math.max(0, parseInt(quantidade, 10) || 0);
    while (out.length < n && porCat.some(function (l) { return l.length; })) {
      var lista = porCat[i % porCat.length];
      i++;
      if (!lista.length) continue;
      var it = lista.splice(Math.floor(rng() * lista.length), 1)[0];
      if (vistos[it.id]) continue;
      vistos[it.id] = true;
      out.push(it);
    }
    return out;
  }

  // Estoque pronto: [{ id, nome, categoria, raridade, formula, preco, dados }]
  function estoque(itens, categorias, quantidade, rng, filtro) {
    return sortear(itens, categorias, quantidade, rng, null, filtro).map(function (it) { return linha(it, rng); });
  }
  function linha(it, rng) {
    var p = rolarPreco(it.valor, rng);
    return { id: it.id, nome: it.nome, categoria: catsDe(it).join(', '), raridade: it.raridade,
             formula: it.valor || '', preco: p.total, dados: p.dados };
  }

  // ---- o link: { v, n: nome, t: tipo, l: nível, i: [[id, preço], ...] } em base64url (UTF-8)
  function b64(txt) {
    var bin = '';
    if (typeof TextEncoder !== 'undefined') new TextEncoder().encode(txt).forEach(function (b) { bin += String.fromCharCode(b); });
    else bin = unescape(encodeURIComponent(txt));
    var s = typeof btoa !== 'undefined' ? btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
    return s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function deB64(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = typeof atob !== 'undefined' ? atob(s) : Buffer.from(s, 'base64').toString('binary');
    if (typeof TextDecoder !== 'undefined') {
      var u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(u);
    }
    return decodeURIComponent(escape(bin));
  }
  function codificar(loja) {
    return b64(JSON.stringify({ v: 1, n: loja.nome || '', t: loja.tipo || '', l: loja.nivel || 1,
      i: (loja.itens || []).map(function (x) { return [x.id, x.preco]; }) }));
  }
  // Devolve { nome, tipo, nivel, precos: { id: preço }, ordem: [ids] } ou null se o código não serve.
  function decodificar(codigo) {
    try {
      var d = JSON.parse(deB64(codigo));
      if (!d || d.v !== 1 || !Array.isArray(d.i)) return null;
      var precos = {}, ordem = [];
      d.i.forEach(function (x) {
        if (Array.isArray(x) && typeof x[0] === 'string' && isFinite(x[1])) { precos[x[0]] = +x[1]; ordem.push(x[0]); }
      });
      return { nome: String(d.n || '').slice(0, 80), tipo: String(d.t || '').slice(0, 40), nivel: +d.l || 1, precos: precos, ordem: ordem };
    } catch (e) { return null; }
  }
  function link(base, loja) { return String(base).replace(/[?#].*$/, '') + '?loja=' + codificar(loja); }

  var KhComerciante = { elegiveis: elegiveis, passaFiltro: passaFiltro, raridadesAte: raridadesAte, buscar: buscar,
                        rolarPreco: rolarPreco, sortear: sortear, estoque: estoque, linha: linha,
                        codificar: codificar, decodificar: decodificar, link: link };
  raiz.KhComerciante = KhComerciante;
  if (typeof module !== 'undefined' && module.exports) module.exports = KhComerciante;
})(typeof window !== 'undefined' ? window : globalThis);
