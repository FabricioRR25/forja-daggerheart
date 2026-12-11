# Menus ocultos e Preferências Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar os botões soltos por um menu Preferências (tema + conta) e menus "Mais" nos cartões, e recolher as opções avançadas dos Mapas.

**Architecture:** Um componente `Menu` em `ui.js` envolve botões que já existem (move os elementos para dentro do menu, mantendo ids e handlers), então a lógica das páginas não muda. `ui.js` passa a carregar antes dos scripts de cada página. O `conta.js` coloca o seu botão num espaço reservado dentro do menu Preferências.

**Tech Stack:** HTML/CSS/JS puro (sem build); Playwright (Python) para testes locais, em `tests/redesign.py`.

**Spec:** `docs/superpowers/specs/2026-12-11-menus-preferencias-design.md`

## Global Constraints

- Nenhuma mudança de lógica de geração, contas, Gemini, salvamento. Ids e handlers dos botões movidos não mudam.
- Rótulos exatos: gatilho do tema `Tema claro` | `Tema escuro` | `Tema automático`; opções `Automático`, `Claro`, `Escuro`; menu dos cartões `Mais`; bloco recolhido dos Mapas `Mais opções`; título do menu de preferências `Preferências`.
- Menu com um único item não existe: ação sozinha continua visível.
- Acessibilidade: gatilho com `aria-haspopup="menu"` e `aria-expanded`; itens `role="menuitem"` (tema: `menuitemradio` com `aria-checked`); Enter, Espaço e seta para baixo abrem; setas, Home e End percorrem; Escape fecha e devolve o foco ao gatilho; clique fora ou escolher um item fecha; abrir um menu fecha o outro.
- Celular (até 700 px): menu como folha presa ao fundo, acima da barra inferior, itens de 48 px, toque fora fecha.
- Visual da gravura: fio duplo, cantos retos, sem sombra suave; item ativo em bloco de tinta; ação destrutiva (`button.x`) em `--blood`. `prefers-reduced-motion` desliga a animação do menu.
- Subir `?v=` de todo arquivo CSS/JS alterado, em todas as páginas que o carregam. Commits só locais; nada vai ao GitHub sem aprovação do usuário.

## Review Focus

- Item do menu clicado dispara a ação original e fecha o menu (botão movido mantém o handler).
- Escape, clique fora e abrir outro menu fecham o aberto; foco volta ao gatilho.
- Ficha reconstruída por JS (trocar tier, salvar alterações, regerar) não duplica nem perde o menu "Mais".
- Menu aberto a 390 px cabe na tela, fica acima da barra inferior e tem itens de pelo menos 44 px.
- Tema: localStorage bloqueado, valor inválido e "Automático" acompanhando uma troca do sistema ao vivo.

---

### Task 1: Componente Menu e estilo

**Files:**
- Modify: `ui.js` (novo `const Menu`), `estilo.css` (seção "menus")
- Test: `tests/redesign.py` (nova `testar_menu`)

**Interfaces:**
- Produces: `Menu.criar(gatilho: HTMLButtonElement, lista: HTMLElement): { abrir(): void, fechar(): void, aberto(): boolean }` (liga os atributos ARIA, o teclado e o fechamento; `lista` fica `hidden` quando fechada); `Menu.mais(container: HTMLElement, botoes: HTMLButtonElement[]): HTMLElement` (cria `<div class="menu">` com gatilho `.menu-gatilho` de texto `Mais` e lista `.menu-lista[role=menu]`, move `botoes` para a lista com `role="menuitem"`, insere o wrapper na posição original de `botoes[0]` em `container`, devolve o wrapper). Um único listener global de clique/Escape serve todos os menus.

- [ ] **Step 1: Teste (falha).** `testar_menu(p)`: na página `index`, a 1280 px, montar no `main` um contêiner de teste com 3 botões (`a`, `b`, `c`) via `Menu.mais`; verificar: lista fechada e itens invisíveis; clique no gatilho → `aria-expanded="true"` e lista visível; `ArrowDown` foca o primeiro item, `End` o último, `Home` o primeiro; `Escape` fecha e o foco volta ao gatilho; reabrir e clicar fora fecha; abrir dois menus (dois contêineres) deixa só um aberto; clicar no item `b` executa o handler original (contador incrementa) e fecha. A 390 px: menu aberto com `getBoundingClientRect` dentro da janela, `z-index` acima de `.bnav`, cada item com altura ≥ 44 px.
- [ ] **Step 2:** Rodar `python3 tests/redesign.py --pagina login`. Esperado: FALHA (`Menu is not defined`).
- [ ] **Step 3:** Implementar `Menu.criar` e `Menu.mais` em `ui.js`. Itens focáveis = `[role^=menuitem]:not([hidden])`; setas circulam. Em `estilo.css`: `.menu{position:relative;display:inline-block}`, `.menu-lista` (moldura de fio duplo, fundo `--paper`, alinhada à direita do gatilho, `min-width:200px`), item ativo/foco em bloco de tinta, `button.x` em `--blood`; a até 700 px, `.menu-lista` vira `position:fixed;left:0;right:0;bottom:calc(66px + env(safe-area-inset-bottom,0px))`, itens `min-height:48px`, `z-index` acima da `.bnav`, com fundo escurecido via `.menu-fundo` criado ao abrir. Animação curta (≤150 ms), desligada em `prefers-reduced-motion`.
- [ ] **Step 4:** Rodar o teste. Esperado: `OK`.
- [ ] **Step 5:** Commit `Menu: componente de menu acessível`.

### Task 2: Menu Preferências (tema e conta) e ordem dos scripts

**Files:**
- Modify: `ui.js` (`Tema`, criação de `#prefs-btn`), `conta.js` (onde anexa o botão), `index.html`, `ambientes.html`, `encontros.html`, `inimigos.html`, `mapas.html` (mover `<script src="ui.js">` para logo depois do `<header>`), `estilo.css` (topo)
- Test: `tests/redesign.py` (`testar_tema` reescrita)

**Interfaces:**
- Consumes: `Menu.criar` (Task 1).
- Produces: `Tema.atual(): "auto" | "claro" | "escuro"`; `Tema.aplicar(valor: "auto"|"claro"|"escuro"): void` (já existe; "auto" remove a chave e o `data-theme`); o menu cria `#prefs-btn` (gatilho) no `.topbar-in`, uma lista com três `button[role=menuitemradio][data-tema="auto|claro|escuro"]` e um espaço `<div class="prefs-conta" role="group">`; `conta.js` anexa o seu `.conta-btn` em `.prefs-conta` (com `role="menuitem"`) quando ele existe, senão em `.topbar-in`.
- O gatilho mostra ícone SVG (sol se o tema em uso é claro, lua se escuro) e o texto do estado (`Tema claro`/`Tema escuro`/`Tema automático`); a até 700 px só o ícone, com `aria-label` = `Preferências: <estado>`. O ícone acompanha mudanças do sistema em tempo real quando o estado é "auto" (`matchMedia("(prefers-color-scheme: dark)")` com `change`).

- [ ] **Step 1: Teste (falha).** Reescrever `testar_tema`: em cada página exceto `login`, `#prefs-btn` existe e `#tema-btn` não; texto do gatilho começa `Tema automático` no primeiro acesso; escolher `Escuro` → `data-theme="dark"`, texto `Tema escuro`, item `Escuro` com `aria-checked="true"`, persiste após recarregar; escolher `Claro` → `data-theme="light"`, texto `Tema claro`; escolher `Automático` → sem `data-theme` e sem chave `tema`; com `tema='lixo'` salvo → cai em automático sem erro; com `setItem('tema')` bloqueado → o tema ainda alterna na sessão sem erro; em automático, `emulate_media(color_scheme="dark")` troca o ícone/lua sem recarregar; o `.conta-btn` está dentro do menu (`#prefs-btn` aberto → `.prefs-conta .conta-btn` visível, texto `Entrar`); a ordem das páginas: `typeof Menu === "object"` no primeiro script inline de cada página.
- [ ] **Step 2:** Rodar. Esperado: FALHA (`#prefs-btn` ausente).
- [ ] **Step 3:** Implementar o menu Preferências em `ui.js` (substitui `#tema-btn`), `Tema.atual`, o espaço `.prefs-conta`, e o ajuste em `conta.js`; mover `ui.js` nas 5 páginas; remover os estilos de `#tema-btn`/`.conta-btn` de topo que ficaram sem uso. O script do `<head>` que aplica o tema antes da pintura continua igual.
- [ ] **Step 4:** Rodar `python3 tests/redesign.py --pagina login`, `/tmp/t6.py` (barra inferior e avisos) e `/tmp/t.py`. Esperado: passam.
- [ ] **Step 5:** Commit `Preferências: menu de tema e conta no topo`.

### Task 3: "Mais" em Adversários e Encontros

**Files:**
- Modify: `index.html` (linha da carta, `#add`/`#copy`/`#png`), `encontros.html` (linha `.dice`, `#roll`/`#again`/`#copy`/`#png`)
- Test: `tests/redesign.py` (`testar_menus_estaticos`)

**Interfaces:**
- Consumes: `Menu.mais(container, botoes)` (Task 1).
- Adversários: `Menu.mais(<linha>, [#copy, #png])`; `#add` e `#clear` seguem soltos. Encontros: `Menu.mais(<.dice>, [#copy, #png])`; `#roll` e `#again` seguem soltos.

- [ ] **Step 1: Teste (falha).** Em `index` e `encontros`: dentro do contêiner há exatamente um `.menu`; `#copy` e `#png` ficam dentro de `.menu-lista` e invisíveis com o menu fechado; `#add` (index) e `#roll`, `#again` (encontros) visíveis; abrir o menu e clicar `#png` dispara o download.
- [ ] **Step 2:** Rodar. Esperado: FALHA (sem `.menu`).
- [ ] **Step 3:** Chamar `Menu.mais` nas duas páginas depois que os botões existem (após a montagem inicial). `msg` (texto de status ao lado) permanece onde está.
- [ ] **Step 4:** Rodar o teste e `/tmp/t.py`, `/tmp/t3.py` (ajustados para abrir o menu antes de clicar em `#png`/`#copy`). Esperado: passam.
- [ ] **Step 5:** Commit `Mais: menu nos cartões de Adversários e Encontros`.

### Task 4: "Mais" em Ambientes e Inimigos (montados por JS)

**Files:**
- Modify: `ambientes.html` (função que monta `act` em `show`), `inimigos.html` (função que monta `act` em `draw`)
- Test: `tests/redesign.py` (`testar_menus_dinamicos`)

**Interfaces:**
- Ambientes: depois de `act.append(sv, cp, im)` → `Menu.mais(act, [cp, im])`. Inimigos: depois de `act.append(sv, png, rm)` → `Menu.mais(act, [png, rm])` (`rm` tem a classe `x`, então aparece em sangue).

- [ ] **Step 1: Teste (falha).** Ambientes (ambiente salvo aberto): `.actions` tem filhos diretos só `Salvar` e `.menu`; `Copiar texto`/`Baixar imagem` dentro da lista; trocar o tier três vezes (`.tiersw` botão 2, 3, 4) mantém exatamente um `.menu` em `.actions` e ele abre; `Salvar` continua funcionando. Inimigos (Gemini simulado como em `testar_inimigos`): cada `.envcard .actions` tem `Salvar em Adversários` solto e `.menu` com `Baixar imagem` e `Remover`; escolher `Remover` no menu tira a carta (contagem de `.envcard` diminui); `Remover` tem cor de `--blood`.
- [ ] **Step 2:** Rodar. Esperado: FALHA.
- [ ] **Step 3:** Implementar as duas chamadas (proteção `typeof Menu !== "undefined"` não é mais necessária porque `ui.js` carrega antes).
- [ ] **Step 4:** Rodar o teste e `/tmp/t.py`, `/tmp/t2.py`. Esperado: passam.
- [ ] **Step 5:** Commit `Mais: menu nas fichas de Ambientes e Inimigos`.

### Task 5: Mapas: menu "Mais" e bloco "Mais opções"

**Files:**
- Modify: `mapas.html` (marcação do formulário e da linha `.actions`), `mapa.js` (só se algo depender da posição dos campos; ids não mudam)
- Test: `tests/redesign.py` (`testar_mapas_menus`)

**Interfaces:**
- Formulário: ficam à vista `#envSel`, `#tipo`, `#tam`, `#seed` e `#gerar`; um `<details class="mais-opcoes">` com `<summary>Mais opções</summary>` (fechado) guarda `#disp`, `#forma`, `#corr`, `#becos`, `#secr`, `#esc`, `#col` e os rótulos `.so-masmorra`. `Menu.mais(<.actions>, [#png, #copiar])`; `#salvar` e `#copiaLeg` seguem soltos.

- [ ] **Step 1: Teste (falha).** `details.mais-opcoes` existe e está fechado; ao abrir, `#disp, #forma, #corr, #becos, #secr, #esc, #col` ficam visíveis; com o tipo "caverna" os campos `.so-masmorra` continuam escondidos (comportamento atual); `.actions` tem `#salvar` solto e `.menu` com `#png` e `#copiar`; o desenho de semente `forja-42` com as opções padrão (sem abrir "Mais opções") tem o mesmo `toDataURL` de antes da mudança (valor de referência medido no HEAD antes de editar e gravado no teste); mudar `#forma` para "round" muda o desenho; `#png` via menu baixa o arquivo.
- [ ] **Step 2:** Medir o hash de referência, rodar o teste. Esperado: FALHA (sem `details.mais-opcoes`).
- [ ] **Step 3:** Reorganizar a marcação mantendo todos os ids; chamar `Menu.mais`.
- [ ] **Step 4:** Rodar o teste e `/tmp/t4.py`, `/tmp/t5.py`, `/tmp/t7.py` (ajustados para o menu). Esperado: passam.
- [ ] **Step 5:** Commit `Mapas: menu Mais e opções recolhidas`.

### Task 6: Verificação final, acessibilidade e documentação

**Files:**
- Modify: `LEIA-ME.txt` (parágrafo sobre os menus), `conta.js` (rótulo da versão para `Forja versão 6`), `?v=` de todos os arquivos alterados
- Test: `tests/redesign.py` completo; `/tmp/axe2.py` com menus abertos

- [ ] **Step 1:** Estender `/tmp/axe2.py` para abrir o menu Preferências e um menu "Mais" antes de rodar o axe em claro/escuro, 1280 e 390 px. Esperado: sem violações.
- [ ] **Step 2:** Rodar `python3 tests/redesign.py` completo e todas as baterias `/tmp/t*.py` (repetir até 3 vezes as que usam `file://`, instáveis por armazenamento). Esperado: `OK` e sem erros de página.
- [ ] **Step 3:** Capturas de tela de cada página com menus abertos em claro e escuro, desktop e celular; revisar uma a uma (menu dentro da tela, texto legível, barra inferior não tapa o menu).
- [ ] **Step 4:** Atualizar o `LEIA-ME.txt` e a versão, subir `?v=`, commit `Menus: verificação final e documentação`. Avisar o usuário para abrir e testar; subir ao GitHub só com aprovação.
