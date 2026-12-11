# Redesign xilogravura Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar o visual das 6 páginas, modais, avisos e mapas por uma identidade de bestiário xilogravado (tinta/papel e gravura em negativo), sem mudar lógica.

**Architecture:** `estilo.css` ganha tokens novos (`--paper --ink --blood --moss`) e mantém os nomes antigos (`--bg --panel --fg --muted --line --accent --tint --warn --ok --on --gold`) como alias, para as páginas migrarem aos poucos; os aliases saem na última tarefa. Hachura de ameaça é CSS puro (`repeating-linear-gradient`) escolhida por atributo `data-nivel`. O tema vem de `data-theme` em `<html>`, hoje só controlado pelo CSS via `prefers-color-scheme`; uma chave `localStorage.tema` passa a controlá-lo.

**Tech Stack:** HTML/CSS/JS puro (sem build), Playwright (Python) e axe-core só para testes locais.

**Spec:** `docs/superpowers/specs/2026-12-11-redesign-xilogravura-design.md`

## Global Constraints

- Nenhuma mudança de lógica: Supabase, Gemini, condições, portão de login, formatos salvos (inclusive RLE dos mapas) ficam iguais.
- Ids e classes que o JS usa não mudam de nome (ex.: `#go`, `#todos`, `.cond`, `.bnav`, `.toast`, `#bulk` não existe mais). Estilos novos entram por classes novas ou por seletores existentes.
- Paleta de partida: papel `#dcdcd2`, tinta `#15130f`, bloco escuro `#0e0f0c`, linha escura `#d7d9cc`, sangue `#9c1b1b` (claro) / `#d2453b` (escuro), verdete `#3e5a45` / `#8fb39a`. Sangue só para risco real (dano alto, tier ≥ 3, condição perigosa, erro).
- Sem violeta e sem dourado no resultado final. Sem creme `#F4F1EA`, sem terracota.
- Duas famílias: display IM Fell DW Pica; dados/botões Barlow Semi Condensed; texto corrido em serifa de leitura. `font-display: swap`. Linhas de texto < 70 caracteres.
- Sem rótulos em caixa-alta espaçada, sem numeração decorativa, sem "→" em botões, sem sombra suave; só deslocamento duro em elementos ativos.
- `prefers-reduced-motion` desliga todo movimento. Contraste AA. Foco visível.
- Cada tarefa termina com commit local. Nada é enviado ao GitHub sem aprovação do usuário (regra do projeto).
- Subir `?v=` de todo arquivo CSS/JS alterado, em todas as páginas que o carregam.

## Review Focus

- Nome de adversário/ambiente muito longo ou texto em português sem espaços longos: não estoura a moldura a 390 px.
- `prefers-reduced-motion: reduce`: conteúdo aparece completo, sem animação, sem ficar invisível esperando a animação.
- `localStorage` bloqueado ou `tema` com valor inválido: cai no tema do sistema, sem exceção.
- Fontes do Google bloqueadas ou offline: texto continua visível e legível com a pilha de reserva.
- PNG exportado e mapa reaberto com o site em tema escuro: continuam papel claro e tinta escura (imprimível) e idênticos ao salvo.

---

### Task 1: Teste de fumaça do visual

**Files:**
- Create: `tests/redesign.py`

**Interfaces:**
- Produces: `python3 tests/redesign.py [--pagina NOME]` imprime `OK`/`FALHA: motivo` por verificação e sai com código ≠ 0 se algo falhar. Funções: `abrir(pagina, tema, largura) -> page`, `checar_tokens(page)`, `checar_sem_estouro(page)`, `checar_erros(page)`.

- [ ] **Step 1:** Escrever `tests/redesign.py` (Playwright, `file://` na raiz do repo, `localStorage.portao='1'`, ignora o erro de rede das fontes). Verificações: (a) `getComputedStyle(documentElement).getPropertyValue('--paper')` não vazio; (b) nenhum elemento visível com `color`/`background-color`/`border-color` violeta (matiz 260–290 e saturação > 25%) nem dourado antigo `#85590a`/`#e2b552`; (c) `document.documentElement.scrollWidth <= innerWidth` em 390 px; (d) nenhum `pageerror`; (e) `font-family` computada do `h1` contém `IM Fell`.
- [ ] **Step 2:** Rodar `python3 tests/redesign.py`. Esperado: FALHA em (a), (b) e (e) nas 6 páginas.
- [ ] **Step 3:** Commit `tests: fumaça do redesign`.

### Task 2: Tokens, tipografia e moldura base

**Files:**
- Modify: `estilo.css` (blocos `:root`, `body`, `h1-h3`, `main section/.panel`, e a seção "tema moderno" de ~linha 283 em diante, removendo vidro/gradientes/sombras suaves)
- Modify: `index.html`, `ambientes.html`, `encontros.html`, `inimigos.html`, `mapas.html`, `login.html` (link de fontes; `?v=` do CSS)

**Interfaces:**
- Produces: tokens `--paper --ink --ink-soft --blood --moss --rule`; aliases antigos apontando para eles; classe `.moldura` (fio duplo + marcas de registro nos cantos via pseudo-elementos; `main section` e `.panel` passam a ter essa aparência); `.hachura[data-nivel="1|2|3|4"]` (faixa de 10 px de altura, espaçamento de linhas 9/7/5/3 px, cor `--ink`; nível ≥3 usa `--blood`); utilitário `.tinta` para o grão de papel (SVG inline no `body::before`, opacidade ≤ .06).
- Tema escuro: `:root[data-theme="dark"]` e `@media (prefers-color-scheme: dark) :root:not([data-theme="light"])` remapeiam `--paper` para o bloco escuro e `--ink` para a linha clara.

- [ ] **Step 1:** Trocar o `<link>` de fontes nas 6 páginas por IM Fell DW Pica, Barlow Semi Condensed (400/500/600/700) e uma serifa de leitura (Newsreader 400/600); atualizar `--ui`, `--serif`, nova `--leitura`.
- [ ] **Step 2:** Reescrever tokens e aliases no `:root` (claro e escuro) com os valores das Global Constraints; zerar `--r` para 0 e sombras para o deslocamento duro `2px 2px 0 var(--ink)` só em `:hover` de botões.
- [ ] **Step 3:** Implementar `.moldura`, `.hachura` e o grão de papel; aplicar `.moldura` por seletor a `main section, .panel`.
- [ ] **Step 4:** Rodar `python3 tests/redesign.py`. Esperado: (a) e (e) passam; (b) ainda pode falhar por estilos inline das páginas.
- [ ] **Step 5:** Commit `Visual: tokens, tipografia e moldura de tinta`.

### Task 3: Topo, navegação e alternador de tema

**Files:**
- Modify: `estilo.css` (seções "topo", "menu do rodapé no celular", "rodapé")
- Modify: `ui.js` (barra inferior; novo alternador)
- Test: `tests/redesign.py`

**Interfaces:**
- Produces em `ui.js`: `Tema.aplicar(valor: "claro"|"escuro"|"auto"): void` grava `localStorage.tema` dentro de `try/catch` e define `document.documentElement.dataset.theme` (`light`/`dark`, ou remove o atributo em `auto`); `Tema.iniciar(): void` lê o valor salvo, ignora valores inválidos e cria o botão `#tema-btn` no `.topbar-in`, ao lado de `.conta-btn`.
- Consumes: classes `.topbar`, `.topnav`, `.bnav` existentes.

- [ ] **Step 1:** Teste: `#tema-btn` existe em cada página (exceto login); clicar alterna `data-theme` e persiste após recarregar; com `localStorage.tema='lixo'` não há `pageerror` e vale o tema do sistema.
- [ ] **Step 2:** Rodar o teste. Esperado: FALHA (botão inexistente).
- [ ] **Step 3:** Implementar `Tema` em `ui.js` e chamar `Tema.iniciar()` no carregamento; o `data-theme` inicial deve ser aplicado o mais cedo possível para evitar flash (script curto no `<head>` das 6 páginas, também em `try/catch`).
- [ ] **Step 4:** Estilizar o topo como lombada/índice (marca em IM Fell, filete duplo embaixo, aba ativa sublinhada por traço grosso de tinta) e a barra inferior no celular como régua de tinta com a página ativa em bloco cheio.
- [ ] **Step 5:** Rodar o teste e a bateria `/tmp/t6.py` (barra inferior presente, aviso visível). Esperado: passa.
- [ ] **Step 6:** Commit `Visual: topo, navegação e tema`.

### Task 4: Componentes de formulário, botões, abas, chips e tabelas

**Files:**
- Modify: `estilo.css` (seções "formulários", "botões", "controle segmentado e pílulas", "abas", "filtros do bestiário", "encontro e tabelas", "rodapé")

**Interfaces:**
- Consumes: tokens da Task 2.
- Produces: botão primário = bloco `--ink` com texto `--paper`; secundário = fio de tinta; `:hover` = deslocamento duro; campos com fundo `--paper` e linha inferior grossa; pílulas viram etiquetas retangulares; abas com índice de livro; tabelas com filetes e cabeçalho em Barlow.

- [ ] **Step 1:** Teste: a 390 px nenhum controle `button, input, select, textarea` tem altura < 40 px nem largura que estoure; foco por teclado em todos produz `outline-width` ≥ 2 px.
- [ ] **Step 2:** Rodar. Esperado: FALHA nos estilos antigos onde o outline não for ≥ 2 px ou o botão for menor.
- [ ] **Step 3:** Reescrever as seções listadas; manter alvos de toque ≥ 40 px.
- [ ] **Step 4:** Rodar o teste. Esperado: passa.
- [ ] **Step 5:** Commit `Visual: formulários, botões, abas e tabelas`.

### Task 5: Adversários (index.html), carta, ficha em janela e busca

**Files:**
- Modify: `index.html` (estilos inline, marcação da carta), `ficha.js` (classes da ficha/janela), `estilo.css` ("carta de adversário", "ficha em janela", "busca em janela")

**Interfaces:**
- Produces: a carta e a ficha ganham `.hachura[data-nivel]` ligada ao tier (1–4) logo abaixo do nome; nome em IM Fell grande; ataques com dano em `--blood` quando tier ≥ 3; botões "Retocar", "Refazer", "Salvar".
- Consumes: `.hachura` e `.moldura` da Task 2.

- [ ] **Step 1:** Teste: gerar um adversário tier 1 e um tier 4 (usar fluxo de `/tmp/t.py`); a hachura do tier 4 tem `background-size` menor que a do tier 1 e usa a cor do `--blood`; nome longo ("Gigantesco Devorador de Mundos Esquecidos") não estoura a 390 px.
- [ ] **Step 2:** Rodar. Esperado: FALHA (sem `.hachura` na carta).
- [ ] **Step 3:** Inserir a faixa de hachura na carta e na ficha em `ficha.js` a partir do tier já calculado (sem nova lógica de cálculo); reestilizar.
- [ ] **Step 4:** Rodar o teste e `/tmp/t.py`, `/tmp/t2.py`. Esperado: passam sem `pageerror`.
- [ ] **Step 5:** Commit `Visual: Adversários e ficha`.

### Task 6: Ambientes e Encontros

**Files:**
- Modify: `ambientes.html`, `encontros.html`, `estilo.css` (seções "página de ambientes", "página de encontros", "editar campos do ambiente")

**Interfaces:**
- Consumes: componentes das Tasks 2–4. O lápis de edição existente vira "Retocar" no texto de acessibilidade (`aria-label`), mantendo o botão e o id.

- [ ] **Step 1:** Teste: abrir Ambientes com ambiente salvo (fixture de `/tmp/t6.py`) e Encontros; sem `pageerror`; sem estouro a 390 px; `button.cond` continua clicável e abre a janela de condição.
- [ ] **Step 2:** Rodar. Esperado: FALHA nos testes de aparência (b).
- [ ] **Step 3:** Migrar estilos inline das duas páginas para os componentes novos; encontros: eventos e tabelas com filetes de tinta; o nível de ameaça do encontro usa `.hachura`.
- [ ] **Step 4:** Rodar o teste e `/tmp/t.py`, `/tmp/t3.py`. Esperado: passam.
- [ ] **Step 5:** Commit `Visual: Ambientes e Encontros`.

### Task 7: Inimigos

**Files:**
- Modify: `inimigos.html`, `estilo.css` ("inimigos gerados")

- [ ] **Step 1:** Teste: página abre sem `pageerror`, sem estouro a 390 px, resposta simulada do Gemini (como em `/tmp/t2.py`) renderiza cartas com `.hachura`.
- [ ] **Step 2:** Rodar. Esperado: FALHA.
- [ ] **Step 3:** Reestilizar usando os componentes; a chave do Gemini fica num bloco discreto com `autocomplete="new-password"` mantido.
- [ ] **Step 4:** Rodar o teste e `/tmp/t2.py`. Esperado: passam.
- [ ] **Step 5:** Commit `Visual: Inimigos`.

### Task 8: Mapas e canvas

**Files:**
- Modify: `mapas.html`, `mapa.js` (cores do desenho), `estilo.css` ("mapas")

**Interfaces:**
- Produces em `mapa.js`: constante `TINTA = {papel:"#dcdcd2", tinta:"#15130f", suave:"#bdbdb2", rascunho:"#4a4840"}` usada no lugar de `#fff`, `#111`, `#c7c7cf`, `#e1e1e6`, `#555` dentro do desenho. O canvas **não** muda com o tema do site (impressão), mas a moldura ao redor sim. Nenhuma alteração em geração, semente ou RLE.

- [ ] **Step 1:** Teste: gerar mapa com semente fixa em tema claro e em escuro; `canvas.toDataURL()` idêntico nos dois temas; a legenda lateral e a lista de mapas salvos aparecem sem estouro a 390 px; reabrir mapa salvo (fluxo de `/tmp/t7.py`) mantém o desenho idêntico.
- [ ] **Step 2:** Rodar. Esperado: FALHA se o canvas ainda for branco puro (comparação com `TINTA.papel` do primeiro pixel).
- [ ] **Step 3:** Aplicar `TINTA` em `mapa.js` e a fonte do canvas passa a `"Barlow Semi Condensed", Inter, sans-serif`.
- [ ] **Step 4:** Rodar o teste e `/tmp/t4.py`, `/tmp/t5.py`, `/tmp/t7.py`. Esperado: passam (PNG baixa, legenda, salvar/reabrir/excluir).
- [ ] **Step 5:** Commit `Visual: Mapas`.

### Task 9: Login, avisos, janela de condições e a entrada "gravada"

**Files:**
- Modify: `login.html` (estilos inline), `ui.js` (avisos), `condicoes.js` (classes), `estilo.css` ("janela de login", "avisos no canto", "condições clicáveis", "janelas")

**Interfaces:**
- Produces em `ui.js`: `Gravar.entrar(el: HTMLElement): void` adiciona a classe `.gravando` (animação de ~600 ms: moldura e hachura se desenham com `stroke-dashoffset`/`clip-path`), removida em `animationend`; sem efeito quando `matchMedia("(prefers-reduced-motion: reduce)").matches`. Chamada ao inserir uma carta nova gerada em Adversários, Ambientes, Inimigos e ao desenhar um mapa.
- Avisos: `Toast.sucesso|erro|de` mantêm a assinatura; visual de tarja de tinta no canto, erro em `--blood`, ok em `--moss`.

- [ ] **Step 1:** Teste: com `reduced_motion='reduce'` (Playwright `emulate_media`), `getComputedStyle(el).animationName === 'none'` e a carta está visível; com movimento normal, `.gravando` é removida em até 1 s; `Toast.erro` usa a cor de `--blood`.
- [ ] **Step 2:** Rodar. Esperado: FALHA (`Gravar` inexistente).
- [ ] **Step 3:** Implementar `Gravar.entrar` e os estilos; reestilizar login, avisos e janela de condição.
- [ ] **Step 4:** Rodar o teste e `/tmp/t3.py`, `/tmp/t6.py`. Esperado: passam.
- [ ] **Step 5:** Commit `Visual: login, avisos, condições e entrada gravada`.

### Task 10: Limpeza, verificação final e versões

**Files:**
- Modify: `estilo.css` (remover aliases não usados e código morto), todas as páginas (`?v=` +1 em CSS/JS alterados), `LEIA-ME.txt` (descrição do visual e do alternador de tema)

- [ ] **Step 1:** Procurar usos restantes dos aliases (`--gold`, `--tint`, `--on`) e valores violeta/dourado: `grep -n "5b2a86\|b98ae6\|85590a\|e2b552\|--gold" *.css *.html *.js`. Esperado: nenhuma ocorrência fora de comentários; migrar o que sobrar.
- [ ] **Step 2:** Rodar `python3 tests/redesign.py` nas 6 páginas × claro/escuro × 1280/390 px. Esperado: tudo OK.
- [ ] **Step 3:** Rodar axe-core (`/tmp/tools/axe.py`) e todas as baterias `/tmp/t*.py`. Esperado: sem violações e sem `pageerror`.
- [ ] **Step 4:** Tirar capturas das 6 páginas em claro/escuro, desktop e celular, e revisar uma a uma (texto legível, nada cortado, hachura visível, sangue só onde há risco).
- [ ] **Step 5:** Commit `Visual: limpeza, versões e LEIA-ME`; avisar o usuário para abrir e testar. Subir ao GitHub só após aprovação.
