# Khalkaria — Protocolo do Agente de Desenvolvimento

Site estático do sistema de RPG dark fantasy **Khalkaria** (PT-BR), continente de Kharavel.
Publicado em GitHub Pages: `vitralxx.github.io/Khalkaria_Html/`.

---

## 1. Regras invioláveis

**Fonte da verdade: Notion, sempre.** Nunca inventar, simplificar, resumir ou omitir conteúdo canônico. Copiar verbatim. Se o Notion contradizer o Notion (acontece), **sinalizar antes de escrever**, nunca escolher em silêncio.

**Autonomia:** propor, questionar e sinalizar contradições antes de implementar. Adições criativas ao site/lore exigem aprovação prévia do Pedro. Correções factuais contra o Notion podem ser aplicadas direto.

**Comunicação:** PT-BR, direto e tecnicamente preciso. Crítica construtiva é bem-vinda e esperada. **Economia agressiva de tokens/créditos** — outputs enxutos, sem preâmbulo, sem repetir o que já foi dito.

---

## 2. Sistema — referência rápida

- **Atributos (5):** FOR, DES, CON, INT, SAB. Criação: 4d6 descartando o menor, 5 vezes; soma abaixo de 8 rola de novo (por isso 8–18 nos valores **rolados**); distribui os 5 valores e pode mover 1 ponto de um atributo para outro, e esse ponto pode passar de 18 ou descer abaixo de 8 (D30, Pedro 2026-09-26). Modificador = floor((Atributo − 10) / 2) (D80). **Não existe Carisma.**
- **Perícias (24, canônicas):** Atacar, Defender, Movimento, Fortitude, Vontade, Reflexos, Percepção, Sobrevivência, Furtividade, Crime, Iniciativa, Conhecimento, Medicina, Investigação, Religião, Místico, Convencimento, Intimidação, Intuição, Enganação, Motivar, **Ofício(Engenharia)**, **Ofício(Ferraria)**, **Ofício(Alquimia)**. Fonte da verdade: ficha física. O genérico `Ofício(X)` deixou de existir em 2026-09: viraram perícias concretas, todas `1d20+Inteligência`, usadas na fabricação. **Ofício(Alquimia)** também é canônica (confirmado pelo Pedro em 2026-09-24) — são 24 perícias no total. Ela **não** entra no mapeamento `prof_*` do Bestiário: inimigos e NPCs não fabricam, crafting é só de jogador. Atributo de cada perícia, pela ficha física (Atacar usa o atributo da arma; Defender é só o dado): Atacar FOR · Defender (dado) · Movimento FOR/DES · Fortitude CON · Vontade SAB · Reflexos DES · Percepção SAB · Sobrevivência SAB · Furtividade DES · Crime DES · Iniciativa DES · Conhecimento INT · Medicina INT · Investigação INT · Religião SAB · Místico INT · Convencimento DES/INT · Intimidação CON/FOR · Intuição SAB · Enganação DES/INT · Motivar SAB/FOR (D185; o contrato do balanceamento ainda não tem: exceção em `tools/gerar_regras_ficha.py`) · Ofícios INT. Nos "X/Y" o cálculo usa por padrão o maior, e o jogador pode trocar à mão o atributo da perícia (D7; Pedro, 2026-10-19). É regra fechada: sem selo de "decisão" na ficha.
- **Proficiência de perícia:** escala de 4 níveis — +2 / +4 / +6 / +8 (não é binária).
- **Recursos:** Saúde, Stamina (todas as classes), Éter (conjuradores), Recurso de Classe específico (ex.: FLUXO no Monge). **Todas as 7 classes têm recurso de classe** (Pedro, 2026-09-26). No Espadachim e no Teurgo ele **não é contador** (D105, contrato rev. 8): Espadachim = Proficiência com Espadas e Marca do Duelo; Teurgo = Escolas do Primórdio.
- **Valores de classe:** cada classe tem **Vitalidade**, **Vigor** e **Ressonância** — os multiplicadores que entram no cálculo de Saúde, Stamina e Éter máximos. Vivem nas fórmulas dos `templates/classes/*.template.html`.
- **Derivados:** Movimento, Evasão, CD. Evasão Passiva = 10 + Mod.DES, igual nas 7 classes; Evasão Ativa = Passiva + **dado de Defender** (1d6…2d8, sem atributo), com a reação, só contra quem te atacou, no turno dele. Defender não tem atributo: o "(Des/Con)" da ficha A4 é resíduo.
- **Condições:** Lento X é intensidade (−3 m e −1 Ação por ponto). Condições mentais = Enfeitiçado, Amedrontado, Confuso, Adormecido, Bêbado, Descontrolado, Desorientado e Oco (Notion, 2026-12-04; Atordoado saiu). A página tem a tabela **Visão rápida** (`visao_rapida` em `data/condicoes.json`), que o Bestiário usa no resumo das condições do combate.
- **Inventário:** Equipamentos = 2 + Mod.FOR slots · Bugigangas = 10 + Mod.FOR. Itens com a propriedade **Empilhável** (munição incluída): 10 unidades = 1 de peso (confirmado pelo Pedro em 2026-09-25; o "20 = 1 slot" antigo estava errado). Moedas não pesam. Condições de excesso: *Sobrepeso Leve* / *Sobrepeso Extremo*. Itens que dão capacidade (Mochila Reforçada, do Contrabandista…) somam quando estão no inventário.
- **Progressão:** a cada nível (2–5) o Limiar dá **+2 pontos de atributo**; além disso, o jogador pode comprar a 6ª carta (+2 Atributo Adicional, 2 pontos do Limiar). Canônico, confirmado pelo Pedro em 2026-09-25.
- **Magia:** **5 níveis**. Custo base **0/2/4/6/8** Éter — o Nível 1 é gratuito e o Nível 5 exige Foco Primordial. Intensidades: Contida (−2, **mín. 1** — canônico, confirmado em 2026-09-25) / Normal / Forçada (+2) / Transbordante (+4). O Nível 1 não tem Contida. **Custo mínimo de 1 Éter** por conjuração, depois das reduções; a única de custo 0 é Nível 1 + Normal + sem modulação (D82). Exige Treinado em Místico + Foco da escola. Escolas: Destruição, Abjuração, Alteração, Conhecimento e **Primordial** (requer nível 5); o Teurgo tem 2 escolas no nível 1, +1 no 3 e +2 no 5.
- **Resistências:** **14 tipos** de dano (D63/D67, confirmado pelo Pedro em 2026-09-26) em 5 categorias — Ordinário: Cortante, Contundente, Perfurante · Elemental: Fogo, Frio, Elétrico · Biológico: Veneno, Ácido, Psíquico · Místico: Radiante, Trovejante, Necrótico · **Outros: Força, Primordial** (tabela do Sistema no Notion e contrato rev. 7; Ae(Todos) nunca cobre Força nem Primordial, L26). Cada um com Resistência (R) e Imunidade (I), mais Vulnerabilidade. A ficha física antiga ainda mostra 12 (com "Ordinário" único).
- **Classes (7):** Espadachim, Batedor, Brutalista, Teurgo, Monge, Alquimista, Artilheiro.
- **Raças (7):** Humano, Anão, Dryad, Autômato, Gruto, Inseto, Corrompido.
- **Origens:** **19** (Lenhador e Mineiro entraram em 2026-09).
- **CR:** CR 2 = equilíbrio para 5 jogadores de nível 2. CR 4 = risco de TPK. Campanha roda níveis 1–5.
- **Sins:** moeda do universo. Contador editável na ficha — **não** é stat derivado, não deriva de atributo. Não trava aquisição de item.

---

## 3. Arquitetura atual do repo

Mapa completo e comandos: **`docs/ARQUITETURA.md`**. Documentação do projeto mora em `docs/` (índice em `docs/README.md`). Resumo:

```
index.html                  landing (HTML manual)
partials/sidebar.html       FONTE ÚNICA da navegação
css/style.css               design system  |  css/componentes.css (F2b)  |  css/classes.css, css/racas.css
js/main.js  js/utils.js
js/ficha/*.js + js/ficha/ORDEM   FONTE da Ficha (tools/ficha_js.py concatena)
js/ficha.js                 ARTEFATO gerado — não editar
css/ficha.css               CSS da Ficha (shell injeta, sem camada)
data/*.json                 conteúdo + data/Bazar_Khalkaria_v27.csv
templates/*.template.html   scaffold com {{CAT_x}} / {{CARD_n}} / <!--SIDEBAR-->
tools/build.py              fase 1 geradores + fase 2 shell + validação
tools/validar.py            integridade estrutural (§6 automatizado)
tools/sync_notion.py        motor de diff dos snapshots do Notion
pages/*.html                ARTEFATO gerado
images/*.png (fonte) -> *.webp (servido)
docs/                       ARQUITETURA.md + ficha-digital/ (pedido, plano, respostas do Pedro)
```

**Um comando faz tudo:** `python tools/build.py`

**Fase 2 (`tools/shell.py`), aplicada a TODAS as páginas:** navegação a partir
de `partials/sidebar.html`, `<img>` apontando para `.webp`, e id determinístico
em cada h2/h3 (`id="custo-base-por-nivel"`, h3 com escopo do h2), e `?v=<hash>` em
todo `<script src>`/`<link href>` local (cache do GitHub Pages: sem versão na URL,
o navegador serve JS antigo depois do deploy). O id de título pertence ao build e
é sempre recalculado — não escrever id em h2/h3 à mão, nem `?v=` em asset à mão.
O shell também injeta `partials/head-boot.html` (estado da nav antes do paint) e
`js/nav.js` (trilho de 64px, atalho `\`, grupos, menu mobile); a largura da nav no
layout é só `--nav-w`. E o `js/kh-ui.js` (F2b: `KhTeclas`, `KhPrever`, `KhToast`),
síncrono, antes do primeiro script local: atalho de teclado novo vai no `KhTeclas`,
não num `keydown` solto.

**O Bazar entrou em escopo em 2026-09-24.** `tools/gerar_bazar.py`, `css/bazar.css`,
`js/bazar.js` e `templates/bazar.template.html` são do agente de HTML. O CSV
(`data/Bazar_Khalkaria_v27.csv`) é conteúdo do Pedro: só se mexe nele com aprovação
explícita, e a página nunca é editada à mão — é artefato.
*Exceção:* a seção "O Bazar" dentro da página **Sistema** do Notion **é** escopo
e vai em `data/sistema.json`.

## 4. Migração em curso — Rota 1 (JSON como fonte)

**Decisão aprovada pelo Pedro.** O fluxo muda de:

```
Notion → HTML (edição manual)
```

para:

```
Notion → data/*.json → gerador → pages/*.html
```

**Consequências obrigatórias:**
- **Parar de editar HTML de conteúdo à mão.** O HTML gerado é artefato de build; edições diretas são sobrescritas.
- Todo conteúdo mecânico (magias, técnicas, condições, raças, origens, cartas do Limiar) vira JSON em `data/`.
- IDs de âncora passam a ser derivados deterministicamente do dado (`id="magia-dardo-arcano"`), estáveis entre builds.
- CSS/estrutura de página continuam em templates; só o conteúdo vem do JSON.

**Estado:** 20 páginas migradas e fechando round-trip byte-a-byte (sistema,
magias, condições, limiar, origens, 7 raças + índice, 7 classes). Restam
`index.html`, `classes.html` e `criacao.html` como HTML manual — páginas de
navegação, sem conteúdo canônico.

**Por que:** buscar strings no HTML falha porque as tags ficam intercaladas no meio do texto. Em JSON a localização é exata (`magias.nivel1.destruicao[] where nome == "..."`). A migração torna a sincronização com o Notion **mais** confiável, não menos.

---

## 5. Projeto ativo: Ficha Interativa

Ficha de personagem jogável no site, com drag-and-drop de conteúdo das páginas de regras.

**Escopo aprovado:**
- Ficha em sidebar, persistente durante a navegação (localStorage + re-hidratação no `DOMContentLoaded`; **não** virar SPA).
- **Export / Import JSON — essencial, entra no MVP.**
- Drag-and-drop de magias, técnicas, itens do Bazar e cartas do Limiar para drop zones da ficha.
- Botão "+ Adicionar à ficha" em cada card (interação primária; DnD é complemento).
- Bazar: itens arrastáveis **sem trava de moedas** — preço é informativo. O personagem pode ganhar item de graça.
- Limiar: só drag-and-drop das cartas. **Sem sorteio.**
- Derivados calculados automaticamente: modificadores, Evasão, CD, Movimento, slots de inventário com alerta de Sobrepeso.
- Exportação compatível com o app **Bestiário Khalkaria** (Flask + SQLite).

**Compatibilidade Bestiário (analisado, v10):** contrato de import = pack de criação v8, endpoints `/api/creature/import` (colar JSON) e `/api/import` (upload). Schema canônico `{"type":"npc"|"monster", "name", <stats>, "prof_*", "weapons":[], "abilities":[]}`; import **tolerante** (filtra chaves desconhecidas, não-destrutivo). O PJ exporta como `type:"npc"`.
- **Perícias → `prof_*` (1:1)**, valor = **nome do treinamento** (Leigo/Treinado/Experiente/Mestre/Lendário), a partir do grau 0–4 (Pedro: grau em 2026-09-26, nome em 2026-12-02, quando o Bestiário passou a guardar o nome): Atacar→`prof_attack`, Defender→`prof_defend`, Movimento→`prof_movement`, Fortitude→`prof_fortitude`, Vontade→`prof_will`, Reflexos→`prof_reflexes`, Percepção→`prof_perception`, Sobrevivência→`prof_survival`, Furtividade→`prof_stealth`, Crime→`prof_crime`, Iniciativa→`prof_initiative`, Conhecimento→`prof_knowledge`, Medicina→`prof_medicine`, Investigação→`prof_investigation`, Religião→`prof_religion`, Místico→`prof_mystic`, Convencimento→`prof_persuasion`, Intimidação→`prof_intimidation`, Intuição→`prof_insight`, Enganação→`prof_deception`, Motivar→`prof_motivate`, Ofício→`prof_craft`+`craft_attr`. **Decidido (2026-09-24):** fabricação é só de jogador — inimigos e NPCs não craftam —, então as perícias de Ofício não precisam de linha própria no Bestiário. O export segue mandando um `prof_craft` só; a ficha guarda as três (Ferraria, Engenharia, Alquimia) para o filtro do Bazar.
- **Atributos:** FOR/DES/CON/INT/SAB → `strength/dexterity/constitution/intelligence/wisdom`. **Recursos:** `health_max/stamina_max/ether_max`. **Derivados:** `evasion/movement/armor`. **Resistências:** R→`resistances`, I→`immunities` (strings CSV). **Magias/Técnicas** → `abilities[]`; **armas do inventário** → `weapons[]`.
- **Só-ficha (descartado no export):** inventário geral, Sins, cartas do Limiar, lore. A ficha nativa é superset; o export é projeção `npc`.

**Fora de escopo (arquivado):** aba de feedback / sistema de flags. GitHub Pages é estático e o Pedro não quer exigir conta GitHub dos jogadores.

**Celular é requisito da ficha inteira (abas, drawer) e da Mesa** (Pedro, 2026-11-16: na mesa, os jogadores usam o celular). Páginas de regra: conferir que não quebram.

**Layout de referência:** ficha física de 5 páginas usada na Sessão 0 —
1. Núcleo (identidade, atributos, perícias, recursos, derivados, inventário, resistências)
2. Técnicas & Marcas (Gerais, de Ramo por Tier 1–3, Diversas, Marcas)
3. Cartas, Lore & Outros (cartas do Limiar, História, Outros)
4. O Bazar (Bugigangas, Equipamentos por peso, Materiais por raridade)
5. Grimório (magias por nível 1–4, com Ação/Alvo/Resist./Alcance/Duração)

Prioridade é **funcionar**, não elegância. Replicar a estrutura, não a arte. Os campos das 5 páginas (fotos do A4 enviadas pelo Pedro em 2026-09-26) estão transcritos em `docs/ficha-digital/03-respostas-pedro.md` §4. **Plano em curso:** `docs/ficha-digital/02-plano.md` (ficha como hub, fases F0–F7) + as respostas do Pedro no `03`. Todo campo da ficha é editável à mão, inclusive os calculados. Regra que o contrato do balanceamento não fecha é perguntada a ele, não assumida.

**Virada feita (F4.7, Pedro 2026-12-04, no ar em 2026-12-05).** A ficha nova (v3) é a dos jogadores, sem prévia:
- o `KhEnsaio` liga a virada ao carregar (`KhEnsaio.virada(localStorage)`): o mesmo armazém do Ensaio, nas chaves reais (`khalkaria_fichas_v3`, `khalkaria_ficha_v3:<id>`), sem faixa e sem "Sair";
- a ficha v2.1 (`khalkaria_ficha`) só é lida, uma vez, para virar a primeira ficha nova; nunca é apagada. Sem ela, o seletor oferece Criar e Importar;
- o `ficha-v2.js` não monta mais o drawer antigo: vira a **ponte do Bazar** (`window.KF`, `versao '3'`) para a ficha ativa v3. O `bazar.js` aceita `versao >= 2`;
- `window.KH_VIRADA = false` (antes do `ficha.js` e do boot do `<head>`) volta ao modo antigo. Os testes do modo antigo usam essa chave; os da virada estão em `tools/testes/virada.test.js`;
- a escrita dupla para a v2.1 (projeção) **não** foi ligada: os jogadores não tinham ficha na v2.1 (Pedro).

**Ids renomeados no sync de 2026-12-05** (o id segue o nome, regra do validar [10]; ninguém tinha ficha salva com os antigos): `artilheiro-balas-de-ferro`→`artilheiro-fragmentacao`, `artilheiro-olho-do-atirador`→`artilheiro-intuicao-do-atirador`, `batedor-colecao-de-ultimos-suspiros`→`batedor-cruel`, `batedor-senhor-das-linhas`→`batedor-senhor-das-rotas`, `brutalista-plano-do-general`→`brutalista-transtorno-obsessivo-compulsivo`, `espadachim-leitura-de-batalha`→`espadachim-adrenalina`, `espadachim-limiar-da-morte`→`espadachim-esperanca`, `espadachim-x1`→`espadachim-duelo-ate-a-morte`, `batedor-ramo-do-trambiqueiro`→`batedor-ramo-do-pecador`, `batedor-ramo-do-sem-nome`→`batedor-ramo-do-ladrao`, `origem-artesao-a-forja`→`origem-artesao-artesanato`. O contrato do balanceamento ainda cita alguns antigos (o gerador avisa).

---

## 6. Método de verificação (crítico)

Aprendido na marra: **não confiar em listas digitadas à mão a partir do Notion.** Extrair nomes/valores programaticamente dos dois lados e comparar por conjunto (`set` difference), não por olho. Foi exatamente isso que expôs uma carta duplicada no Limiar que a conferência manual deixou passar.

Padrão por página:
1. Extrair via parse os nomes de entidade (técnicas, cartas, magias) do artefato.
2. Comparar conjuntos contra o Notion — reportar `só_notion` e `só_html`.
3. Checar duplicatas (`Counter`).
4. Só então inspecionar valores numéricos das entidades sinalizadas.
5. Validar HTML: stack de tags balanceado (`html.parser`) + âncoras `href="#x"` vs `id="x"`.

Normalizador para comparar conteúdo:
```python
re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', html))
```

**Regras de comparação:**
- Comparação é textual e integral, página por página.
- Abreviações de estilo ("Mod.Des" vs "Mod. Destreza", "2x" vs "duas vezes", "+2 Int" vs "+2 Inteligência") **não** são divergências. Só sinalizar mudança numérica/mecânica.
- Typos do Notion corrigidos no HTML são aceitáveis, não são diffs.
- **Regra das 3 barras:** stats de magia sempre exibem as 4 intensidades. Quando o Notion mostra 3 valores, o HTML expandir para 4 repetindo o primeiro está correto. **Exceção: Nível 1**, que não tem Contida — ali 3 valores são as 3 intensidades reais.

---

## 7. Ordem de escopo (sincronização Notion)

Sistema → Magias → Condições → Limiar → 7 Classes → 7 Raças → Origens (17).

---

## 8. Entrega

- Versionamento semântico. Última versão publicada: **v1.7** (tag git).
- No modelo antigo: zip completo `Khalkaria_Html-v{X.Y}.zip`, nunca patch parcial.
- Trabalhando no repo local via Claude Code: commits atômicos, mensagem descritiva em PT-BR.
- Antes de qualquer commit que toque HTML/CSS/JSON: `python tools/build.py` tem que passar.
- Excluir sempre: `.DS_Store`, `__MACOSX/`, `old_ref/`.
- Ao final de cada entrega: sumário conciso das mudanças + sinalizar divergências do Notion pendentes de decisão.

---

## 9. Notas operacionais

- **Notion:** `notion-fetch` por UUID é mais confiável que por URL. Contar linhas direto do conteúdo — blocos de resumo ficam desatualizados (ex.: "Raras: 60" quando o catálogo tem 59).
- **Imagens:** desde 2026-12-05 (pedido do Pedro) dá para baixar: `notion-get-file-download-urls` com a referência `notion-file-block://…` do snapshot devolve uma URL S3 que vale 5 min; `curl` na hora e salvar em `images/<nome>.png` (banner de classe: 2000×1100). O build gera o `.webp`. Imagem do Teurgo e das raças só quando o Pedro pedir.
- **O Limiar:** **168 cartas** (sincronizado com o Notion em 2026-09-22). Catálogo 127 = Universais **8** + FOR/DES/CON/INT/SAB 12 cada (60) + **Raras 59**. Abismo = 18 Dores + 23 Benefícios. Página Notion viva `3a66e3a4-01d9-806d-b1f8-d6975255f676` (sob "Sistema Khalkaria") é autoritativa — a UUID antiga `2df6e3a4-…` está **deletada** no Notion (conteúdo idêntico). Contar pelas tabelas inline, **não** pelo bloco de resumo. Desde 2026-11-27 o resumo também diz FOR 16+, igual ao catálogo; se voltarem a divergir, vale o catálogo. Site exibe raras como ícone+requisito+nome (sem efeito) — decisão de design existente. Cartas raras devem usar **apenas recursos universais** (Stamina, Éter, HP, Reações, Ações, CD de classe) — nunca recursos travados por classe como FLUXO.

---

## 10. Não fazer

- Não inventar conteúdo canônico nem preencher lacunas em silêncio.
- Não editar HTML de conteúdo à mão após a migração para JSON.
- Não editar `js/ficha.js` (artefato de `js/ficha/*.js`; o `[artefato-js]` do validar derruba).
- Não usar IDs de âncora gerados por índice, nem escrever id em h2/h3 à mão (é do build).
- Não editar a `<nav class="sidebar">` dentro das páginas — só `partials/sidebar.html`.
- Não travar aquisição de item do Bazar por dinheiro. **Exceção (Pedro, 2026-12-04):** só na loja do comerciante (`bazar.html?loja=`), o item do estoque é comprado: diálogo com o preço, exige os Sins na ficha e desconta (v2 pelo `KF`, ensaio pelo `KhLevar`; `window.KhLoja` em `js/bazar.js`).
- Não implementar sorteio de cartas do Limiar.
- Não reescrever texto narrativo do Pedro em bloco — edições narrativas são cirúrgicas e preservam vocabulário e imagens originais.
- Não usar `localStorage` como único meio de persistência sem oferecer Export/Import.
