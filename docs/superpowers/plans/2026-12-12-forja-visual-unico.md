# Forja em uma página só, com visual próprio: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar a maquete aprovada (`maquete/`) ao site real, em arquivos pequenos e bem indentados, sem perder função nem dado salvo.

**Architecture:** Uma página com menu lateral mostra uma parte por vez. Cada parte é um script comum em `partes/`, dentro de uma função própria, e conversa com as outras só por `Mesa` e `Luta`. A página nasce como `nova.html`; as páginas antigas só saem na Task 8, quando tudo já passa nos testes.

**Tech Stack:** HTML, CSS e JS puros, sem compilação. Testes com Git Bash, Perl e Chrome em modo headless.

**Spec:** `docs/superpowers/specs/2026-12-12-forja-visual-unico-design.md`

## Global Constraints

- Indentação: a seção "Indentação" da spec vale para todo arquivo criado, inclusive código copiado da maquete. JS, HTML e CSS: 2 espaços. JS: 80 colunas. Perl: 4 espaços. Uma instrução por linha.
- Em `ui.js`, `conta.js`, `ficha.js`, `comum.js`, `portao.js`, `imagem.js` e `login.html`, alterar só as linhas necessárias. Não reindentar o resto.
- Não instalar formatador nem biblioteca.
- A maquete é a referência de visual, texto e comportamento. Contas, sorteios e pedidos ao Gemini não mudam.
- Ids com os prefixos `amb-`, `bes-`, `enc-`, `ini-`, `map-`, iguais aos da maquete.
- Chaves do navegador não mudam: `enc`, `ambientes`, `monstros`, `mapas`, `gkey`, `gmodel`, `tema`, `portao`, `sessao`. `config.js` e `banco.sql` não são tocados.
- Textos exatos: tabela "Nomes trocados" da spec.
- Trabalhar na branch `visual-unico`, nesta mesma pasta, sem worktree: `maquete/` não está no git e um worktree não a enxergaria.
- Commits só locais. Nada de push sem o usuário pedir. `maquete/` nunca entra em commit nem é apagada sem o usuário pedir.

## Review Focus

- Pessoa que já tem luta, ambientes, monstros e mapas salvos: tudo abre na página nova (Tasks 3, 4 e 6).
- Link antigo ou favorito com `#m=<monstro>`, antes de o bestiário terminar de carregar: abre a carta certa (Task 3).
- Chave do Gemini preenchida em Local e campo vazio em Criar inimigos: a chave não é apagada (Task 5).
- Navegador que recusa a foto, ou gravura que não carrega: baixa a versão simples e avisa (Task 7).
- Tela entre 861 e 1180 px: escolher um monstro rola até a carta, que fica abaixo da lista (Task 3).

## Arquivos

| Arquivo | Responsabilidade | Origem na maquete |
|---|---|---|
| `nova.html`, depois `index.html` | Estrutura das 7 partes | `index.html` |
| `forja.css` | Todo o visual | `mesa.css` |
| `partes/mesa.js` | Local atual, gravuras, navegação, listas salvas em sincronia | `mesa.js` 122-165 e 1660-1693 |
| `partes/controles.js` | Lista, − n +, alinhamento | `mesa.js` 166-204 |
| `partes/foto.js` | Foto da ficha | `mesa.js` 61-121 |
| `partes/bestiario.js` | Filtros, leitura de ficha, carta, monstros salvos | `mesa.js` 205-398 |
| `partes/luta.js` | Cartas da luta e orçamento | `mesa.js` 205-398 |
| `partes/local.js` | Ficha do ambiente | `mesa.js` 1268-1659 |
| `partes/gemini.js` | Campos de chave e modelo compartilhados | `mesa.js` 1223-1229 e 1605-1611 |
| `partes/encontros.js` | Tabela aleatória | `mesa.js` 399-649 |
| `partes/criar.js` | Inimigos novos | `mesa.js` 1102-1267 |
| `partes/mapa.js` | Gerador e legenda | `mesa.js` 650-1101 |
| `arte/*.webp` | Gravuras (sem `dados/` e sem `fontes.tsv`) | `arte/` |
| `tests/*` | Servidor, execução, ações, formato | `teste.js`, `servidor.pl` |

Ordem dos scripts na página: `config`, `srd`, `dh`, `ficha`, `condicoes`, `comum`, `conta`, `imagem`, depois `partes/` em `mesa`, `controles`, `foto`, `gemini`, `luta`, `bestiario`, `encontros`, `mapa`, `criar`, `local`. A última linha chama `Mesa.iniciar()`.

---

### Task 1: Ferramentas de teste e de formato

**Files:**
- Create: `tests/servidor.pl`, `tests/testar.sh`, `tests/formato.pl`, `tests/base.js`, `tests/referencia.js`, `tests/referencia.txt`

**Interfaces:**
- Produces: `bash tests/testar.sh <página> <roteiro> [largura,altura ...]`. Sem tamanho, roda `1500,1000` e `520,900`. Sai com código 1 se houver `FALHA`, `ERRO`, erro de script ou se o resultado não terminar em `fim`.
- Produces: `perl tests/formato.pl <arquivo> ...`. Imprime `arquivo:linha motivo` e sai com código 1 se achar problema.
- Produces em `tests/base.js`: `T(nome, funcao)` (ok quando devolve `true`), `espera(ms)`, `ate(funcao, limiteMs)`, `mudar(id, valor)`, `botao(raiz, texto)`, `copiados`, `baixados`, `fim()`.

- [ ] **Step 1:** Criar a branch: `git switch -c visual-unico`.
- [ ] **Step 2:** Escrever `tests/servidor.pl` a partir de `maquete/servidor.pl`. Quando o endereço tem `?teste=<roteiro>`, ele insere no HTML: um coletor de erros e `localStorage.portao = "1"` no começo do `<head>` (menos com `&portao=0`), e `tests/base.js` e `tests/<roteiro>.js` antes de `</body>`. Nenhum arquivo temporário vai para a pasta do site.
- [ ] **Step 3:** Escrever `tests/testar.sh`: sobe o servidor em uma porta livre, abre o Chrome com perfil novo de `mktemp -d`, `--virtual-time-budget=90000 --dump-dom`, imprime o texto de `#rr` e encerra só o servidor que abriu.
- [ ] **Step 4:** Escrever `tests/formato.pl` com estas regras: sem tab; sem espaço no fim; arquivo termina em uma quebra de linha; indentação múltipla de 2 (`.pl`: de 4); a indentação nunca sobe mais de um nível de uma linha para a outra; linha de JS com até 80 colunas. Ficam fora o conteúdo de template literals com várias linhas e linhas que só passam de 80 por causa de um texto, regex ou endereço que não pode ser quebrado.
- [ ] **Step 5:** Provar que a verificação funciona: `perl tests/formato.pl maquete/mesa.js` deve acusar linhas longas e sair com 1; `perl tests/formato.pl tests/*.js tests/*.pl` deve sair com 0.
- [ ] **Step 6:** Escrever `tests/referencia.js` e gravar `tests/referencia.txt` com a saída de `bash tests/testar.sh maquete/index.html referencia 1500,1000`. Conteúdo: o texto completo de "Copiar todas" do Bestiário resumido em SHA-256 (`crypto.subtle`), e, para cada tipo (`masmorra`, `caverna`) e semente (`abc123`, `forja7`, `zz9`), os textos de `#map-legenda .leg-h small`. Rodar duas vezes: as saídas devem ser idênticas.
- [ ] **Step 7:** Commit `Testes: servidor, execução no Chrome e verificação de formato`.

### Task 2: Página nova, menu lateral e topo

**Files:**
- Create: `nova.html`, `forja.css`, `partes/mesa.js`, `arte/*.webp`, `tests/navegacao.js`
- Modify: `ui.js` (linha 24; menu de tema sem o grupo Conta; barra inferior `.bnav` removida), `conta.js` (o botão vai sempre para `.topbar-in`)

**Interfaces:**
- Produces: `Mesa.env`; `Mesa.local(env)` guarda o local e avisa quem ouve só se ele mudou; `Mesa.ouvir(fn)` chama `fn(env)` a cada mudança e na hora, se já houver local; `Mesa.vestir(el, nome, funcao, tier)`; `Mesa.mini(tipo, funcao, nome): HTMLElement`; `Mesa.ir(parte)`; `Mesa.ver(el)` abre a parte que contém `el` e, até 1180 px, rola até ele; `Mesa.abrir(en)` é definido pela Task 3; `Mesa.iniciar()`.

- [ ] **Step 1: Teste (falha).** `tests/navegacao.js`:
  - cada um dos 7 itens abre só a sua `.area`, com `aria-current="page"` no item;
  - `history.back()` volta à parte anterior; `#inexistente` abre Local;
  - `.conta-btn` é filho direto de `.topbar-in` e não está em `.menu-prefs`; clicar abre `dialog.conta`;
  - o menu de tema tem exatamente Automático, Claro e Escuro, e cada opção muda `data-theme` como na ação "tema" da maquete;
  - em 520 px, `#abre-lado` abre o menu (`aria-expanded="true"`), e Esc, clicar fora ou escolher um item fecha;
  - cinco `Toast.info` seguidos terminam e deixam no máximo 4 avisos;
  - nenhuma parte tem rolagem lateral, em 1500, 1024, 520 e 360 px.
- [ ] **Step 2:** Rodar `bash tests/testar.sh nova.html navegacao 1500,1000 1024,900 520,900 360,740`. Esperado: FALHA (página não existe).
- [ ] **Step 3:** Escrever `nova.html`, com formulários e textos da maquete, ids prefixados, `portao.js` no `<head>` e `?v=1` nos arquivos novos. Não levar a frase "Maquete descartável".
- [ ] **Step 4:** Escrever `forja.css` a partir de `mesa.css`, uma declaração por linha, unindo as regras que a maquete sobrescreve mais adiante no arquivo. Copiar as 28 gravuras.
- [ ] **Step 5:** Escrever `partes/mesa.js` e ajustar `ui.js` e `conta.js`.
- [ ] **Step 6:** Rodar o teste (todos `ok`) e `perl tests/formato.pl nova.html forja.css partes/*.js tests/*.js` (código 0).
- [ ] **Step 7:** Commit `Página nova: menu lateral, topo e visual`.

### Task 3: Controles, Bestiário e Luta

**Files:**
- Create: `partes/controles.js`, `partes/bestiario.js`, `partes/luta.js`, `tests/bestiario.js`
- Modify: `nova.html`, `ficha.js:226` (o link vira `#m=<en>`, na mesma aba, e fecha a janela)

**Interfaces:**
- Consumes: `Mesa.*` (Task 2).
- Produces: `Controles.lista(grupo)`, `Controles.conta(input, nome): HTMLElement`, `Controles.iniciar()`; `Luta.adicionar({ name, type, tier })`, `Luta.desenhar()`; `Mesa.abrir(en)`, que espera o bestiário carregar.

- [ ] **Step 1: Teste (falha).** Trazer de `maquete/teste.js` as ações de "filtro nome" a "abrir monstro salvo", mais "listas no lugar dos botões", "− e + nas cartas da luta", "− e + em personagens" e "alinhamento vira lista". Acrescentar:
  - sem nada salvo, a luta começa com 0 cartas;
  - com `localStorage.enc = [{"name":"Goblin","type":"skulk","tier":1,"qty":2}]` antes de abrir, aparece 1 carta com quantidade 2;
  - abrir em `#m=Goblin` mostra a carta Goblin e o endereço vira `#bestiario`; abrir `#m=` do mesmo monstro de novo funciona;
  - em 1024 px, escolher um monstro chama `scrollIntoView` em `#bes-result`;
  - em − com quantidade 1, o botão está desativado; o × remove a carta.
- [ ] **Step 2:** Rodar `bash tests/testar.sh nova.html bestiario 1500,1000 1024,900 520,900`. Esperado: FALHA.
- [ ] **Step 3:** Escrever os três arquivos. A luta lê o nível do grupo em `#bes-level` e é redesenhada quando ele muda.
- [ ] **Step 4:** Rodar o teste e o `formato.pl`. Esperado: tudo `ok`, código 0.
- [ ] **Step 5:** Rodar `bash tests/testar.sh nova.html referencia 1500,1000` e comparar a linha das fichas com `tests/referencia.txt`. Esperado: igual.
- [ ] **Step 6:** Commit `Bestiário e luta na página nova`.

### Task 4: Local

**Files:**
- Create: `partes/gemini.js`, `partes/local.js`, `tests/local.js`
- Modify: `nova.html`

**Interfaces:**
- Consumes: `Mesa.local(env)`, `Controles.lista`.
- Produces: `Gemini.ligar(prefixo, aoMudar)` liga os campos `<prefixo>gkey`, `<prefixo>gmodel` e `<prefixo>gkeep` ao mesmo estado; `Gemini.chave(): string`; `Gemini.modelo(): string`.

- [ ] **Step 1: Teste (falha).** Trazer as ações de "troca de tier no exemplo" a "abrir ambiente salvo" e "lista de tier na ficha do local", menos "local alimenta mapa/encontros/criação" e "ambiente salvo aparece nos 3 seletores", que dependem da Task 5. Acrescentar: um ambiente gravado em `localStorage.ambientes` no formato atual (`{ at, env }`) aparece em Guardados e abre.
- [ ] **Step 2:** Rodar `bash tests/testar.sh nova.html local`. Esperado: FALHA.
- [ ] **Step 3:** Escrever `gemini.js` e `local.js`. Desmarcar "Lembrar a chave" apaga `gkey`; a chave continua valendo até fechar a página.
- [ ] **Step 4:** Rodar o teste e o `formato.pl`. Esperado: tudo `ok`, código 0.
- [ ] **Step 5:** Commit `Local na página nova`.

### Task 5: Encontros e Criar inimigos

**Files:**
- Create: `partes/encontros.js`, `partes/criar.js`, `tests/encontros.js`
- Modify: `nova.html`

**Interfaces:**
- Consumes: `Mesa.ouvir`, `Controles.*`, `Gemini.ligar`, `Conta.store("monstros", "dados", fn)`.

- [ ] **Step 1: Teste (falha).** Trazer "local alimenta mapa/encontros/criação" (sem o mapa, que entra na Task 6), "ambiente salvo aparece nos 3 seletores" (idem), "usar ambiente salvo em encontros", de "dados d4..d20" a "criar: salvar um, todos, png, remover", "lista muda a tabela", "lista acompanha o local" e "quantidade de inimigos na tabela". Acrescentar:
  - preencher `amb-gkey` com `abc` e `amb-gkeep` marcado, depois disparar `change` em `ini-gmodel`: `localStorage.gkey` continua `"abc"` e `ini-gkey` mostra `abc`;
  - os botões dizem "Salvar monstro" e "Salvar todos", e o aviso termina em "foi salvo em Guardados."
- [ ] **Step 2:** Rodar `bash tests/testar.sh nova.html encontros`. Esperado: FALHA.
- [ ] **Step 3:** Escrever os dois arquivos.
- [ ] **Step 4:** Rodar o teste e o `formato.pl`. Esperado: tudo `ok`, código 0.
- [ ] **Step 5:** Commit `Encontros e criação de inimigos na página nova`.

### Task 6: Mapa e Guardados

**Files:**
- Create: `partes/mapa.js`, `tests/mapa.js`
- Modify: `nova.html`, `tests/encontros.js` (as duas ações passam a incluir o mapa)

**Interfaces:**
- Consumes: `Mesa.ouvir`, `Mesa.ver`, `Conta.store("mapas", "dados", fn)`.

- [ ] **Step 1: Teste (falha).** Trazer as quatro ações de mapa, "abrir guardado volta à parte certa", "excluir ambiente salvo", "excluir monstro salvo" e "menus Mais". Acrescentar: um mapa gravado em `localStorage.mapas` no formato atual (`{ at, dados }`) abre na parte Mapa.
- [ ] **Step 2:** Rodar `bash tests/testar.sh nova.html mapa`. Esperado: FALHA.
- [ ] **Step 3:** Escrever `partes/mapa.js`, sem alterar a ordem dos sorteios: ela define o desenho de cada semente.
- [ ] **Step 4:** Rodar os testes `mapa` e `encontros` e o `formato.pl`. Esperado: tudo `ok`, código 0.
- [ ] **Step 5:** Rodar `referencia` e comparar com `tests/referencia.txt`. Esperado: arquivo inteiro igual.
- [ ] **Step 6:** Commit `Mapa e guardados na página nova`.

### Task 7: Foto da ficha

**Files:**
- Create: `partes/foto.js`, `tests/foto.js`
- Modify: `imagem.js` (a função atual passa a se chamar `baixarSimples`, com as cores e fontes da maquete), `nova.html`, e as chamadas em `partes/bestiario.js`, `partes/local.js`, `partes/encontros.js` e `partes/criar.js`

**Interfaces:**
- Produces: `baixarPNG(el, { min, max, nome, selo, blocos }): Promise<void>`; `Foto.pintar(el, min, max): Promise<HTMLCanvasElement>`. Larguras: carta 620 a 620; carta criada 460 a 620; tabela 700 a 960; local 760 a 1100.
- Consumes: `baixarSimples(nome, selo, blocos)`.

- [ ] **Step 1: Teste (falha).**
  - as quatro fichas baixam um `.png`, sem o aviso de versão simples, e a carta tem 1344 px de largura;
  - depois de baixar, não sobra `.foto-fora`, e `#amb-sheet input:checked` continua com 2 itens;
  - com `fetch` falhando para `arte/`, ainda baixa um arquivo e aparece "Baixei uma versão simples.";
  - com `fetch` falhando só para as fontes do Google, a foto sai mesmo assim.
- [ ] **Step 2:** Rodar `bash tests/testar.sh nova.html foto`. Esperado: FALHA.
- [ ] **Step 3:** Escrever `partes/foto.js` sem a saída `arte/dados/` da maquete: se a gravura não carregar, vale `baixarSimples`.
- [ ] **Step 4:** Rodar o teste e o `formato.pl`. Esperado: tudo `ok`, código 0.
- [ ] **Step 5:** Abrir as quatro imagens e comparar com a tela: gravura, moldura, fontes, e nenhum lápis ou botão.
- [ ] **Step 6:** Commit `Imagem baixada igual à ficha da tela`.

### Task 8: Virada para o site

**Files:**
- Rename: `nova.html` → `index.html`
- Modify: `ambientes.html`, `encontros.html`, `inimigos.html`, `mapas.html` (viram desvios), `login.html`, `portao.js`, `comum.js` (saem `topo` e `link`, sem uso; comentários citam "parte Local"), `conta.js` (`Forja versão 7`), `LEIA-ME.txt`
- Delete: `estilo.css`, `monstros.js`, `mapa.js`, `tests/redesign.py`, `tests/__pycache__/`
- Create: `tests/virada.js`

**Interfaces:**
- `portao.js` manda para `login.html?next=` com `index.html` mais o endereço com `#`, codificado. `login.html` aceita `next` só no formato `/^[a-z]+\.html(#[\w=%.()'!~*-]*)?$/`; qualquer outro valor vira `index.html`.

- [ ] **Step 1: Teste (falha).** `tests/virada.js`, usando `iframe` da mesma origem:
  - `ambientes.html`, `encontros.html`, `inimigos.html` e `mapas.html` terminam em `index.html` com `#local`, `#encontros`, `#criar` e `#mapa`;
  - sem `portao`, `index.html#luta` vai para o login, e "Continuar sem conta" volta para `#luta`;
  - `next=https://exemplo.com`, `next=//exemplo.com` e `next=javascript:alert(1)` levam a `index.html`;
  - `login.html` usa `forja.css` e não tem rolagem lateral em 360 px;
  - nenhum arquivo do site cita `estilo.css`, `monstros.js`, `nova.html` ou "Salvar em Adversários".
- [ ] **Step 2:** Rodar `bash tests/testar.sh index.html virada`. Esperado: FALHA.
- [ ] **Step 3:** Fazer a virada. Subir o `?v=` de todo arquivo alterado. Em `LEIA-ME.txt`, acrescentar "VERSÃO 7": o que mudou, as pastas novas `partes/` e `arte/`, os arquivos que podem ser apagados do servidor e o aviso de manter o próprio `config.js`.
- [ ] **Step 4:** Rodar todos os roteiros em `index.html` (`navegacao`, `bestiario`, `local`, `encontros`, `mapa`, `foto`, `virada`, `referencia`) em 1500 e 520 px. Esperado: tudo `ok` e a referência igual.
- [ ] **Step 5:** Rodar `perl tests/formato.pl index.html forja.css partes/*.js tests/*.js tests/*.pl`. Esperado: código 0.
- [ ] **Step 6:** Tirar capturas das 7 partes e do login em 1500 e 520 px, nos dois temas, e comparar com a maquete.
- [ ] **Step 7:** Commit `Versão 7: Forja em uma página só`. Informar o que não foi testado: Gemini com chave real, login real, Firefox e Safari.
