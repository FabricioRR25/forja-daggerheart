# Forja em uma página só, com visual próprio (design)

## Intenção

O usuário achou o visual atual genérico ("parecido com sites genéricos que você
geraria") e pediu algo próprio, com as cores de Daggerheart, sem perder nenhuma
função. A referência aprovada é a maquete em `maquete/`: este documento diz como
levá-la ao site real.

## Metas

- Uma página (`index.html`) com menu lateral e uma parte por vez: Local, Mapa,
  Bestiário, Criar inimigos, Montar luta, Encontros aleatórios e Guardados.
- Visual, textos e comportamento iguais aos da maquete, nos temas claro e
  escuro, no computador e no celular.
- Controles com papel único: escolha em lista, quantidade em − n +, dourado só
  para a ação principal.
- Imagem baixada igual à ficha da tela, sem lápis nem botões.
- "Entrar" é um botão próprio no topo, fora do menu de tema.
- Todas as funções de hoje continuam. O que já está salvo (no navegador e no
  Supabase) abre sem conversão.
- Links antigos continuam funcionando.

## Não metas

- Mudar contas de conversão, textos pedidos ao Gemini, sorteios ou o banco.
- Criar função nova além das listadas.
- Passo de compilação, biblioteca externa ou formatador instalado.

## Indentação (pedido do usuário)

Vale o `C:\Users\Fabri\.claude\CLAUDE.md`, criado a pedido dele:

- JS, HTML e CSS com 2 espaços; JS com até 80 colunas (padrão do Prettier).
- Shell com 2 espaços; Perl, que não está na tabela, com 4.
- Uma instrução por linha; um nível por bloco; fechamento alinhado com a linha
  que abriu; em listas quebradas, um item por linha e vírgula final.
- Sem tabs, sem espaço no fim da linha, com quebra de linha no fim do arquivo.
- Em CSS, uma declaração por linha.
- Arquivo novo já nasce nesse formato, inclusive o código trazido da maquete ou
  das páginas antigas, que hoje tem linhas de até 1.000 caracteres.
- Em arquivo que só recebe ajuste (`ui.js`, `conta.js`, `ficha.js`, `comum.js`,
  `portao.js`, `imagem.js`, `login.html`), muda só o trecho necessário. O resto
  não é reindentado.

## Abordagens

1. **Dividir em arquivos por parte (recomendada e adotada no plano).** Cada
   parte vira um arquivo em `partes/`, legível e indentado. Dá mais trabalho
   agora, e cada mudança futura mexe em um arquivo pequeno.
2. **Publicar a maquete como está.** Seria o mais rápido, mas o código é gerado
   por script, com linhas enormes: não atende ao pedido de indentação.
3. **Manter as 5 páginas e trocar só o CSS.** Evita a junção, mas perde o menu
   lateral e o local compartilhado entre as partes, que foram aprovados.

## Decisões

1. **Scripts comuns, não módulos ES.** Módulos não abrem direto do disco, e o
   site hoje abre. Cada parte fica dentro de uma função própria.
2. **Ids com prefixo por parte**, como na maquete: `amb-`, `bes-`, `enc-`,
   `ini-`, `map-`.
3. **Endereços:** `#local`, `#mapa`, `#bestiario`, `#criar`, `#luta`,
   `#encontros`, `#guardados`. Sem endereço ou com um desconhecido, abre Local.
   `#m=<nome em inglês>` abre o Bestiário com a carta desse monstro.
4. **Páginas antigas viram desvios:** `ambientes.html` → `#local`,
   `encontros.html` → `#encontros`, `inimigos.html` → `#criar`,
   `mapas.html` → `#mapa`.
5. **Login:** o portão e o `next` de `login.html` preservam o endereço com `#`,
   e continuam recusando destinos de fora do site.
6. **Luta começa vazia.** Os monstros de exemplo são só da maquete.
7. **Chave do Gemini é uma só:** Local e Criar inimigos mostram os mesmos
   campos. Mudar em um muda no outro, e um campo vazio não apaga a chave salva
   pelo outro.
8. **Foto da ficha:** se o navegador recusar, baixa o desenho simples de hoje e
   avisa. Aberto do disco, cai sempre nesse caso (a cópia `arte/dados/` da
   maquete, de 5,8 MB, não vai para o site).
9. **Gravuras:** 28 arquivos, 4,5 MB no total, baixados só quando aparecem. O
   rodapé credita Gustave Doré, domínio público, via Wikimedia Commons.
10. **Nomes trocados no texto:**

| Hoje | Novo |
|---|---|
| Adicionar ao encontro | Adicionar à luta |
| Salvar em Adversários | Salvar monstro |
| Salvar todos em Adversários | Salvar todos |
| … foi salvo em Adversários (seção Monstros salvos). | … foi salvo em Guardados. |
| página (de) Ambientes | parte Local |
| Forja versão 6 | Forja versão 7 |

11. **Falha corrigida junto:** cinco avisos ao mesmo tempo travam o site atual
    (`ui.js:24`). A correção é a da maquete.

## Testes

Não há Python nem Node nesta máquina, e `tests/redesign.py` testa o visual que
sai. Ele é trocado por testes que rodam só com o Git Bash e o Chrome:
`maquete/teste.js` (70 ações, já passando na maquete) é a base.

## Riscos

- Ao reescrever o código, mudar uma conta sem querer. Por isso os testes
  comparam resultados com os da maquete.
- Firefox e Safari não foram testados; a foto da ficha tem saída de reserva.
