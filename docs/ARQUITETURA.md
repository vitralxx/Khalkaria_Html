# Arquitetura do repositório — Khalkaria_Html

Mapa técnico do site. Complementa o `CLAUDE.md` (que define o protocolo);
este documento descreve **como o repositório está montado** e onde estão as
dívidas restantes. Mantido pelo agente de desenvolvimento web.

---

## 1. Fluxo de dados

```
Notion (fonte da verdade)
   │  notion-fetch (MCP, só o agente chama)
   ▼
notion_cache/<slug>.new.md           snapshot bruto
   │  tools/sync_notion.py report     diff normalizado .base vs .new
   │  tools/sync_notion.py cobertura  Notion atual x página gerada
   ▼
data/*.json                           conteúdo mecânico estruturado
   │  tools/build.py
   │    fase 1: geradores   data + templates -> pages/*.html
   │    fase 2: shell       navegação única, boot da nav, nav.js, kh-ui.js, tokens.css,
   │                        componentes.css, webp,
   │                        âncoras estáveis, ?v= nos assets
   ▼
pages/*.html                          ARTEFATO — nunca editar à mão
   │  tools/validar.py
   ▼
GitHub Pages
```

`pages/*.html` é saída de build. Edição manual é sobrescrita no próximo
`build.py`, e o `validar.py` acusa (teste de round-trip).

## 2. O que o GitHub Pages serve

Só isto vai para o navegador:

```
index.html   css/   js/   images/*.webp   pages/   data/bazar.json
```

`data/bazar.json` é o único JSON lido em runtime. Na `bazar.html` o `bazar.js`
baixa e entrega à Ficha por `KF.catalogo(ITENS)` (um fetch só). Fora dela, o
`ficha.js` faz um fetch preguiçoso único quando precisa: busca do drawer, card
de item a decorar ou entrada do inventário ainda sem `inv` (migrada da v1).
Exceção (F3c, F4.4b): com a **prévia da ficha v3** ligada (`?ficha=v3`, §8), o
drawer da ficha nova (`kh-ficha-drawer.js`, pelo `KhPrevia.carregar`) baixa
também `data/catalogo/*.json`, `data/classes/*.json`, `data/racas/*.json`,
`data/efeitos.json` e `partials/glifos.html` (~1,5 MB, com o `?v=` do
`ficha.js`) e o `css/ficha-drawer.css`; a página da ficha baixa os mesmos
(menos o CSS do drawer, que não monta lá). Com o **modo Ensaio** ligado (F4.6a,
só com a prévia), mais o `css/ficha-ensaio.css`. Sem a prévia, nada disso é pedido. O Pages publica o repo inteiro pelo Jekyll padrão (sem `_config.yml`
nem `.nojekyll`: só o que começa com `_` ou `.` fica de fora), então esses
arquivos estão no ar.
Todo o resto — `tools/`, `templates/`, os outros `data/*.json`, `partials/`,
`notion_cache/`, o CSV, os `.md` — é build-time e não afeta o site publicado.
Os `.png` continuam no repo porque são a **fonte** das imagens; o que é
servido são os `.webp` gerados a partir deles.

## 3. Árvore

```
index.html                     landing (HTML manual)
partials/sidebar.html          FONTE ÚNICA da navegação do site (markup + sprite nv-*)
partials/head-boot.html        <script data-nav-boot> que o shell põe antes de </head>
                               (estado da nav e html[data-movimento] antes do paint; com a
                               prévia, html[data-ficha-previa] e html[data-ficha3="trilho"|
                               "aberto"], o estado do drawer da ficha nova, F4.4b)
partials/glifos.html           sprite g-* (UI da ficha, moldura de raízes, 21 ramos);
                               INERTE até a F2, quando o shell passa a injetá-lo

tools/build.py                 orquestrador: js/ficha.js + geradores + shell + validação
tools/ficha_js.py              F2a: concatena js/ficha/*.js na ordem de js/ficha/ORDEM em
                               js/ficha.js (o build grava antes dos geradores; o validar
                               [artefato-js] confere; --checar só confere)
tools/validar.py               integridade estrutural (método §6 do CLAUDE.md)
tools/shell.py                 fase 2: navegação, webp, âncoras determinísticas
tools/sync_notion.py           motor de diff de snapshots do Notion
tools/gerar_<pagina>.py        geradores JSON -> HTML (7)
tools/gerar_webp.py            reencode das imagens
tools/gerar_bazar.py           gerador do Bazar (CSV -> bazar.json com `inv` + página)
tools/gerar_ficha.py           F4.3: casca da página da ficha (templates/ficha.template.html ->
                               pages/ficha.html, confere o contrato do template; o conteúdo
                               é desenhado no navegador pelo js/ficha-pagina.js)
tools/gerar_catalogo.py        data/*.json -> data/catalogo/<tipo>.json (F1a) + data/pericias.json
                               (F1e), artefatos; `--relatorio` (o build passa) imprime os
                               formatos encontrados por conjunto
tools/normaliza.py             leitura da F1e: ações/intensidades/sustentada/porIntensidade das
                               magias, req e custo do Limiar, as 24 perícias (tabelas fechadas:
                               formato novo derruba o build)
tools/kf_marca.py              marcação entidade -> ficha comum aos geradores (F1a); a
                               linha da tabela de corrupção (F4.6f, gerar_racas.py) leva os
                               data-kf-* no <tr> e os controles abrindo a 1ª célula
tools/regras_pagina.py         texto de regra fora dos cards (Condições, Magias, Limiar): chave
                               `regras` do JSON da página -> marcador {{REGRA_<chave>}} do
                               template; marcador sem chave ou chave sem marcador = FALHA
tools/blocos.py                blocos classe/raca/origem (F1b): marcadores {{classe.…}},
                               leitura do verbatim (V/G/R, slugs, ids); `python tools/blocos.py`
                               regrava os derivados depois de editar um texto; F1e(c): parágrafo
                               dos ramos, cabeçalhos de tier e grupo/ramo/tier/custoTexto de cada
                               card de classe (ramo por 2 fontes: posição no template e corpo).
                               custoTexto é o texto sem tags do custo do cabeçalho; nos cards
                               gerais do Espadachim (.technique-cost, um <span> por custo) o
                               separador ' · ' é derivado, não do Notion, e a ordem é a da fonte
tools/alias_ids.json           ids do contrato do balanceamento fora da convenção -> id do site
tools/componentes-baseline.json piso da contagem de cada classe CSS de componente por
                               página de classe (checagem [componentes] do validar)
tools/gerar_regras_ficha.py    F3b: contrato regras-ficha + blocos do site -> js/ficha/00-regras-dados.js
                               (AST com status/fonte por nó; status desconhecido derruba o build)
tools/testes/                  testes node do motor KhInv, do KhEstado, do KhRegras, da prévia, do Ensaio e da edição (*.test.js, fixtures/);
                               index.js deixa `node --test tools/testes` rodar no Node 22+;
                               esquema-min.js: validador mínimo de JSON Schema (sem pip) dos
                               testes do schema v3; estado-apoio.js: catálogo real + storage falso
                               (quota e falha simulada); pagina-v2-apoio.js: a v2.1 real (js/ficha.js)
                               num vm com DOM falso (guarda e escrita dupla); cor-apoio.js: tokens,
                               regra de seletor, cor resolvida e contraste dos testes de CSS;
                               dom-mini.js: DOM mínimo com innerHTML de verdade, seletores e
                               eventos com captura e bolha (o drawer da ficha nova, F4.4b);
                               fixtures/*.golden.html: ouros byte a byte (prévia e página da ficha);
                               test_*.py: checagens do validar (unittest, no build)
tools/estilo/                  conferência de estilo computado (captura no navegador; §6): servidor.py,
                               captura.js, rodar.html, roteiro.json, diff.py, revisado.json;
                               cascata declarada: cascata.js/.html, cascata_diff.py,
                               regras.html, pares.py
tools/testes/estilo/antes/     linha de base do estilo computado (54 capturas .json.gz)
tools/testes/estilo/depois/    captura do CSS atual + _css.txt (hash do css/**); o validar
                               [estilo] compara com antes/ e com o css/** de agora
tools/extrair_css.py           refatoração pontual de CSS (não é build)
tools/migrar_sistema.py        migração pontual do Sistema (já rodada)
tools/migrar_f1b.py            migração pontual template -> blocos da F1b (já rodada;
                               registro de como cada campo foi extraído)
tools/migrar_f1b_correcao.py   idem, correção da F1b: Progressão, regra de técnicas,
                               requisito de card e status no vocabulário (já rodada)
tools/migrar_f1e.py            idem, F1e(c): parágrafo dos ramos e cabeçalhos de tier (já rodada)
tools/pendentes_balanceamento.json  regras perguntadas ao balanceamento, sem resposta
                               (id, rodada, pergunta, campos): selo PENDENTE (balanceamento)
tools/sync_balanceamento.py    F1d: entrega do balanceamento (git show da branch dele) ->
                               privado/balanceamento/ (verbatim, gitignored) + data/balanceamento/
                               (projeção publicada sem rara oculta) + fonte.json (commit de origem).
                               Manual: rodar quando o balanceamento entregar; depois build.py
tools/gerar_efeitos.py         F1d: data/balanceamento + bazar.json -> data/efeitos.json (artefato)
tools/alvos_destino.json       F1d: vocabulário fechado dos efeitos (26 famílias de alvo ->
                               alvo do site + destino campo|lembrete|adiado; ops, quando, status,
                               condicao, opcionais, duração, treino)
tools/efeitos_excecoes.json    F1d: defeitos de parse conhecidos do arquivo de efeitos (viram
                               lembrete; AVISO até a errata, FALHA quando ficam obsoletos)
tools/checa_efeitos.py         F1d: checagens [balanceamento], [efeitos] e [vhelor] do validar

css/tokens.css                 tokens do site (camada base; o shell o põe antes do style.css):
                               escalas --esp/--raio/--dur/--z, --recurso-*, --classe-*,
                               --ramo-<c>-<r>, --rar-*, promovidos do Bazar
css/style.css                  design system: declara as @layer (§5), paleta :root, reset,
                               layout, globais
css/componentes.css            F2b: componentes comuns (camada componentes; o shell o põe
                               logo depois do style.css em todas as páginas): chip por
                               família, botão, stepper, conta com dica de fórmula, régua de
                               carga, alvo de soltura, toast, popover. Classe genérica .kh-*
                               e, no mesmo seletor, a do Bazar (que consome daqui sem
                               trocar classe no DOM); o movimento reduzido de cada
                               componente mora junto dele
css/classes.css                componentes das 7 páginas de classe (camada paginas)
css/racas.css                  componentes das 7 páginas de raça (camada paginas)
css/bazar.css                  só a página do Bazar (camada paginas; --bz-* são aliases
                               dos tokens do site)
css/ficha.css                  F2a: drawer, botão lateral, toast e "+ ficha" dos cards (o
                               CSS que o ficha.js injetava); SEM camada, o shell o põe
                               em todas as páginas logo antes de </head>
css/ficha-pagina.css           F4.3: só a página da ficha (camada paginas, prefixo .fp-):
                               moldura de raízes, medalhão de papel dos ícones do A4,
                               cores de recurso/raridade/ramo dos tokens
css/ficha-drawer.css           F4.4a: o conteúdo das 5 abas no drawer da ficha nova,
                               densidade compacta (380 px: uma coluna, molduras vazias em
                               ladrilho, recursos antes das perícias). F4.4b: a casca
                               (.fd-gaveta-*: trilho com as mini barras, cabeçalho, abas
                               numa linha, aviso de arrastar). Tudo sob .fd-, SEM camada;
                               tokens (o único hex é a paleta dos tipos de dano, igual à da
                               página). O shell NÃO o injeta e nenhuma página o pede: só o
                               kh-ficha-drawer.js, com a prévia. Empurrar o conteúdo e a
                               reserva ficam no style.css (@layer layout, html[data-ficha3])
css/ficha-ensaio.css           F4.6a: o modo Ensaio (a faixa fixa .ke-faixa e o seletor de
                               fichas .ke-seletor, densidades "pagina" e "compacta"; o lugar
                               dele na página, .fp-ke). SEM camada, tudo sob .ke- e tokens.
                               O shell NÃO o injeta e nenhuma página o pede: só o
                               KhSeletor, com o Ensaio ligado. html[data-ensaio] (a faixa à
                               vista) reserva o pé da página e sobe o voltar ao topo.
                               F4.6b: a edição (a barra .ke-ed-barra, a tela .ke-aj, o
                               pop-over .ke-pop, fixo; os campos .ke-ed-*, os círculos de
                               grau .ke-ed-grau com alvo de 20x24 px, o .ke-ajustavel)
                               F4.6c: o botão e a alça dos cards (html[data-ensaio]
                               .ent-add[data-ke-levar] / .ent-alca[draggable], alvo de 24
                               px, "Na ficha" no verde --tem), o recado .ke-levar-toast e o
                               export .ke-bst
js/kh-ui.js                    F2b: biblioteca comum (fora do bundle da ficha; o shell a
                               põe SÍNCRONA antes do 1º <script src> local de toda página):
                               KhTeclas (registro único de atalhos e camadas do Esc, um
                               ouvinte por fase), KhPrever (motor do pop-up [data-prever=
                               "tipo:id"], resolvedor por tipo; inerte até montar),
                               KhToast (toast com Desfazer). Teste: kh-ui.test.js
js/main.js                     splash, smooth scroll, fade-in
                               + auto-injeta ficha.js em todas as páginas
js/nav.js                      navegação lateral: trilho de 64px, atalho \ (KhTeclas,
                               fase de captura), dica, grupos recolhíveis, menu mobile
                               (injetado pelo shell em TODAS as páginas, inclusive o Bazar)
js/utils.js                    sidebar direita (índice, recentes, busca)
js/ficha/                      FONTE da Ficha Interativa (F2a), um módulo por arquivo,
                               cada um uma IIFE (window.KhX; module.exports no node):
js/ficha/ORDEM                   manifesto: ordem de concatenação (dependência antes)
js/ficha/00-regras-dados.js      ARTEFATO (tools/gerar_regras_ficha.py): as regras compiladas,
                                 window.KhRegrasDados. Não editar
js/ficha/kh-inv.js               KhInv, motor PURO (carga, migração, reconciliação,
                                 export de armas; sem DOM, testável no node)
js/ficha/kh-estado.js            KhEstado (F3a), PURO: estado v3, migração 1.0→2.0→3.0,
                                 ajustes (modelo M2), várias fichas (D36) sobre storage
                                 injetado, export/import, guarda de versão. MODO SOMBRA:
                                 nada instancia o armazém no site até a F4. F4.2: escrita
                                 dupla e migração real (projetarV2, conflitoV2,
                                 gravarComProjecao, migrarReal, reimportarV2), puras e
                                 NÃO LIGADAS até a virada (F4.7, com aprovação do Pedro).
                                 O que tem perda vai da memória da ficha
                                 (vinculoV2.comPerda); a v2 gravada leva o carimbo
                                 origemV3, que o reimportarV2 usa para achar o ancestral
                                 (conflitos, perdas e 'outra-ficha' saem no resultado).
                                 F4.6b: armazem.editar(id, [{caminho, valor}], rotulo)
                                 grava e põe um passo no log de desfazer (o _log:<id>,
                                 fora do export); desfazer/refazer andam só o topo e
                                 recusam 'outra-aba' se o caminho mudou depois do passo
                                 (impressão por caminho); teto de 20 passos e 256 KB;
                                 estadoLog para os botões. Só o Ensaio chama, por ora
js/ficha/kh-efeitos.js           KhEfeitos (F3b), PURO: coleta os Mods com a trilha
                                 (raça, fontes do contrato, entradas, nível, condições,
                                 itens pelo "quando", ajustes) e resolve o acúmulo
js/ficha/kh-ajustes.js           KhAjustes (F3b), PURO: ajuste manual aplicado por nó (M2)
js/ficha/kh-troca.js             KhTroca: a troca manual do atributo (perícia de dois
                                 atributos, CD, Stamina, Éter): resolver, motivo, onde
                                 grava (guardado/mudancas), rótulo do seletor
js/ficha/kh-regras.js            KhRegras (F3b), PURO: grafo de derivados em ordem
                                 topológica; cada nó com termos, status, selos e a
                                 fórmula do tooltip. MODO SOMBRA: nada chama no site
js/ficha/ficha-v2.js             drawer, estado v2, decoração dos cards e a API
                                 window.KF (§8); no node não roda
js/ficha/kh-conta.js             KhConta (F4.1), PURO: o componente "conta" (número +
                                 tooltip da fórmula), KhConta.criar({D, nos, prefixo}),
                                 prefixo de classe 'kf3' por padrão; conta.test.js.
                                 F4.6b: com {editar}, o número ajustável vira botão
                                 (data-ajustavel) e a dica diz como ajustar ou por que não
js/ficha/kh-redesenho.js         KhRedesenho (F4.4b): redesenhar sem perder o lugar
                                 (trocaHTML: foco, <details>, dica sob o mouse) e a dica
                                 da conta presa à caixa (encaixa), com o prefixo de quem
                                 desenha (página 'fp', drawer 'fd'). Saiu do
                                 ficha-pagina.js; inerte ao carregar
js/ficha/kh-previa.js            KhPrevia (F3c): PRÉVIA ESCONDIDA da v3 (?ficha=v3): a
                                 ativação (iniciar: liga e lembra a chave), carregar,
                                 calcular (a v2 migrada e calculada em memória), render
                                 (o snapshot de ouro do motor) e listaAvisos; testadas em
                                 previa.test.js. F4.4b: o painel flutuante (#kf3-previa,
                                 css/ficha-previa.css) saiu; quem mostra é o drawer
js/ficha/kh-ensaio.js            KhEnsaio (F4.6a): a lógica do modo Ensaio, pura sobre os
                                 storages injetados. O ADAPTADOR (prefixado) põe o prefixo
                                 khalkaria_ensaio: em toda chave do sessionStorage, e o
                                 KhEstado.armazem de verdade roda em cima dele (índice,
                                 fichas, log, sessão e a ativa da aba, tudo prefixado);
                                 ligado = a marca khalkaria_ensaio_ligado E a prévia;
                                 entrar (na 1ª vez, a ficha atual migrada EM MEMÓRIA pelo
                                 KhEstado.sombra, ou uma em branco), sair (só o prefixo e a
                                 marca), calcular (a ativa do ensaio pelo motor, na forma do
                                 KhPrevia.calcular), uso, exportarEnsaio e o evento
                                 kh:ensaio {partes}. Nunca escreve chave de ficha do
                                 jogador; ensaio.test.js (com o armazenamento espião)
js/ficha/kh-seletor.js           KhSeletor (F4.6a): a interface do Ensaio. criar(op) monta o
                                 seletor de fichas num contêiner (página #fp-ke, drawer
                                 #fd-gaveta-ke): lista, Criar em branco, Duplicar, Excluir
                                 (export antes + "Salvei", em dois passos), Exportar esta e
                                 todas, Importar (ficha ou pacote; id repetido: atualizar,
                                 com o mesmo cuidado do excluir, ou cópia), uso e o aviso de
                                 QuotaExceeded com "Exportar todas"; Esc fecha o diálogo
                                 (camadaEsc 35). ligarFaixa(win): a faixa fixa (Exportar
                                 ensaio, Sair do ensaio com confirmação; o pageshow do
                                 bfcache), chamada pelo drawer e pela página.
                                 bloqueiaSaidaPrevia(win): "Sair da prévia" com o Ensaio
                                 ligado não apaga. Partes puras (htmlSeletor, htmlFaixa…) no node
js/ficha/kh-edicao.js            KhEdicao (F4.6b), PURO: o que a edição muda. campo(caminho)
                                 (os campos de estado: tipo, rótulo, faixa), mudancas(ficha,
                                 caminho, texto, {contexto}) -> {mudancas, rotulo, aviso}
                                 ou o erro em PT-BR (trocar a raça tira a variante de outra
                                 raça; a classe, o ramo), passo (− e +), grauClicado,
                                 opcoesRef (as do catálogo), e o ajuste M2: montaAjuste
                                 (Valor fixo ou Diferença, motivo, calculadoEm),
                                 mudancaAjuste, mudancaRemover (em lote), motivoNaoAjuste.
                                 Revisão de 2026-10-19 (03 §10, auditoria B): o atributo
                                 das escolhas 'maior' (troca.<chave> do KhTroca;
                                 attrsTroca), a subespécie
                                 (identidade.subespecie), a pendência do Ofício(X)
                                 (migracao.oficio, pendenciaOficio) e o que ficou da raça
                                 ou classe anterior (restos, mudancaRestos: avisa; remove
                                 num passo só quando pedem). Sem DOM nem storage;
                                 edicao.test.js e revisao-ficha.test.js
js/ficha/kh-editor.js            KhEditor (F4.6b): a interface da edição, só com o Ensaio.
                                 criar({win, doc, raiz, modo 'pagina'|'drawer', lugar,
                                 contexto}): ouve os controles data-ed* (change, clique no
                                 círculo, − e +) e grava pelo armazém do ensaio
                                 (armazem.editar); a barra Desfazer/Refazer (com o porquê
                                 quando desligados) e, na página, "Ajustes (N)" (a lista,
                                 com remoção em lote) e o pop-over "Ajustar" (Temporário
                                 desligado: expira na Mesa, F5). Ctrl+Z / Ctrl+Y no
                                 KhTeclas (captura), fora de campo de texto e da ficha
                                 atual; no drawer, só com o foco nele. Página velha (o
                                 Ensaio saiu): não grava e se acerta. Com o botão do mouse
                                 apertado, a barra só se redesenha ao soltar (o 1º clique em
                                 Desfazer depois de digitar desfaz); a mensagem da troca de
                                 raça/classe traz "Remover o que era de <anterior>". Puras
                                 (htmlBarra, htmlPop, htmlAjustes, linhasAjustes) no node
js/ficha/kh-levar.js             KhLevar (F4.6c): levar um card para a ficha ATIVA do
                                 Ensaio e o export do Bestiário, só com o Ensaio. Puras:
                                 refDoCard, payloadRef/lerRef (MIME application/x-khalkaria-
                                 ref = {v:1,tipo,id}), refDoV2 (o text/plain da v2.1),
                                 levar(ficha, ref, cat) -> {mudancas, rotulo, aviso} (técnica
                                 e família -> entradas; magia; carta/Dor/benefício, a rara
                                 sem efeito; item -> inventário pelo KhInv, o id antigo do
                                 bazar-renomeados resolve; raça/classe/origem/variante/
                                 subespécie -> identidade pelo KhEdicao, com faltaEscolher;
                                 condição -> condições; repetida não duplica; órfã nunca
                                 apagada), chaves (o "na ficha"), bestiario(res, cat) (o
                                 mapeamento do CLAUDE.md §5, valores do motor) e garantir
                                 (o catálogo inteiro; falha aborta). Interface: ligar(win)
                                 (o drawer chama: tira o hidden dos .ent-add/.ent-alca do
                                 build, clique, tecla A no KhTeclas, arrasto pela alça, o
                                 recado com Desfazer; ao sair, e no pageshow, volta ao
                                 build) e criarExport (o botão do Bestiário, na página e no
                                 drawer). Grava só por armazem.editar (um passo do
                                 Desfazer). levar.test.js
js/ficha/kh-ficha-abas.js        KhFichaAbas (F4.4a), PURO: o desenho das 5 abas da ficha
                                 nova (Núcleo, Técnicas & Marcas, Cartas/Lore/Outros, O
                                 Bazar, Grimório), o MESMO na página e no drawer da F4.4:
                                 criar({prefixo, densidade}) -> {RENDER[id], paineis(res,
                                 {dados, D, base})}; prefixo nas classes, no --<p>-ramo e
                                 no KhConta (página 'fp', drawer 'fd'); densidade 'pagina'
                                 (HTML de antes, byte a byte) ou 'compacta' (o mesmo
                                 conteúdo, corpo com data-densidade="compacta"). Depois do
                                 kh-previa.js no ORDEM (os avisos são os da prévia). Sem
                                 DOM, storage nem rede ao carregar; kh-ficha-abas.test.js.
                                 F4.6b: paineis(res, {editar:'pagina'|'drawer'}) troca os
                                 números de estado por controles (data-ed="<caminho v3>");
                                 sem editar, o HTML de sempre (os ouros)
js/ficha/kh-ficha-drawer.js      KhFichaDrawer (F4.4b): o drawer docked da ficha nova à
                                 direita, SÓ COM A PRÉVIA e só leitura; não monta na
                                 página da ficha. Trilho de 48 px (mini barras de Saúde,
                                 Stamina e Éter com a conta) ou aberto (380/460 px:
                                 cabeçalho, as 5 abas do KhAbas na ordem da página, o
                                 desenho do KhFichaAbas 'fd'/'compacta'); estado em
                                 localStorage khalkaria_ficha3_dock e no html[data-ficha3].
                                 Arrastar acende/abre; item do Bazar vai ao KF.adicionar,
                                 o resto dá o aviso. Esc recolhe (KhTeclas.camadaEsc 40).
                                 borda() para o KhPrever do Bazar. F4.6a: "Ensaiar
                                 edição" no aviso de só-leitura; com o Ensaio, lê a ficha do
                                 ensaio e mostra o seletor (KhSeletor) no cabeçalho, e liga
                                 a faixa. F4.6b: com o Ensaio, recursos atuais e Sins com
                                 − e + e a barra do KhEditor (#fd-gaveta-ked) no
                                 cabeçalho. F4.6c: liga o KhLevar na página; com o Ensaio,
                                 soltar (a ref, o item do Bazar ou o card da v2.1) leva
                                 para a ficha do ensaio, e o export do Bestiário
                                 (#fd-gaveta-kbe) fica no cabeçalho.
                                 ficha-drawer.test.js, ensaio.test.js e levar.test.js
js/ficha.js                    ARTEFATO (tools/ficha_js.py): concatenação de js/ficha/
                               na ordem do ORDEM, cabeçalho "gerado — não editar". É o
                               único arquivo que o site carrega (main.js injeta; o
                               Bazar carrega direto)
js/ficha-pagina.js             F4.3: página da ficha nova (KhFichaPagina), só leitura e atrás
                               da prévia: sem ela, só o aviso e nenhum fetch; com ela, topo,
                               a lista das 5 abas do A4 (KhAbas) e os painéis, pelo motor
                               (KhPrevia.carregar/calcular). O desenho das abas é do
                               KhFichaAbas (F4.4a), numa instância 'fp'/'pagina' (FP.RENDER
                               é o dela): catálogo indexado (data/catalogo, com as
                               corrupções em corrupcao.json desde a F4.6f; o bloco da raça
                               só como reserva + ramos), ícones images/ficha/*.webp e o sprite g-* da
                               moldura de raízes. data-campo em cada campo do A4; número de
                               estado em span.fp-n[data-ficha]. Rara nunca mostra o efeito.
                               Ficam aqui o topo e a casca; a dica presa à página (encaixa) e
                               o redesenho (trocaHTML) são do KhRedesenho ('fp'). Sem o
                               js/ficha.js, só o recado. F4.6a: "Ensaiar edição" no topo;
                               com o Ensaio, lê e calcula a ficha ativa dele e mostra o
                               seletor de fichas (#fp-ke, KhSeletor) acima do topo, sem o
                               seletor desabilitado (render sem o.ensaio = o do ouro).
                               F4.6b: com o Ensaio, os campos de estado editáveis e o
                               KhEditor (#fp-ked, acima do topo). F4.6c: com o Ensaio,
                               "Exportar para o Bestiário" (#fp-kbe, KhLevar.criarExport).
                               Não grava chave de ficha; ficha-pagina.test.js, o ouro do
                               render (ficha-pagina-ouro.test.js) e ensaio.test.js
js/bazar.js                    núcleo do Bazar: catálogo, filtros, Bancada
js/bazar-cartao.js             pop-up do card (BZ.cartao: conteúdo ┐ módulos do Bazar v3,
                               e resolvedores do KhPrever)      │
js/bazar-receita.js            painel de receita (BZ.receita)   │ registrados em window.BZ e
js/bazar-inventario.js         inventário em 2 colunas          │ carregados depois do bazar.js,
                               (BZ.inventario)                  ┘ todos com ?v={{VER}}

data/*.json                    sistema, magias, condicoes, limiar, origens,
                               racas, bazar
data/classes/*.json            7 classes: bloco `classe` (F1b) + cards (com grupo/ramo/tier/
                               custoTexto derivados, F1e)
data/racas/*.json              7 raças: bloco `raca` (F1b) + cards
data/ficha.schema.json         contrato da ficha v3 ('3.0', F3a) + índice e "exportar todas"
                               (fichas/1) em $defs; validado nos testes (esquema-min.js)
data/ficha-v2.schema.json      contrato da ficha 2.0 (ativa até a F4) + projeção Bestiário
data/catalogo/<tipo>.json      ARTEFATO (gerar_catalogo.py): {id, tipo, nome sem emoji,
                               icone, resumo, campos do tipo} por entidade; raras só
                               id/nome/categoria/req/reqTexto. O item usa o data/bazar.json.
                               F4.6f: corrupcao.json (as 15+15 linhas do Corrompido: raca,
                               grupo poder|adversidade, custo inteiro, custoTexto verbatim) e
                               tecnologia com tier/tierTexto (raca.tecnologias.tiers).
                               O resumo MANTÉM o texto dos .sep que o CSS esconde ("Lobo: ",
                               ":", ";"): é verbatim do Notion (útil para busca e cópia). A
                               especificação da F1e pedia tirar; decisão em aberto com o Pedro
data/pericias.json             ARTEFATO (gerar_catalogo.py, F1e): as 24 perícias {slug, nome, prof,
                               atributos, modo fixo|maior|arma|dado, dadoPorBonus do Defender} e os
                               graus; fonte única para a F1d e o schema v3
data/balanceamento/            F1d: projeção PUBLICADA (D3) da entrega do balanceamento
                               (regras-ficha, efeitos-itens, overrides, marcas-vhelor) sem nada
                               de carta rara oculta (D11/D33) e com o texto das Marcas da Vhelor
                               só em marcas-vhelor.json; fonte.json = ref, commit, sha256 do
                               verbatim e cada corte. Só muda pelo tools/sync_balanceamento.py
data/efeitos.json              ARTEFATO (gerar_efeitos.py, F1d): {porId: item -> quando, slot,
                               acumulaCopia, usos, mods[] no formato Mod do site, arma?,
                               consumo?, requisito, lembretes, lembretesNoAlvo, texto, status}
                               para os 611 itens com efeito (o KhEfeitos lê na ficha nova)
data/Bazar_Khalkaria_v26.csv   fonte do Bazar: conteúdo do Pedro, só muda com
                               aprovação dele (gerador, CSS, JS e template do
                               Bazar são do agente desde 2026-09-24)
data/bazar-renomeados.json     {id antigo: {novo, nomeAntigo, data, motivo}}: nome
                               corrigido no CSV muda o id; o gerador grava
                               idsAntigos/nomesAntigos no item e a ficha
                               (KhInv.reconciliar) e o #item/<id> resolvem o antigo.
                               Linha nunca sai (ficha exportada pode voltar)
templates/bazar.template.html  scaffold do Bazar ({{VER}}, {{VOCAB}}…)
templates/ficha.template.html  scaffold da página da ficha (#fp, aviso [data-sem-previa],
                               ficha.js e depois ficha-pagina.js, sem main.js)

templates/                     scaffold + <style> por página
pages/                         artefato gerado (+ classes/criacao manuais)
images/                        .png fonte + .webp servido (images/ficha/: ícones do A4,
                               tools/artefatos/icones_ficha.py)
notion_cache/                  snapshots (git-ignorado, exceto pages.json)
```

## 4. Cobertura do pipeline

| Página | Gerador | JSON |
|---|---|---|
| sistema, magias, condicoes, limiar, origens | sim | sim |
| racas + 7 subpáginas | sim | sim |
| 7 classes | sim | sim |
| bazar | `gerar_bazar.py` (CSV) | sim |
| ficha (F4.3, atrás da prévia) | `gerar_ficha.py` (só a casca) | não (lê a ficha no navegador) |
| **index.html, classes.html, criacao.html** | **não** | **não** |

21 páginas fecham round-trip byte-a-byte. 3 ainda são HTML manual — mas todas
recebem a fase 2 (navegação, webp, âncoras e versão dos assets), então nenhuma
fica de fora do shell comum.

**Versão dos assets.** O `shell.py` põe `?v=<8 hex do sha1 de js/*.js + css/*.css>`
em todo `<script src>`/`<link href>` local das 24 páginas, e o `js/main.js` repassa
a mesma versão ao `ficha.js` que injeta. O GitHub Pages manda cache de 10 min: sem
isso, depois de um deploy o navegador servia um `ficha.js` antigo nas páginas fora
do Bazar. O `bazar.json` é buscado com `?v=<hash do arquivo>` (`BZ_VOCAB.dados`).

**Navegação lateral.** Markup só em `partials/sidebar.html`; o shell a copia para
as 24 páginas, reescreve os `href` (que têm de ser o 1º atributo do `<a>`) e marca
o link atual com `.active` + `aria-current="page"`. Também injeta
`partials/head-boot.html` antes de `</head>`, `js/nav.js` antes de `</body>` e o
`<link data-tokens>` do `css/tokens.css` logo antes do `style.css` e o
`<link data-ficha-css>` do `css/ficha.css` logo antes de `</head>`, o
`<link data-componentes>` do `css/componentes.css` logo depois do `style.css` e o
`<script data-kh-ui>` do `js/kh-ui.js` logo antes do primeiro `<script src>` local
(tudo antes do `?v=`, que eles também ganham). O `nav.js` é separado do `main.js`
porque o Bazar não carrega `main.js` (que injetaria o `ficha.js` pela segunda vez).

- **Largura:** a única variável que o layout lê é `--nav-w` (`style.css`):
  `--nav-w-aberta` 280px ou `--nav-w-trilho` 64px quando `html[data-nav="trilho"]`,
  só com a viewport em ≥901px. `--sidebar-width` é alias legado. Proibido
  transform/filter/contain/will-change na `.sidebar` do desktop.
- **Estado:** localStorage `khalkaria_nav` = `{v:1, trilho, fechados:["racas"|"classes"]}`,
  sempre em try/catch. O boot do `<head>` aplica o estado no `<html>` antes do
  primeiro paint (sem pisca entre páginas); o evento `storage` sincroniza as abas.
- **Atalho `\`** (tecla própria no ABNT2) alterna o trilho; ignorado em campo de
  texto, com Ctrl/Alt/Meta, dentro da Ficha e no mobile. Esc só é consumido com a
  dica ou o menu mobile abertos, para não engolir o Esc do Bazar e da Ficha.
- **Movimento reduzido** (opção do visitante): botão "Reduzir movimento" no rodapé
  da nav (`.nav-mov`, `aria-pressed`); o `.nav-rodape` é `sticky` no pé da nav,
  à vista mesmo com a lista mais alta que a janela. localStorage `khalkaria_movimento` =
  `reduzido`|`normal`; sem a chave, segue o `prefers-reduced-motion` do sistema.
  O boot do `<head>` põe `html[data-movimento]` antes do paint; o `*{…!important}`
  que zera transições e animações está no `reset` do `style.css` (vence tudo, CSS
  sem camada inclusive) e a `@media` só vale sem o atributo (script não rodou). JS
  que anima lê o atributo: `nav.js`, `bazar-inventario.js`, rolagem suave do
  `main.js`/`utils.js` e a árvore do Limiar. Rolagem por script usa
  `window.KH_rolagem()` (`main.js`: `'auto'` com movimento reduzido, senão
  `'smooth'`), inclusive nos scripts inline de sistema, condições e limiar.
- **Foco de teclado** (site todo): `:where(a,button,input,select,textarea,summary,
  [tabindex]):focus-visible` na `base`, contorno âmbar 2px + halo parado
  `--foco-anel` (`tokens.css`); o foco próprio de cada componente continua valendo.
- **Grupos** Raças e Classes recolhem pelo cabeçalho (`html[data-nav-fechados]`);
  o grupo da página atual nunca fecha.
- **Dica** do trilho: um `#nav-dica` fixed no `<body>`, z 105 (acima da nav,
  abaixo da receita do Bazar, do cartão e da Ficha).
- **Empilhamento** (`--z-*` de `tokens.css`, F2a): … popover do Bazar 400 <
  voltar-ao-topo `--z-topo` 450 < splash 599 (`calc(--z-ficha - 1)`: abaixo da
  Ficha, como sempre esteve) < botão da Ficha `--z-ficha` 600 < drawer 601 < toast
  `--z-toast` 700. A mesma ordem de antes (1000 / 9999 / 99998 / 99999 / 100000),
  com outros números; o `revisado.json` do portão registra a troca.

## 5. Convenção de CSS

Ordem de carga e responsabilidade de cada camada:

0. `css/tokens.css` — tokens do site (F1c). Declara a ordem das `@layer` também,
   porque carrega primeiro.
1. `css/style.css` — design system. Paleta `:root`, layout da aplicação,
   componentes usados em todo o site. É o que se edita para mudar a cara do site.
1b. `css/componentes.css` (F2b) — componentes comuns da ficha nova e do Bazar,
   camada `componentes`, depois das regras da mesma camada do `style.css`. Regra
   que desce de `paginas` para cá só entra se não trocar a vencedora de nenhuma
   propriedade em nenhum estado (a camada vence a especificidade): por isso o
   alvo de soltura do cabeçalho e do trilho do inventário (`.bz-inv-cab.bz-alvo`,
   `.bz-trilho.bz-alvo`) ficou no `bazar.css` (ver o topo do arquivo).
2. `css/classes.css` / `css/racas.css` — componentes que existem só nessas
   famílias de página (`.class-hero`, `.raca-header`…), iguais em todas elas.
3. `<style>` inline da página — **apenas o que é dela**. Nas classes, os tokens
   `--ramo-*` de cor, que são a identidade visual de cada uma.

Uma regra idêntica em 2+ páginas pertence a (2), não ao inline. `tools/extrair_css.py`
faz essa extração respeitando o cascade.

**Camadas (F1c).** `style.css` abre com
`@layer reset, base, layout, componentes, paginas, estados;` (precedência crescente):

| Camada | O que tem |
|---|---|
| `reset` | `box-sizing`/margem zero, barra de rolagem, movimento reduzido do site (`*{…!important}`) |
| `base` | tokens (`css/tokens.css`) e paleta `:root`, `html`/`body`, tipografia e tabela por elemento |
| `layout` | a moldura: `.app-container`, `.main-content`, `.right-bar`, botão do menu mobile |
| `componentes` | `css/componentes.css` (F2b); a nav (com o trilho), cards, badges, splash, tabela compacta, blocos de classe/raça genéricos e do Sistema, itens da right-bar, utilitários, `a:hover` |
| `paginas` | `classes.css`, `racas.css`, `bazar.css`, a landing do index |
| `estados` | sobreposições de estado (hoje: movimento reduzido da nav) |

Regras da migração, todas medidas com `tools/estilo/` (diff 0):
- **CSS sem camada vence qualquer camada.** Os `<style>` dos templates e o
  `css/ficha.css` ficam fora de camada de propósito até a F7. O `ficha.css` (F2a:
  o texto que o `ficha.js` injetava, mesma ordem) entra pelo shell como último
  CSS do `<head>`, depois do `<style>` do template: a mesma posição na cascata do
  `<style>` que o `init()` punha no fim do `<head>`, por isso o visual não muda.
- **A camada vence a especificidade.** Regra que ganhava de outra por especificidade
  tem de ficar na camada do rival (ou acima): por isso a nav é `componentes` e o
  `a:hover` (0,1,1, contra os links de classe da nav, da right-bar e do Sistema) fica
  lá; `tr:last-child td` e `tr:hover td` ficam **sem camada**, porque vencem o `td`
  dos `<style>` de template; a `@media (max-width: 900px)` é repartida pela camada de
  cada regra que ela sobrepõe. Nenhuma regra mudou de ordem dentro da camada.
- **Pontes** (fim do `style.css`, sem camada): reafirmam o que uma regra em camada
  ganhava de um `<style>` de template (hoje só o sublinhado do `a:hover` nos cards-link
  de `racas.html` e `criacao.html`); no fim do `bazar.css`, o cursor dos cards e
  linhas do Bazar contra o `.kf-draggable` do `css/ficha.css` (sem camada).
  (O `*{…!important}` de movimento reduzido saiu daqui: virou opção do site, no
  `reset`.) Saem quando o CSS de template e o da Ficha entrarem em camada (F2/F7).
- **`!important` inverte:** o de `reset` vence o de todas as outras camadas; o de
  uma camada vence o `!important` sem camada.
- **Aprovados pelo Pedro depois da F1c** (2026-09): o `:focus-visible` global
  (âmbar, 2px e halo `--foco-anel`, na `base`; campos de texto casam
  `:focus-visible` também no clique) e o movimento reduzido global, agora como
  opção do visitante (`html[data-movimento]`, `*{…!important}` no `reset`).
- Token novo não troca valor: as páginas passam a ler `--recurso-*`, `--classe-*` e
  `--ramo-*` na F7. Já ligados (valor idêntico): `--z-*` da nav, dica, right-bar e
  Bazar, e os `--bz-*`.

`.sep` (`css/classes.css`, `display: none`) guarda texto verbatim do Notion que o
componente já mostra de outro jeito: a vírgula entre chips de stats, o `:` de um
título, o prefixo `Lobo:` dentro do card do Lobo. O texto fica no DOM (a
normalização do §6 e o `sync_notion.py cobertura` o enxergam) e sai da tela.

## 6. Comandos

```bash
python tools/build.py                  # gera tudo (Bazar incluso) + testes do motor + valida
python tools/build.py magias racas     # alvos específicos
python tools/build.py --no-check       # sem validar
                                       # (--bazar ainda é aceito, mas é no-op)
python tools/validar.py                # só valida
python tools/validar.py . --atualizar-componentes
                                       # regrava o piso de componentes (queda legítima)
python tools/gerar_webp.py --force     # reencoda todas as imagens
python tools/sync_notion.py status     # snapshots do Notion disponíveis
python tools/sync_notion.py report     # diff: o que mudou no Notion
python tools/sync_notion.py accept     # promove .new -> .base
python tools/sync_notion.py cobertura  # trechos do Notion que o site não publica
                                       # (o report só compara Notion com Notion:
                                       # resumo ou omissão antiga no site passa calado)
```

`validar.py` checa: tags balanceadas, âncoras `#x` com destino (também
`outra.html#x`: o id tem de existir na página de destino), IDs duplicados,
links/assets locais existentes, round-trip JSON→HTML, consistência das
24 sidebars (página sem `<nav class="sidebar">` é FALHA; e em cada página 1 boot,
1 `nav.js`, 1 `kh-ui.js` antes de todo outro script local, 1 `componentes.css`, 1 `aria-current`, todo glifo `nv-*` com `<symbol>` e todo `.nav-link`
com `.nav-rot`), as 5 frases de peso
do Sistema que o motor de carga codifica (guarda-fio contra o Notion mudar a
regra por baixo), `inv` em todo item do `data/bazar.json` e os 3 blocos
decididos D80–D82 no `data/sistema.json` (modificador, vantagem/desvantagem,
custo mínimo de magia), por frase verbatim do Notion, e o id de todo card de
classe (`data/classes/*.json`) = `<classe>-` + slug do nome, sem duplicata.
Desde a F1a também: `[ids]` (id de entidade único no site; `data-kf-*` dos cards
== catálogo por conjunto — 676 entradas em 15 tipos (F4.6f: + 30 corrupções), mais os 727 itens do Bazar —
e == ids dos JSON de raças, origens e classes lidos direto, sem a tabela
classe -> tipo; todo card marcado, menos o `<a>` do índice, abre com o par
`.ent-add` + `.ent-alca`, ambos `hidden` — na linha de tabela `<tr>` (a corrupção,
F4.6f), abrindo a 1ª célula, e as linhas == `raca.corrupcao` do bloco; o `[blocos]`
exige as corrupções no catálogo `corrupcao`, o mesmo conjunto; alvos do `alias_ids.json` existem), `[fragmentos]` (`pagina.html#id` e
`bazar.html#item/<id>` com destino) e `[glifos]` (sprite íntegro, um glifo por
`--ramo-*`, todo `<use href="#g-*">` com símbolo). O round-trip regenera também
o `data/catalogo/` e o `data/pericias.json`. Desde a F2a, `[artefato-js]`: `js/ficha.js` ==
concatenação de `js/ficha/*.js` na ordem do `js/ficha/ORDEM` (fonte fora do
manifesto, ausente ou repetida também é FALHA).

**`[componentes]`.** O sync verbatim de 2026-09-26 trocou cards de companheiro,
tabelas d100, sub-habilidades, stats de ser/constructo, seções de patrono e
effect-list por `<ul><li>` genérico, e nada acusou. Agora cada classe CSS listada
em `tools/componentes-baseline.json` tem um piso por página de classe e por card
(`data-kf-id`, contado no card mais interno): se a contagem cair, o build falha.
O piso por card pega o componente que sai de um card e aparece em outro com o
total da página igual. Ao recopiar texto do Notion, o texto novo entra
DENTRO do componente. Se o Notion tirou o conteúdo que o componente embrulhava,
confira e rode `validar.py . --atualizar-componentes`, dizendo no commit o que saiu.

**Marcação entidade -> ficha (F1a).** Todo card de entidade sai do gerador com
`data-kf-tipo`, `data-kf-id` (= id do JSON) e `data-prever="tipo:id"`, e com o
`<button class="ent-add" hidden>` e a alça `.ent-alca` como primeiros filhos
(inertes até a F4; primeiros filhos para não mexer nos `p:last-child`). Exceções:
o preview `<a class="raca-card">` do índice não leva botão (botão dentro de link
é HTML inválido) e o Bazar, renderizado no `js/bazar.js`, não leva `data-prever`
no card (lá o `data-prever` é o gatilho do cartão, no nome, com o id puro);
o `marcacao-bazar.test.js` roda o render do card e da linha da Lista sobre o
`data/bazar.json` inteiro. Card que não é entidade (regra da página) só existe
pela allowlist `NAO_ENTIDADE` do `tools/kf_marca.py` (`rule-box`, `warning`):
classe CSS fora do mapa e fora dela derruba o build.

**Card do Bazar (2026-09, "heráldica").** Lei de cor: cor forte só na raridade
(filete no topo, moldura `--moldura`, brilho `--rbr`, medalhão `.bz-med` com a
gema `.bz-gema`, rótulo `.item-rar` em `--rtx`); o matiz de calor só na marca
`.calor` da Região (o mesmo `--r`/número da trilha de filtro); âmbar só para
interação e para o aviso "difícil". Chips numa fileira, uma forma por família
(`tokens.css`, `--chip-*`): `.tag-cat` selo de canto vivo com glifo, `.tag-arq`
fio de aço, `.tag-of` pílula de cobre com a CD (`.item-cd`) num selo. Tags em
texto (`.item-tags`), rodapé em tabela (Valor, CR, Espaço). A Lista usa as
mesmas peças (`medHTML`, `rarHTML`, `regHTML`, `catHTML`, `ofHTML` no
`bazar.js`); o painel de receita e o pop-up usam `.tag-cat`/`.tag-arq` e mantêm
o `.tag-rar` em caixa. **Escala** P/M/G/GG: radiogroup `#bz-escala` na barra
(setas, atalhos `-` e `=`/`+`), `E.escala` em `khalkaria_bazar_estado` (não vai
para a ficha), aplicada em `#bz-registro[data-escala]` como `--col` (mínimo da
coluna), `--k` (fator do texto; o card é todo em `em`) e `--linhas` (efeito);
trocar de passo é só CSS. O "+ inventário" do `ficha.js` não escala (o
`css/ficha.css` fica fora de camada com `font-size` fixo).
**Lista estreita** (`@container registro`): com as 9 colunas o mínimo da tabela
é ~1030 (P) a ~1070 px (GG). Até 1099 sai a Região (o nome dela já está na
Obtenção) e a Categoria fica só com o glifo (`.cat-nome` e o cabeçalho longo
`.th-longo` vão para leitor de tela, cabeçalho curto "Cat."); até 899 sai a
Obtenção; até 799 o Ofício fica só com o glifo; até 699 sai a Categoria e o
Efeito aceita 6.5rem; até 639 sai o Ofício. Categoria e Região nunca quebram no
meio da palavra. O portão de estilo confere que `#bz-registro` não transborda
(`cabe` no roteiro).

**Blocos de classe, raça e origem (F1b).** O que antes só existia no scaffold
do template (CD, treinamento, fórmulas de Saúde/Stamina/Éter, recurso de classe
com o medidor, Marca do Duelo, Escolas, Arma Humana, os 95 Itens Alquímicos, os
ramos, a tabela de Progressão, a regra de técnicas e o requisito solto de card; stat-box, perícias, dados físicos, tecnologias e as 15+15 corrupções das
raças; Sins, treinamento, itens iniciais e habilidade das origens) vive em
`data/`: `classe` em `data/classes/<c>.json`, `raca` em `data/racas/<r>.json` e
`origem` em cada card de `data/origens.json`. O template (o corpo do card, nas
origens) mostra cada texto por um marcador `{{classe.cd.texto}}`; o gerador troca
pelo valor verbatim (`tools/blocos.py preenche`) e derruba o build se o campo
faltar; o `[blocos]` também exige que todo campo verbatim tenha o seu
marcador (texto literal no template com o campo órfão no JSON é FALHA). Ao lado do verbatim ficam os **derivados** que a ficha consome (V/G/R,
atributos com "ou", perícias como slug, escolhas, metros, Ar natural, ids das
sub-entidades, `itemId` do Bazar nos itens iniciais, e nos medidores `min`,
`inicio` e `recarga` só do que a frase do texto declara): o `[blocos]` recalcula e
FALHA se divergirem (`python tools/blocos.py` regrava). O que o Notion não diz
fica `null` + `status` do vocabulário do plano §3.2: `pedroDecide` (recurso do
Espadachim e do Teurgo) ou `pendente` + `pergunta` (técnica de raça); `min`,
`inicio` e `recarga` omissos de medidor ficam `null` cobertos por uma pergunta de
`tools/pendentes_balanceamento.json` (FALHA se não houver).
`[conteudo×contrato]` compara V/G/R, CD, perícias e armas iniciais, recurso
(ids nos dois sentidos, máximo, mínimo, início, recarga, gastos), Marca do Duelo,
movimento, Ar natural e corrupção máxima por nível com o contrato do
balanceamento (lido da branch dele por `git show`, ou `KH_CONTRATO=<arquivo>`) e
só AVISA: quem decide a divergência é o Pedro.

**Efeitos de item (F1d).** O verbatim do balanceamento nunca entra no git:
`tools/sync_balanceamento.py` o copia para `privado/balanceamento/` e publica em
`data/balanceamento/` a projeção sem rara oculta (objeto `rara:true`, fonte/id/chave
de rara saem; a frase que cita o nome de uma rara fora de nome ou texto do Bazar
vira o marcador fixo `[trecho sobre carta rara oculta]`, e a chave fica). O
`[balanceamento]` FALHA com rara na projeção ou `privado/` rastreado e, com o
privado local, refaz a projeção e compara byte a byte, com o fim de linha fora da
comparação (o `core.autocrlf` reescreve a projeção com CRLF no checkout; sem o
privado, AVISO).
`gerar_efeitos.py` compila `data/efeitos.json` pelo `tools/alvos_destino.json`
(alvo, op, quando, status, recarga, condicao ou opcional fora da lista derruba o
build) e o round-trip o compara. O `[efeitos]` confere o arquivo do balanceamento
contra o `bazar.json` e o CSV (partição dos 727, nome/categoria/raridade, verbatim
== coluna Efeito, capacidade/acumula/empilhável/armadura contra o `inv`, armas
re-extraídas do texto, dano extra com qualificador, Mods íntegros); os defeitos de
parse conhecidos ficam em `tools/efeitos_excecoes.json` (vazio desde a errata da
rev. 11).

**F6, tabela por gatilho (rev. 11, `tabela-efeitos/1`).** Os Mods e os lembretes
saem do bloco `tabela` do arquivo do balanceamento; arma, consumo (estrutura),
requisito e usos ainda saem dos blocos 1.1. Gatilho -> `quando`: carregar
`carregado`, equipar `equipado`, sintonizar `sintonizado`, usar `ativado` (com
`ativacao` {usos, recarga, acao, requer}), consumir de munição `municaoAtiva`,
kit com cargas `ativado` (`ativacao.cargas`), o resto do consumir vai para
`consumo.mods`. Cada Mod leva `aplica` (sempre | situacional | evento | critico),
`para` (portador | quemRecebe | aliados) e, se houver, `situacao`, `evento`,
`enquanto`, `alcance`. O `KhEfeitos` só soma `aplica: 'sempre'` no portador; o
resto entra na trilha desligado com o motivo; `enquanto: 'condicao:<id>'` é
conferido na ficha. Os alvos novos da tabela estão no grupo `daTabela` do
`tools/alvos_destino.json` (por ora lembrete com número). Lembrete de natureza
`alvo` vai para `lembretesNoAlvo`; `estrutural` sai.

**F6 parte 2 (2026-10-21).** Situacional com `condicao` do vocabulário (escudos com
`reacaoDefender`, Investida, descanso ao ar livre) segue para o nó do `KhRegras`, que
aceita ou não (o `aceita` do nó). Situacional sem `condicao` tem interruptor: o
`KhEfeitos` dá ao Mod `situacional` {uid, chave 'alvo#n', texto, ligado} e só o liga
se a chave estiver em `entrada.situacoes`; o `KhRegras` pendura o interruptor no nó
que o Mod muda (`no.situacionais`; perícia, Ar, Ae, recurso, linha de ataque do
próprio item) e o `KhConta.conta` o desenha ao lado do número (`.kh-sit`; na perícia,
junto do nome). No Ensaio é caixa de marcar (`data-ed-lista="situacao.<uid>"`,
`KhEdicao` grava a coluna do inventário). `enquanto: 'saudeAbaixoDaMetade'` é
conferido no `ctx.mods` (Saúde atual < máx./2); com um Mod desses, o grafo põe a
Saúde máx. antes de todo nó que não é atributo. O card do item (aba Bazar) lista os
efeitos que pedem a mesa (situacional, evento, crítico, aliados) com o gatilho
valendo (`m.gatilhoVale`); o evento que mexe na Saúde/Stamina/Éter atual ganha a
caixa do valor e o botão Aplicar (`data-ed-evento`, `KhEdicao.evento`). Evento com
duração espera os temporários. O `[vhelor]` exige as 7
Marcas iguais ao texto do Pedro (03 §3.1) e numa fonte só.

Os índices "Navegação Rápida" de Condições e Sistema saem do gerador
(`{{IDX_<categoria>}}` no template): um link por card/subseção, na ordem do
JSON. No Sistema o rótulo é `indice` (curto, opcional) ou `nome` da subseção.

`gerar_bazar.py` falha (código 1, nada gravado) quando uma frase de inventário
do CSV não casa com o esperado, quando há colisão de id, ingrediente fora do
catálogo ou quando `data/condicoes.json` perde os cards de Sobrepeso. Contagem
diferente da registrada em `ESPERADO` é só AVISO. O `?v=` final dos assets é o da
fase 2 do shell (hash de todos os js/css); o `{{VER}}` do template é só o valor
inicial, sobrescrito por ela.

Com `node` no PATH e a pasta `tools/testes/`, o build roda `node --test` nos
`*.test.js` dela; teste vermelho derruba o build. Sem `node`, imprime "testes
do motor pulados". À mão: `node --test tools/testes` (ou
`node --test "tools/testes/*.test.js"`). Teste novo só precisa se chamar
`tools/testes/*.test.js`.

### Conferência de estilo computado (`tools/estilo/`)

Para mudança de CSS que **não pode** mexer no visual (F1c: tokens, camadas,
arquivos novos). Compara o `getComputedStyle` de todo elemento das páginas antes
e depois. A captura precisa de navegador; a comparação roda no build.

**Portão (`[estilo]` no `validar.py`).** `antes/` e `depois/` são versionados.
O `servidor.py` grava em `<rótulo>/_css.txt` o hash do `css/**` a cada captura; o
build FALHA se o `css/**` de agora não bate com o `depois/_css.txt` (CSS mudou sem
recaptura) ou se `diff.py antes depois --revisado` sobra diferença. Mudou CSS:
rodar o roteiro com `?rotulo=depois` e commitar `depois/` junto do CSS. O hash
cobre só `css/**` (o `css/ficha.css` inclusive, desde a F2a): os `<style>` de
template e o `style` que um script põe em runtime não entram (recapturar à mão
quando mexer neles).

**Linha de base por fase.** O `antes/` é o estado imediatamente anterior à mudança
de CSS, não o da F1c para sempre: conteúdo que muda depois (sync do Notion) não
refaz a captura, porque o carimbo só olha `css/**`. Na F2a o `antes/` foi
recapturado do commit anterior (`70b4784`, ficha.js ainda injetando o CSS) num
`git worktree` servido por `servidor.py --porta 8897`, e o par fechou com só as
116 trocas de número de z-index do `revisado.json` (ordem igual).
Na F2b (`css/componentes.css`) o `antes/` ficou o mesmo: o `depois/` novo deu 0
diferença contra o `depois/` da F2a nas 54 capturas; os estados que o roteiro não
pega (pop-up aberto nas 4 setas e saindo, toast com Desfazer, régua em
leve/extremo/piora/entalhes, alvo de soltura, chips de card, Lista e receita)
foram capturados à mão no commit anterior (worktree na 8897) e no novo: 0
diferença; na cascata declarada (hover/foco/larguras/movimento reduzido) a única
troca é o texto `var(--bz-x)` -> `var(--x)` (o token de que o `--bz-x` é alias,
mesmo valor): nenhum valor declarado mudou. O `meta.animacoes` de 4 capturas do Bazar mudou (17 -> 12…): é o
tempo do navegador com o painel oculto, e o commit anterior dá os mesmos números
nas mesmas condições.
Na correção da F2b o stepper, o alvo da coluna e o movimento reduzido da
régua e do pop-up desceram do `bazar.css` para cá (e `--bz-n/--bz-t` viraram
`--kh-n/--kh-t`, postos pelo `bazar-inventario.js`): o `depois/` deu 0 diferença
contra o anterior nas 54 capturas, e a captura à mão dos estados fora do
roteiro (inventário com linhas, travado, leve, extremo, piora com e sem
movimento reduzido, alvo no painel e no trilho, pop-up nas 4 setas em vis/sai
com e sem movimento reduzido) deu 0 diferença, fora o nome da animação da
piora (`bz-piora` -> `kh-piora`, mesmos quadros). As regras de tamanho do
`.bz-slot-step` (24px) nunca venciam o `.bz-stepper` (a linha media 32px) e
saíram. Em 2026-09-28 o Pedro pediu "meio termo": o `bazar.css` (camada
`paginas`, que vence `componentes`) põe a linha em 28px com botões de 25px; a
receita segue com 32/28. O roteiro de estilo não tem inventário com linhas, então
o par `antes/depois` deu 0 diferença e a medida foi conferida à mão.

```bash
python tools/estilo/servidor.py        # serve o repo em 127.0.0.1:8898 (sem cache) e grava
                                       # POST /__captura?rotulo=R&nome=N em
                                       # tools/testes/estilo/R/N.json.gz
# no navegador: http://127.0.0.1:8898/tools/estilo/rodar.html?rotulo=depois
#   (?so=bazar filtra pelo nome; progresso em window.__estilo = {feito,total,fim,erros})
python tools/estilo/diff.py antes depois --revisado tools/estilo/revisado.json
                                       # 0 = idêntico (ou só diferenças revisadas); 1 = sobrou
                                       # --max 0 lista tudo; --resumo só contagens; --so bazar
```

- **Roteiro** (`roteiro.json`): as 24 páginas em dois estados — `nav-aberta`
  (1366×900, nav aberta, ficha fechada) e `trilho-ficha` (1920×1080, nav em trilho
  por `khalkaria_nav`, drawer aberto por `khalkaria_ficha_open=1`) — mais o Bazar
  em `inv-painel`, `inv-trilho`, `inv-amplo` (`khalkaria_bazar_estado.inv`) e
  `receita` (`#item/item-lanca-venenosa`), todos em 1920×1080, e a Lista em GG
  em `lista-painel` (1920×1080) e `lista-inv-trilho-1366` (1366×900, nav aberta,
  inventário em trilho): 54 capturas. `cabe` (só nos extras) lista seletores que
  não podem transbordar na horizontal: a captura grava `meta.cabe` e o `diff.py`
  reprova (`[CABE]`) o que tiver `scrollWidth > clientWidth` no "depois".
  Antes de cada uma o `localStorage` é limpo e recebe só as chaves do estado
  (sempre `khalkaria_splash_seen=1`).
- **`rodar.html`** abre cada página num `<iframe>` do tamanho do estado: o
  viewport é o do iframe, não o da janela, então o painel do navegador pode estar
  minimizado ou de qualquer tamanho.
- **`captura.js`** espera o load + `minimo` ms (600; 2000 no Bazar), o seletor
  `esperar`, as fontes, as imagens (lazy vira eager) e o DOM ficar 800 ms sem
  mutação; força `content-visibility: visible` (os cards do Bazar usam `auto`,
  que num painel oculto ou longe da viewport sai com o tamanho intrínseco: assim a
  captura não depende do painel estar à vista); termina as transições, para as
  animações CSS infinitas e o SMIL no tempo 0; percorre `<html>`, `<body>` e todos os descendentes do body (visíveis
  e ocultos, sem script/style/template) e grava ~75 propriedades computadas +
  `width`/`height`, e `::before`/`::after` (content, display, color, fundo,
  width, height) quando têm `content`. Caminho estável de cada elemento:
  `tag#id.classes:n` (n = posição entre irmãos da mesma tag). Formato
  `kh-estilo/1` comprimido (dicionário de valores e de linhas de estilo
  repetidas) e gzip com mtime 0: as 54 capturas somam ~1 MB e entram no git.
  Também serve colada no console: `await KhEstilo.capturar(window, {rotulo, nome})`.
- **Voláteis:** propriedade que um script da página anima quadro a quadro não é
  comparável. `porPagina.<p>.volateis` no roteiro grava `(volátil)` no lugar do
  valor. Hoje só `transform` dos `.transition-tree path` do Limiar (`animateTree()`).
- **`revisado.json`:** diferenças intencionais, cada uma com `pagina`, `caminho`,
  `prop` (globs), `antes`/`depois` opcionais e `motivo` obrigatório. Regra que
  não casa com nada sai como aviso.
- **Determinismo:** a linha de base foi capturada duas vezes (`antes`, `antes2`)
  com `diff.py antes antes2` = 0 diferenças. Só `antes/` fica no git.
- Não cobre: `:hover`/`:focus` (nada tem foco nem mouse em cima), pseudo-elementos
  de barra de rolagem (`::-webkit-scrollbar`), `::marker`/`::placeholder`,
  propriedades customizadas (`--*`) por si (só pelo efeito nas propriedades
  reais), nem lotes do Bazar além do primeiro (a rolagem infinita não é disparada).

**Cascata declarada** (complemento, feito na F1c): o `diff.py` não vê `:hover`,
`:focus`, outras larguras, `prefers-reduced-motion` nem classes de estado que o JS
ainda não pôs. Dois instrumentos cobrem isso:

```bash
# vencedor DECLARADO por elemento x propriedade: :hover/:focus/:active ligados,
# roteiro + 1000/800/390 px, passada normal e com reduced-motion
#   http://127.0.0.1:8898/tools/estilo/cascata.html?rotulo=cascata-depois  (window.__cascata)
python tools/estilo/cascata_diff.py <cascata-antes> tools/testes/estilo/cascata-depois
# todas as regras de cada página, todas as @media (window.__regras)
#   http://127.0.0.1:8898/tools/estilo/regras.html?rotulo=regras-depois
python tools/estilo/pares.py tools/testes/estilo/regras-depois tools/testes/estilo/cascata-depois [--estrito]
```

- `cascata_diff.py` compara duas rodadas; o "antes" é o commit anterior, servido
  de um `git worktree` noutra porta (`servidor.py --porta 8897`). Na F1c sobraram
  só o `z-index` escrito como `var()` (mesmo valor) e o movimento reduzido global.
- `pares.py` é estático: acha pares cuja vencedora muda com `@layer` e que podem
  casar o mesmo elemento capturado (ancestrais conferidos; classe que só o JS põe
  conta como curinga). Na F1c sobraram as 3 pontes documentadas e falsos positivos
  de id.

## 7. Dívidas restantes

1. **`index.html`, `classes.html`, `criacao.html`** ainda são HTML manual.
   São páginas pequenas e de navegação, não de conteúdo canônico — prioridade
   baixa, mas o padrão já está pronto (ver `tools/migrar_sistema.py`).
2. ~~**Manifesto do Notion incompleto**~~ — **resolvido em 2026-09-22.** O
   `notion_cache/pages.json` cobre as 42 páginas da árvore: índices de `racas`,
   `classes` e o template de ficha, mais as 19 origens. O diff automático
   (`sync_notion.py report`) agora cobre tudo. A raça **Lobisomem** fica de
   fora por decisão do Pedro (é oculta) e está registrada na chave `_ignorar`
   do manifesto, para que a ausência não pareça esquecimento numa varredura
   futura.
3. ~~**`js/ficha.js` injeta o próprio CSS**~~ Resolvido na F2a: `injectCSS` e
   `injectCSSInventario` viraram `css/ficha.css` (mesmo texto; z-index na escala
   `--z-*`). Continua fora de camada e com cores em hex: tokens com a UI nova
   (F3/F4), camada na F7.
4. ~~**Raças não estão na navegação.**~~ Resolvido: a nav lista as 7 raças e as
   7 classes, em grupos recolhíveis.
5. **Restam ~120 KB de CSS inline** nos templates de classe e raça. É CSS
   legitimamente por página (cores de ramo interligadas às regras), mas parte
   dele viraria variação de token se o design system crescesse.
6. **Emoji no drawer da Ficha.** O botão lateral (`📋 FICHA`) e o do export
   Bestiário (`🐲`) ainda são emoji; a UI nova do inventário não usa nenhum.
   Trocar por SVG junto com o item 3.
7. **Schema × código em `tecnicas`/`grimorio`.** O `ficha.schema.json` descreve
   objetos (`gerais/ramo/…`, `nivel1..4`); o `js/ficha/ficha-v2.js` grava arrays planos.
   Idem `derivados` (schema, e o `x-bestiary` lê `derivados.evasao`) ×
   `derivadosManuais` (código). Fora do Bazar v3: fica para quando a ficha
   ganhar as páginas 2 e 5 da ficha física.
8. **22 perícias na Ficha × 24 canônicas.** `PERICIAS` no `js/ficha/ficha-v2.js` e o schema
   ainda têm um `Ofício(X)` genérico; o CLAUDE.md §2 tem Ofício(Engenharia),
   (Ferraria) e (Alquimia). O export segue com um `prof_craft` só (decidido).
9. **Busca do drawer varre o `bazar.json` inteiro** (~654 KB, efeito incluso) a
   cada tecla, sem índice nem normalização de acento. Na `bazar.html` o
   combobox do inventário substitui; nas outras páginas, indexar nome e
   categoria sem acento.

## 8. Contrato da Ficha Interativa

`js/ficha/*.js` (fonte; `js/ficha.js` é o artefato) + `data/ficha-v2.schema.json` (a v3 que vem na F4: `data/ficha.schema.json`). Persistência em `localStorage`
(`khalkaria_ficha`) com re-hidratação por página — **não** é SPA.
Dois exports: nativo (`.khalkaria.json`, superset) e projeção Bestiário
(`.bestiario.json`, `type:"npc"`, mapeamento `prof_*` no CLAUDE.md §5).
Cards viram arrastáveis pela tabela `MAPA` em `js/ficha/ficha-v2.js` — ao criar um
novo tipo de card de conteúdo, registrar o seletor lá, nunca no `js/ficha.js`.

**Estrutura (F2a).** Fontes em `js/ficha/*.js`, concatenadas em `js/ficha.js`
(artefato) na ordem de `js/ficha/ORDEM`; o `[artefato-js]` do validar falha se o
artefato não for exatamente a concatenação (CRLF × LF não conta). Cada fonte é
uma IIFE. `kh-inv.js` vem primeiro: no node exporta o `KhInv`
(`module.exports`) e para; no navegador vira `window.KhInv`. `kh-estado.js`
(F3a) vem depois dele: vira `window.KhEstado`; no node exporta o `KhEstado`
quando carregado sozinho e, dentro do artefato, não sobrescreve o `KhInv`. `ficha-v2.js` lê
`window.KhInv`, monta estado, drawer e `window.KF`, e no node retorna na
primeira linha (nada toca em window/document). Por isso `require('js/ficha.js')`
nos testes devolve o `KhInv` e o `vm` com window/document falsos roda a ficha
inteira. A `KF` existe no fim do corpo síncrono, antes do `init()`: todo mutador
que redesenha testa `if (body)`. `tools/testes/kf-contrato.test.js` congela os
nomes, tipos e aridades dos 24 membros da `KF` v2 (`versao` + 23 funções) e o
`kf:pronta`.

**Ficha v2** (`schemaVersion:'2.0'`, `rev`, `salvoEm`, `exportadoEm`,
`migradoEm`). Inventário = `{sins, bugigangas[], equipamentos[]}` de entradas
com `uid` (`$defs/entradaInventario` no schema). Regras de carga do CSV chegam
em `item.inv` do `bazar.json`; o que o jogador marca (qtd, Item Empilhável,
Equipado, Sintonizado, coluna) fica na entrada.

**Migração 1.0 → 2.0.** `KhInv.migrarV1` (idempotente) roda no `load`, no
import, no `storage` e no `pageshow`: junta `armas`/`equipamentos`/`bugigangas`/
`materiais`, re-roteia pela coluna canônica, funde duplicatas e apaga `armas` e
`materiais` (de novo depois do `deepMerge`). Só no `load`, e só se a chave ainda
não existir, o JSON cru vai para `khalkaria_ficha_v1_backup` (nunca
sobrescrito). A página que migrou mostra um toast de 8s. As entradas migradas
ficam com `inv:null` até o catálogo chegar (`KhInv.reconciliar`).

**API `window.KF`** (`versao:'2'`, congelada). Leituras devolvem cópia:
`inventario()`, `carga()`, `projetar(item,{qtd,coluna})`, `quantidadePorId()`,
`tenho(id)`, `atributo(k)`, `migradoEm()`, `exportadoEm()`. Escrita — todo
mutador faz sincroniza → snapshot de desfazer → aplica → `commit` (grava na
hora, `rev++`, redesenha o drawer, emite): `adicionar(item|{avulso,nome},
{qtd,coluna})`, `quantidade(uid,n)`, `alternar(uid,'empilhavel'|'equipado'|
'sintonizado')`, `trocar(uid,campo,uids)`, `mover(uid,coluna)`, `remover(uid)`,
`definirSins(n)`, `lote(fn)`, `desfazer()`/`podeDesfazer()` (20 passos, em
memória, por página). Integração: `catalogo(array)`, `abrir(secao)`,
`exportar()`, `somenteLeitura()`. Passar de um limite (1 Armadura Pesada, 2 Leves, 3 sintonizados)
devolve `{ok:false, conflito}` e não muda nada.

**Eventos** (`CustomEvent` em `document`): `kf:pronta` `{versao:'2'}`, uma vez;
`kf:mudou` `{partes:['inventario'|'atributos'|'sins'|'tudo'], origem:'local'|
'drawer'|'outra-aba'|'import'|'reset'|'reconciliacao'|'desfazer', op, uid}`.
Sincronia entre abas por `storage` + `pageshow` + `visibilitychange` (adota o
storage quando o `rev` de lá é maior); campos digitados do drawer têm debounce
de 200ms com flush em `pagehide`.

**Guarda contra aba velha (v2.1).** A string gravada continua `'2.0'`. Se o
marcador `khalkaria_ficha_dono` vale `'v3'` (no load, no evento `storage` ou
conferido a cada gravação), a ficha fica só-leitura: faixa "Ficha migrada para
a v3. Recarregue a página." com "Baixar ficha v3 (.json)" (o pacote `fichas/1`
de todas as fichas do índice `khalkaria_fichas_v3` + `khalkaria_ficha_v3:<id>`,
por `KhEstado.armazem(...).exportarTodas()`, só leitura; a ficha que não vira v3
naquele bundle vai crua em `ilegiveis`) e "Voltar a usar a v2" (apaga só o marcador); nenhuma
escrita no storage (nem backup, nem `khalkaria_ficha_open`, nem pelo Bazar: os
mutadores devolvem `{ok:false, erro:'somente-leitura'}`, `null` ou `false`). A
troca de modo emite `kf:mudou` `{partes:['tudo'], origem:'dono'}`. A mera
existência das chaves v3 não trava nada. `importJSON` recusa
`schemaVersion >= 3`. Testes: `tools/testes/guarda-v3.test.js`.

**KhEstado (F3a, modo sombra).** Contratos que a F3b/F4 herdam:
- Migração da v2: atributos e graus de perícia são o TOTAL digitado
  (`atributos.migradoTotal`, `periciasMigracao.migradoTotal`, com o nível). As
  entradas migradas levam `migradoDe.efeitoNoTotal:true`; o motor lê os Mods por
  `KhEstado.modsAplicaveis(ficha)`, que tira os `atributo.*`/`pericia.*` delas.
- `entrada.mods` é snapshot do catálogo: a migração, o `reassociar` e o
  `reconciliar` copiam os `mods` da entrada do catálogo quando ela os tem.
- Migrar sem `opcoes.calculado` marca `migracao.ajustesPendentesDePoda`; o
  armazém recusa gravar (`poda-pendente`) até `podarAjustesMigrados(ficha, calculado)`.
- Catálogo: `KhEstado.entradasDeCatalogo({catalogos, classes, racas})` (ramos
  com os apelidos da v2, corrupções do Corrompido); os testes usam a mesma função.
- Armazém: `gravar` recusa ficha excluída em outra aba (`excluida`) e
  `ativa()` devolve null nesse caso (`ativaExcluida()` diz qual); `excluir` de
  ficha ilegível ou de versão futura exige `op.exportarCru`; `exportarTodas`
  leva essas cruas em `dados.ilegiveis` e devolve `erros`.
- Ajuste: chaves e tipos fechados como `$defs/ajuste`; nos campos que são dado
  (`evasao.ativa`, `pericia.defender.total`) o `fixa` é expressão de dado.

**KhRegras, KhEfeitos, KhAjustes (F3b, modo sombra).** Puros; no site só são
carregados (nada os chama até a F4). No node, carregados sozinhos, exportam por
`module.exports`; dentro do artefato veem o `KhInv` no export e param.
- `KhRegras.avaliar(ficha, {efeitos})` devolve `{versao, nos, ordem, efeitos,
  condicoes, avisos, alertas}`. Cada nó: `{caminho, rotulo, valor, calculado,
  ajuste, termos:[{rotulo, fonte:{tipo,id,nome}, op, valor, ativo, motivo,
  status}], formula:{simbolica, numerica}, status, selos, avisos, lembretes}`.
  `formula` é o texto do tooltip (M2): "10 + Vitalidade × Nível + Mod.CON × Nível"
  / "= 10 + 6 × 3 + 2 × 3 = 34"; com ajuste termina em "· calculado X · ajustado Y".
- Nós: `atributo.<A>.total|mod`, `pericia.<slug>.total` (Defender e Evasão Ativa
  são expressão de dado), `recurso.(saude|stamina|eter|classe).max`,
  `evasao.passiva|ativa`, `cd`, `movimento`, `acoes`, `capacidade.*`, `carga`
  (Sobrepeso automático), `ar`, `ae.<tipo|categoria|todos>`,
  `resistencia|imunidade|vulnerabilidade.<tipo>`, `defesa.<tipo>` (redução fixa
  por tipo), `magia.<id>.custo` (com `porIntensidade`: a mesma conta nas 4
  intensidades, `{intensidade, nome, escolhida, permitida, no}`; o ajuste manual
  vale só para a escolhida), `ataque.<uid>.atacar|dano` (progressão da PMA em
  `progressao`), `limiar.saldo`, `morrendo.tique`, `recurso.stamina.disponivel`
  (atual − comprometida, D19). Os caminhos ajustáveis são os do
  `KhEstado.PADRAO_AJUSTE`; `carga`, `defesa.*`, `morrendo.tique` e
  `recurso.stamina.disponivel` são só leitura.
- O status passa pelas dependências: quem lê outro nó (Mod, Passiva, Defender,
  Saúde máx.) herda o status dele, então o selo de uma fonte não canônica chega a
  todo número que ela mexe. A parte não numérica de uma fonte do contrato
  (`extra`) vira termo inativo + lembrete (`op:'extra'`); a que o gerador
  estrutura (`dadoDefenderMinimo`) é aplicada.
- `alertas` inclui `tipo:'estado-final'` (`morte.estadosFinais` do contrato:
  Exaustão 5, Saúde/Éter abaixo de −⌊máx/2⌋, Desnutrido zerando a Saúde máx.):
  só alerta, nada é aplicado (P53).
- Status: o nó leva o pior status dos termos ativos e junta os selos pelo mapa
  do `00-regras-dados.js` (`decisaoPedro`, `pendentePedro`, `pendenteBalanceamento`,
  `avisoClasse`, `ajuste`). Regra sem status no contrato sai `semStatus`.
- Escolhas lidas de `identidade.escolhas` (livre até a F4c): `raca.atributos`
  (`'alternativo'`), `raca.atributos.<i>` (atributo ou lista, nos bônus com "ou"
  ou "qualquer"), `attr.recurso.stamina|eter` e `attr.cd` (troca do "maior", D7);
  as 4 perícias "maior" usam `periciasAttr`. Quem lê e grava essas trocas é o
  `KhTroca` (abaixo). Carta especial: `estado.pontos`;
  bônus rolado: `estado.valorRolado`; técnica só vale com `estado.ativo`.
- `KhRegras.calculados(ficha, op)` é o `calculado` que o `KhEstado` usa para
  podar os ajustes migrados; `KhRegras.custoMagia(p)` e `resolverTeste(fontes)`
  ficam expostos para a Mesa (F5).
- A capacidade vem do `KhInv` (`inv.capacidade`) até a F6: os Mods `capacidade.*`
  de `data/efeitos.json` ficam na trilha, inativos, para não contar duas vezes.
- Auditoria das mensagens (2026-10-20, `docs/ficha-digital/09-auditoria-motor-2026-10-20.md`):
  `avisos` traz também as VALIDAÇÕES que o contrato manda "avisar" (nunca trava):
  técnicas gerais acima de 3 + nível, Tier acima do nível ou do limite, Marcas,
  cartas (requisito de atributo, nível 1), item equipado/sintonizado sem o
  `requisito` de `data/efeitos.json`, magia acima do nível, sem Treinado em
  Místico ou sem o Foco da escola (D123; a escola sai do texto "Foco Místico
  (Escola)"; dispensas de `magia.requisitos.dispensas`), mais de 1 Foco, escolas
  do Teurgo, escolha de atributo pendente, nível fora de 1 a 5 e o Exaurido numa
  linha só. `alertas` ganhou Stamina negativa (D93), recurso de classe acima do
  máximo ou negativo (este com o selo do `medidor-minimo`). O resultado tem
  `foraDasContas` ([{id, nome, trechos}]): efeito com número no texto que nenhuma
  fonte modela (`D.catalogo.foraDasContas`, compilado do resumo do catálogo pelo
  gerador); vira um aviso agregado e o selo "fora das contas" no card
  (`KhRegras.lembreteForaDasContas(id)`). Os textos dos lembretes (`msg`) saem
  sem token cru; o nó pode ter `notaSelo` ({selo: texto}, o Batedor), que o
  `KhConta` põe no title do selo e na dica.
- O atual acompanha o máximo (`D.recursos.acompanha`: sobe a diferença, o grampo
  `min(atual, max(0, novoMax))` quando desce): `KhRegras.acompanharMaximos(antes,
  depois, {efeitos}, partesTocadas)` devolve as mudanças de `recursos.<r>.atual`;
  o recurso de classe só sobe se o medidor nasce no máximo (`inicio: 'max'`, o
  Reagentes). O `KhEstado.armazem(..., {acompanhar})` as põe NO MESMO passo do
  `editar` (o desfazer volta os dois); o `KhEnsaio.armazem` injeta o
  `acompanhar` com os efeitos da última conta (`calcular`/`opcoesMotor`).
- Dados novos no `00-regras-dados.js`: `progressao` (técnicas, tiers, marcas,
  escolas do Teurgo, teto de corrupção, sem Limiar na criação), `catalogo`
  (`tierTecnica`, `reqCarta`, `foraDasContas`), `recursos.acompanha`,
  `recursos.stamina.min`, `medidores[].inicio`, `magia.requisitos.focosSimultaneos`
  e `dispensas`. Os textos de exibição do contrato saem com acento (o gerador
  troca "Reacao", "Mistico", "Concentracao"… nas chaves de texto).

**Prévia da ficha v3 (F3c, modo sombra).** Para o Pedro conferir o motor antes
da F4. Liga com `?ficha=v3` em qualquer página (grava `khalkaria_ficha_previa=1`,
para seguir pela navegação) ou com essa chave já gravada; "Sair da prévia" a
apaga. *F4.4b: o painel flutuante descrito abaixo SAIU (o `css/ficha-previa.css`
também); a prévia agora aparece no drawer docked da ficha nova (parágrafo
seguinte) e o `KhPrevia.render` fica como o snapshot de ouro do motor.* Sem ativação: nenhum nó,
CSS, fetch ou ouvinte (o `[estilo]` fica em 0 diferença). Ligada, o
`kh-previa.js` pede `css/ficha-previa.css` e, com o `?v=` do `ficha.js`,
`data/catalogo/*.json`, `data/classes/*.json`, `data/racas/*.json`,
`data/efeitos.json` e `partials/glifos.html` (o sprite g-*, que o shell ainda não
injeta); o que falhar vira aviso no painel. Monta o índice
(`KhEstado.entradasDeCatalogo` + `indiceCatalogo`), lê a v2 por
`KhEstado.sombra(localStorage, {catalogo, calculado: KhRegras.calculados})` e
avalia com `KhRegras.avaliar`. Nada é gravado: nem ficha, nem índice, nem chave
v3, nem o marcador. Mostra identidade, atributos e modificadores, as 24
perícias, os 4 máximos, Evasão Passiva/Ativa, CD, Movimento, ações, carga,
Ar/Ae e R/I/V/redução dos 14 tipos, custo de magia nas 4 intensidades
(`porIntensidade` do nó `magia.<id>.custo`), Atacar com a progressão da PMA e o
dano, pontos do Limiar, ajustes e avisos da migração. Cada número é um
`.kh-conta` focável com a `.kh-conta-dica` (`role="tooltip"`, `aria-describedby`):
fórmula simbólica, numérica, cada termo com valor, fonte e selo (e o motivo
quando não entra) e o ajuste migrado. Redesenha 350 ms depois (o drawer grava o
que se digita com debounce de 200 ms) do `kf:mudou` da v2, de `input`/`change`
dentro do `#kf-drawer` (vários campos só gravam, sem `kf:mudou`) e do `storage`
da `khalkaria_ficha`. O painel tem `data-kf-ignorar`. Expandido, cobre o botão
da Ficha v2 (mesmo `--z-ficha`, depois no DOM): "Recolher" o libera.

**Desenho das abas da ficha nova (F4.4a).** As 5 abas da página da ficha
(F4.3b) e as do drawer da F4.4 saem do MESMO código, `js/ficha/kh-ficha-abas.js`
(`KhFichaAbas`, no bundle). `KhFichaAbas.criar({prefixo, densidade})` devolve
uma instância com `RENDER[id](res, C, ctx)` por aba e `paineis(res, {dados, D,
base})`, que cria UM `KhConta` por passada (ids `<p>-d-N`) e devolve
`{paineis, caminhos}`. O prefixo vai em toda classe do desenho, na cor do ramo
(`--<p>-ramo`) e no `KhConta`: a página usa `fp` (o `css/ficha-pagina.css`), o
drawer `fd` (o `css/ficha-drawer.css`), a prévia segue com `kf3`. A densidade
não muda o conteúdo: `'pagina'` gera o HTML de antes da extração, byte a byte
(`fixtures/ficha-pagina-render.golden.html`, gravado antes da mudança), e
`'compacta'` só marca o corpo de cada aba com `data-densidade="compacta"`; o
teste confere que o compacto é o da página a menos do prefixo e dessa marca.
Ficam na página o topo e a casca; `encaixa` (a dica presa à caixa) e `trocaHTML`
moram no `KhRedesenho` (F4.4b), com o prefixo de quem desenha.

**Drawer docked da ficha nova (F4.4b).** `js/ficha/kh-ficha-drawer.js`
(`KhFichaDrawer`), especificação em `docs/ficha-digital/06-f4-drawer.md`. Só com
a prévia: o `head-boot` marca `html[data-ficha3="trilho"|"aberto"]`
(`localStorage.khalkaria_ficha3_dock`, padrão trilho) antes do primeiro desenho,
e o `style.css` (`@layer layout`, guardado pela marca) empurra o `.main-content`
(48 px no trilho, `--ficha3-w` aberto a partir de 1100 px, com `min-width: 0`),
esconde a right-bar e pinta um fundo de reserva (`body::after`, logo abaixo do
drawer) até o script montar. Fora: a página da ficha (`body[data-ficha-pagina]`,
o drawer nem monta) e o Bazar (`body[data-bazar]`: o aberto fica por cima; a
calha do `bazar.css` cresce o trilho, para a aba FICHA seguir sem cobrir o
inventário). A aba FICHA (`css/ficha.css`, sem camada) e o voltar ao topo
(`style.css`, componentes) vão para a esquerda do trilho ou do drawer. O drawer
(`z-index: --z-ficha3`, abaixo dos pop-ups e da ficha v2.1) monta o `<aside
id="fd-gaveta" data-kf-ignorar>`, pede o `css/ficha-drawer.css` e os arquivos do
motor (`KhPrevia.carregar`) e desenha as 5 abas pelo `KhFichaAbas` 'fd' compacto,
na ordem do `KhAbas` (`khalkaria_ficha_abas`, a mesma da página). Redesenha pelo
`KhRedesenho` em `kf:mudou`, digitação no `#kf-drawer` e `storage` da
`khalkaria_ficha` (350 ms). Arrastar um card (`.kf-draggable`, `[data-kf-tipo]`,
receita do Bazar) acende o trilho; o `dragenter` abre (sem gravar a preferência);
o item do Bazar (`{_bazar, item}`) vai ao `KF.adicionar` e o drawer mostra a aba
O Bazar; o resto não é aceito e o aviso manda soltar na ficha atual. Esc recolhe
(`camadaEsc` 40, depois das do Bazar; não com a v2.1 aberta por cima nem com o
foco num campo de texto fora do drawer). "Sair da prévia" tira só o `ficha` da
URL, ou recarrega (`reload`) quando ele não está lá.
`KhFichaDrawer.borda()` dá a borda esquerda para o `xPreferido` do pop-up do
Bazar (`bazar-cartao.js`), que então nunca abre embaixo do drawer.

**Modo Ensaio e seletor de fichas (F4.6a).** `js/ficha/kh-ensaio.js`
(`KhEnsaio`) e `js/ficha/kh-seletor.js` (`KhSeletor`), especificação em
`docs/ficha-digital/07-f4-6-ensaio.md` §1 e §2. Para o Pedro ver e testar as
telas de escrita da ficha nova antes da virada (F4.7) sem tocar na ficha de
ninguém. Só com a prévia: "Ensaiar edição" no topo da página da ficha e no aviso
de só-leitura do drawer. Entrar grava a marca `sessionStorage.khalkaria_ensaio_ligado`
e, na 1ª vez, põe no ensaio a ficha atual migrada em memória
(`KhEstado.sombra`, com o catálogo e a poda dos ajustes; logo ao entrar, a página
desenha a ficha do ensaio byte a byte igual à sombra) ou uma em branco. O
armazém é o `KhEstado.armazem` de verdade sobre o adaptador `KhEnsaio.prefixado`:
toda chave vai ao sessionStorage com o prefixo `khalkaria_ensaio:`
(`khalkaria_ensaio:khalkaria_fichas_v3`, `…:khalkaria_ficha_v3:<id>`,
`…:khalkaria_ficha_ativa`), e o `key`/`length` do adaptador só enumeram o
prefixo (a limpeza de quota do armazém não vê mais nada). Vale em todas as
páginas da aba; fechar a aba ou "Sair do ensaio" (na faixa fixa, com
confirmação) apaga só o prefixo e a marca. Com o Ensaio, a página e o drawer
leem a ficha ativa dele (`KhEnsaio.calcular`) e mostram o seletor de fichas
(`KhSeletor.criar`, em `#fp-ke` e `#fd-gaveta-ke`): lista com nome, classe,
nível e data; trocar; Criar em branco (pede o nome); Duplicar; Excluir em dois
passos (baixa o `.khalkaria.json` e só apaga com "Salvei o arquivo"); Exportar
esta e todas (`khalkaria-fichas.json`, `fichas/1`); Importar ficha ou pacote (id
repetido: atualizar, com o mesmo cuidado do excluir, ou cópia); o uso do espaço;
em QuotaExceeded, o aviso com "Exportar todas". Cada mudança sai no evento
`kh:ensaio` (`{partes: ligado|indice|ficha}`), que a página, o drawer, a faixa e
os seletores escutam. Sem o Ensaio, tudo como antes (a sombra; os ouros não
mudam); sem a prévia, nada aparece, mesmo com a marca na aba. Nenhuma escrita
fora do prefixo (e da marca), em nenhum fluxo: `tools/testes/ensaio.test.js`
prova com um armazenamento espião sobre o localStorage e o sessionStorage.
"Sair da prévia" some com o Ensaio ligado (sai-se dele antes, com a
confirmação) e, sem ele, apaga o que tiver sobrado do prefixo. Uma página
velha do bfcache ainda o mostra: o clique confere o ensaio na hora e, ligado,
não apaga (`KhSeletor.bloqueiaSaidaPrevia`: a página se acerta e a faixa abre a
confirmação). A faixa ouve o `pageshow` (`persisted`) e emite o `kh:ensaio`, e
as ações do seletor conferem o ensaio no clique. Com o Ensaio, soltar no
drawer leva para a ficha do ensaio (F4.6c, abaixo), nunca à ficha atual. Na
virada, a mesma interface passa ao armazém real: muda só o storage por baixo.

**Edição da ficha do ensaio (F4.6b).** `js/ficha/kh-edicao.js` (`KhEdicao`,
puro) e `js/ficha/kh-editor.js` (`KhEditor`, a interface), especificação em
`07-f4-6-ensaio.md` §3. Só com o Ensaio ligado: a página desenha as abas com
`{editar:'pagina'}` (nome, jogador, nível, XP; raça, variante, classe, ramo e
origem por seletor do catálogo; atributos base; os 4 círculos de grau das 24
perícias; recursos atuais e Sins com − e +; Marcas da Vhelor; idiomas;
imunidade a condição; História e Outros) e o drawer com `{editar:'drawer'}`
(só recursos atuais e Sins). Todo controle leva `data-ed` (ou
`data-ed-grau`/`data-ed-delta`/`data-ed-lista`) com o caminho na ficha v3; o
KhEditor transforma o `change` (ao sair do campo), o clique no círculo e o
− / + em mudanças (`KhEdicao.mudancas`) e grava pelo armazém do ensaio
(`armazem.editar`), que guarda um passo no log de desfazer
(`khalkaria_ensaio:khalkaria_ficha_v3_log:<id>`): o valor antes e depois de cada
caminho e a impressão dele depois do passo. Desfazer e Refazer (botões e
Ctrl+Z / Ctrl+Y no `KhTeclas`, fase de captura) andam só o topo e recusam se o
caminho mudou depois (outra aba ou outra página da aba); teto de 20 passos e
256 KB. O Ctrl+Z não dispara em campo de texto (é o do campo), na ficha atual
(`#kf-drawer`) nem, no drawer, sem o foco nele (o do Bazar continua do Bazar).
O número ajustável (`KhEstado.PADRAO_AJUSTE`) da página vira botão: o pop-over
"Ajustar" (Valor fixo ou Diferença, motivo, Remover; "Temporário" desligado,
expira na Mesa, F5); o ajustado mostra "calc. X" e o "o calculado mudou de X
para Y"; "Ajustes (N)" lista todos, com remoção em lote (um passo). O número
que não aceita ajuste (carga, Redução, tique de Morrendo, Stamina disponível)
diz por quê na dica. O validador do armazém recusa ajuste em caminho de estado
(`recurso.*.atual`). Sem o Ensaio, nada disso existe e o HTML é o de sempre.
`tools/testes/edicao.test.js` (as puras e o log) e `ensaio.test.js` (a
interface, com o armazenamento espião).

Revisão do Pedro e auditoria (2026-10-19, `03 §10` e `08 §B`; "Como ficou" no
`07` §3): a escolha do maior atributo (perícias de dois atributos, CD do
Espadachim, Stamina e Éter) é regra fechada, sem selo (o `gerar_regras_ficha.py`
põe `canonico` no nó `esc`), e a dica diz "usa o maior entre Mod.X e Mod.Y" ou
"usa Mod.X (escolhido)"; no Ensaio, um seletor troca o atributo à mão
(`periciasAttr` e `identidade.escolhas`).

**Troca de atributo, um componente só (`js/ficha/kh-troca.js`, 2026-10-21, 03 §11).**
Todo número que usa "o maior entre dois atributos" passa pelo `KhTroca`:
perícias de dois atributos (`pericia.<id>`), CD com escolha (`cd`), Stamina e
Éter (`recurso.<r>`). Ele resolve (padrão o maior, empate o primeiro; o
fixado à mão vale se for um dos atributos), escreve o motivo ("usa o maior
entre Mod.X e Mod.Y" / "usa Mod.X (escolhido)") e diz onde gravar (perícia em
`periciasAttr`, o resto em `identidade.escolhas['attr.<chave>']`; o schema não
mudou). O motor (nó da perícia e nó `esc` das fórmulas) devolve a mesma forma de
`no.escolha` {chave, atributos, usado, trocado, motivo}; a edição usa um caminho
só, `troca.<chave>`; o desenho usa um componente só, `.kh-troca`
(componentes.css): a sigla, com a marca "escolhido" quando fixada, e no Ensaio
o seletor dentro. A flag `trocavel` do contrato não é lida (D154 em revisão com o
balanceamento; o Pedro escolheu manter a troca). O box da variante mostra as
subespécies do Inseto; Autômato e Corrompido dizem que não têm. Núcleo em duas
colunas (Perícias e Capacidade | Recursos e Evasão, CD e Movimento); o drawer
mantém a ordem dele pelo CSS. Marcas da Vhelor ocultas em todo modo até haver 1.
O armazém recusa `__proto__`, `prototype` e `constructor` em qualquer segmento do
caminho e marca `logLimpo` quando a falta de espaço apaga o desfazer da ficha
ativa. `tools/testes/revisao-ficha.test.js`.

**Levar para a ficha do ensaio e o export do Bestiário (F4.6c).**
`js/ficha/kh-levar.js` (`KhLevar`), especificação em `07-f4-6-ensaio.md` §4.
Só com o Ensaio: o JS tira o `hidden` dos `button.ent-add` e `span.ent-alca`
que o build deixou em todo card `[data-kf-tipo][data-kf-id]` (o HTML gerado não
muda; o portão `[ids]` segue igual) e põe o ícone; o clique, a tecla A no card
focado (`KhTeclas`, fora de campo de texto) e o arrasto pela alça (MIME
`application/x-khalkaria-ref` = `{v:1,tipo,id}`, `text/plain` só com o nome)
levam o card para a ficha ativa do ensaio, por `armazem.editar` (um passo do
Desfazer; o recado também tem Desfazer). Destinos: técnica, Marca, ultimate,
traço, tecnologia e corrupção (a linha da tabela do Corrompido, F4.6f) nas
entradas (Técnicas); magia (Grimório); carta, Dor e
benefício do Abismo (Cartas; a rara nunca leva o efeito); item no inventário
(`KhInv.mesclar`; o id antigo de `data/bazar-renomeados.json` resolve para o
atual); raça, classe, origem, variante e subespécie na identidade (as regras do
`KhEdicao`, e o aviso do que falta escolher, sem bloquear); condição nas
condições ativas. Repetida (tipo:id) avisa e não duplica (o item soma na mesma
linha); id fora do catálogo entra órfão com o nome do card e nunca é apagado.
O card marcado ganha `[data-ke-na-ficha]` ("Na ficha"). O drawer aceita, com o
Ensaio, a ref, o item do Bazar (`{_bazar:true,item}`) e o card da v2.1
(resolvido pelo nome, só se único); o `application/x-kf-uid` do Bazar não passa
por ele. "Exportar para o Bestiário" (página `#fp-kbe` e drawer
`#fd-gaveta-kbe`) carrega o catálogo inteiro antes (`garantir`); se um arquivo
falhar, cancela e não baixa nada; senão baixa `<nome>.bestiario.json` (type
`npc`, o mapeamento do CLAUDE.md §5, prof_* pelo nome do treinamento, os valores do motor com
os ajustes). Ao sair do Ensaio (e no `pageshow` do bfcache) tudo volta ao que o
build deixou. Sem o Ensaio, nada muda (o "+ ficha" da v2.1 segue).
`tools/testes/levar.test.js` (as puras e a interface, com o armazenamento espião).

**Selo "novo" (pedido do Pedro, 2026-10-20; `KhLevar.pintaNovos`).** Tudo o que
o levar põe na ficha do ensaio marca a aba de destino (Núcleo, Técnicas &
Marcas, Cartas, O Bazar, Grimório) com `span.ke-novo` ("novo" e o contador;
no drawer, só o número), nas listas `#fp-abas` e `#fd-gaveta-abas`, e põe
`[data-ke-novo]` na entrada dentro da aba (`[data-moldura][data-id]`, a linha
`[data-uid]` do inventário, o campo da identidade; a condição ativa não tem
desenho na ficha nova, só o selo). O selo é `aria-hidden`: o leitor de tela
ouve "N novo(s)" no `aria-label` da aba (o original volta depois). O selo some
quando a aba é aberta (`KhLevar.abaAberta`, do `aoSelecionar` da página e do
drawer) ou quando ela já está à vista (`registraVista`: a aba aberta da
página, a do drawer aberto); o destaque some quando o jogador sai da aba
depois de vê-la. Desfazer (o recado, o desfazer da ficha, a remoção) tira a
marca: a entrada que saiu da ficha sai da lista. Estado no sessionStorage,
`khalkaria_ensaio:ke_novos` (`{v:1, fichas:{<id>:{<aba>:{itens, visto}}}}`):
vale na troca de página da mesma aba, e "Sair do ensaio" o apaga. A página e o
drawer chamam `pintaNovos` depois de cada redesenho. Sem o Ensaio, ele só tira
o que houver, sem ler nem gravar. CSS em `css/ficha-ensaio.css`.

**`data-kf-ignorar`.** O `MutationObserver` que redecora os cards ignora
mudanças dentro de `[data-kf-ignorar]`, e `decorarBazar` não decora card ali
dentro. Hoje têm o atributo `#kf-drawer` e `#kf-toast`; toda superfície do
Bazar que redesenha a cada `kf:mudou` (inventário, painel, pop-up) também deve
ter, senão cada redesenho agenda um `decorar()` inútil.

**Drawer, seção Inventário.** Sins (não pesa), Peso total, selo de condição com
link para `condicoes.html#sobrepeso-leve|extremo`, as duas réguas, a busca, a
dropZone (roteia pela coluna canônica) e as duas listas por `uid` com
[− n +], ☐ Item Empilhável, ☐ Equipado e ×. Na `bazar.html`
(`body[data-bazar]`) a seção nasce recolhida, porque o inventário completo está
na página.
