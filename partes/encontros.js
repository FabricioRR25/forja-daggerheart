// Encontros aleatórios: uma tabela de d4 a d20 para quando o grupo viaja.
// Cada linha é uma luta, sorteada entre os monstros do terreno e do tier, ou
// um evento de estrada. O terreno e o tier seguem o local ativo, um ambiente
// salvo ou nenhum (Mesa.lugar).
(() => {
  const PREFIXO = "enc-";
  const $ = (id) => document.getElementById(PREFIXO + id);
  const criar = Mesa.criar;
  const { AMB, ROLES, POINTS } = Forja;

  const TIERS = {
    1: "Nível 1",
    2: "Níveis 2 a 4",
    3: "Níveis 5 a 7",
    4: "Níveis 8 a 10",
  };
  const EVTS = {
    0: "Só inimigos",
    1: "Inimigos e eventos",
    2: "Só eventos",
  };
  const EVT_HINT = {
    0: "Todo encontro é uma luta.",
    1: "Cerca de 4 em cada 10 linhas são eventos de estrada, sem combate.",
    2:
      "Só coisas que o grupo encontra no caminho: pessoas, clima, achados, " +
      "presságios.",
  };
  const DICA_AMBIENTE =
    "Ao escolher, o terreno e o tier mudam para os do ambiente, e os " +
    "adversários e perigos dele entram na tabela.";

  // Quantas cópias do mesmo monstro cabem num encontro, por função.
  const LIMITE = {
    solo: 1,
    leader: 1,
    bruiser: 3,
    support: 3,
    social: 3,
    horde: 3,
    ranged: 4,
    skulk: 4,
    standard: 6,
    minion: 12,
  };

  /* ===== textos: onde acontece, o que acontece ===== */

  const LUGAR = {
    floresta: ["entre as árvores", "numa clareira", "à beira da trilha"],
    planicie: [
      "no meio do campo aberto",
      "perto de uma estrada de terra",
      "ao lado de um celeiro vazio",
    ],
    colina: [
      "no alto de uma colina",
      "num vale entre morros",
      "ao lado de um muro de pedras",
    ],
    montanha: [
      "numa trilha estreita",
      "perto de um desfiladeiro",
      "sob um paredão de pedra",
    ],
    pantano: [
      "sobre as tábuas podres",
      "entre a névoa e a lama",
      "perto de uma poça escura",
    ],
    deserto: [
      "entre as dunas",
      "junto a um poço quase seco",
      "sob o sol a pino",
    ],
    artico: [
      "no meio da nevasca",
      "sobre o gelo rachado",
      "perto de uma caverna de neve",
    ],
    costa: ["na praia", "perto das docas", "sobre as rochas molhadas"],
    agua: [
      "num barco à deriva",
      "perto de um recife",
      "sobre uma ponte baixa",
    ],
    subterraneo: [
      "num túnel úmido",
      "perto de uma caverna iluminada por cogumelos",
      "num cruzamento de galerias",
    ],
    cidade: [
      "numa viela",
      "na praça do mercado",
      "perto de um portão da cidade",
    ],
    ruinas: [
      "entre colunas quebradas",
      "num corredor desabado",
      "numa sala cheia de entulho",
    ],
    planos: [
      "num chão que não parece sólido",
      "sob um céu de cor errada",
      "perto de uma fenda no ar",
    ],
  };

  // Cada situação de combate tem a forma para vários inimigos e para um só.
  const SITUACOES = [
    [
      "Os inimigos emboscam o grupo {l}, saindo do esconderijo assim que " +
        "alguém baixa a guarda.",
      "O inimigo embosca o grupo {l}, saindo do esconderijo assim que " +
        "alguém baixa a guarda.",
    ],
    [
      "Os inimigos disputam um território {l}, e o grupo chega no meio da " +
        "briga.",
      "O inimigo defende um território {l}, e o grupo invade sem perceber.",
    ],
    [
      "O grupo encontra {l} rastros frescos e um silêncio estranho. Pouco " +
        "depois, os inimigos atacam.",
      "O grupo encontra {l} rastros frescos e um silêncio estranho. Pouco " +
        "depois, o inimigo ataca.",
    ],
    [
      "Os inimigos guardam algo valioso {l} e avançam contra quem se " +
        "aproxima.",
      "O inimigo guarda algo valioso {l} e avança contra quem se aproxima.",
    ],
    [
      "Os inimigos perseguem um viajante assustado {l}, que corre até o " +
        "grupo pedindo ajuda.",
      "O inimigo persegue um viajante assustado {l}, que corre até o " +
        "grupo pedindo ajuda.",
    ],
    [
      "Os inimigos saqueiam os restos de uma caravana {l}; ao notar o " +
        "grupo, atacam.",
      "O inimigo vasculha os restos de uma caravana {l}; ao notar o " +
        "grupo, ataca.",
    ],
    [
      "Ao anoitecer, os inimigos cercam o acampamento do grupo {l}.",
      "Ao anoitecer, o inimigo ronda o acampamento do grupo {l} e ataca " +
        "quando o fogo baixa.",
    ],
    [
      "O tempo fecha {l} e os inimigos surgem no meio dele, dificultando a " +
        "fuga.",
      "O tempo fecha {l} e o inimigo surge no meio dele, dificultando a " +
        "fuga.",
    ],
    [
      "Os inimigos observam o grupo {l} e só atacam quando alguém se " +
        "separa dos outros.",
      "O inimigo observa o grupo {l} e só ataca quando alguém se separa " +
        "dos outros.",
    ],
    [
      "Os inimigos bloqueiam o caminho {l} e exigem comida, ouro ou um " +
        "refém antes de deixar o grupo passar.",
      "O inimigo bloqueia o caminho {l} e exige comida, ouro ou um refém " +
        "antes de deixar o grupo passar.",
    ],
  ];

  // Eventos de estrada: [título, o que ocorre].
  const EVENTOS = [
    [
      "Viajante em apuros",
      "Um viajante pede ajuda {l}: perdeu a carga e tem medo de seguir " +
        "sozinho. Ele sabe algo útil, mas hesita em contar.",
    ],
    [
      "Mercador ambulante",
      "Um mercador oferece mercadorias estranhas {l}. Os preços são " +
        "baixos demais para serem honestos.",
    ],
    [
      "Patrulha desconfiada",
      "Uma patrulha para o grupo {l} e faz perguntas. Eles procuram " +
        "alguém parecido com um dos personagens.",
    ],
    [
      "Pedágio",
      "Alguém cobra passagem {l}, alegando ser dono do caminho. Não tem " +
        "papel, mas tem amigos por perto.",
    ],
    [
      "Caminho bloqueado",
      "Um desabamento fecha o caminho {l}. Contornar custa tempo; " +
        "atravessar pede uma rolagem de Agilidade ou Força.",
    ],
    [
      "Mudança de tempo",
      "O tempo vira {l}. Quem não buscar abrigo marca 1 Estresse.",
    ],
    [
      "Acampamento abandonado",
      "O grupo encontra {l} restos de um acampamento largado às pressas. " +
        "Há pistas do que aconteceu, e algo ainda está quente.",
    ],
    [
      "Rastros estranhos",
      "Rastros que não combinam com nenhuma criatura conhecida cruzam o " +
        "caminho {l}. Quem segue encontra algo; quem ignora é seguido.",
    ],
    [
      "Peregrinos",
      "Peregrinos dividem o fogo com o grupo {l} e contam uma história " +
        "que parece falar de um dos personagens.",
    ],
    [
      "Criatura ferida",
      "Uma criatura ferida {l} não ataca. Se for ajudada, lembrará do " +
        "favor.",
    ],
    [
      "Presságio",
      "Um sinal estranho aparece {l}: aves em silêncio, sombras na " +
        "direção errada. Todos ficam inquietos e o mestre ganha 1 Medo.",
    ],
    [
      "Esconderijo",
      "Algo brilha {l}: um pequeno esconderijo com provisões. Levar tudo " +
        "atrai atenção de quem o fez.",
    ],
    [
      "Disputa por um achado",
      "Duas pessoas discutem {l} sobre quem é dono de um achado. Ambas " +
        "pedem que o grupo decida.",
    ],
    [
      "Mensageiro exausto",
      "Um mensageiro desaba {l} com uma carta que não é para o grupo, " +
        "mas leva o nome de alguém conhecido.",
    ],
    [
      "Vozes conhecidas",
      "Vozes de alguém que o grupo conhece ecoam {l}. Não há ninguém ali.",
    ],
    [
      "Fonte de descanso",
      "Uma fonte {l} promete descanso. Quem bebe limpa 1 Estresse, mas " +
        "sonha com algo perturbador.",
    ],
    [
      "Desafio de duelista",
      "Um duelista itinerante desafia o grupo {l}. Ele só quer honra, " +
        "mas o orgulho dele não perdoa recusa.",
    ],
    [
      "Armadilha antiga",
      "Uma armadilha esquecida {l} ainda funciona. Quem a notar a tempo " +
        "pode usá-la contra alguém.",
    ],
    [
      "Criança perdida",
      "Uma criança sozinha {l} diz que se perdeu da família. Ela sabe " +
        "mais do que deveria.",
    ],
    [
      "Caravana atolada",
      "Uma caravana está atolada {l}. Ajudar rende gratidão e atrasa o " +
        "grupo; ignorar rende só poeira.",
    ],
    [
      "Fumaça ao longe",
      "Uma coluna de fumaça sobe ao longe. Pode ser um vilarejo em " +
        "chamas, um sinal ou uma isca.",
    ],
    [
      "Bardo viajante",
      "Um bardo itinerante toca {l} e troca histórias por comida. Uma " +
        "das canções é sobre o destino do grupo.",
    ],
    [
      "Marco antigo",
      "Um monumento coberto de símbolos surge {l}. Quem decifra um deles " +
        "aprende algo sobre a região.",
    ],
    [
      "Curandeiro itinerante",
      "Um curandeiro oferece ajuda {l}, mas pede um favor em troca, para " +
        "depois.",
    ],
  ];

  // Eventos que só fazem sentido em um terreno.
  const EVENTOS_DO_TERRENO = {
    floresta: [
      [
        "Árvore marcada",
        "Uma árvore {l} traz o símbolo de um bando de caçadores; seguir a " +
          "marca leva a um acampamento, ou a uma armadilha.",
      ],
    ],
    planicie: [
      [
        "Poeira na estrada",
        "Uma nuvem de poeira se aproxima {l}: cavaleiros, rebanho ou algo " +
          "pior. Dá tempo de se esconder, mas não de decidir.",
      ],
    ],
    colina: [
      [
        "Pastor e o lobo",
        "Um pastor {l} jura que algo leva as ovelhas à noite e pede ajuda " +
          "para vigiar.",
      ],
    ],
    montanha: [
      [
        "Avalanche à vista",
        "A neve solta {l} avisa que a trilha vai ceder. Quem correr " +
          "passa; quem hesitar paga com dano ou tempo.",
      ],
    ],
    pantano: [
      [
        "Luzes no pântano",
        "Luzes pálidas dançam {l}. Quem as segue encontra algo perdido, " +
          "mas volta mudado.",
      ],
    ],
    deserto: [
      [
        "Miragem",
        "Uma cidade inteira aparece ao longe {l}. O grupo gasta água para " +
          "chegar e descobre se é real.",
      ],
    ],
    artico: [
      [
        "Frio cortante",
        "O vento gela {l}. Sem abrigo ou fogo, o grupo marca 1 Estresse; " +
          "com um bom plano, ganha uma vantagem.",
      ],
    ],
    costa: [
      [
        "Naufrágio recente",
        "Destroços e barris chegam à margem {l}. Alguém ainda respira, e " +
          "alguém já veio recolher o que sobrou.",
      ],
    ],
    agua: [
      [
        "Correnteza traiçoeira",
        "A água muda de ritmo {l}, e a embarcação gira. Uma rolagem de " +
          "Instinto evita perder a carga.",
      ],
    ],
    subterraneo: [
      [
        "Ar viciado",
        "O ar fica pesado {l}. As tochas tremem e algo ao longe responde " +
          "ao som do grupo.",
      ],
    ],
    cidade: [
      [
        "Procissão ou revolta",
        "Uma multidão toma a rua {l}. Cantam ou gritam, e o grupo " +
          "precisa decidir de que lado está.",
      ],
    ],
    ruinas: [
      [
        "Eco antigo",
        "Algo {l} ainda guarda a memória de quem viveu ali: uma cena se " +
          "repete, e o grupo pode interferir nela.",
      ],
    ],
    planos: [
      [
        "Gravidade errada",
        "O chão {l} deixa de obedecer. O grupo precisa achar um ponto " +
          "firme antes que o lugar mude de novo.",
      ],
    ],
  };

  /* ===== sorteio ===== */

  const sortear = (n) => Math.floor(Math.random() * n);
  const escolher = (lista) => lista[sortear(lista.length)];

  function embaralhar(lista) {
    const copia = lista.slice();
    for (let i = copia.length - 1; i > 0; i--) {
      const j = sortear(i + 1);
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const ondeNo = (t) => escolher(LUGAR[t] || ["pelo caminho"]);

  /* ===== opções do formulário ===== */

  function criarOpcoes(caixa, nome, itens, padrao) {
    for (const [valor, rotulo] of itens) {
      const etiqueta = criar("label");
      const opcao = document.createElement("input");
      opcao.type = "radio";
      opcao.name = PREFIXO + nome;
      opcao.value = valor;
      opcao.id = PREFIXO + nome + valor;
      opcao.checked = String(valor) === String(padrao);
      etiqueta.append(opcao, criar("span", rotulo));
      $(caixa).append(etiqueta);
    }
  }

  function montarOpcoes() {
    const tiers = [1, 2, 3, 4].map((k) => [k, "Tier " + k]);
    const dados = [4, 6, 8, 10, 12, 20].map((k) => [k, "d" + k]);
    criarOpcoes("terrenos", "terreno", Object.entries(AMB), "floresta");
    criarOpcoes("tiers", "tier", tiers, 1);
    criarOpcoes("evts", "evt", Object.entries(EVTS), 1);
    criarOpcoes("kinds", "kinds", [[1, "Um"], [2, "Até 2"], [3, "Até 3"]], 2);
    criarOpcoes("dice", "dice", dados, 8);
  }

  function valorDe(nome) {
    const marcada = document.querySelector(
      `input[name=${PREFIXO}${nome}]:checked`,
    );
    return marcada.value;
  }

  /* Marca uma opção por código e avisa a lista que a mostra. */
  function marcar(nome, valor) {
    const opcao = document.querySelector(
      `input[name=${PREFIXO}${nome}][value="${valor}"]`,
    );
    if (opcao) {
      opcao.checked = true;
      opcao.dispatchEvent(new Event("sinc", { bubbles: true }));
    }
  }

  const numero = (id, minimo, maximo) => {
    const lido = parseInt($(id).value) || minimo;
    return Math.min(maximo, Math.max(minimo, lido));
  };

  function configuracao() {
    let de = numero("nmin", 1, 12);
    let ate = numero("nmax", 1, 12);
    if (ate < de) {
      [de, ate] = [ate, de];
    }
    return {
      terreno: valorDe("terreno"),
      tier: +valorDe("tier"),
      evt: +valorDe("evt"),
      min: de,
      max: ate,
      kinds: +valorDe("kinds"),
      faces: +valorDe("dice"),
      pcs: numero("pcs", 1, 8),
    };
  }

  /* ===== estado ===== */

  let monstros = [];
  let linhas = [];
  let sorteada = -1;
  let textoCopiavel = "";
  let pool = [];
  let cancelar = null;
  let ambienteDaTabela = null;
  let cenaDaTabela = "";

  // O ambiente da tabela na tela, com o que já foi retocado nele. Se ele
  // deixou de ser o escolhido (foi excluído), vale até a próxima tabela.
  function ambiente() {
    if (lugar.cena() === cenaDaTabela) {
      ambienteDaTabela = lugar.env();
    }
    return ambienteDaTabela;
  }

  // Os monstros do ambiente, de preferência os do tier pedido.
  function monstrosDoAmbiente(tier) {
    const amb = ambiente();
    if (!amb) {
      return [];
    }
    const todos = (amb.adversarios || [])
      .map((chave) => Forja.byEn(monstros, chave))
      .filter(Boolean);
    const doTier = todos.filter((m) => m.tier === tier);
    return doTier.length ? doTier : todos;
  }

  function corretorDoAmbiente(tier) {
    const amb = ambiente();
    const valido = amb && Forja.INT[amb.int];
    return Forja.fixer({ tier, int: valido ? amb.int : "Padrão" });
  }

  /* ===== geração ===== */

  // Cada monstro entra uma vez; o resto das vagas vai para cópias, até o
  // limite da função, e depois para outros monstros.
  function gerarLuta(lista, total, maxTipos) {
    const tipos = Math.min(1 + sortear(maxTipos), total, lista.length);
    const escolhidos = embaralhar(lista).slice(0, tipos);
    const grupo = new Map(escolhidos.map((m) => [m, 1]));
    let resto = total - tipos;
    let guarda = 0;
    while (resto > 0 && guarda++ < 300) {
      const abertos = [...grupo.keys()].filter((m) => {
        return grupo.get(m) < (LIMITE[m.r] || 4);
      });
      if (abertos.length) {
        const m = escolher(abertos);
        grupo.set(m, grupo.get(m) + 1);
      } else {
        const outro = embaralhar(lista).find((m) => !grupo.has(m));
        if (!outro) {
          break;
        }
        grupo.set(outro, 1);
      }
      resto--;
    }
    const pesoDe = (x) => POINTS[x.m.r] || 2;
    return [...grupo]
      .map(([m, n]) => ({ m, n }))
      .sort((a, b) => pesoDe(b) - pesoDe(a));
  }

  function descreverLuta(grupo, s) {
    const total = grupo.reduce((soma, x) => soma + x.n, 0);
    const situacao = escolher(SITUACOES)[total > 1 ? 0 : 1];
    const texto = situacao.replace("{l}", ondeNo(s.terreno));
    const amb = ambiente();
    const impulsos = amb && amb.impulsos;
    if (impulsos && impulsos.length && Math.random() < 0.5) {
      return (
        `${texto} O ambiente “${amb.nome}” empurra a cena para: ` +
        `${escolher(impulsos)}.`
      );
    }
    return texto;
  }

  function gerarEvento(s) {
    const onde = ondeNo(s.terreno);
    const amb = ambiente();
    const habilidades =
      amb && Array.isArray(amb.habilidades)
        ? amb.habilidades.filter((h) => h && h.nome && h.texto)
        : [];
    if (habilidades.length && Math.random() < 0.45) {
      const h = escolher(habilidades);
      const corrigir = corretorDoAmbiente(s.tier);
      return {
        kind: "event",
        t: `Perigo do ambiente: ${h.nome}`,
        d: `Em “${amb.nome}”, ${onde}, algo se manifesta. ${corrigir(h.texto)}`,
      };
    }
    const proprios = EVENTOS_DO_TERRENO[s.terreno] || [];
    const [titulo, texto] = escolher([...EVENTOS, ...proprios]);
    const d = maiuscula(texto.replace("{l}", onde));
    return { kind: "event", t: titulo, d };
  }

  function assinatura(linha) {
    if (linha.kind === "event") {
      return "ev:" + linha.t + linha.d.slice(0, 30);
    }
    return linha.mons
      .map((x) => x.m.en + x.n)
      .sort()
      .join("|");
  }

  function gerarLinha(s, querEvento) {
    if (querEvento || !pool.length) {
      return gerarEvento(s);
    }
    const proprios = monstrosDoAmbiente(s.tier);
    const usaProprios = proprios.length && Math.random() < 0.65;
    const total = s.min + sortear(s.max - s.min + 1);
    const mons = gerarLuta(usaProprios ? proprios : pool, total, s.kinds);
    return { kind: "fight", mons, d: descreverLuta(mons, s) };
  }

  // Tenta até 25 vezes uma linha diferente das outras da tabela.
  // Evento ou luta é sorteado uma vez; as tentativas só trocam o conteúdo.
  function novaLinha(s, pular) {
    const usadas = new Set(
      linhas.filter((_, i) => i !== pular).map(assinatura),
    );
    const querEvento =
      s.evt === 2 || (s.evt === 1 && Math.random() < 0.4);
    let linha;
    for (let tentativa = 0; tentativa < 25; tentativa++) {
      linha = gerarLinha(s, querEvento);
      if (!usadas.has(assinatura(linha))) {
        break;
      }
    }
    return linha;
  }

  function gerar() {
    acompanharLugar();
    const s = configuracao();
    pool = Forja.pool(monstros, s.terreno, s.tier).list;
    linhas = [];
    sorteada = -1;
    $("rolled").hidden = true;
    for (let i = 0; i < s.faces; i++) {
      linhas.push(novaLinha(s, i));
    }
    desenhar();
  }

  /* ===== pontos de batalha ===== */

  function pontos(linha, pcs) {
    if (linha.kind === "event") {
      return 0;
    }
    return linha.mons.reduce((soma, x) => {
      if (x.m.r === "minion") {
        return soma + Math.ceil(x.n / pcs);
      }
      return soma + (POINTS[x.m.r] || 2) * x.n;
    }, 0);
  }

  const orcamento = (pcs) => 3 * pcs + 2;

  function rotulo(linha) {
    if (linha.kind === "event") {
      return linha.t;
    }
    return linha.mons.map((x) => `${x.n}× ${x.m.n}`).join(", ");
  }

  /* ===== desenho ===== */

  function notaDoPool(s, ampliado) {
    if (s.evt === 2) {
      return "Só eventos: nenhuma luta nesta tabela.";
    }
    if (!pool.length) {
      return (
        "Não há monstros para este terreno e tier. Troque o tier ou use " +
        "só eventos."
      );
    }
    const faixa =
      ampliado === true
        ? ` (poucos no Tier ${s.tier}, então incluí os tiers vizinhos)`
        : ` no Tier ${s.tier}`;
    const proprios = monstrosDoAmbiente(s.tier).length
      ? ", e os adversários do ambiente aparecem com mais frequência"
      : "";
    return (
      `${pool.length} monstros disponíveis neste terreno${faixa}` +
      `${proprios}. Orçamento de referência para ${s.pcs} personagens: ` +
      `${orcamento(s.pcs)} pontos.`
    );
  }

  function linkDoMonstro(x) {
    const link = criar("a");
    link.href = "#";
    link.onclick = (e) => {
      e.preventDefault();
      Ficha.abrir(x.m);
    };
    link.dataset.f = x.m.r;
    link.title =
      `Ver a ficha · ${ROLES[x.m.r] || ""} · ${Forja.kind(x.m)} · ` +
      `T${x.m.tier}`;
    link.append(criar("b", `${x.n}× `), x.m.n);
    return link;
  }

  function itensDaLinha(linha) {
    const itens = criar("div", null, "items");
    if (linha.kind === "event") {
      itens.append(criar("b", `Evento · ${linha.t}`));
    } else {
      itens.append(...linha.mons.map(linkDoMonstro));
    }
    return itens;
  }

  function botaoOutro(i) {
    const outro = criar("button", "Outro", "x");
    outro.type = "button";
    outro.setAttribute(
      "aria-label",
      `Sortear outro encontro para a linha ${i + 1}`,
    );
    outro.onclick = () => {
      linhas[i] = novaLinha(configuracao(), i);
      desenhar();
    };
    return outro;
  }

  function desenharLinha(linha, i, s) {
    const tr = criar("tr", null, i === sorteada ? "hit" : "");
    const p = pontos(linha, s.pcs);
    const cena = Cond.enfeitar(criar("p", linha.d, "note"));
    cena.style.margin = "4px 0 0";
    const meio = criar("td");
    meio.append(itensDaLinha(linha), cena);
    const estouro = p > orcamento(s.pcs) ? " over" : "";
    const custo = linha.kind === "event" ? "sem combate" : `${p} pts`;
    const fim = criar("td");
    fim.append(criar("div", custo, "pts" + estouro), botaoOutro(i));
    tr.append(criar("td", String(i + 1)), meio, fim);
    return tr;
  }

  function textoParaCopiar(s) {
    const amb = ambiente();
    const local = amb ? amb.nome + ", " : "";
    const titulo =
      `Encontros aleatórios: ${local}${AMB[s.terreno]}, Tier ${s.tier}, ` +
      `d${s.faces}`;
    const corpo = linhas.map((linha, i) => {
      const custo =
        linha.kind === "event" ? "" : ` (${pontos(linha, s.pcs)} pts)`;
      return `${i + 1}. ${rotulo(linha)}${custo}\n   ${linha.d}`;
    });
    return titulo + "\n" + corpo.join("\n");
  }

  function desenhar() {
    const s = configuracao();
    const tabela = $("table");
    tabela.textContent = "";
    const amb = ambiente();
    const local = amb ? amb.nome + " · " : "";
    $("title").textContent =
      `${local}${AMB[s.terreno]} · Tier ${s.tier} · d${s.faces}`;
    $("roll").textContent = `Rolar d${s.faces}`;
    const ampliado = Forja.pool(monstros, s.terreno, s.tier).widened;
    $("poolNote").textContent = notaDoPool(s, ampliado);
    const cabeca = criar("tr");
    for (const titulo of [`d${s.faces}`, "Encontro", "Pontos"]) {
      cabeca.append(criar("th", titulo));
    }
    tabela.append(cabeca);
    linhas.forEach((linha, i) => {
      tabela.append(desenharLinha(linha, i, s));
    });
    textoCopiavel = textoParaCopiar(s);
  }

  /* ===== narrar com o Gemini ===== */

  function pedidoDeNarracao(linha, s) {
    const quem =
      linha.kind === "event"
        ? `Evento sem combate: ${linha.t}.`
        : `Adversários: ${rotulo(linha)}.`;
    const amb = ambiente();
    const local = amb ? `\nAmbiente: ${amb.nome}. ${amb.descricao || ""}` : "";
    return `Você é mestre de Daggerheart. Escreva, em português do Brasil, de 3 a 5 frases, a cena de um encontro aleatório durante a viagem do grupo.
Terreno: ${AMB[s.terreno]}. Tier ${s.tier}.${local}
${quem}
Rascunho do que ocorre: ${linha.d}
Descreva o que os personagens veem, ouvem e sentem, e termine com uma escolha ou gancho para os jogadores. Não invente regras nem números. Responda só com o texto da cena.`;
  }

  function mensagemDeFalha(erro) {
    if (erro.message === "sem chave") {
      return "Salve a chave em Local.";
    }
    if (erro instanceof TypeError) {
      return "Sem conexão com o Gemini.";
    }
    return erro.message;
  }

  function temChaveSalva() {
    try {
      return !!localStorage.getItem("gkey");
    } catch {
      return false;
    }
  }

  async function narrar(linha, s, caixa, botao, nota) {
    botao.disabled = true;
    nota.textContent = "Escrevendo a cena…";
    Toast.de(nota.textContent, "narrar");
    cancelar = new AbortController();
    try {
      linha.d = await Forja.ask(pedidoDeNarracao(linha, s), cancelar.signal);
      nota.textContent = "Cena reescrita pelo Gemini.";
      Toast.de(nota.textContent, "narrar");
      const cena = caixa.querySelector(".scene");
      cena.textContent = linha.d;
      Cond.enfeitar(cena);
      desenhar();
    } catch (erro) {
      nota.textContent = mensagemDeFalha(erro);
      Toast.de(nota.textContent, "narrar");
    }
    botao.disabled = false;
  }

  function botaoDeNarrar(linha, s, caixa) {
    const nota = criar("p", "", "note");
    if (!temChaveSalva()) {
      nota.textContent =
        "Para reescrever a cena com o Gemini, salve sua chave em Local " +
        "(marque “Lembrar a chave neste navegador”).";
      caixa.append(nota);
      return;
    }
    const botao = criar("button", "Narrar com o Gemini");
    botao.type = "button";
    botao.onclick = () => narrar(linha, s, caixa, botao, nota);
    caixa.append(botao, nota);
  }

  /* ===== rolar, copiar, baixar ===== */

  function mostrarSorteada(linha, s) {
    const caixa = $("rolled");
    caixa.hidden = false;
    caixa.textContent = "";
    const custo =
      linha.kind === "event"
        ? "Evento sem combate"
        : `${pontos(linha, s.pcs)} pontos de batalha ` +
          `(referência: ${orcamento(s.pcs)})`;
    caixa.append(
      criar("div", `Rolou ${sorteada + 1} no d${s.faces}`, "sub"),
      criar("div", rotulo(linha), "big"),
      Cond.enfeitar(criar("p", linha.d, "scene")),
      criar("div", custo, "pts"),
    );
    botaoDeNarrar(linha, s, caixa);
  }

  function rolar() {
    if (!linhas.length) {
      return;
    }
    const s = configuracao();
    sorteada = sortear(linhas.length);
    desenhar();
    mostrarSorteada(linhas[sorteada], s);
    const marcada = $("table").querySelector("tr.hit");
    if (marcada && innerWidth <= 1180) {
      marcada.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(textoCopiavel);
      $("copy").textContent = "Copiado";
      Toast.sucesso("Tabela copiada.", "copy");
      setTimeout(() => {
        $("copy").textContent = "Copiar";
      }, 1500);
    } catch {
      const caixa = criar("textarea");
      caixa.value = textoCopiavel;
      $("table").after(caixa);
      caixa.select();
    }
  }

  function baixar() {
    const s = configuracao();
    const amb = ambiente();
    const nome = "Encontros " + (amb ? amb.nome : AMB[s.terreno]);
    const blocos = linhas.flatMap((linha, i) => {
      const custo =
        linha.kind === "event" ? "" : `  (${pontos(linha, s.pcs)} pts)`;
      return [
        { titulo: `${i + 1}`, texto: rotulo(linha) + custo },
        { texto: linha.d, italico: 1, cor: "cinza" },
      ];
    });
    baixarPNG($("table").closest(".peca"), {
      min: 700,
      max: 960,
      nome,
      selo: `Tier ${s.tier} · d${s.faces}`,
      blocos,
    });
  }

  /* ===== ambientes salvos e local ativo ===== */

  const lugar = Mesa.lugar(PREFIXO, {
    dica: DICA_AMBIENTE,
    nenhum: "Nenhum: usar só o terreno e o tier",
    aoMudar: aoMudarLugar,
  });

  // Passa a usar o ambiente escolhido agora. Só um ambiente novo, ou com
  // outro terreno ou tier, mexe nas opções; devolve se foi o caso.
  function acompanharLugar() {
    const cena = lugar.cena();
    if (cena === cenaDaTabela) {
      return false;
    }
    cenaDaTabela = cena;
    const amb = ambiente();
    if (amb) {
      if (amb.terreno && AMB[amb.terreno]) {
        marcar("terreno", amb.terreno);
      }
      marcar("tier", Math.min(4, Math.max(1, +amb.tier || 1)));
    }
    $("tierHint").textContent = TIERS[valorDe("tier")];
    return true;
  }

  function aoMudarLugar() {
    const outro = acompanharLugar();
    if (!monstros.length) {
      return;
    }
    if (outro) {
      gerar();
    } else {
      desenhar();
    }
  }

  /* ===== início ===== */

  function atualizarDicas() {
    $("tierHint").textContent = TIERS[valorDe("tier")];
    $("evtHint").textContent = EVT_HINT[valorDe("evt")];
  }

  // O que a pessoa acabou de marcar vale mais que o terreno e o tier de um
  // ambiente que ainda não tinha chegado à tabela.
  function aoMudarOpcao({ target: opcao }) {
    if (acompanharLugar()) {
      opcao.checked = true;
      opcao.dispatchEvent(new Event("sinc", { bubbles: true }));
    }
    atualizarDicas();
    if (monstros.length) {
      gerar();
    }
  }

  function ligar() {
    for (const id of ["terrenos", "tiers", "kinds", "dice", "evts"]) {
      $(id).addEventListener("change", aoMudarOpcao);
    }
    for (const id of ["nmin", "nmax"]) {
      $(id).addEventListener("change", () => {
        if (monstros.length) {
          gerar();
        }
      });
    }
    $("pcs").addEventListener("change", () => {
      if (monstros.length) {
        desenhar();
      }
    });
    $("roll").onclick = rolar;
    $("again").onclick = gerar;
    $("copy").onclick = copiar;
    $("png").onclick = baixar;
  }

  function carregarBestiario() {
    $("title").textContent = "Carregando o bestiário…";
    Forja.load()
      .then((lista) => {
        monstros = lista;
        gerar();
      })
      .catch(() => {
        $("title").textContent =
          "Não consegui carregar o bestiário (srd.js). Confira se srd.js e " +
          "dh.js estão na mesma pasta do site.";
        Toast.erro(
          "Não consegui carregar o bestiário. Confira se srd.js e dh.js " +
            "estão na pasta do site.",
          "bestiario",
        );
      });
  }

  montarOpcoes();
  atualizarDicas();
  ligar();
  Menu.mais($("roll").parentElement, [$("copy"), $("png")]);
  carregarBestiario();
})();
