# Redesign da Forja: bestiário xilogravado

## Intenção
O mestre prepara a mesa e deve sentir **perigo**: a natureza é implacável, e a natureza humana também.
Ao mesmo tempo deve sentir **controle**: a mão que desenha e decide é a dele.
O site hoje parece um template (cartões brancos arredondados, violeta e dourado, bolinhas numeradas). O objetivo é uma identidade própria, que ninguém confunda com o que uma IA entrega por padrão.

## Metas
- Visual único em todas as 6 páginas (login, Adversários, Ambientes, Encontros, Inimigos, Mapas), mais modais, avisos e o desenho dos mapas.
- Perigo comunicado pelo próprio traço: peso, aspereza e densidade de hachura.
- Controle comunicado por ordem rígida: grade modular, molduras regradas, marcas de registro nos cantos.
- Tema claro (impressão em tinta preta) e escuro (gravura em negativo, linhas claras sobre bloco preto), com o botão atual.
- Responsivo, foco visível por teclado, `prefers-reduced-motion` respeitado, contraste AA.

## Não metas
- Nenhuma mudança de lógica: geração, contas/Supabase, Gemini, salvamento, condições e portão de login ficam como estão.
- Sem framework, sem build, sem novos arquivos de dados.
- Sem trocar nomes de rotas ou ids que o JS usa.

## Antimetas (seria fracasso mesmo funcionando)
- Cair no visual "pergaminho creme + serifa + terracota".
- Cartões iguais com a mesma sombra cinza e o mesmo raio.
- Rótulos em caixa-alta espaçada acima de todo título, numeração decorativa, setas "→" em botões.
- Textura pesada que prejudique a leitura de fichas e tabelas.

## Abordagens consideradas
1. **Mesa do cartógrafo** (escura, hachura como medidor de ameaça). Forte, mas o escuro obrigatório arrisca contraste.
2. **Bestiário xilogravado** (escolhida pelo usuário). Impressão pesada de tinta. O risco de parecer "RPG medieval comum" é resolvido com paleta fria, gravura em negativo no escuro e hachura funcional.
3. **Sala de guerra** (ardósia, painel tático). Dá controle, mas perde a natureza implacável.

## Decisões de design

### Paleta (tokens, valores de partida)
- Papel (claro): `#dcdcd2`, osso frio acinzentado, não creme.
- Tinta (claro): `#15130f`.
- Bloco (escuro): `#0e0f0c`; linha (escuro): `#d7d9cc`.
- Sangue: `#9c1b1b` no claro e `#d2453b` no escuro. **Só** para risco real: dano alto, tier alto, condição perigosa, erros.
- Verdete `#3e5a45` (claro) e `#8fb39a` (escuro), usado de forma rara, para "salvo/ok" e natureza.
- O violeta e o dourado atuais saem.

### Tipografia (duas famílias bem distintas)
- Títulos e nomes: uma face de impressão antiga com tinta irregular (ex.: IM Fell DW Pica), grande, pesada e com entrelinha curta. O nome do adversário é o elemento mais forte da ficha.
- Dados, campos e botões: sans condensada sólida (ex.: Barlow Semi Condensed) para stats e tabelas legíveis.
- Texto corrido em serifa de leitura com entrelinha generosa, linhas abaixo de 70 caracteres.
- Sem rótulos em caixa-alta, sem destacar uma palavra só no título.

### Estrutura visual
- Cartões viram **molduras de tinta**: fio duplo, cantos retos, marca de registro nos cantos. Sem sombra suave. A única "sombra" é um deslocamento de impressão duro, e só em elementos ativos.
- Bordas importantes levemente irregulares (filtro SVG, aplicado só em poucos elementos por desempenho).
- **Hachura funcional:** a densidade de linhas indica tier/ameaça nas fichas e nos encontros, como nos mapas. Feita com `repeating-linear-gradient`/padrão SVG.
- Papel: grão sutil via SVG inline, discreto.
- Grade modular fixa, alinhamento à esquerda, títulos de página como cabeçalho de livro, com filete.
- Menu superior como lombada/índice; no celular, a barra inferior atual, redesenhada.

### Movimento
- Um momento marcante: ao gerar um adversário, ambiente ou mapa, o traço é "gravado" (moldura e hachura se desenham em ~600 ms).
- Respostas de ação (abrir modal, salvar, avisos nos cantos) com transição curta e dura, sem entradas decorativas.
- Nada se anima sozinho no carregamento além disso. `prefers-reduced-motion` desliga tudo.

### Textos
- Português simples, voz de manual: "Gerar adversário", "Retocar", "Salvo". Erros dizem o que houve e como corrigir, sem pedir desculpas.
- Verbos consistentes entre botão e aviso ("Salvar" → "Salvo").

### Mapas
- O canvas usa a mesma tinta e o mesmo papel dos temas (claro e negativo), para o mapa e o site parecerem do mesmo livro.

## Escopo técnico
- Reescrever `estilo.css` (tokens + componentes); ajustar marcação e estilos inline das 6 páginas; `ui.js` (avisos, barra inferior); `condicoes.js` e modal de `ficha.js` (classes); cores do canvas em `mapa.js`.
- Subir a versão dos arquivos (`?v=`) para evitar cache.
- Ordem: base (tokens, tipografia, moldura) → Adversários → Ambientes → Encontros → Inimigos → Mapas → login/modais/avisos.

## Verificação
- Playwright (os testes de regressão existentes) nas 6 páginas, claro/escuro, 1280 e 390 px, sem erros de console.
- axe-core sem violações; contraste AA conferido.
- Capturas de tela revisadas por mim antes de mostrar.

## Decisões deixadas ao construtor
- Famílias tipográficas exatas dentro do perfil descrito; valores finais de cor ajustados por contraste.
- Intensidade do grão e da irregularidade das bordas (calibrar por desempenho no celular).
- Detalhes de cada componente (tabelas, abas, chips).

## Fluxo de entrega
Alterações ficam em commits locais; o usuário testa e só então autoriza subir ao GitHub (regra do projeto).
