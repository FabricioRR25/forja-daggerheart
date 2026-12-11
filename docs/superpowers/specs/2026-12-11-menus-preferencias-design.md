# Menus ocultos e menu Preferências (design curto)

## Intenção
O usuário achou que o redesign só mudou cores: o botão de tema nunca muda de texto e os botões continuam todos soltos.
Quer a organização que sites como o D&D Beyond usam: o essencial à vista e o resto em menus que se abrem.

## Pesquisa (resumo)
- D&D Beyond: tema escuro dentro de um menu suspenso "Preferences"; botão de menu no canto superior direito; botão flutuante de navegação no celular; usuários pedem itens expansíveis e seções bem separadas.
- web.dev e Chrome: botão de tema com estado no rótulo (aria-label) e três estados: seguir o sistema, claro, escuro.

## Metas
- O controle de tema mostra o estado atual em texto e ícone e permite Automático, Claro e Escuro.
- Ações secundárias dos cartões ficam em um menu "Mais"; a ação principal fica sempre à vista.
- Opções avançadas de formulários longos ficam recolhidas.
- Tudo funciona com teclado e leitor de tela.

## Não metas
- Nada de agrupar a navegação em dropdowns (são 5 páginas; seria peso sem ganho).
- Nenhuma mudança de lógica de geração, contas ou Gemini; novas configurações além do tema ficam de fora.
- Menu com um único item não existe: ação sozinha continua visível.

## Abordagem
Caminho 1 escolhido pelo usuário (menu Preferências no topo + menu "Mais" nos cartões). Alternativas descartadas: barra de ações fixa (não reduz poluição) e navegação agrupada (pesada para 5 páginas).

## Decisões
1. **Componente de menu único** em `ui.js`: `Menu.mais(container, botoes)` move os botões existentes para dentro de um menu (mantém ids e handlers, então a lógica não muda) e cria o gatilho "Mais". Atributos: `aria-haspopup="menu"`, `aria-expanded`, itens `role="menuitem"`. Teclado: Enter/Espaço/seta para baixo abrem; setas, Home e End percorrem; Escape fecha e devolve o foco; clicar fora ou escolher um item fecha; abrir um menu fecha o outro.
2. **Menu Preferências** no topo substitui os dois botões atuais (Tema e Entrar). Gatilho: ícone (sol ou lua conforme o tema em uso) + texto do estado ("Tema claro", "Tema escuro", "Tema automático"); no celular só o ícone, com `aria-label` completo. Dentro: grupo Tema (três itens `menuitemradio`, o ativo marcado) e grupo Conta (Entrar / Minha conta, que abre a janela de login atual). "Automático" volta a seguir o sistema.
3. **Onde cada menu "Mais" entra** (botão principal entre parênteses):
   - Adversários, carta: (Adicionar ao encontro) · Mais: Copiar carta, Baixar imagem. "Limpar" fica solto e discreto.
   - Ambientes, ficha: (Salvar / Salvar alterações) · Mais: Copiar texto, Baixar imagem.
   - Inimigos, cada carta: (Salvar em Adversários) · Mais: Baixar imagem, Remover (em vermelho, por ser destrutivo).
   - Encontros: (Rolar) · Gerar tabela nova solto · Mais: Copiar, Baixar imagem.
   - Mapas: (Salvar mapa) · Mais: Baixar imagem, Copiar semente. "Copiar legenda" fica solto (item único).
4. **Mapas**: no formulário ficam à vista Ambiente salvo, Tipo, Tamanho, Semente e "Gerar mapa novo"; Salas, Formato, Corredores, Becos, Portas secretas, Escadas e Colunas vão para um bloco recolhido "Mais opções" (`<details>`), com os mesmos ids.
5. **Celular (até 700 px)**: o menu abre como folha presa ao fundo, acima da barra inferior, com itens de 48 px e toque fora para fechar.
6. **Visual**: segue a gravura (fio duplo, cantos retos, sem sombra suave); o item ativo em bloco de tinta; "Remover" em sangue.
7. O `ui.js` precisa carregar antes dos scripts de cada página (hoje carrega por último), porque as fichas são montadas na abertura. Ficha reconstruída por JS chama `Menu.mais` a cada montagem.

## Riscos a vigiar
- Handlers dos botões movidos continuam funcionando; testes antigos que clicam direto em `#png`, `#copiar` etc. precisam abrir o menu antes.
- Menu fecha com Escape, clique fora e troca de página; não fica preso aberto sobre a barra inferior.
- Tema "Automático" não grava valor inválido; localStorage bloqueado não quebra o menu.

## Deixado ao construtor
Ícones (SVG simples), largura exata e posição do menu, texto de apoio, detalhes de animação (curta e dura, respeita movimento reduzido).
