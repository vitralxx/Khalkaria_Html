/* Khalkaria — Ficha · KhFichaAbas: o desenho das 5 abas da ficha nova (F4.4a), PURO (devolve string).
 * Especificação: docs/ficha-digital/06-f4-drawer.md ("Render das abas: o MESMO
 * da página, sem cópia") e 05-f4-pagina.md (as 5 abas, F4.3b).
 *
 * Mora no bundle (js/ficha.js), e não no js/ficha-pagina.js, porque tem dois
 * donos: a página da ficha (pages/ficha.html, prefixo 'fp', densidade
 * 'pagina') e o drawer da F4.4 (todas as páginas, prefixo 'fd', densidade
 * 'compacta'). Carregar este arquivo não muda nada: não toca DOM, storage nem
 * rede; só desenha quando alguém chama.
 *
 *   var A = KhFichaAbas.criar({ prefixo: 'fp', densidade: 'pagina' });
 *   var r = A.paineis(res, { dados, D, base });   // res = KhPrevia.calcular(...)
 *   r.paineis.nucleo, r.paineis.tecnicas, …       // um html por aba (KhFichaAbas.ABAS)
 *   r.caminhos                                    // os caminhos mostrados com conta, na ordem
 *   A.RENDER[id](res, C, ctx)                     // o desenhista de uma aba
 *
 * Prefixo: vai em toda classe que o desenho cria (<p>-bloco, <p>-at, <p>-tec…),
 * na variável de cor do ramo (--<p>-ramo) e no KhConta da passada (ids
 * <p>-d-1, <p>-d-2…: uma instância do KhConta por chamada a paineis, ids únicos
 * no HTML todo). Dois prefixos convivem na mesma página sem colidir (a página
 * 'fp', o drawer 'fd', a prévia 'kf3'). As classes dos componentes do site
 * (.kh-conta, .kh-regua…) não levam prefixo.
 *
 * Densidade: 'pagina' (a página, 1240 px) ou 'compacta' (o drawer, 380 px). O
 * CONTEÚDO é o mesmo nas duas: os mesmos campos, data-campo, molduras e contas.
 * A compacta só marca o corpo de cada aba (data-densidade="compacta"), e o CSS
 * dela (css/ficha-drawer.css, injetado pelo drawer só com a prévia) arruma em
 * uma coluna. A 'pagina' não marca nada: o HTML da página é o de antes da
 * extração, byte a byte (tools/testes/ficha-pagina-ouro.test.js).
 *
 * Cada desenhista recebe res (KhPrevia.calcular, estado 'ok'), C (o KhConta da
 * passada) e ctx (contexto(): catálogo indexado, classes, ramos, dados das
 * regras e a base dos ícones). Número calculado sai com a conta; número que é
 * ESTADO da ficha (atual de recurso, Sins, XP, quantidade…) vai num
 * span.<p>-n[data-ficha="<caminho na ficha v3>"]. Cada campo da ficha física
 * leva data-campo (o teste da página confere por conjunto contra o 03 §4).
 *   1 Núcleo · 2 Técnicas & Marcas · 3 Cartas, Lore & Outros · 4 O Bazar · 5 Grimório
 * Uma aba que lança não derruba as outras ("falhou ao desenhar"); aba sem
 * desenhista fica "em construção".
 *
 * Edição (F4.6b, 07 §3, só com o modo Ensaio): paineis(res, {editar}) com
 * 'pagina' troca os números de ESTADO por controles (nome, jogador, nível,
 * XP, raça/variante/classe/ramo/origem por seletor do catálogo, atributos
 * base, os círculos de grau das 24 perícias, recursos atuais e Sins com − e
 * +, idiomas, imunidade a condição, Marcas da Vhelor, História e Outros) e
 * passa o KhConta em modo de edição (o número ajustável abre o pop-over
 * "Ajustar"; o outro diz por que não aceita). Com 'drawer', só os recursos
 * atuais e Sins, com − e +. Todo controle leva data-ed="<caminho na ficha
 * v3>" (ou data-ed-delta/data-ed-grau/data-ed-lista) e as classes .ke-ed-*
 * (css/ficha-ensaio.css, injetado só com o Ensaio); quem grava é o KhEditor.
 * Sem editar, o HTML é o de sempre, byte a byte (os ouros).
 *
 * Cartas raras: só ícone, requisito e nome, NUNCA o efeito (D11, D33; nem o
 * texto que a v2 tenha guardado). Técnica sem par no catálogo: o texto salvo e
 * a marca "órfã". Recurso de classe que não é contador (D105): as características.
 *
 * No node exporta por module.exports (carregado sozinho); no artefato js/ficha.js
 * o export já é o KhInv e este módulo só registra window.KhFichaAbas no navegador.
 * Vem no ORDEM depois do kh-previa.js (os avisos são os da prévia,
 * KhPrevia.listaAvisos, fonte única).
 * Fonte: js/ficha/kh-ficha-abas.js (o js/ficha.js é o ARTEFATO concatenado).
 */
(function (raiz) {
  'use strict';

  var emNode = typeof module === 'object' && module && module.exports;
  if (emNode && Object.keys(module.exports).length) return;   // artefato no node: só o KhInv
  var KhPrevia = emNode ? require('./kh-previa.js') : raiz.KhPrevia;
  var KhRegras = emNode ? require('./kh-regras.js') : raiz.KhRegras;
  var KhConta = emNode ? require('./kh-conta.js') : raiz.KhConta;
  var KhEstado = emNode ? require('./kh-estado.js') : raiz.KhEstado;
  var KhInv = emNode ? require('./kh-inv.js') : raiz.KhInv;
  var KhEdicao = emNode ? require('./kh-edicao.js') : raiz.KhEdicao;

  var KhFichaAbas = (function () {
    var PREFIXO = 'fp';
    var RE_PREFIXO = /^[a-z][a-z0-9-]*$/i;   // o mesmo do KhConta
    var DENSIDADES = ['pagina', 'compacta'];
    var CARREGANDO = 'Carregando a ficha…';
    var EM_CONSTRUCAO = 'Esta aba ainda está em construção.';
    // As 5 abas, na ordem da ficha física (pág. 1 a 5 do A4). O id é estável:
    // a F4.5 guarda a ordem por id (khalkaria_ficha_abas), a mesma na página e no drawer.
    var ABAS = [
      { id: 'nucleo', pag: 1, rotulo: 'Núcleo' },
      { id: 'tecnicas', pag: 2, rotulo: 'Técnicas & Marcas' },
      { id: 'cartas', pag: 3, rotulo: 'Cartas, Lore & Outros' },
      { id: 'bazar', pag: 4, rotulo: 'O Bazar' },
      { id: 'grimorio', pag: 5, rotulo: 'Grimório' }
    ];

    // ---------------- vocabulário da ficha ----------------
    // [sigla, nome, ícone em images/ficha/]
    var ATRIBUTOS = [['FOR', 'Força', 'forca'], ['DES', 'Destreza', 'destreza'], ['CON', 'Constituição', 'constituicao'],
      ['INT', 'Inteligência', 'inteligencia'], ['SAB', 'Sabedoria', 'sabedoria']];
    var NOME_ATRIBUTO = { FOR: 'Força', DES: 'Destreza', CON: 'Constituição', INT: 'Inteligência', SAB: 'Sabedoria' };
    // os 14 tipos de dano (D63/D67), na ordem da tabela do Sistema
    var TIPOS = [['cortante', 'Cortante'], ['contundente', 'Contundente'], ['perfurante', 'Perfurante'],
      ['fogo', 'Fogo'], ['frio', 'Frio'], ['eletrico', 'Elétrico'], ['veneno', 'Veneno'], ['acido', 'Ácido'],
      ['psiquico', 'Psíquico'], ['radiante', 'Radiante'], ['trovejante', 'Trovejante'], ['necrotico', 'Necrótico'],
      ['forca', 'Força'], ['primordial', 'Primordial']];
    var NOME_CATEGORIA = { ordinario: 'Ordinário', elemental: 'Elemental', biologico: 'Biológico', mistico: 'Místico', outros: 'Outros' };
    var ESCOLAS = { destruicao: 'Destruição', abjuracao: 'Abjuração', alteracao: 'Alteração', conhecimento: 'Conhecimento', primordial: 'Primordial' };
    var RARIDADES = [['Lixo', 'lixo'], ['Ordinário', 'ordinario'], ['Incomum', 'incomum'], ['Exótico', 'exotico'], ['Luxária', 'luxaria']];
    // categoria da carta do Limiar (data/catalogo/carta.json) -> ícone de atributo e nome
    var CARTA_ICONE = { forca: 'forca', destreza: 'destreza', con: 'constituicao', int: 'inteligencia', sab: 'sabedoria' };
    var CARTA_CATEGORIA = { universal: 'Universal', forca: 'Força', destreza: 'Destreza', con: 'Constituição',
      int: 'Inteligência', sab: 'Sabedoria', rara: 'Rara' };
    // molduras da ficha física (03 §4): o mínimo desenhado, nunca um limite
    var MOLDURAS = { gerais: 9, diversas: 9, cartas: 11, pesados: 2, leves: 3, armas: 3, tiers: { 1: 3, 2: 2, 3: 1 }, marcas: 3 };
    var NOME_DIVERSA = { traco: 'Traço', variante: 'Variante', subespecie: 'Subespécie', tecnologia: 'Tecnologia',
      corrupcao: 'Corrupção', origem: 'Origem' };
    var ESTADO_CARGA = { nenhuma: 'sem Sobrepeso', leve: 'Sobrepeso Leve', extremo: 'Sobrepeso Extremo' };

    // ---------------- puras ----------------
    function obj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
    function lista(x) { return Array.isArray(x) ? x : []; }
    function str(x) { return x == null ? '' : String(x); }
    function esc(s) {
      return str(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function semEmoji(s) { return KhConta ? KhConta.semEmoji(s) : str(s); }
    function norm(s) {
      return KhEstado && KhEstado.normaliza ? KhEstado.normaliza(semEmoji(s))
        : semEmoji(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    }
    function fmt(n) { return KhRegras && KhRegras.fmt ? KhRegras.fmt(n) : str(n); }
    // texto do catálogo: sem emoji, escapado; só <em>/<strong>/<b>/<i> sobrevivem (os dados os usam)
    function textoRico(s) {
      var t = semEmoji(s).replace(/<\/?[a-z][a-z0-9]*\b[^>]*>/gi, function (tag) {
        return /^<\/?(em|strong|b|i)>$/i.test(tag) ? tag : ' ';
      });
      return esc(t).replace(/&lt;(\/?)(em|strong|b|i)&gt;/gi, '<$1$2>').replace(/\s{2,}/g, ' ').trim();
    }
    // tira do texto o custo que o catálogo repete no começo ("Passiva Você…")
    function semPrefixo(texto, prefixo) {
      texto = str(texto); prefixo = semEmoji(prefixo);
      if (!prefixo) return texto;
      var partes = prefixo.split(/[\s·•]+/).filter(Boolean).map(function (p) { return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
      if (!partes.length) return texto;
      return texto.replace(new RegExp('^\\s*' + partes.join('[\\s·•]+') + '[\\s·•:—-]*'), '');
    }
    function modTxt(no) {
      if (!no || typeof no.valor !== 'number') return null;
      return no.valor < 0 ? '−' + fmt(-no.valor) : '+' + fmt(no.valor);
    }
    function fmtPc(n) { return String(Math.round(n * 10) / 10); }
    function tokens(cat) { return str(cat).split(',').map(function (t) { return t.trim(); }).filter(Boolean); }
    function rarDe(r) { var n = norm(r); return RARIDADES.filter(function (p) { return norm(p[0]) === n; })[0] || null; }

    // a virada (F4.7): o KhEnsaio no armazém de verdade
    function real() { var E = raiz.KhEnsaio; return !!(E && typeof E.real === 'function' && E.real()); }
    function mensagemEstado(res) {
      if (!res) return '';
      // o Ensaio (F4.6a, KhEnsaio.calcular): a ficha é a do seletor de fichas, não a ficha atual
      if (res.ensaio && res.estado === 'sem-ficha') return real() ? 'Você ainda não tem ficha neste navegador. Importe o arquivo da sua ficha (Importar…) ou crie uma em branco, no seletor de fichas.'
        : 'O ensaio está sem fichas. Crie uma em branco ou importe um arquivo no seletor de fichas.';
      if (res.ensaio && res.estado === 'erro') return 'A ficha do ensaio não pôde ser lida (' + str(res.erro) + '). Exporte-a ou exclua-a no seletor de fichas.';
      if (res.estado === 'sem-ficha') return 'Não há ficha neste navegador. Crie ou importe uma na ficha atual (FICHA) e ela aparece aqui.';
      if (res.estado === 'erro') return 'A ficha deste navegador não pôde ser lida (' + str(res.erro) + (res.versao ? ' ' + str(res.versao) : '') + ').';
      if (res.estado === 'falha') return 'O motor falhou ao calcular: ' + str(res.erro);
      if (res.estado === 'sem-motor') return 'O motor da ficha (js/ficha.js) não carregou. Recarregue a página.';
      return '';
    }

    function refNome(r) { return obj(r) && (r.id || r.nome) ? semEmoji(r.nome) || str(r.id) : ''; }

    // ---------------- contexto da passada: catálogo indexado e classes ----------------
    // dados = o que o KhPrevia.carregar devolveu (catalogos, classes, racas…).
    // Índice próprio (o do KhEstado guarda só id/nome/resumo): a entrada crua do
    // data/catalogo/*.json, com custoTexto, grupo, ramo, tier, req, stats…
    function contexto(dados, D, base) {
      dados = obj(dados) ? dados : {};
      var porId = {}, porNome = {}, classes = {}, ramos = {};
      function poe(e) {
        if (!obj(e) || !e.id || !e.tipo || porId[e.tipo + ':' + e.id]) return;   // o catálogo primeiro: uma vez só
        porId[e.tipo + ':' + e.id] = e;
        var k = e.tipo + '|' + norm(e.nome);
        (porNome[k] = porNome[k] || []).push(e);
      }
      lista(dados.catalogos).forEach(function (cat) { lista(cat && cat.entradas).forEach(poe); });
      // as corrupções do Corrompido: data/catalogo/corrupcao.json (F4.6f); sem ele,
      // o bloco da raça (o mesmo id). O bloco também dá o máximo por nível.
      var racas = {};
      lista(dados.racas).forEach(function (b) {
        var r = obj(b) && obj(b.raca) ? b.raca : b;
        if (obj(r) && r.id) racas[r.id] = r;
        var corr = obj(r) && obj(r.corrupcao) ? r.corrupcao : null;
        if (!corr) return;
        ['poderes', 'adversidades'].forEach(function (k) {
          lista(corr[k] && corr[k].itens).forEach(function (x) {
            if (obj(x)) poe({ id: x.id, tipo: 'corrupcao', nome: x.nome, resumo: x.efeito, raca: str(r.id).replace(/^raca-/, ''),
              grupo: k === 'poderes' ? 'poder' : 'adversidade', custo: parseInt(str(x.custo).replace('−', '-'), 10), custoTexto: str(x.custo) });
          });
        });
      });
      lista(dados.classes).forEach(function (b) {
        var c = obj(b) && obj(b.classe) ? b.classe : b;
        if (!obj(c) || !c.id) return;
        classes[c.id] = c;
        var chave = str(c.id).replace(/^classe-/, '');
        lista(c.ramos).forEach(function (r) {
          if (obj(r) && r.id) ramos[r.id] = { classe: chave, chave: str(r.chave), nome: semEmoji(r.nome) };
        });
      });
      // os limites de uso lidos do texto (data/usos.json, usos/1), por id do catálogo
      var usos = obj(dados.usos) && obj(dados.usos.porId) ? dados.usos.porId : null;
      var usosDescanso = obj(dados.usos) && obj(dados.usos.aoDescansar) ? dados.usos.aoDescansar : null;
      var usosItens = obj(dados.usos) && obj(dados.usos.itens) && obj(dados.usos.itens.porId) ? dados.usos.itens.porId : null;
      return { porId: porId, porNome: porNome, classes: classes, ramos: ramos, racas: racas, usos: usos, usosDescanso: usosDescanso, usosItens: usosItens,
        D: D || (KhRegras ? KhRegras.dados() : {}), base: base == null ? '../' : str(base) };
    }
    // a entrada do catálogo de uma entrada da ficha: pelo id; sem id, pelo nome
    // (só se o nome for único naquele tipo; ambíguo segue órfã)
    function resolver(ctx, e) {
      if (!obj(e)) return null;
      if (e.id) return ctx.porId[e.tipo + ':' + e.id] || null;
      var l = ctx.porNome[e.tipo + '|' + norm(e.cache && e.cache.nome)];
      return l && l.length === 1 ? l[0] : null;
    }

    // ---------------- técnicas, inventário e magias (puras) ----------------
    var TIPOS_TECNICA = ['tecnica', 'marca', 'ultimate', 'traco', 'variante', 'subespecie', 'tecnologia', 'corrupcao', 'origem'];
    function grupoTecnica(e, c) {
      if (e.tipo === 'marca') return 'marcas';
      if (e.tipo === 'ultimate') return 't3';
      if (e.tipo === 'tecnica') {
        if (c && c.grupo === 'ramo') return c.tier === 2 ? 't2' : c.tier === 3 ? 't3' : 't1';
        return 'gerais';
      }
      return 'diversas';
    }
    // nível que destrava cada tier e cada Marca, lido da classe (D34):
    // tiers de ramosRegra.porTier; a k-ésima Marca da tabela de progressão
    function destravas(ctx, classeId) {
      var c = ctx.classes[classeId], tiers = {}, marcas = [];
      if (c && obj(c.ramosRegra)) {
        lista(c.ramosRegra.porTier).forEach(function (t) { if (obj(t)) tiers[t.tier] = { n: t.quantidade, nivel: t.nivel }; });
      }
      if (c && obj(c.progressao)) {
        lista(c.progressao.linhas).forEach(function (l) {
          var nv = parseInt(lista(l)[0], 10), m = /(\d+)\s+Marcas?\b/i.exec(lista(l).slice(1).join(' '));
          if (isFinite(nv) && m) while (marcas.length < Number(m[1])) marcas.push(nv);
        });
      }
      return { tiers: tiers, marcas: marcas, nMarcas: c && c.ramosRegra && c.ramosRegra.marcas };
    }
    // glifo e nome do ramo, na cor do ramo (--ramo-<classe>-<ramo>). O id do glifo
    // é montado (g-ramo-<chave>): o [glifos] do validar.py garante um símbolo por
    // ramo das páginas de classe, e a chave vem de data/classes (os mesmos ramos)
    var PREFIXO_GLIFO_RAMO = '#g-ramo-';
    function armaduraDe(x) {
      if (x && obj(x.inv) && (x.inv.armadura === 'Pesada' || x.inv.armadura === 'Leve')) return x.inv.armadura;
      var m = /^\s*\[(Pesada|Leve)\]/.exec(str(x && x.efeito));
      return m ? m[1] : '';
    }
    // a quantidade como o KhInv conta (inteiro >= 1, teto QTD_MAX)
    function qtdDe(x) {
      var n = parseInt(x && x.qtd, 10), teto = KhInv && KhInv.REGRAS ? KhInv.REGRAS.QTD_MAX : 9999;
      return Math.min(teto, n >= 1 ? n : 1);
    }
    function ehMaterial(x) { return tokens(x && x.categoria).indexOf('Material') >= 0; }
    var STATS_MAGIA = [['acao', 'Ação'], ['alvo', 'Alvo'], ['resistencia', 'Resist.'], ['alcance', 'Alcance'], ['duracao', 'Duração']];

    // ======================================================================
    // Uma instância: o desenho com um prefixo e uma densidade.
    // op: {prefixo ('fp' por padrão; letras, dígitos e hífen), densidade ('pagina' | 'compacta')}
    // ======================================================================
    function criar(op) {
      op = obj(op) ? op : {};
      var P = op.prefixo == null ? PREFIXO : str(op.prefixo);
      if (!RE_PREFIXO.test(P)) throw new Error('KhFichaAbas: prefixo inválido "' + P + '" (letras, dígitos e hífen)');
      var densidade = op.densidade == null ? DENSIDADES[0] : str(op.densidade);
      if (DENSIDADES.indexOf(densidade) < 0) throw new Error('KhFichaAbas: densidade inválida "' + densidade + '" (' + DENSIDADES.join(' | ') + ')');
      // a marca no corpo de cada aba: só a compacta (a página fica como era)
      var MARCA = densidade === DENSIDADES[0] ? '' : ' data-densidade="' + densidade + '"';
      // um desenhista por aba
      var RENDER = {};

      // ícones que não são do A4: traço em currentColor, sem emoji
      var SVG_RARA = '<svg class="' + P + '-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.2l2.5 5.6 6.1.6-4.6 4.1 1.3 6-5.3-3.1-5.3 3.1 1.3-6-4.6-4.1 6.1-.6Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><circle cx="12" cy="12.6" r="1.4" fill="currentColor"/></svg>';
      var SVG_UNIVERSAL = '<svg class="' + P + '-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M3.8 12h16.4M12 3.8c2.4 2.4 3.4 5.2 3.4 8.2s-1 5.8-3.4 8.2M12 3.8C9.6 6.2 8.6 9 8.6 12s1 5.8 3.4 8.2" fill="none" stroke="currentColor" stroke-width="1" opacity=".7"/></svg>';
      var SVG_ACOES = '<svg class="' + P + '-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 3.4v3.2M12 17.4v3.2M3.4 12h3.2M17.4 12h3.2" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="12" r="5.2" fill="none" stroke="currentColor" stroke-width="1.3"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>';
      // moldura gótica: o canto de raízes do sprite partials/glifos.html, girado pelo CSS
      var CANTOS = ['te', 'td', 'be', 'bd'].map(function (p) {
        return '<svg class="' + P + '-canto ' + P + '-canto-' + p + '" aria-hidden="true" focusable="false"><use href="#g-moldura-raizes-canto"/></svg>';
      }).join('');
      // número de ESTADO (não calculado): o caminho na ficha v3 vai no data-ficha
      function nEstado(caminho, v, un) {
        return '<span class="' + P + '-n" data-ficha="' + esc(caminho) + '">' + esc(v == null || v === '' ? '—' : fmt(v)) + esc(un || '') + '</span>';
      }
      function vazio() { return '<span class="' + P + '-vazio">—</span>'; }
      function img(ctx, nome, cls) {
        return '<img class="' + cls + '" src="' + esc(ctx.base + 'images/ficha/' + nome + '.webp') + '" alt="" decoding="async">';
      }
      // bloco com a moldura de raízes; campo = data-campo (a peça da ficha física)
      function moldura(campo, titulo, corpo, op) {
        op = op || {};
        return '<section class="' + P + '-bloco' + (op.cls ? ' ' + op.cls : '') + '" data-campo="' + esc(campo) + '"' + (op.attrs || '') + '>' + CANTOS +
          (titulo ? '<h3 class="' + P + '-bloco-tit">' + (op.ico || '') + '<span class="' + P + '-bloco-nome">' + esc(titulo) + '</span>' +
            (op.extra ? '<span class="' + P + '-bloco-extra">' + op.extra + '</span>' : '') + '</h3>' : '') +
          (op.nota ? '<p class="' + P + '-nota">' + op.nota + '</p>' : '') + corpo + '</section>';
      }
      function selo(cls, texto, titulo) {
        return '<span class="' + P + '-selo ' + P + '-selo-' + cls + '"' + (titulo ? ' title="' + esc(titulo) + '"' : '') + '>' + esc(texto) + '</span>';
      }
      function raridade(r) {
        var x = rarDe(r);
        return x ? '<span class="' + P + '-rar ' + P + '-rar-' + x[1] + '">' + esc(x[0]) + '</span>' : (r ? '<span class="' + P + '-rar">' + esc(r) + '</span>' : '');
      }

      // ---------------- edição (F4.6b, só com o Ensaio): os controles ----------------
      // ctx.editar: 'pagina' (todos os campos de estado), 'drawer' (só recursos
      // atuais e Sins) ou null (só leitura: o HTML de sempre). Todo controle leva
      // data-ed (o caminho na ficha v3, o do KhEstado.armazem.editar) e
      // data-campo="ed-<caminho>" (o redesenho devolve o foco ao equivalente).
      function edAttrs(caminho, rotulo) {
        return ' data-ed="' + esc(caminho) + '" data-campo="ed-' + esc(caminho) + '" aria-label="' + esc(rotulo) + '"';
      }
      function edTexto(caminho, rotulo, v, max) {
        return '<input type="text" class="ke-ed ke-ed-texto"' + edAttrs(caminho, rotulo) + ' value="' + esc(v) + '" maxlength="' + max + '" autocomplete="off">';
      }
      function edNum(caminho, rotulo, v, min, max) {
        return '<input type="number" class="ke-ed ke-ed-num"' + edAttrs(caminho, rotulo) + ' value="' + esc(v == null ? '' : v) + '"' +
          ' min="' + min + '" max="' + max + '" step="1" inputmode="numeric">';
      }
      // − n + (o .kh-stepper do site): os botões levam data-ed-delta e o caminho em data-ed-alvo
      function edPasso(caminho, rotulo, v, min, max) {
        function bt(d, cls, txt) {
          return '<button type="button" class="ke-ed-' + cls + '" data-ed-delta="' + d + '" data-ed-alvo="' + esc(caminho) + '"' +
            ' data-campo="ed-' + esc(caminho) + '-' + cls + '" aria-label="' + esc(rotulo + ' ' + txt + ' 1') + '" title="' + txt + ' 1">' + txt + '</button>';
        }
        return '<span class="kh-stepper ke-ed-passo" role="group" aria-label="' + esc(rotulo) + '">' + bt(-1, 'menos', '−') +
          edNum(caminho, rotulo, v, min, max) + bt(1, 'mais', '+') + '</span>';
      }
      function edArea(caminho, rotulo, v, max) {
        return '<textarea class="ke-ed ke-ed-area"' + edAttrs(caminho, rotulo) + ' rows="6" maxlength="' + max + '">' + esc(v) + '</textarea>';
      }
      // o atributo de uma escolha 'maior' (perícia de dois atributos, CD, Stamina e
      // Éter; 03 §10): o padrão ('') é o maior, e diz qual é agora; trocar à mão
      // grava a escolha (o KhEdicao: periciasAttr ou identidade.escolhas)
      function edAttr(caminho, rotulo, atributos, guardado, maior) {
        var g = atributos.indexOf(guardado) >= 0 ? guardado : '';
        return '<select class="ke-ed ke-ed-sel ke-ed-attr"' + edAttrs(caminho, rotulo) +
          ' title="' + esc(rotulo + ': o padrão é o maior; escolha um para trocar à mão') + '">' +
          '<option value=""' + (g ? '' : ' selected') + '>' + esc('maior' + (maior ? ' (' + maior + ')' : '')) + '</option>' +
          atributos.map(function (a) { return '<option value="' + esc(a) + '"' + (a === g ? ' selected' : '') + '>' + esc(a) + '</option>'; }).join('') +
          '</select>';
      }
      // o maior Mod. entre os atributos (o primeiro, no empate: como o motor)
      function maiorAttr(nos, atributos) {
        var m = null;
        atributos.forEach(function (a) {
          var n = nos['atributo.' + a + '.mod'], v = n && typeof n.valor === 'number' ? n.valor : null;
          if (!m || (v != null && (m.v == null || v > m.v))) m = { a: a, v: v };
        });
        return m ? m.a : '';
      }
      // o seletor de uma referência da identidade (ref: o {id, nome} guardado).
      // O que não está nas opções (o texto livre que veio da ficha atual, sem
      // par; uma variante de outra raça) fica como a opção "manter".
      function edSel(k, rotulo, ops, ref) {
        var id = obj(ref) ? str(ref.id) : '', nome = obj(ref) ? semEmoji(ref.nome) : '';
        var tem = ops.some(function (x) { return x.id === id; });
        var manter = (id && !tem) || (!id && !!nome);
        var nenhum = k === 'ramo' ? '(nenhum)' : '(nenhuma)';
        var off = !ops.length && !manter && !id;
        var porque = off ? (k === 'variante' ? 'Escolha uma raça com variantes antes' : k === 'ramo' ? 'Escolha a classe antes' : '') : '';
        return '<select class="ke-ed ke-ed-sel"' + edAttrs('identidade.' + k, rotulo) + (off ? ' disabled' : '') + (porque ? ' title="' + esc(porque) + '"' : '') + '>' +
          '<option value=""' + (!id && !nome ? ' selected' : '') + '>' + nenhum + '</option>' +
          (manter ? '<option value="' + (KhEdicao ? KhEdicao.MANTER : '__manter') + '" selected>' +
            esc((nome || id) + (id ? ' (fora da lista)' : ' (sem par no catálogo)')) + '</option>' : '') +
          ops.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === id ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('') +
          '</select>';
      }
      // o nome de uma imunidade a condição: o id do catálogo vira o nome (o texto livre fica)
      function nomeImune(ctx, x) {
        if (obj(x)) return semEmoji(x.nome || x.id);
        var c = ctx && ctx.porId ? ctx.porId['condicao:' + str(x)] : null;
        return semEmoji(c ? c.nome : x);
      }
      // imunidade a condição: uma caixa por condição do catálogo (mais o que a
      // ficha tiver fora dele), dentro de um <details>
      function edImunes(ctx, f) {
        var atual = lista(f.imunidadesCondicao), chaves = atual.map(function (x) { return KhEdicao ? KhEdicao.chaveItem(x) : str(x); });
        var ops = KhEdicao ? KhEdicao.opcoesCondicao(ctx) : [];
        var ids = ops.map(function (x) { return x.id; });
        var fora = atual.filter(function (x, i) { return ids.indexOf(chaves[i]) < 0; });
        function caixa(v, nome, on) {
          return '<label class="ke-ed-chk"><input type="checkbox" data-ed-lista="imunidadesCondicao" value="' + esc(v) + '"' +
            ' data-campo="ed-imunidadesCondicao-' + esc(v) + '"' + (on ? ' checked' : '') + '> ' + esc(nome) + '</label>';
        }
        return '<details class="ke-ed-det" data-campo="ed-imunidadesCondicao"><summary>' +
          esc(chaves.length ? atual.map(function (x) { return nomeImune(ctx, x); }).join(', ') : 'Nenhuma: marcar') + '</summary>' +
          '<div class="ke-ed-chks" role="group" aria-label="Imunidade a condição">' +
          ops.map(function (x) { return caixa(x.id, x.nome, chaves.indexOf(x.id) >= 0); }).join('') +
          fora.map(function (x) { return caixa(KhEdicao ? KhEdicao.chaveItem(x) : str(x), nomeImune(ctx, x) + ' (fora do catálogo)', true); }).join('') +
          '</div></details>';
      }

      // ======================================================================
      // 1. Núcleo (A4 pág. 1)
      // ======================================================================
      RENDER.nucleo = function (res, C, ctx) {
        var f = res.ficha, nos = res.av.nos, D = ctx.D, conta = C.conta, h = '';
        var meta = f.meta || {}, idt = f.identidade || {};
        // edição (F4.6b): edP = a página com o Ensaio (todos os campos de estado); edR = também o drawer (recursos atuais e Sins)
        var edP = ctx.editar === 'pagina' && !!KhEdicao, edR = !!ctx.editar && !!KhEdicao;
        function num(caminho, v, rotulo, min, max) { return edR ? edPasso(caminho, rotulo, v, min, max) : nEstado(caminho, v); }

        // ---- identidade
        function idCampo(campo, rot, val, cls) {
          return '<div class="' + P + '-id' + (cls ? ' ' + cls : '') + '" data-campo="' + campo + '"><dt>' + esc(rot) + '</dt><dd>' + (val || vazio()) + '</dd></div>';
        }
        function idRef(campo, rot, r) {
          if (!obj(r) || !(r.id || r.nome)) return campo === 'raca' || campo === 'classe' || campo === 'origem' ? idCampo(campo, rot, '') : '';
          return idCampo(campo, rot, esc(refNome(r)) + (!r.id ? ' ' + selo('orfa', 'sem par', 'Sem par no catálogo: só o nome digitado') : ''));
        }
        function selRef(k) {
          return idCampo(k, KhEdicao.REFS[k], edSel(k, KhEdicao.REFS[k], KhEdicao.opcoesRef(ctx, f, k), idt[k]));
        }
        // o box da variante (03 §10): no Inseto, as subespécies (Besouro, Louva-a-Deus,
        // Barata) no seletor; raça sem variante (Autômato, Corrompido) diz isso, sem
        // seletor. O que a ficha guardar fora disso fica à vista (e no seletor, para tirar).
        function selVariante() {
          function tem(r) { return obj(r) && !!(r.id || str(r.nome).trim()); }
          var opsSub = KhEdicao.opcoesRef(ctx, f, 'subespecie'), opsVar = KhEdicao.opcoesRef(ctx, f, 'variante');
          var rSub = rotuloVariante(ctx, idt, 'Subespécie'), rVar = rotuloVariante(ctx, idt, 'Variante');
          if (opsSub.length) return idCampo('variante', rSub, edSel('subespecie', rSub, opsSub, idt.subespecie)) + (tem(idt.variante) ? selRef('variante') : '');
          if (obj(idt.raca) && idt.raca.id && !opsVar.length && !tem(idt.variante)) {
            return idCampo('variante', 'Variante', '<span class="' + P + '-sub">' + esc((refNome(idt.raca) || 'Esta raça') + ' não tem variante') + '</span>') +
              idRef('subespecie', 'Subespécie', idt.subespecie);
          }
          return idCampo('variante', rVar, edSel('variante', rVar, KhEdicao.opcoesRef(ctx, f, 'variante'), idt.variante)) + idRef('subespecie', 'Subespécie', idt.subespecie);
        }
        if (edP) {
          h += moldura('identidade', 'Identidade', '<dl class="' + P + '-ident-grade">' +
            idCampo('nome', 'Nome do Personagem', edTexto('meta.nome', 'Nome do Personagem', meta.nome, KhEdicao.MAX_TEXTO), P + '-id-largo') +
            idCampo('jogador', 'Jogador', edTexto('meta.jogador', 'Jogador', meta.jogador, KhEdicao.MAX_TEXTO)) +
            idCampo('nivel', 'Nível', edNum('meta.nivel', 'Nível', meta.nivel, 1, 5)) +
            idCampo('xp', 'XP', edNum('meta.xp', 'XP', meta.xp, 0, KhEdicao.campo('meta.xp').max)) +
            selRef('raca') + selVariante() +
            selRef('classe') + selRef('ramo') + selRef('origem') +
            '</dl>', { cls: P + '-bloco-ident' });
        } else h += moldura('identidade', 'Identidade', '<dl class="' + P + '-ident-grade">' +
          idCampo('nome', 'Nome do Personagem', esc(semEmoji(meta.nome)), P + '-id-largo') +
          idCampo('jogador', 'Jogador', esc(semEmoji(meta.jogador))) +
          idCampo('nivel', 'Nível', nEstado('meta.nivel', meta.nivel)) +
          idCampo('xp', 'XP', nEstado('meta.xp', meta.xp)) +
          idRef('raca', 'Raça', idt.raca) + idRef('variante', rotuloVariante(ctx, idt, 'Variante'), idt.variante) +
          idRef('subespecie', rotuloVariante(ctx, idt, 'Subespécie'), idt.subespecie) +
          idRef('classe', 'Classe', idt.classe) + idRef('ramo', 'Ramo', idt.ramo) + idRef('origem', 'Origem', idt.origem) +
          '</dl>', { cls: P + '-bloco-ident' });

        // ---- atributos: ilustração de traço, Total e Mod.
        h += moldura('atributos', 'Atributos', '<div class="' + P + '-ats">' + ATRIBUTOS.map(function (a) {
          return '<div class="' + P + '-at" data-campo="atributo-' + a[0] + '">' + img(ctx, a[2], P + '-at-img') +
            '<span class="' + P + '-at-nome">' + esc(a[1]) + '</span>' +
            '<span class="' + P + '-at-total"><span class="' + P + '-rot">Atributo</span>' + conta('atributo.' + a[0] + '.total') + '</span>' +
            '<span class="' + P + '-at-mod"><span class="' + P + '-rot">Mod.</span>' + conta('atributo.' + a[0] + '.mod', { texto: modTxt(nos['atributo.' + a[0] + '.mod']) }) + '</span>' +
            (edP ? '<span class="' + P + '-at-base ke-ed-base"><span class="' + P + '-rot">Base</span>' +
              edNum('atributos.base.' + a[0], a[1] + ' (base)', f.atributos && f.atributos.base ? f.atributos.base[a[0]] : null, 1, 30) + '</span>' : '') +
            '</div>';
        }).join('') + '</div>',
        { nota: f.atributos && f.atributos.migradoTotal ? 'Total migrado da ficha atual: a raça, o nível e os efeitos de técnicas e cartas já estão dentro do número digitado.' : '' });

        // ---- perícias: 4 círculos de grau, o atributo usado e o total
        var graus = lista(D.graus && D.graus.rotulos), bonus = lista(D.graus && D.graus.bonus);
        // o Ofício(X) genérico da v2: a migração não escolhe qual dos três Ofícios
        // recebe o grau (pendência, escolha do jogador). Sem isto o grau sumia do
        // desenho: os três ficam com 0 círculos. Fica à vista junto deles.
        var iOf = -1;
        lista(f.migracao && f.migracao.pendencias).forEach(function (p, i) { if (iOf < 0 && obj(p) && p.campo === 'pericias.oficio') iOf = i; });
        var gOf = iOf >= 0 ? Number(f.migracao.pendencias[iOf].grau) || 0 : 0;
        var seloOf = gOf > 0 ? selo('aviso', 'grau a escolher', 'A ficha atual tinha um Ofício(X) genérico com grau ' + gOf +
          (graus[gOf] ? ' (' + graus[gOf] + ')' : '') + '; escolha qual Ofício recebe o grau.') : '';
        function pericia(p) {
          var no = nos['pericia.' + p.id + '.total'];
          var g = f.pericias ? Number(f.pericias[p.id]) || 0 : 0;
          var at = no && no.escolha ? no.escolha.usado : p.modo === 'fixo' ? p.atributos[0] : p.modo === 'porArma' ? 'arma' : p.modo === 'dado' ? 'dado' : '';
          // dois atributos (03 §10): "usa o maior entre Mod.X e Mod.Y" ou "usa Mod.X (escolhido)"
          var atTit = p.modo === 'maior' ? (no && no.escolha && no.escolha.motivo ? no.escolha.motivo :
            'usa o maior entre ' + p.atributos.map(function (a) { return 'Mod.' + a; }).join(' e ')) : p.modo === 'porArma' ? 'o atributo da arma' :
            p.modo === 'dado' ? 'só o dado, sem atributo (D8a)' : NOME_ATRIBUTO[at] || '';
          var atHTML = p.modo === 'maior' && no && no.escolha ? troca(no) : esc(at);
          var circ = '';
          for (var i = 1; i <= 4; i++) {
            var tit = (bonus[i] != null ? '+' + bonus[i] + ' ' : '') + (graus[i] || '');
            var bola = '<span class="' + P + '-grau' + (i <= g ? ' on' : '') + '"' + (edP ? '' : ' title="' + esc(tit) + '"') + '></span>';
            // edição: cada círculo é um botão (vira o grau i; o último aceso apaga a si mesmo)
            circ += edP ? '<button type="button" class="ke-ed-grau" data-ed-grau="' + esc(p.id) + '" data-grau="' + i + '"' +
              ' data-campo="ed-pericias.' + esc(p.id) + '-' + i + '" aria-pressed="' + (i <= g) + '"' +
              ' aria-label="' + esc(p.nome + ': grau ' + i + (graus[i] ? ', ' + KhEdicao.rotuloGrau(i) : '') + (bonus[i] != null ? ' (+' + bonus[i] + ')' : '')) + '"' +
              ' title="' + esc(tit + (i === g ? ' · clique para baixar a ' + KhEdicao.rotuloGrau(i - 1) : ' · clique para marcar')) + '">' + bola + '</button>' : bola;
          }
          return '<div class="' + P + '-per" data-campo="pericia-' + p.id + '">' +
            '<span class="' + P + '-per-graus" role="' + (edP ? 'group' : 'img') + '" aria-label="' + esc((edP ? p.nome + ': grau ' : 'Grau ') + g + ' de 4' + (graus[g] ? ': ' + graus[g] : '')) + '">' + circ + '</span>' +
            // o selo (decisão, pendente…) vai junto do nome; a caixa de total fica só com o número
            '<span class="' + P + '-per-nome">' + esc(p.nome) + (no ? C.selosHTML(no.selos) : '') + (/^oficio-/.test(p.id) ? seloOf : '') +
              (no ? C.situacionaisHTML(no) : '') + '</span>' +
            '<span class="' + P + '-per-at" title="' + esc(atTit) + '">' + atHTML + '</span>' +
            '<span class="' + P + '-per-total">' + conta('pericia.' + p.id + '.total', { texto: no && typeof no.valor === 'number' ? modTxt(no) : null, semSelos: true, semSituacoes: true }) + '</span></div>';
        }
        var pers = lista(D.pericias);
        // a pendência do Ofício(X) no Ensaio: o seletor dos 3 Ofícios aplica o grau e
        // fecha a pendência, num passo (auditoria B)
        var edOf = edP && gOf > 0 ? ' <label class="ke-ed-of">O grau vai para <select class="ke-ed ke-ed-sel ke-ed-of-sel"' +
          edAttrs('migracao.oficio', 'O grau vai para qual Ofício') + '><option value="" selected>(escolher)</option>' +
          KhEdicao.oficios().map(function (id) {
            var px = pers.filter(function (x) { return x.id === id; })[0];
            return '<option value="' + esc(id) + '">' + esc(px ? px.nome : id) + '</option>';
          }).join('') + '</select></label>' : '';
        // duas colunas como no A4: Atacar a Iniciativa | Conhecimento ao Ofício
        var corte = pers.map(function (p) { return p.id; }).indexOf('conhecimento');
        if (corte < 0) corte = Math.ceil(pers.length / 2);
        // as duas colunas do Núcleo (03 §10): Perícias e, embaixo delas, a Capacidade |
        // Recursos e, embaixo, Evasão, CD e Movimento (a Capacidade fica à esquerda
        // deles). O drawer empilha na ordem dele (css: Recursos, Evasão, Capacidade, Perícias)
        h += '<div class="' + P + '-duas"><div class="' + P + '-col ' + P + '-col-pers">';
        h += moldura('pericias', 'Perícias', '<div class="' + P + '-pers"><div class="' + P + '-pers-col">' + pers.slice(0, corte).map(pericia).join('') +
          '</div><div class="' + P + '-pers-col">' + pers.slice(corte).map(pericia).join('') + '</div></div>',
        { extra: '<span class="' + P + '-legenda">' + bonus.slice(1).map(function (b, i) { return esc('+' + b + ' ' + (graus[i + 1] || '')); }).join(' · ') + '</span>',
          nota: gOf > 0 ? 'Pendência da migração: a ficha atual tinha um Ofício(X) genérico com grau ' +
            nEstado('migracao.pendencias.' + iOf + '.grau', gOf) + (graus[gOf] ? ' (' + esc(graus[gOf]) + ')' : '') +
            '. Escolha qual Ofício (Engenharia, Ferraria ou Alquimia) recebe o grau.' + edOf : '' });
        // ---- capacidade: Equipamentos e Bugigangas com régua e Sobrepeso (embaixo das perícias, 03 §10)
        h += moldura('capacidade', 'Capacidade', capacidade(res, C, ctx), { ico: img(ctx, 'mochila', P + '-tit-img') });
        h += '</div><div class="' + P + '-col ' + P + '-col-rec">';

        // ---- recursos: atual / máx., com as cores de recurso (D28)
        var rc = f.recursos || {};
        function barra(atual, max, cls) {
          var pc = typeof max === 'number' && max > 0 && typeof atual === 'number' ? Math.max(0, Math.min(1, atual / max)) * 100 : 0;
          return '<span class="' + P + '-barra ' + cls + '" aria-hidden="true"><span class="' + P + '-barra-fill" style="width:' + fmtPc(pc) + '%"></span></span>';
        }
        // a troca manual do atributo (KhTroca: perícia de dois atributos, CD, Stamina e
        // Éter; 03 §11): o MESMO componente em todo lugar. Leitura: a sigla usada, com
        // "escolhido" quando o jogador fixou e o motivo na dica; Ensaio: o seletor,
        // padrão "maior (X)". comRotulo: "Atributo" antes (recursos e CD)
        function troca(no, comRotulo) {
          var e = no && no.escolha;
          if (!e || !e.chave) return '';
          var corpo = edP
            ? edAttr('troca.' + e.chave, (KhEdicao.campo('troca.' + e.chave) || {}).rotulo || 'Atributo', e.atributos,
              e.trocado ? e.usado : '', e.trocado ? maiorAttr(nos, e.atributos) : e.usado)
            : esc(e.usado) + (e.trocado ? ' <span class="kh-troca-marca">escolhido</span>' : '');
          var t = '<span class="kh-troca' + (e.trocado ? ' kh-troca-fixa' : '') + '" data-troca="' + esc(e.chave) + '"' +
            (edP ? '' : ' title="' + esc(e.motivo) + '"') + '>' + corpo + '</span>';
          return comRotulo ? '<span class="' + P + '-par kh-troca-l"><span class="' + P + '-rot">Atributo</span>' + t + '</span>' : t;
        }
        function recurso(id, nome, icone, extra) {
          var x = rc[id] || {}, no = nos['recurso.' + id + '.max'];
          return '<div class="' + P + '-rec ' + P + '-rec-' + id + '" data-campo="' + id + '">' + img(ctx, icone, P + '-rec-img') +
            '<span class="' + P + '-rec-nome">' + esc(nome) + '</span>' +
            '<span class="' + P + '-rec-num"><span class="' + P + '-rot">Atual</span>' + num('recursos.' + id + '.atual', x.atual, nome + ' atual', -9999, 9999) +
            '<span class="' + P + '-barra-sep">/</span><span class="' + P + '-rot">Máx.</span>' + conta('recurso.' + id + '.max') + '</span>' +
            barra(x.atual, no && no.valor, P + '-barra-' + id) + (extra || '') + '</div>';
        }
        var noCl = nos['recurso.classe.max'];
        var recClasse;
        if (noCl && noCl.semContador) {
          // D105: o recurso da classe não é contador (Espadachim, Teurgo): as características, sem número
          recClasse = '<div class="' + P + '-rec ' + P + '-rec-classe ' + P + '-rec-sem" data-campo="recurso-classe"><span class="' + P + '-rec-ico">' + SVG_ACOES + '</span>' +
            '<span class="' + P + '-rec-nome">Recurso de Classe <span class="' + P + '-sub">sem contador</span></span>' +
            '<span class="' + P + '-rec-txt">' + conta('recurso.classe.max', { texto: lista(noCl.itens).map(semEmoji).join(' · ') }) + '</span></div>';
        } else {
          var nomeCl = noCl ? semEmoji(str(noCl.rotulo).replace(/\s*máx\.?$/i, '')) : '';
          var digitado = obj(rc.classe) ? semEmoji(rc.classe.nome) : '';
          if (noCl && !noCl.medidor && digitado) nomeCl = digitado;
          recClasse = '<div class="' + P + '-rec ' + P + '-rec-classe" data-campo="recurso-classe"><span class="' + P + '-rec-ico">' + SVG_ACOES + '</span>' +
            '<span class="' + P + '-rec-nome">Recurso de Classe' + (nomeCl ? ' <span class="' + P + '-sub">' + esc(nomeCl) + '</span>' : '') +
            (noCl && !noCl.medidor && digitado ? ' <span class="' + P + '-sub">(nome digitado na ficha atual; sem nome no contrato)</span>' : '') + '</span>' +
            '<span class="' + P + '-rec-num"><span class="' + P + '-rot">Atual</span>' +
              num('recursos.classe.atual', obj(rc.classe) ? rc.classe.atual : null, 'Recurso de Classe atual', -9999, 9999) +
            '<span class="' + P + '-barra-sep">/</span><span class="' + P + '-rot">Máx.</span>' + conta('recurso.classe.max') + '</span>' +
            barra(obj(rc.classe) ? rc.classe.atual : null, noCl && noCl.valor, P + '-barra-classe') + '</div>';
        }
        var sau = rc.saude || {}, sta = rc.stamina || {};
        h += moldura('recursos', 'Recursos',
          // D15: a temporária (não soma, fica a maior; gasta primeiro; some no descanso longo): na página com o Ensaio, o passo (o drawer segue só com os atuais e Sins)
          recurso('saude', 'Saúde', 'saude', edP || sau.temporaria ? '<span class="' + P + '-rec-extra"><span class="' + P + '-rot">Temporária</span>' +
            (edP ? edPasso('recursos.saude.temporaria', 'Saúde temporária', Number(sau.temporaria) || 0, 0, 9999) : nEstado('recursos.saude.temporaria', sau.temporaria)) + '</span>' : '') +
          recurso('stamina', 'Stamina', 'stamina', '<span class="' + P + '-rec-extra">' +
            (sta.comprometida ? '<span class="' + P + '-rot">Comprometida</span>' + nEstado('recursos.stamina.comprometida', sta.comprometida) + ' ' : '') +
            '<span class="' + P + '-rot">Disponível</span>' + conta('recurso.stamina.disponivel') + troca(nos['recurso.stamina.max'], true) + '</span>') +
          recurso('eter', 'Éter', 'eter', troca(nos['recurso.eter.max']) ? '<span class="' + P + '-rec-extra">' + troca(nos['recurso.eter.max'], true) + '</span>' : '') + recClasse +
          alertasRecurso(res));

        // ---- derivados: Evasão, CD, Movimento, Ações, Sins
        function tile(campo, rot, icone, corpo) {
          return '<div class="' + P + '-der" data-campo="' + campo + '">' + icone + '<span class="' + P + '-der-rot">' + esc(rot) + '</span><span class="' + P + '-der-val">' + corpo + '</span></div>';
        }
        h += moldura('derivados', 'Evasão, CD e Movimento', '<div class="' + P + '-ders">' +
          tile('evasao', 'Evasão', img(ctx, 'evasao', P + '-der-img'),
            '<span class="' + P + '-par"><span class="' + P + '-rot">Passiva</span>' + conta('evasao.passiva') + '</span>' +
            '<span class="' + P + '-par"><span class="' + P + '-rot">Ativa</span>' + conta('evasao.ativa') + '</span>') +
          tile('cd', 'CD', img(ctx, 'cd', P + '-der-img'), conta('cd') + troca(nos.cd, true)) +
          tile('movimento', 'Movimento', img(ctx, 'movimento', P + '-der-img'), conta('movimento', { un: ' m' })) +
          tile('acoes', 'Ações', '<span class="' + P + '-der-ico">' + SVG_ACOES + '</span>', conta('acoes')) +
          tile('sins', 'Sins', img(ctx, 'sins', P + '-der-img'), num('inventario.sins', f.inventario ? f.inventario.sins || 0 : 0, 'Sins', 0, 999999999)) +
          '</div>');

        h += '</div></div>';

        // ---- Armadura e resistências
        h += moldura('armadura', 'Armadura e Resistência', resistencias(res, C, D),
          { ico: img(ctx, 'armadura', P + '-tit-img'), nota: 'R = resistência, I = imunidade, V = vulnerabilidade, Ae = armadura específica; a redução junta Ar, Ae do tipo, da categoria e de Todos.' });

        // ---- Marcas da Vhelor: OCULTA em todo modo, também no Ensaio; só aparece com 1
        // ou mais (M5; o Pedro, 03 §10: "vital que esteja oculta por padrão"). É estado:
        // no Ensaio, o − e o + só quando já há marca (o ganho por item vem na F6)
        var vh = f.vhelor && Number(f.vhelor.marcas) || 0;
        if (vh >= 1) {
          h += moldura('vhelor', 'Marcas da Vhelor', '<p class="' + P + '-vhelor">' + (edP ? edPasso('vhelor.marcas', 'Marcas da Vhelor', vh, 0, 7) : nEstado('vhelor.marcas', vh)) +
            '<span class="' + P + '-sub"> de 7</span>' +
            (f.vhelor && f.vhelor.abstinente ? ' ' + selo('aviso', 'em abstinência') : '') + '</p>',
          { cls: P + '-bloco-vhelor' });
        }
        // ---- imunidade a condição e idiomas: só quando há (na edição, sempre)
        var imc = lista(f.imunidadesCondicao), idi = lista(f.idiomas);
        function nomeLivre(x) { return semEmoji(obj(x) ? x.nome || x.id : x); }
        if (edP) {
          h += moldura('outros-nucleo', 'Imunidades e idiomas', '<dl class="' + P + '-ident-grade">' +
            idCampo('imunidades', 'Imunidade a condição', edImunes(ctx, f)) +
            idCampo('idiomas', 'Idiomas', edTexto('idiomas', 'Idiomas (separados por vírgula)', idi.map(nomeLivre).join(', '), KhEdicao.MAX_LISTA)) + '</dl>',
          { nota: 'Idiomas separados por vírgula.' });
        } else if (imc.length || idi.length) {
          h += moldura('outros-nucleo', 'Imunidades e idiomas', '<dl class="' + P + '-ident-grade">' +
            (imc.length ? idCampo('imunidades', 'Imunidade a condição', esc(imc.map(function (x) { return nomeImune(ctx, x); }).join(', '))) : '') +
            (idi.length ? idCampo('idiomas', 'Idiomas', esc(idi.map(nomeLivre).join(', '))) : '') + '</dl>');
        }
        h += avisos(res, C);
        return h;
      };
      // condições que o motor liga sozinho pelos recursos (Oco, Exaurido…)
      function alertasRecurso(res) {
        var al = lista(res.av.alertas).filter(function (a) { return a.recurso; });
        if (!al.length) return '';
        var pend = lista(res.ficha.migracao && res.ficha.migracao.pendencias);
        return '<ul class="' + P + '-alertas">' + al.map(function (a) {
          var daMigracao = pend.some(function (p) { return p.campo === 'recursos.' + a.recurso; });
          return '<li>' + esc(semEmoji(a.msg)) + (daMigracao ? ' <span class="' + P + '-sub">(pode ser efeito da migração: a ficha atual tinha 0/0)</span>' : '') + '</li>';
        }).join('') + '</ul>';
      }

      // pre: prefixo do data-campo das linhas (no Bazar, 'carga-', porque lá
      // "bugigangas" e "equipamentos" são as seções de itens da pág. 4)
      function capacidade(res, C, ctx, pre) {
        pre = pre || '';
        var nos = res.av.nos, cg = nos.carga && nos.carga.extra;
        function linha(k, rot) {
          var col = cg && cg[k];
          var reg = '';
          if (col) {
            var total = 2 * col.max;
            var ok = total > 0 ? Math.min(col.usado, col.max) / total * 100 : 0;
            var exc = total > 0 ? Math.max(0, Math.min(col.usado, total) - col.max) / total * 100 : 0;
            var est = col.estado === 'leve' ? 'Sobrepeso Leve' : col.estado === 'extremo' ? 'Sobrepeso Extremo' : '';
            reg = '<span class="kh-regua-linha"><span class="kh-regua" role="meter" aria-label="' + esc(rot) + '" aria-valuemin="0"' +
              ' aria-valuemax="' + col.max + '" aria-valuenow="' + col.usado + '" aria-valuetext="' + esc(col.usado + ' de ' + col.max + ' ' + rot.toLowerCase() + (est ? ', ' + est : '')) + '"' +
              (col.estado === 'extremo' ? ' data-estado="extremo"' : '') + '>' +
              '<span class="kh-regua-ok" style="width:' + fmtPc(ok) + '%"></span>' +
              (exc > 0 ? '<span class="kh-regua-exc" style="width:' + fmtPc(exc) + '%;left:50%"></span>' : '') +
              '<span class="kh-regua-marco" aria-hidden="true"></span>' +
              (col.usado > total ? '<span class="kh-regua-mais">+' + (col.usado - total) + '</span>' : '') + '</span></span>';
          }
          return '<div class="' + P + '-cap ' + P + '-cap-' + (col ? col.estado : 'ok') + '" data-campo="' + pre + k + '">' +
            '<span class="' + P + '-cap-nome">' + esc(rot) + '</span>' +
            '<span class="' + P + '-cap-num"><span class="' + P + '-rot">Qtd</span>' + (col ? C.conta('carga', { texto: fmt(col.usado) }) : vazio()) +
            '<span class="' + P + '-barra-sep">/</span><span class="' + P + '-rot">Peso Máximo</span>' + C.conta('capacidade.' + k) + '</span>' + reg + '</div>';
        }
        return linha('equipamentos', 'Equipamentos') + linha('bugigangas', 'Bugigangas') +
          '<p class="' + P + '-cap-estado" data-campo="carga"><span class="' + P + '-rot">Estado</span>' +
          C.conta('carga', { texto: ESTADO_CARGA[nos.carga && nos.carga.valor] || C.valorNo(nos.carga) }) + '</p>';
      }

      function resistencias(res, C, D) {
        var nos = res.av.nos, conta = C.conta;
        var cats = obj(D.defesa) && obj(D.defesa.categorias) ? D.defesa.categorias : {};
        var usados = {};
        var grupos = ['ordinario', 'elemental', 'biologico', 'mistico'].map(function (c) {
          var tipos = lista(cats[c]);
          tipos.forEach(function (t) { usados[t] = 1; });
          return [c, tipos];
        });
        // Outros (Força, Primordial): a 5ª categoria do contrato rev. 7, sem Ae de categoria
        grupos.push(['outros', TIPOS.map(function (t) { return t[0]; }).filter(function (t) { return !usados[t]; })]);
        var nomeTipo = {};
        TIPOS.forEach(function (t) { nomeTipo[t[0]] = t[1]; });
        function flag(fam, t, letra) {
          var no = nos[fam + '.' + t];
          return '<span class="' + P + '-flag' + (no && no.valor ? ' on' : '') + '">' + conta(fam + '.' + t, { texto: no && no.valor ? letra : '·', semSelos: true }) + '</span>';
        }
        var topo = '<div class="' + P + '-arm-topo">' +
          '<span class="' + P + '-par" data-campo="ar"><span class="' + P + '-rot">Armadura (Ar)</span>' + conta('ar') + '</span>' +
          '<span class="' + P + '-par" data-campo="ae-todos"><span class="' + P + '-rot">Ae(Todos)</span>' + conta('ae.todos') + '</span></div>';
        return topo + '<div class="' + P + '-res-cats">' + grupos.map(function (g) {
          if (!g[1].length) return '';
          return '<div class="' + P + '-res-cat" data-categoria="' + g[0] + '">' +
            '<div class="' + P + '-res-cab"><span class="' + P + '-res-cat-nome">' + esc(NOME_CATEGORIA[g[0]]) + '</span>' +
            (g[0] !== 'outros' ? '<span class="' + P + '-par" data-campo="ae-' + g[0] + '"><span class="' + P + '-rot">Ae</span>' + conta('ae.' + g[0]) + '</span>'
              : '<span class="' + P + '-sub">sem Ae de categoria</span>') + '</div>' +
            '<div class="' + P + '-res-tab"><span class="' + P + '-res-h">Tipo</span><span class="' + P + '-res-h">R</span><span class="' + P + '-res-h">I</span>' +
            '<span class="' + P + '-res-h">V</span><span class="' + P + '-res-h">Ae</span><span class="' + P + '-res-h">Red.</span>' +
            g[1].map(function (t) {
              return '<div class="' + P + '-res-lin" data-campo="resistencia-' + t + '"><span class="' + P + '-tipo ' + P + '-tipo-' + t + '">' + esc(nomeTipo[t] || t) + '</span>' +
                flag('resistencia', t, 'R') + flag('imunidade', t, 'I') + flag('vulnerabilidade', t, 'V') +
                '<span class="' + P + '-res-n">' + conta('ae.' + t) + '</span><span class="' + P + '-res-n">' + conta('defesa.' + t) + '</span></div>';
            }).join('') + '</div></div>';
        }).join('') + '</div>';
      }

      // avisos do motor e da migração, recolhidos: a MESMA lista da prévia
      // (KhPrevia.listaAvisos, fonte única), com o grau da pendência e o selo do alerta
      function avisos(res, C) {
        var av = KhPrevia && KhPrevia.listaAvisos ? KhPrevia.listaAvisos(res, C.rotuloSelo) : [];
        if (!av.length) return '';
        return '<details class="' + P + '-avisos" data-campo="avisos"><summary>Avisos do motor e da migração (' + av.length + ')</summary><ul>' +
          av.map(function (x) { return '<li>' + esc(semEmoji(x)) + '</li>'; }).join('') + '</ul></details>';
      }

      // ======================================================================
      // 2. Técnicas & Marcas (A4 pág. 2)
      // ======================================================================
      function rotuloRamo(ramo, comCor) {
        return '<span class="' + P + '-tec-ramo"' + (comCor ? ' style="--' + P + '-ramo: var(--ramo-' + esc(ramo.classe) + '-' + esc(ramo.chave) + ')"' : '') + '>' +
          '<svg class="' + P + '-svg" aria-hidden="true" focusable="false"><use href="' + PREFIXO_GLIFO_RAMO + esc(ramo.chave) + '"/></svg>' +
          esc(ramo.nome) + '</span>';
      }
      // o contador de usos (data/usos.json): só nos períodos que um descanso devolve
      // (KhEdicao.USOS_DA_FICHA) e só em entrada da ficha (o estado mora nela). O
      // máximo sai da fórmula lida do texto; a conta e o trecho vão na dica.
      // item: true = o item do inventário (data/usos.json itens; 03 §19)
      function usosHTML(e, ctx, item) {
        var dono = obj(e) ? e.uid || e.ident : null, tab = item ? ctx.usosItens : ctx.usos;
        var reg = tab && dono && e.id ? tab[e.id] : null;
        if (!obj(reg) || !KhEdicao || !KhEdicao.USOS_DA_FICHA[reg.periodo]) return '';
        var volta = KhEdicao.USOS_DA_FICHA[reg.periodo], por = reg.periodo === 'dia' ? 'por dia' : 'por ' + volta;
        var mx = item ? KhEdicao.maxDoItem(reg, e, ctx.ficha, ctx.nos) : KhEdicao.maxUsos(reg, ctx.ficha, ctx.nos), g = KhEdicao.gastosDe(e);
        if (!mx || !ctx.C) {
          return '<div class="' + P + '-usos" data-campo="usos"><span class="' + P + '-rot">Usos</span><span class="' + P + '-sub">' +
            esc(reg.max.texto + ' ' + por) + ': falta um número na ficha</span></div>';
        }
        var resta = Math.max(0, mx.valor - g);
        // o máximo com a conta (o mesmo componente dos outros números): as parcelas e o trecho do texto
        var parc = mx.partes.filter(function (x) { return typeof x.valor === 'number'; });
        var no = { rotulo: 'Usos máx.', valor: mx.valor,
          formula: { simbolica: parc.map(function (x) { return x.rotulo || fmt(x.valor); }).join(' + ') + (mx.qtd ? ' × ' + mx.qtd + ' unidades' : ''),
            numerica: '= ' + (function () {
              var b = parc.map(function (x) { return fmt(x.valor); }).join(' + ');
              if (mx.qtd) return (parc.length > 1 ? '(' + b + ')' : b) + ' × ' + mx.qtd + ' = ';
              return parc.length > 1 ? b + ' = ' : '';
            })() + fmt(mx.valor) },
          termos: parc.length > 1 ? parc.map(function (x) { return { rotulo: x.rotulo || 'do texto', valor: x.valor, op: 'soma', ativo: true }; }) : [],
          lembretes: [{ msg: '«' + reg.trecho + '», volta no ' + volta }] };
        var pips = '';
        for (var i = 0; i < Math.min(mx.valor, 12); i++) pips += '<span class="' + P + '-usos-pip' + (i < resta ? ' ' + P + '-usos-tem' : '') + '"></span>';
        var bts = '';
        if (ctx.editar) {
          bts = '<button type="button" class="kh-btn ' + P + '-usos-usar" data-ed-acao="uso.gastar" data-ed-arg="' + esc(dono) + '"' + (resta <= 0 ? ' disabled' : '') + '>Usar</button>' +
            '<button type="button" class="kh-btn ' + P + '-usos-volta" data-ed-acao="uso.devolver" data-ed-arg="' + esc(dono) + '"' + (g <= 0 ? ' disabled' : '') +
            ' title="Devolver um uso" aria-label="Devolver um uso">↺</button>';
        }
        return '<div class="' + P + '-usos" data-campo="usos"><span class="' + P + '-rot">Usos</span>' +
          '<span class="' + P + '-usos-pips" role="img" aria-label="' + esc(resta + ' de ' + mx.valor + ' restantes') + '">' + pips + '</span>' +
          '<span class="' + P + '-sub">de</span>' + ctx.C.conta('usos.' + e.id, { no: no, semSelos: true }) +
          '<span class="' + P + '-sub">' + esc(por) + '</span>' + bts + '</div>';
      }
      // o nome do campo da variante na raça: o título do bloco na página dela (Estilo de
      // Vida, Clãs Ancestrais, Subespécie, Linhagem Réptil); sem ele, o genérico
      function rotuloVariante(ctx, idt, padrao) {
        var r = obj(idt) && obj(idt.raca) && idt.raca.id ? ctx.racas[idt.raca.id] : null;
        var t = r && obj(r.variantes) ? semEmoji(r.variantes.titulo).replace(/^Escolha (?:uma?|o|a)\s+/i, '').trim() : '';
        return t ? t.charAt(0).toUpperCase() + t.slice(1) : padrao;
      }
      function cardTecnica(it, ctx, op) {
        op = op || {};
        var e = it.e, c = it.c;
        var nome = c ? semEmoji(c.nome) : semEmoji(e.cache && e.cache.nome) || '(sem nome)';
        // a corrupção: o custo é o número da tabela ("-1"), que o efeito não repete
        // (e um efeito pode começar por "-1 Constituição": nada sai do texto)
        var corr = e.tipo === 'corrupcao';
        var custo = c && c.custoTexto ? (corr ? 'Custo ' : '') + semEmoji(c.custoTexto) : '';
        // o resumo das Ultimates começa por "ULTIMATE" e repete o custo: os dois saem
        var texto = c ? (corr ? semEmoji(c.resumo) : semPrefixo(semEmoji(c.resumo).replace(/^\s*ULTIMATE\b\s*/, ''), c.custoTexto)) : (e.cache && e.cache.resumo) || '';
        var ramo = c && c.ramo ? ctx.ramos[c.ramo] : null;
        var meta = '';
        if (op.tipo) meta += '<span class="' + P + '-tec-tipo">' + esc(op.tipo) + '</span>';
        if (ramo && ramo.chave) meta += rotuloRamo(ramo, false);
        if (op.tier) meta += '<span class="' + P + '-tec-tier" data-campo="tier">' + esc(op.tier) + '</span>';
        if (!c) {
          var o = e.orfao || {};
          meta += selo('orfa', 'órfã', 'Sem par no catálogo' + (o.motivo ? ' (' + o.motivo + (lista(o.candidatos).length ? ': ' + o.candidatos.join(', ') : '') + ')' : '') + '. Mostra o texto salvo na ficha.');
        }
        if (op.destrava && op.destrava > op.nivel) meta += selo('trava', 'destrava no nível ' + op.destrava, 'Acima do nível do personagem');
        // efeito com número no texto que o motor ainda não lê (aguardando o balanceamento): nunca calado
        var fora = e.id && KhRegras.lembreteForaDasContas ? KhRegras.lembreteForaDasContas(e.id) : null;
        if (fora) meta += selo('aviso', 'fora das contas: ' + KhRegras.dados().catalogo.foraDasContas[e.id].join(', '), fora);
        var estilo = ramo && ramo.chave ? ' style="--' + P + '-ramo: var(--ramo-' + esc(ramo.classe) + '-' + esc(ramo.chave) + ')"' : '';
        return '<article class="' + P + '-tec' + (ramo ? ' ' + P + '-tec-de-ramo' : '') + (!c ? ' ' + P + '-orfa' : '') + (op.destrava && op.destrava > op.nivel ? ' ' + P + '-acima' : '') + '"' +
          ' data-moldura data-tipo="' + esc(e.tipo) + '"' + (e.id ? ' data-id="' + esc(e.id) + '"' : '') + (!c ? ' data-orfa' : '') + estilo + '>' +
          '<header class="' + P + '-tec-cab"><h4 class="' + P + '-tec-nome">' + esc(nome) + '</h4>' +
          (custo ? '<span class="' + P + '-tec-custo" data-campo="custo">' + esc(custo) + '</span>' : '') + '</header>' +
          (meta ? '<div class="' + P + '-tec-meta">' + meta + '</div>' : '') + usosHTML(e, ctx) +
          '<p class="' + P + '-tec-txt">' + (texto ? textoRico(texto) : vazio()) + '</p></article>';
      }
      function molduraVazia(nivelDestrava, nivel, cls) {
        var trava = nivelDestrava && nivelDestrava > nivel;
        return '<div class="' + P + '-tec ' + P + '-tec-vazia' + (cls ? ' ' + cls : '') + (trava ? ' ' + P + '-travada' : '') + '" data-moldura data-vazia' + (trava ? ' data-destrava="' + nivelDestrava + '"' : '') + '>' +
          (trava ? '<span class="' + P + '-trava-txt">destrava no nível ' + esc(nivelDestrava) + '</span>' : '<span class="' + P + '-vazia-txt">vazia</span>') + '</div>';
      }
      // o bloco próprio da raça (F4.6f, 03 §10): a tabela de corrupção do Corrompido
      // e as tecnologias do Autômato saem de Diversas só na raça que as tem no bloco
      // (data/racas/*.json); nas outras raças, seguem em Diversas como antes
      function tipoDaRaca(ctx, idt) {
        var r = obj(idt.raca) && idt.raca.id && obj(ctx.racas) ? ctx.racas[idt.raca.id] : null;
        if (!obj(r)) return null;
        if (obj(r.corrupcao)) return { tipo: 'corrupcao', r: r };
        if (obj(r.tecnologias)) return { tipo: 'tecnologia', r: r };
        return null;
      }
      // Corrupção: os poderes e adversidades da ficha, com custo e texto; a soma dos
      // custos e o máximo do nível (verbatim da tabela), sem trava nem juízo (D12)
      function blocoCorrupcao(itens, r, nivel, ctx) {
        var soma = 0, conta = 0;
        itens.forEach(function (it) { if (it.c && typeof it.c.custo === 'number' && isFinite(it.c.custo)) { soma += it.c.custo; conta++; } });
        var max = lista(r.corrupcao.maximoPorNivel).filter(function (x) { return obj(x) && Number(x.nivel) === nivel; })[0];
        var extra = '<span class="' + P + '-par" data-campo="corrupcao-soma"><span class="' + P + '-rot">Soma dos custos</span>' +
          '<span class="' + P + '-n">' + esc(conta ? (soma > 0 ? '+' + soma : String(soma)) : '—') + '</span></span>' +
          (max ? '<span class="' + P + '-par" data-campo="corrupcao-maximo"><span class="' + P + '-rot">Máximo no nível ' + esc(max.nivel) + '</span>' +
            '<span class="' + P + '-n">' + esc(max.maximo) + '</span></span>' : '');
        var corpo = '<div class="' + P + '-tecs">' + (itens.length ? itens.map(function (it) {
          return cardTecnica(it, ctx, { tipo: !it.c ? NOME_DIVERSA.corrupcao : it.c.grupo === 'adversidade' ? 'Adversidade' : 'Poder' });
        }).join('') : molduraVazia(null, nivel)) + '</div>';
        return moldura('corrupcao', 'Corrupção', corpo, { extra: extra, nota: 'Poderes e adversidades da tabela de corrupção do Corrompido.' });
      }
      // Tecnologias acopladas: cada uma com o Tier (data/catalogo/tecnologia.json), na ordem dos tiers
      function blocoTecnologias(itens, r, nivel, ctx) {
        var tec = r.tecnologias;
        var ord = itens.map(function (it, i) { return { it: it, i: i, t: it.c && typeof it.c.tier === 'number' ? it.c.tier : 99 }; })
          .sort(function (a, b) { return a.t - b.t || a.i - b.i; });
        var corpo = '<div class="' + P + '-tecs">' + (ord.length ? ord.map(function (o) {
          return cardTecnica(o.it, ctx, { tipo: NOME_DIVERSA.tecnologia, tier: o.it.c && o.it.c.tierTexto ? semEmoji(o.it.c.tierTexto) : '' });
        }).join('') : molduraVazia(null, nivel)) + '</div>';
        var nota = [tec.iniciais, tec.limite ? 'Limite de tecnologias equipadas: ' + tec.limite + '.' : '', tec.substituicao]
          .filter(function (x) { return !!str(x).trim(); }).map(function (x) { return esc(semEmoji(x)); }).join(' ');
        return moldura('tecnologias', 'Tecnologias acopladas', corpo, { nota: nota });
      }
      RENDER.tecnicas = function (res, C, ctx) {
        var f = res.ficha, nivel = Number(f.meta && f.meta.nivel) || 1, idt = f.identidade || {};
        var g = { gerais: [], t1: [], t2: [], t3: [], marcas: [], diversas: [], raca: [] };
        var daRaca = tipoDaRaca(ctx, idt);
        var vistos = {};
        // variante e subespécie da identidade entram em Diversas (o card da raça)
        ['variante', 'subespecie'].forEach(function (k) {
          var r = idt[k];
          if (!obj(r) || !r.id) return;
          var c = ctx.porId[k + ':' + r.id];
          vistos[k + ':' + r.id] = 1;
          // ident: o contador de usos mora na referência (03 §18)
          g.diversas.push({ e: { tipo: k, id: r.id, cache: { nome: r.nome }, ident: 'identidade.' + k, estado: r.estado }, c: c || null });
        });
        lista(f.entradas).forEach(function (e) {
          if (!obj(e) || TIPOS_TECNICA.indexOf(e.tipo) < 0) return;
          if (e.id && vistos[e.tipo + ':' + e.id]) return;
          var c = resolver(ctx, e);
          g[daRaca && e.tipo === daRaca.tipo ? 'raca' : grupoTecnica(e, c)].push({ e: e, c: c });
        });
        var dv = destravas(ctx, idt.classe && idt.classe.id);
        function grade(itens, minimo, op) {
          op = op || {};
          var n = Math.max(minimo, itens.length), h = '';
          for (var i = 0; i < n; i++) {
            var destrava = op.destravaDe ? op.destravaDe(i) : null;
            h += i < itens.length
              ? cardTecnica(itens[i], ctx, { nivel: nivel, destrava: destrava, tipo: op.tipo ? op.tipo(itens[i]) : '' })
              : molduraVazia(destrava, nivel);
          }
          return '<div class="' + P + '-tecs' + (op.cls ? ' ' + op.cls : '') + '">' + h + '</div>';
        }
        var h = '';
        h += moldura('tecnicas-gerais', 'Técnicas Gerais', grade(g.gerais, MOLDURAS.gerais));
        var tiers = [1, 2, 3].map(function (t) {
          var info = dv.tiers[t] || {}, itens = g['t' + t];
          var tit = t === 3 ? 'Tier 3 · Ultimates' : 'Tier ' + t;
          return '<div class="' + P + '-tier" data-campo="tier-' + t + '"><h4 class="' + P + '-tier-tit">' + esc(tit) +
            (info.nivel ? ' <span class="' + P + '-sub">nível ' + esc(info.nivel) + '+</span>' : '') + '</h4>' +
            grade(itens, info.n || MOLDURAS.tiers[t], { destravaDe: function () { return info.nivel || null; }, cls: P + '-tecs-tier' }) + '</div>';
        }).join('');
        var ramo = idt.ramo && idt.ramo.id ? ctx.ramos[idt.ramo.id] : null;
        h += moldura('tecnicas-ramo', 'Técnicas de Ramo', '<div class="' + P + '-tiers">' + tiers + '</div>',
          { extra: ramo && ramo.chave ? rotuloRamo(ramo, true) : '' });
        h += moldura('marcas', 'Marcas', grade(g.marcas, dv.nMarcas || MOLDURAS.marcas, { destravaDe: function (i) { return dv.marcas[i] || null; } }));
        h += moldura('tecnicas-diversas', 'Técnicas Diversas', grade(g.diversas, MOLDURAS.diversas, { tipo: function (it) {
          return it.e.tipo === 'variante' || it.e.tipo === 'subespecie' ? rotuloVariante(ctx, idt, NOME_DIVERSA[it.e.tipo] || '') : NOME_DIVERSA[it.e.tipo] || ''; } }),
          { nota: 'Traços, ' + rotuloVariante(ctx, idt, 'variante').toLowerCase() + ', tecnologias, corrupções e técnica de origem.' });
        if (daRaca) h += (daRaca.tipo === 'corrupcao' ? blocoCorrupcao : blocoTecnologias)(g.raca, daRaca.r, nivel, ctx);
        return h;
      };

      // ======================================================================
      // 3. Cartas, Lore & Outros (A4 pág. 3)
      // ======================================================================
      function cardCarta(e, ctx, C, nos) {
        var c = resolver(ctx, e);
        var rara = !!c && c.categoria === 'rara';
        var nome = c ? semEmoji(c.nome) : semEmoji(e.cache && e.cache.nome) || '(sem nome)';
        var cat = c ? str(c.categoria) : '';
        var ico = rara ? '<span class="' + P + '-carta-ico">' + SVG_RARA + '</span>'
          : CARTA_ICONE[cat] ? '<span class="' + P + '-carta-ico">' + img(ctx, CARTA_ICONE[cat], P + '-carta-img') + '</span>'
            : '<span class="' + P + '-carta-ico">' + SVG_UNIVERSAL + '</span>';
        // requisito: ok ou aviso, contra o Total do atributo (com a conta)
        var req = c ? lista(c.req) : [];
        var falta = req.filter(function (r) {
          var no = nos['atributo.' + r.attr + '.total'];
          return !no || typeof no.valor !== 'number' || no.valor < r.min;
        });
        var reqHTML = '';
        if (req.length) {
          reqHTML = '<p class="' + P + '-carta-req ' + P + '-req-' + (falta.length ? 'aviso' : 'ok') + '" data-campo="requisito">' +
            '<span class="' + P + '-req-txt">' + esc(c.reqTexto || req.map(function (r) { return r.attr + ' ' + r.min + '+'; }).join(', ')) + '</span>' +
            (falta.length ? ' <span class="' + P + '-req-marca">aviso:</span> ' + falta.map(function (r) {
              return '<span class="' + P + '-req-at">' + esc(r.attr) + ' ' + C.conta('atributo.' + r.attr + '.total') + '</span>';
            }).join(' ') : ' <span class="' + P + '-req-marca">ok</span>') + '</p>';
        } else if (c) {
          reqHTML = '<p class="' + P + '-carta-req ' + P + '-req-ok" data-campo="requisito"><span class="' + P + '-req-txt">sem requisito</span></p>';
        }
        var est = e.estado || {}, metaE = [];
        if (est.nivelAquisicao != null) metaE.push('nível ' + nEstado('entradas.' + e.uid + '.estado.nivelAquisicao', est.nivelAquisicao));
        if (est.posicaoNaMao != null) metaE.push(nEstado('entradas.' + e.uid + '.estado.posicaoNaMao', est.posicaoNaMao) + 'ª da mão');
        if (est.especial) metaE.push('carta especial');
        // efeito com número no texto que o motor ainda não lê (a rara nunca: o efeito é oculto)
        var fora = !rara && e.id ? KhRegras.lembreteForaDasContas(e.id) : null;
        var foraHTML = fora ? selo('aviso', 'fora das contas: ' + KhRegras.dados().catalogo.foraDasContas[e.id].join(', '), fora) : '';
        // RARA: nunca o efeito (D11, D33), nem o texto que a ficha atual guardou
        var corpo = rara ? '<p class="' + P + '-carta-oculta">Efeito oculto até a carta ser revelada.</p>'
          : '<p class="' + P + '-carta-txt">' + (c && c.resumo ? textoRico(c.resumo) : e.cache && e.cache.resumo ? textoRico(e.cache.resumo) : vazio()) + '</p>';
        return '<article class="' + P + '-carta ' + P + '-carta-' + esc(cat || 'orfa') + (rara ? ' ' + P + '-carta-rara' : '') + (!c ? ' ' + P + '-orfa' : '') + '" data-moldura' +
          (e.id ? ' data-id="' + esc(e.id) + '"' : '') + (rara ? ' data-rara' : '') + (!c ? ' data-orfa' : '') + '>' +
          '<div class="' + P + '-carta-cab">' + ico + '<span class="' + P + '-carta-cat">' + esc(CARTA_CATEGORIA[cat] || 'Carta') + '</span>' +
          (!c ? selo('orfa', 'órfã', 'Sem par no catálogo. Mostra o texto salvo na ficha.') : '') + foraHTML + '</div>' +
          reqHTML + '<h4 class="' + P + '-carta-nome">' + esc(nome) + '</h4>' + corpo + (rara ? '' : usosHTML(e, ctx)) +
          (metaE.length ? '<p class="' + P + '-carta-meta">' + metaE.join(' · ') + '</p>' : '') + '</article>';
      }
      RENDER.cartas = function (res, C, ctx) {
        var f = res.ficha, nos = res.av.nos, h = '';
        var cartas = lista(f.entradas).filter(function (e) { return obj(e) && e.tipo === 'carta'; });
        var n = Math.max(MOLDURAS.cartas, cartas.length), grade = '';
        for (var i = 0; i < n; i++) {
          grade += i < cartas.length ? cardCarta(cartas[i], ctx, C, nos)
            : '<div class="' + P + '-carta ' + P + '-carta-vazia" data-moldura data-vazia><span class="' + P + '-vazia-txt">moldura de carta</span></div>';
        }
        h += moldura('cartas', 'Cartas do Limiar', '<div class="' + P + '-cartas">' + grade + '</div>',
          { extra: '<span class="' + P + '-par" data-campo="limiar-saldo"><span class="' + P + '-rot">Pontos do Limiar</span>' + C.conta('limiar.saldo') + '</span>' });
        var queim = lista(f.limiar && f.limiar.queimadas);
        if (queim.length) {
          h += moldura('queimadas', 'Cartas queimadas', '<ul class="' + P + '-lista">' + queim.map(function (q, i) {
            var c = ctx.porId['carta:' + (obj(q) ? q.id : q)];
            return '<li>' + esc(c ? semEmoji(c.nome) : str(obj(q) ? q.id : q)) + (obj(q) && q.nivel != null ? ' <span class="' + P + '-sub">nível ' + nEstado('limiar.queimadas.' + i + '.nivel', q.nivel) + '</span>' : '') + '</li>';
          }).join('') + '</ul>');
        }
        // Abismo: dores e benefícios (qualquer jogador)
        var abismo = lista(f.entradas).filter(function (e) { return obj(e) && (e.tipo === 'dor' || e.tipo === 'beneficio'); });
        if (abismo.length) {
          h += moldura('abismo', 'Abismo', '<div class="' + P + '-tecs">' + abismo.map(function (e) {
            return cardTecnica({ e: e, c: resolver(ctx, e) }, ctx, { tipo: e.tipo === 'dor' ? 'Dor' : 'Benefício' });
          }).join('') + '</div>');
        }
        var lore = f.lore || {};
        function texto(campo, tit, v) {
          // edição (F4.6b): a caixa de texto, que grava ao sair dela
          if (ctx.editar === 'pagina' && KhEdicao) return moldura(campo, tit, edArea('lore.' + campo, tit, str(v), KhEdicao.MAX_LORE), { cls: P + '-bloco-lore' });
          return moldura(campo, tit, v && str(v).trim() ? '<p class="' + P + '-lore">' + esc(semEmoji(v)) + '</p>' : '<p class="' + P + '-nota">Em branco.</p>', { cls: P + '-bloco-lore' });
        }
        h += '<div class="' + P + '-lores">' + texto('historia', 'História', lore.historia) + texto('outros', 'Outros', lore.outros) + '</div>';
        return h;
      };

      // ======================================================================
      // 4. O Bazar (A4 pág. 4): o inventário da ficha, só leitura
      // ======================================================================
      // os efeitos do item que pedem a mesa (F6, tabela rev. 11): o situacional com o
      // interruptor (o mesmo do campo), o de evento, o do crítico e o dos aliados.
      // Só com o gatilho do item valendo (equipado, sintonizado...). O "sempre" já está
      // nas contas dos campos.
      var ROT_APLICA = { evento: 'No evento', critico: 'No crítico' };
      function efeitosItem(x, C, ctx) {
        var ms = lista(ctx.modsItens).filter(function (m) {
          return m.fonte && m.fonte.uid === x.uid && m.gatilhoVale && (m.situacional || m.aplica === 'evento' || m.aplica === 'critico' || m.para === 'aliados');
        });
        if (!ms.length) return '';
        var tx = function (m) { return KhRegras && KhRegras.textoMod ? KhRegras.textoMod(m, ctx.D) : str(m.alvo); };
        return '<ul class="' + P + '-item-efs" data-campo="efeitos">' + ms.map(function (m) {
          if (m.situacional) {
            return '<li class="kh-ef kh-ef-sit">' + C.situacionaisHTML({ situacionais: [{ uid: m.situacional.uid, chave: m.situacional.chave,
              texto: m.situacional.texto, ligado: m.situacional.ligado, item: m.fonte.nome, efeito: tx(m), curto: tx(m) }] }) + '</li>';
          }
          var quando = m.para === 'aliados' ? 'Nos aliados' + (m.alcance ? ' a até ' + m.alcance : '') : ROT_APLICA[m.aplica];
          var det = m.aplica === 'evento' ? m.evento : m.situacao;
          return '<li class="kh-ef kh-ef-' + esc(m.para === 'aliados' ? 'aliados' : m.aplica) + '"><span class="kh-ef-q">' + esc(quando) +
            (det ? ' (' + esc(det) + ')' : '') + ':</span> ' + esc(tx(m)) + (m.duracao ? ' <span class="kh-ef-d">por ' + esc(DURACAO[m.duracao] || m.duracao) + '</span>' : '') +
            botaoEvento(m, ctx) + '</li>';
        }).join('') + '</ul>';
      }
      // o evento que mexe na Saúde, Stamina ou Éter atual ganha o botão no Ensaio: a caixa
      // vem com o número do item, ou vazia para o que rolou (dado ou conta da mesa).
      // Evento com duração (temporário) espera os temporários da F6.
      function botaoEvento(m, ctx) {
        var r = /^recurso\.(saude|stamina|eter)\.atual$/.exec(str(m.alvo));
        if (!ctx.editar || !KhEdicao || m.aplica !== 'evento' || m.para !== 'portador' || !r || m.duracao || (m.op !== 'soma' && m.op !== 'fixa')) return '';
        var n = typeof m.valor === 'number' ? String(m.valor) : '';
        var rot = semEmoji(m.fonte && m.fonte.nome) || 'Item';
        return ' <span class="kh-ev"><input type="text" inputmode="numeric" class="ke-ed kh-ev-n" value="' + esc(n) + '"' +
          (n ? '' : ' placeholder="rolei"') + ' aria-label="' + esc(rot + ': valor do evento' + (n ? '' : ' (' + str(m.valor) + ')')) + '">' +
          '<button type="button" class="kh-btn kh-ev-bt" data-ed-evento="recursos.' + r[1] + '.atual" data-ed-op="' + esc(m.op) + '"' +
          ' data-ed-rotulo="' + esc(rot) + '">Aplicar</button></span>';
      }
      var DURACAO = { fimDoCombate: 'até o fim do combate', descansoLongo: 'até o próximo descanso longo', proximoDescansoLongo: 'no próximo descanso longo',
        proximoCombate: 'no próximo combate' };
      function itemHTML(x, C, nos, ctx) {
        var qtd = qtdDe(x);
        var marcas = (x.equipado ? selo('equipado', 'Equipado') : '') + (x.sintonizado ? selo('sintonizado', 'Sintonizado') : '') +
          (x.orfao ? selo('orfa', 'órfão', 'Item sem par no catálogo do Bazar') : '');
        var atq = '';
        var noA = nos['ataque.' + x.uid + '.atacar'];
        if (noA) {
          atq = '<div class="' + P + '-item-atq" data-campo="ataque">' +
            '<span class="' + P + '-par"><span class="' + P + '-rot">Atacar</span>' + C.conta('ataque.' + x.uid + '.atacar', { texto: modTxt(noA) }) + '</span>' +
            // a progressão da PMA é display do mesmo nó (a fórmula numérica a mostra)
            '<span class="' + P + '-par"><span class="' + P + '-rot">Progressão</span>' + C.conta('ataque.' + x.uid + '.atacar', { semSelos: true,
              texto: noA.progressao && noA.progressao.texto ? noA.progressao.texto : 'sem ações para atacar' }) + C.selosHTML(noA.selosProgressao) + '</span>' +
            '<span class="' + P + '-par"><span class="' + P + '-rot">Dano</span>' + C.conta('ataque.' + x.uid + '.dano') + '</span></div>';
        }
        var rar = rarDe(x.raridade);
        // as cargas sem período (03 §19): só descem; no 0 o item fica Esgotado
        var rgI = ctx.usosItens && x.id ? ctx.usosItens[x.id] : null, cargas = '', esgotado = false;
        if (obj(rgI) && obj(rgI.cargas) && KhEdicao && ctx.C) {
          var tot = KhEdicao.cargasDoItem(rgI, x), gs = Math.min(KhEdicao.cargasGastas(x), tot), resta = tot - gs;
          esgotado = resta <= 0;
          var noC = { rotulo: 'Cargas', valor: tot, formula: { simbolica: (rgI.cargas.aproximado ? '~' : '') + rgI.cargas.n + (qtd > 1 ? ' × ' + qtd + ' unidades' : ''),
            numerica: '= ' + (qtd > 1 ? rgI.cargas.n + ' × ' + qtd + ' = ' : '') + tot }, termos: [], lembretes: [{ msg: '«' + rgI.cargas.trecho + '»; não voltam no descanso' }] };
          var pipsC = '';
          for (var ic = 0; ic < Math.min(tot, 12); ic++) pipsC += '<span class="' + P + '-usos-pip' + (ic < resta ? ' ' + P + '-usos-tem' : '') + '"></span>';
          cargas = '<div class="' + P + '-usos ' + P + '-cargas" data-campo="cargas"><span class="' + P + '-rot">Cargas</span>' +
            '<span class="' + P + '-usos-pips" role="img" aria-label="' + esc(resta + ' de ' + tot + ' restantes') + '">' + pipsC + '</span>' +
            '<span class="' + P + '-sub">de</span>' + ctx.C.conta('cargas.' + x.id, { no: noC, semSelos: true }) +
            (ctx.editar ? '<button type="button" class="kh-btn ' + P + '-usos-usar" data-ed-acao="carga.gastar" data-ed-arg="' + esc(x.uid) + '"' + (esgotado ? ' disabled' : '') + '>Usar</button>' +
              '<button type="button" class="kh-btn ' + P + '-usos-volta" data-ed-acao="carga.devolver" data-ed-arg="' + esc(x.uid) + '"' + (gs <= 0 ? ' disabled' : '') +
              ' title="Devolver uma carga" aria-label="Devolver uma carga">↺</button>' : '') + '</div>';
        }
        if (esgotado) marcas += selo('esgotado', 'Esgotado', 'As cargas acabaram; o item fica no inventário (03 §19)');
        // Consumir (03 §16): consumível e munição, um clique tira 1 (o último sai do inventário)
        var consome = ctx.editar && KhEdicao && x.uid && tokens(x.categoria).some(function (t) { var n = norm(t); return n === 'consumivel' || n === 'municao'; });
        if (consome) marcas += '<button type="button" class="kh-btn ' + P + '-item-consumir" data-ed-acao="consumir" data-ed-arg="' + esc(x.uid) + '">Consumir</button>';
        return '<li class="' + P + '-item' + (rar ? ' ' + P + '-item-' + rar[1] : '') + (esgotado ? ' ' + P + '-item-esgotado' : '') + '" data-moldura data-uid="' + esc(x.uid) + '">' +
          '<div class="' + P + '-item-cab"><span class="' + P + '-item-nome" data-campo="nome">' + esc(semEmoji(x.nome) || '(sem nome)') + '</span>' +
          '<span data-campo="raridade">' + raridade(x.raridade) + '</span>' +
          '<span class="' + P + '-item-qtd" data-campo="qtd"><span class="' + P + '-rot">Qtd</span>' + nEstado('inventario.' + x.uid + '.qtd', qtd) + '</span>' + marcas + '</div>' +
          (x.categoria ? '<span class="' + P + '-item-cat">' + esc(x.categoria) + '</span>' : '') +
          (x.efeito ? '<p class="' + P + '-item-ef">' + textoRico(x.efeito) + '</p>' : '') + usosHTML(x, ctx, true) + cargas + efeitosItem(x, C, ctx) + atq + '</li>';
      }
      function itens(lst, minimo, C, nos, ctx) {
        var h = lst.map(function (x) { return itemHTML(x, C, nos, ctx); }).join('');
        for (var i = lst.length; i < (minimo || 0); i++) h += '<li class="' + P + '-item ' + P + '-item-vazio" data-moldura data-vazia><span class="' + P + '-vazia-txt">vazio</span></li>';
        return h ? '<ul class="' + P + '-itens">' + h + '</ul>' : '<p class="' + P + '-nota">Nada aqui.</p>';
      }
      RENDER.bazar = function (res, C, ctx) {
        var f = res.ficha, nos = res.av.nos, inv = f.inventario || {}, h = '';
        ctx.modsItens = res.av.efeitos ? res.av.efeitos.mods : [];
        var bug = lista(inv.bugigangas).filter(obj), eq = lista(inv.equipamentos).filter(obj);
        var mats = bug.concat(eq).filter(ehMaterial);
        var bugs = bug.filter(function (x) { return !ehMaterial(x); });
        var eqs = eq.filter(function (x) { return !ehMaterial(x); });
        var pes = eqs.filter(function (x) { return armaduraDe(x) === 'Pesada'; });
        var lev = eqs.filter(function (x) { return armaduraDe(x) === 'Leve'; });
        var out = eqs.filter(function (x) { return !armaduraDe(x); });

        // Sins, carga e sintonizados (máx. 3, KhInv)
        var lim = KhInv && KhInv.REGRAS ? KhInv.REGRAS.LIM_SINTONIA : 3;
        var sint = bug.concat(eq).filter(function (x) { return x.sintonizado; });
        var ns = sint.reduce(function (s, x) { return s + qtdDe(x); }, 0);
        var noSint = { caminho: 'inventario.sintonizados', rotulo: 'Itens sintonizados',
          valor: ns, calculado: ns, ajuste: null, selos: [], lembretes: [],
          termos: sint.map(function (x) { return { rotulo: semEmoji(x.nome), valor: qtdDe(x), op: 'soma', ativo: true, fonte: { tipo: 'item', id: x.id, nome: semEmoji(x.nome) } }; }),
          formula: { simbolica: 'Σ Itens Mágicos sintonizados (máx. ' + lim + ')',
            numerica: '= ' + (sint.length ? sint.map(function (x) { return fmt(qtdDe(x)); }).join(' + ') + (sint.length > 1 ? ' = ' + fmt(ns) : '') : '0') },
          avisos: ns > lim ? [{ tipo: 'sintonia', msg: ns + ' Itens Mágicos sintonizados; o limite é ' + lim }] : [] };
        h += moldura('resumo-bazar', 'Bolsa', '<div class="' + P + '-ders">' +
          '<div class="' + P + '-der" data-campo="sins">' + img(ctx, 'sins', P + '-der-img') + '<span class="' + P + '-der-rot">Sins</span><span class="' + P + '-der-val">' +
            (ctx.editar && KhEdicao ? edPasso('inventario.sins', 'Sins', inv.sins || 0, 0, 999999999) : nEstado('inventario.sins', inv.sins || 0)) + '</span></div>' +
          '<div class="' + P + '-der" data-campo="sintonizados"><span class="' + P + '-der-ico">' + SVG_RARA + '</span><span class="' + P + '-der-rot">Sintonizados</span><span class="' + P + '-der-val">' +
            C.conta('inventario.sintonizados', { no: noSint, texto: fmt(ns) + ' / ' + fmt(lim) }) + '</span></div>' +
          '</div>' + capacidade(res, C, ctx, 'carga-'), { ico: img(ctx, 'mochila', P + '-tit-img') });

        h += moldura('bugigangas', 'Bugigangas', itens(bugs, 0, C, nos, ctx));
        h += moldura('equipamentos', 'Equipamentos', '<div class="' + P + '-eqs">' +
          '<div class="' + P + '-eq" data-campo="equip-pesados"><h4 class="' + P + '-tier-tit">Pesados</h4>' + itens(pes, MOLDURAS.pesados, C, nos, ctx) + '</div>' +
          '<div class="' + P + '-eq" data-campo="equip-leves"><h4 class="' + P + '-tier-tit">Leves</h4>' + itens(lev, MOLDURAS.leves, C, nos, ctx) + '</div>' +
          '<div class="' + P + '-eq" data-campo="equip-armas"><h4 class="' + P + '-tier-tit">Armas e Outros</h4>' + itens(out, MOLDURAS.armas, C, nos, ctx) + '</div>' +
          '</div>', { nota: 'Pesados e Leves são as armaduras [Pesada] e [Leve] do Bazar; a arma equipada mostra Atacar e Dano com a conta.' });
        // Materiais por raridade (vale o catálogo do Bazar, não a lista antiga da física)
        var porRar = RARIDADES.map(function (r) {
          return [r, mats.filter(function (x) { return norm(x.raridade) === norm(r[0]); })];
        });
        var semRar = mats.filter(function (x) { return !RARIDADES.some(function (r) { return norm(r[0]) === norm(x.raridade); }); });
        h += moldura('materiais', 'Materiais', '<div class="' + P + '-mats">' + porRar.map(function (p) {
          return '<div class="' + P + '-mat ' + P + '-mat-' + p[0][1] + '" data-raridade="' + p[0][1] + '"><h4 class="' + P + '-tier-tit">' + raridade(p[0][0]) + '</h4>' +
            (p[1].length ? '<ul class="' + P + '-mat-lista">' + p[1].map(function (x) {
              return '<li><span class="' + P + '-mat-nome">' + esc(semEmoji(x.nome)) + '</span><span class="' + P + '-item-qtd"><span class="' + P + '-rot">Qtd</span>' +
                nEstado('inventario.' + x.uid + '.qtd', qtdDe(x)) + '</span></li>';
            }).join('') + '</ul>' : '<p class="' + P + '-nota">—</p>') + '</div>';
        }).join('') + (semRar.length ? '<div class="' + P + '-mat"><h4 class="' + P + '-tier-tit">Sem raridade</h4><ul class="' + P + '-mat-lista">' + semRar.map(function (x) {
          return '<li><span class="' + P + '-mat-nome">' + esc(semEmoji(x.nome)) + '</span></li>';
        }).join('') + '</ul></div>' : '') + '</div>');
        return h;
      };

      // ======================================================================
      // 5. Grimório (A4 pág. 5): magias por nível 1–5
      // ======================================================================
      function cardMagia(e, c, res, C, ctx) {
        var nos = res.av.nos;
        // edição (F4.6b): a intensidade escolhida mostra o nó da magia (o que aceita ajuste)
        var edP = !!ctx && ctx.editar === 'pagina';
        var nome = c ? semEmoji(c.nome) : semEmoji(e.cache && e.cache.nome) || '(sem nome)';
        var stats = {};
        lista(c && c.stats).forEach(function (s) { if (obj(s) && s.chave && stats[s.chave] == null) stats[s.chave] = s.valor; });
        if (stats.acao == null && c && c.acoes) stats.acao = c.acoes.texto;
        // o nó do custo: o da entrada (o motor nomeia magia.<id>.custo)
        var caminho = null;
        lista(res.av.ordem).forEach(function (k) {
          var no = nos[k];
          if (!caminho && /^magia\..+\.custo$/.test(k) && no && no.magia && e.id && no.magia.id === e.id) caminho = k;
        });
        var noC = caminho ? nos[caminho] : null;
        var custo = noC ? '<div class="' + P + '-mg-custo" data-campo="custo">' + lista(noC.porIntensidade).map(function (pi) {
          var cel = !pi.permitida ? '<span class="' + P + '-nulo" title="' + esc(pi.nome + ' fora das intensidades desta magia') + '">—</span>'
            : edP && pi.escolhida ? C.conta(caminho, { semSelos: true })
              : C.conta(caminho + '.' + pi.intensidade, { no: pi.no, semSelos: true });
          return '<span class="' + P + '-mg-int' + (pi.escolhida ? ' ' + P + '-escolhida' : '') + (!pi.permitida ? ' ' + P + '-mg-int-off' : '') + '">' +
            '<span class="' + P + '-rot">' + esc(pi.nome) + '</span>' + cel + '</span>';
        }).join('') + '</div>' : '<p class="' + P + '-nota">Custo indisponível (magia sem par no catálogo).</p>';
        var nv = c ? c.nivel : noC && noC.magia ? noC.magia.nivel : null;
        return '<article class="' + P + '-mg' + (!c ? ' ' + P + '-orfa' : '') + '" data-moldura' + (e.id ? ' data-id="' + esc(e.id) + '"' : '') + (!c ? ' data-orfa' : '') + '>' +
          '<header class="' + P + '-tec-cab"><h4 class="' + P + '-tec-nome" data-campo="nome">' + esc(nome) + '</h4>' +
          (c && c.escola ? '<span class="' + P + '-mg-escola">' + esc(ESCOLAS[c.escola] || c.escola) + '</span>' : '') +
          (!c ? selo('orfa', 'órfã', 'Sem par no catálogo. Mostra o texto salvo na ficha.') : '') +
          (nv === 5 ? selo('trava', 'Foco Primordial', 'O Nível 5 exige Foco Primordial') : '') + '</header>' +
          '<dl class="' + P + '-mg-stats">' + STATS_MAGIA.map(function (s) {
            return '<div data-campo="' + s[0] + '"><dt>' + esc(s[1]) + '</dt><dd>' + (stats[s[0]] != null && str(stats[s[0]]) ? textoRico(stats[s[0]]) : vazio()) + '</dd></div>';
          }).join('') + '</dl>' + custo +
          '<p class="' + P + '-tec-txt" data-campo="texto">' + (c && c.resumo ? textoRico(c.resumo) : e.cache && e.cache.resumo ? textoRico(e.cache.resumo) : vazio()) + '</p></article>';
      }
      RENDER.grimorio = function (res, C, ctx) {
        var f = res.ficha, h = '';
        var mg = lista(f.entradas).filter(function (e) { return obj(e) && e.tipo === 'magia'; }).map(function (e) {
          var c = resolver(ctx, e);
          var por = ctx.D.magia && ctx.D.magia.porId && e.id ? ctx.D.magia.porId[e.id] : null;
          return { e: e, c: c, nivel: c ? c.nivel : por ? por.nivel : null };
        });
        var mist = f.pericias ? Number(f.pericias.mistico) || 0 : 0;
        var rot = lista(ctx.D.graus && ctx.D.graus.rotulos);
        var nota = 'Conjurar exige Treinado em Místico e o Foco da escola. O Nível 1 não tem Contida; o Nível 5 exige Foco Primordial. ' +
          'Custo nas 4 intensidades, com a conta; a marcada é a escolhida na ficha.';
        if (mg.length) {
          h += '<p class="' + P + '-mg-req ' + (mist >= 1 ? P + '-req-ok' : P + '-req-aviso') + '">' +
            (mist >= 1 ? 'Místico: ' + esc(rot[mist] || 'Treinado') + ' (ok).' : 'Aviso: não Treinado em Místico.') + '</p>';
        }
        for (var nv = 1; nv <= 5; nv++) {
          var doNivel = mg.filter(function (m) { return m.nivel === nv; });
          h += moldura('magias-nivel-' + nv, 'Nível ' + nv, doNivel.length
            ? '<div class="' + P + '-mgs">' + doNivel.map(function (m) { return cardMagia(m.e, m.c, res, C, ctx); }).join('') + '</div>'
            : '<p class="' + P + '-nota">Nenhuma magia de nível ' + nv + '.</p>', { cls: P + '-bloco-nivel' });
        }
        var sem = mg.filter(function (m) { return !(m.nivel >= 1 && m.nivel <= 5); });
        if (sem.length) {
          h += moldura('magias-orfas', 'Sem nível (órfãs)', '<div class="' + P + '-mgs">' + sem.map(function (m) { return cardMagia(m.e, m.c, res, C, ctx); }).join('') + '</div>');
        }
        return '<p class="' + P + '-nota ' + P + '-nota-topo">' + esc(nota) + '</p>' + h;
      };

      // ======================================================================
      // Em jogo (03 §16, passo 3): a faixa sobre as abas, a mesma em todas.
      // rec: os recursos (no celular, presa no topo); cond: as condições ativas,
      // "+ Condição" e os descansos. Desenhada DEPOIS das abas, na mesma passada do
      // KhConta: os ids das abas não mudam.
      // ======================================================================
      var CAT_COND = [['combate', 'Combate'], ['fisicas', 'Físicas'], ['mentais', 'Mentais'], ['movimento', 'Movimento'],
        ['sensoriais', 'Sensoriais'], ['criticas', 'Críticas'], ['', 'Outras']];
      // "Lento X" e "Exaustão 1-5": o X no lugar (ou sem ele)
      function nomeX(nome, x) { return semEmoji(nome).replace(/ (?:X|\d+\s*-\s*\d+)$/, x != null ? ' ' + x : ''); }
      function emJogo(res, C, ctx) {
        var f = res.ficha, nos = res.av.nos, rc = f.recursos || {}, D = ctx.D || {}, dc = D.condicoes || {};
        var ed = !!ctx.editar && !!KhEdicao;
        // o ícone do recurso (o mesmo do Núcleo; no celular, só ele: o nome fica para o leitor de tela)
        function rec(id, nome, caminho, atual, maxCaminho, extra) {
          var ico = id === 'classe' ? '<span class="' + P + '-jogo-ico" aria-hidden="true">' + SVG_ACOES + '</span>' : img(ctx, id, P + '-jogo-img');
          return '<div class="' + P + '-jogo-r ' + P + '-jogo-r-' + id + '" data-campo="jogo-' + id + '">' + ico + '<span class="' + P + '-jogo-rot">' + esc(nome) + '</span>' +
            (ed ? edPasso(caminho, nome + ' atual', atual, -9999, 9999) : nEstado(caminho, atual)) +
            '<span class="' + P + '-barra-sep">/</span>' + C.conta(maxCaminho, { semSelos: true }) + (extra || '') + '</div>';
        }
        var sau = rc.saude || {}, tmp = Number(sau.temporaria) || 0;
        // D15: a temporária, quando há, vai junto da Saúde (o passo dela fica no Núcleo)
        var h = rec('saude', 'Saúde', 'recursos.saude.atual', sau.atual, 'recurso.saude.max',
          tmp > 0 ? '<span class="' + P + '-jogo-temp" title="Saúde temporária: gasta primeiro, some no descanso longo">+' + fmt(tmp) + '<span class="' + P + '-jogo-temp-rot"> temporária</span></span>' : '');
        h += rec('stamina', 'Stamina', 'recursos.stamina.atual', (rc.stamina || {}).atual, 'recurso.stamina.max');
        var noE = nos['recurso.eter.max'], eAt = (rc.eter || {}).atual;
        if ((noE && typeof noE.valor === 'number' && noE.valor > 0) || Number(eAt) > 0) h += rec('eter', 'Éter', 'recursos.eter.atual', eAt, 'recurso.eter.max');
        var noCl = nos['recurso.classe.max'];
        if (noCl && !noCl.semContador && typeof noCl.valor === 'number' && noCl.valor > 0) {
          h += rec('classe', semEmoji(str(noCl.rotulo).replace(/\s*máx\.?$/i, '')) || 'Recurso de Classe', 'recursos.classe.atual',
            obj(rc.classe) ? rc.classe.atual : null, 'recurso.classe.max');
        }

        // ---- condições ativas: o texto do site no chip; − +1 e Remover nas da ficha
        function chip(id, nome, x, origem, imune, uid) {
          var def = dc[id], cat = ctx.porId['condicao:' + id], acoes = '';
          if (ed && uid) {
            if (def && def.x) {
              acoes += '<button type="button" class="kh-btn" data-ed-acao="condicao.menos" data-ed-arg="' + esc(uid) + '" aria-label="' + esc(nomeX(nome, null) + ' −1') + '">−1</button>' +
                '<button type="button" class="kh-btn" data-ed-acao="condicao.mais" data-ed-arg="' + esc(uid) + '" aria-label="' + esc(nomeX(nome, null) + ' +1') + '">+1</button>';
            }
            acoes += '<button type="button" class="kh-btn" data-ed-acao="condicao.remover" data-ed-arg="' + esc(uid) + '">Remover</button>';
          }
          return '<details class="' + P + '-cond' + (imune ? ' ' + P + '-cond-imune' : '') + '" data-campo="cond-' + esc(id) + '"><summary>' + esc(nomeX(nome, x)) +
            (origem ? ' <span class="' + P + '-sub">' + esc(origem) + '</span>' : '') + (imune ? ' ' + selo('imune', 'imune') : '') + '</summary>' +
            '<div class="' + P + '-cond-corpo">' + (cat && cat.resumo ? '<p class="' + P + '-cond-txt">' + textoRico(semEmoji(cat.resumo)) + '</p>' : '') +
            (acoes ? '<div class="' + P + '-cond-acoes">' + acoes + '</div>' : '') + '</div></details>';
        }
        var chips = lista(res.av.condicoes).map(function (c) {
          var origem = c.origem === 'implicada' && dc[c.de] ? 'por ' + nomeX(dc[c.de].nome, null) : c.origem === 'carga' ? 'pela carga' : '';
          return chip(c.id, c.nome, c.x, origem, !!c.imune, c.origem === 'ficha' ? lista(c.uids)[0] : null);
        }).join('');
        // as que o motor liga pelos recursos (Morrendo, Exaurido, Oco)
        var NOME_REC = { saude: 'Saúde', stamina: 'Stamina', eter: 'Éter' };
        lista(res.av.alertas).forEach(function (a) {
          if (a.tipo === 'condicao-automatica' && dc[a.id]) chips += chip(a.id, dc[a.id].nome, null, (NOME_REC[a.recurso] || 'recurso') + ' em 0', false, null);
        });
        var novo = '';
        if (ed) {
          var ativas = {};
          lista(f.condicoes).forEach(function (c) { if (obj(c) && c.id) ativas[c.id] = true; });
          var ids = Object.keys(dc).filter(function (id) { return !dc[id].entra; });
          novo = '<details class="' + P + '-cond-nova" data-campo="cond-nova"><summary>+ Condição</summary><div class="' + P + '-cond-cats">' +
            CAT_COND.map(function (k) {
              var ls = ids.filter(function (id) { var e = ctx.porId['condicao:' + id]; return (e ? str(e.categoria) : '') === k[0]; });
              if (!ls.length) return '';
              return '<div class="' + P + '-cond-cat"><span class="' + P + '-rot">' + esc(k[1]) + '</span>' + ls.map(function (id) {
                var d = dc[id], ja = !!ativas[id];
                // com X, de novo soma 1; sem X, a já ativa não entra outra vez
                return '<button type="button" class="kh-btn ' + P + '-cond-op" data-ed-acao="condicao.nova" data-ed-arg="' + esc(id) + '"' +
                  (ja && !d.x ? ' disabled title="Já está ativa"' : '') + '>' + esc(nomeX(d.nome, null)) + (ja && d.x ? ' +1' : '') + '</button>';
              }).join('') + '</div>';
            }).join('') + '</div></details>';
        }
        var desc = !ed ? '' : '<div class="' + P + '-jogo-desc" data-campo="descansos">' +
          '<button type="button" class="kh-btn" data-ed-acao="descanso.curto">Descanso curto</button>' +
          '<details class="' + P + '-jogo-longo"><summary>Descanso longo</summary><div class="' + P + '-jogo-longo-ops">' +
          '<button type="button" class="kh-btn" data-ed-acao="descanso.longo" data-ed-arg="completo">Com comida e luz</button>' +
          '<button type="button" class="kh-btn" data-ed-acao="descanso.longo" data-ed-arg="sem">Sem comida ou luz</button></div></details></div>';
        return {
          rec: '<div class="' + P + '-jogo-recs">' + h + '</div>',
          cond: '<div class="' + P + '-jogo-conds" data-campo="condicoes"><span class="' + P + '-jogo-rot">Condições</span>' +
            (chips || '<span class="' + P + '-sub">nenhuma</span>') + novo + '</div>' + desc
        };
      }

      // a passada inteira: um html por aba, com UMA instância do KhConta (ids
      // <p>-d-1, <p>-d-2… únicos no HTML todo); res fora de 'ok' vira a mensagem
      // do estado em todas as abas.
      // o: {dados (o do KhPrevia.carregar), D (KhRegras.dados()), base (raiz do site, para images/),
      //     editar ('pagina' | 'drawer': F4.6b, só com o Ensaio; sem ele, só leitura)}
      function paineis(res, o) {
        o = obj(o) ? o : {};
        var ok = !!res && res.estado === 'ok';
        var D = o.D || (KhRegras ? KhRegras.dados() : {});
        var ed = (o.editar === 'pagina' || o.editar === 'drawer') && KhEdicao ? o.editar : null;
        // na página, o número ajustável abre o pop-over "Ajustar" (o nó fora do grafo, o.no, não)
        var edConta = ed === 'pagina' ? { motivo: KhEdicao.motivoNaoAjuste,
          ajustavel: function (c, oo) { return !(oo && oo.no) && KhEdicao.ajustavel(c); } } : undefined;
        var C = ok && KhConta ? KhConta.criar({ D: D, nos: res.av ? res.av.nos : null,
          prefixo: P, esc: esc, fmt: KhRegras ? KhRegras.fmt : undefined, semEmoji: semEmoji, editar: edConta, interruptores: !!ed }) : null;
        var ctx = ok ? contexto(o.dados, D, o.base) : null;
        if (ctx) { ctx.editar = ed; ctx.ficha = res.ficha; ctx.nos = res.av ? res.av.nos : {}; ctx.C = C; }
        var out = {};
        ABAS.forEach(function (a) {
          var corpo;
          if (!ok) corpo = '<p class="' + P + '-nota">' + esc(mensagemEstado(res) || CARREGANDO) + '</p>';
          else if (typeof RENDER[a.id] === 'function') {
            // uma aba que falha não derruba as outras
            try { corpo = '<div class="' + P + '-corpo ' + P + '-corpo-' + a.id + '"' + MARCA + '>' + RENDER[a.id](res, C, ctx) + '</div>'; } catch (e) {
              corpo = '<p class="' + P + '-estado ' + P + '-estado-aviso">Esta aba falhou ao desenhar: ' + esc(e && e.message) + '</p>';
            }
          } else corpo = '<p class="' + P + '-nota">' + esc(EM_CONSTRUCAO) + '</p>';
          out[a.id] = corpo;
        });
        // a faixa Em jogo: depois das abas (os ids delas ficam como eram)
        var jogo = { rec: '', cond: '' };
        if (ok && C) {
          try { jogo = emJogo(res, C, ctx); } catch (e) {
            jogo = { rec: '<p class="' + P + '-estado ' + P + '-estado-aviso">A faixa Em jogo falhou ao desenhar: ' + esc(e && e.message) + '</p>', cond: '' };
          }
        }
        return { paineis: out, jogo: jogo, caminhos: C ? C.caminhos : [] };
      }

      return { prefixo: P, densidade: densidade, RENDER: RENDER, paineis: paineis, contexto: contexto };
    }

    return { PREFIXO: PREFIXO, DENSIDADES: DENSIDADES.slice(), CARREGANDO: CARREGANDO, EM_CONSTRUCAO: EM_CONSTRUCAO,
      ABAS: ABAS.map(function (a) { return { id: a.id, pag: a.pag, rotulo: a.rotulo }; }), MOLDURAS: MOLDURAS,
      criar: criar, contexto: contexto, resolver: resolver, textoRico: textoRico, semEmoji: semEmoji, esc: esc,
      mensagemEstado: mensagemEstado, refNome: refNome };
  })();

  if (emNode) { module.exports = KhFichaAbas; return; }
  raiz.KhFichaAbas = KhFichaAbas;
})(typeof window !== 'undefined' ? window : this);
