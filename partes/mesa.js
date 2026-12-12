// Mesa: liga as partes da página. Guarda o local ativo (encontros, mapa e
// criação de inimigos o usam), veste as cartas com cor e gravura e cuida do
// menu lateral, que mostra uma parte por vez.

// Várias partes leem a mesma lista salva: quem salva ou exclui avisa as
// outras. Precisa rodar antes de qualquer parte chamar Conta.store.
function compartilharListas() {
  const original = Conta.store;
  const porTabela = {};
  Conta.store = (tabela, campo, desenhar) => {
    const irmas = (porTabela[tabela] ||= []);
    let lista = null;
    const avisar = () => {
      const outras = irmas.filter((outra) => outra !== lista);
      return Promise.all(outras.map((outra) => outra.refresh()));
    };
    const comAviso = (item) => ({
      ...item,
      remove: async () => {
        await item.remove();
        await avisar();
      },
    });
    lista = original(tabela, campo, (itens, estado) => {
      desenhar(itens.map(comAviso), estado);
    });
    irmas.push(lista);
    return {
      ...lista,
      add: async (dados) => {
        const at = await lista.add(dados);
        await avisar();
        return at;
      },
    };
  };
}
compartilharListas();

const Mesa = (() => {
  const porId = (id) => document.getElementById(id);

  /* Cria um elemento com texto e classe, se houver. */
  function criar(tag, texto, classe) {
    const el = document.createElement(tag);
    if (texto != null) {
      el.textContent = texto;
    }
    if (classe) {
      el.className = classe;
    }
    return el;
  }

  /* ===== gravuras e emblemas das cartas ===== */

  const EMBLEMAS = {
    bruiser: '<path d="M12 8h40l6 6v12l-6 6H12l-6-6V14zM28 34h8v26h-8z"/>',
    skulk:
      '<path d="M40 6a27 27 0 1 0 16 42A22 22 0 0 1 40 6z"/>' +
      '<path d="M46 14l6 20-6 6-6-6z"/>',
    standard:
      '<path d="M10 8l22 6 22-6v24c0 14-10 22-22 27C20 54 10 46 10 32zM29 ' +
      '22v10h-9v6h9v12h6V38h9v-6h-9V22z" fill-rule="evenodd"/>',
    ranged:
      '<path d="M26 5c30 8 30 46 0 54" fill="none" stroke="currentColor" ' +
      'stroke-width="6"/><path d="M26 5L14 32l12 27" fill="none" ' +
      'stroke="currentColor" stroke-width="2"/><path d="M4 30h48v4H4zM50 ' +
      '24l12 8-12 8z"/>',
    solo:
      '<path d="M6 6c2 14 8 18 16 20h20c8-2 14-6 16-20 6 18 0 28-10 34l-4 ' +
      '12-8 6-4-6-4 6-8-6-4-12C6 34 0 24 6 6zM20 34l9 5-8 4zM44 34l-9 5 8 ' +
      '4z" fill-rule="evenodd"/>',
    leader: '<path d="M6 18l13 12L32 8l13 22 13-12-6 28H12zM12 50h40v7H12z"/>',
    support:
      '<path d="M32 56C8 40 6 28 8 20c3-11 18-13 24-1 6-12 21-10 24 1 2 8 ' +
      '0 20-24 36zM29 24v7h-7v6h7v7h6v-7h7v-6h-7v-7z" ' +
      'fill-rule="evenodd"/>',
    horde:
      '<path d="M14 6l8 16H6zM32 6l8 16H24zM50 6l8 16H42zM23 25l8 16H15zM41 ' +
      '25l8 16H33zM14 44l8 16H6zM32 44l8 16H24zM50 44l8 16H42z"/>',
    minion:
      '<path d="M32 4l7 30-7 8-7-8zM18 42h28v6H18zM29 48h6v12h-6z"/>',
    social:
      '<path d="M6 8h34v26H22L12 44V34H6zM46 20h12v26h-6v10L42 46H28v-8h18z"/>',
  };

  // Adversários do Daggerheart e os criados na hora não trazem tipo de
  // criatura: o nome dá a pista e, sem ela, a função decide.
  const PISTAS = [
    [/zumbi|esquelet|espect|fantasm|vampir|morto|necro/, "undead"],
    [/lodo|gosma|limo|cubo/, "ooze"],
    [/dragao|draco|serpe/, "dragon"],
    [/lobo|urso|rato|aguia|escorp|cobra|aranha/, "beast"],
    [/fera|tubarao|javali|besta/, "beast"],
    [/arvore|driade|planta|muda|raiz|espinh|fungo/, "plant"],
    [/demon|diab|infern/, "fiend"],
    [/elemental|faisca|tempest|chama/, "elemental"],
    [/golem|constru|autom|armadura/, "construct"],
    [/gigante|ogro|troll/, "giant"],
    [/fada|sereia|silfo|ninfa/, "fey"],
    [/anjo|seraf|celest/, "celestial"],
    [/enxame/, "swarm"],
  ];

  const POR_FUNCAO = {
    bruiser: "giant",
    horde: "swarm",
    solo: "dragon",
    standard: "monstrosity",
    support: "celestial",
  };

  /* Altura da parte que importa em cada gravura, para o corte largo. */
  const FOCO = {
    aberration: 70,
    beast: 6,
    celestial: 60,
    construct: 50,
    dragon: 85,
    elemental: 25,
    fey: 50,
    fiend: 35,
    giant: 12,
    humanoid: 62,
    monstrosity: 0,
    ooze: 70,
    plant: 45,
    swarm: 60,
    undead: 45,
  };

  const monstros = [...(window.SRD || []), ...(window.DH || [])];
  const porNome = new Map(monstros.map((m) => [m.n, m]));

  function tipoDaCriatura(nome, funcao) {
    const conhecido = porNome.get(nome);
    if (conhecido && conhecido.k) {
      return conhecido.k;
    }
    const simples = Forja.plain(nome);
    const pista = PISTAS.find(([regex]) => regex.test(simples));
    return pista ? pista[1] : POR_FUNCAO[funcao] || "humanoid";
  }

  function emblema(funcao) {
    const selo = document.createElement("span");
    selo.className = "emblema";
    selo.setAttribute("aria-hidden", "true");
    const desenho = EMBLEMAS[funcao] || EMBLEMAS.standard;
    const aberto = `<svg viewBox="0 0 64 64" fill="currentColor">`;
    selo.innerHTML = `${aberto}${desenho}</svg>`;
    return selo;
  }

  const urlDaArte = (tipo) => `url("arte/${tipo}.webp")`;

  /* Põe no alto da carta `el` a gravura, o emblema e o selo do tier. */
  function vestir(el, nome, funcao, tier) {
    el.dataset.f = funcao;
    const tipo = tipoDaCriatura(nome, funcao);
    const gravura = document.createElement("div");
    gravura.className = "gravura";
    gravura.setAttribute("aria-hidden", "true");
    gravura.style.setProperty("--img", urlDaArte(tipo));
    gravura.style.setProperty("--foco", (FOCO[tipo] ?? 50) + "%");
    const selo = document.createElement("span");
    selo.className = "selo-tier";
    selo.textContent = tier;
    gravura.append(emblema(funcao), selo);
    el.prepend(gravura);
  }

  /* Miniatura da gravura; sem `tipo`, deduz do nome e da função. */
  function mini(tipo, funcao, nome) {
    const miniatura = document.createElement("span");
    miniatura.className = "miniatura";
    miniatura.setAttribute("aria-hidden", "true");
    miniatura.dataset.f = funcao;
    const arte = tipo || tipoDaCriatura(nome, funcao);
    miniatura.style.setProperty("--img", urlDaArte(arte));
    return miniatura;
  }

  /* ===== local ativo ===== */

  const ouvintes = [];
  let ultimoLocal = "";
  // Muda quando o local passa a ser outro, não quando o mesmo é retocado.
  let numeroDoLocal = 0;

  function ouvir(funcao) {
    ouvintes.push(funcao);
    if (Mesa.env) {
      funcao(Mesa.env);
    }
  }

  /* Guarda o local e avisa quem ouve, mas só se algo mudou. */
  function local(env) {
    const outro = env !== Mesa.env;
    Mesa.env = env;
    const folha = porId("amb-sheet");
    const terreno = env.terreno || "planicie";
    folha.dataset.t = terreno;
    folha.style.setProperty("--img", urlDaArte(terreno));
    const chave = JSON.stringify([
      env.nome,
      env.descricao,
      env.terreno,
      env.tier,
      env.int,
    ]);
    if (chave === ultimoLocal) {
      return;
    }
    ultimoLocal = chave;
    if (outro) {
      numeroDoLocal++;
    }
    ouvintes.forEach((funcao) => funcao(env));
  }

  /* ===== o ambiente que cada parte usa ===== */

  const lugares = [];

  // O seletor "Usar o ambiente" de Encontros, Mapa e Criar, com a mesma
  // regra nos três: "" é o local atual (Mesa.env, lido na hora do uso),
  // "nenhum" é sem ambiente, e o resto é o `at` de um ambiente salvo.
  // `aoMudar(escolheu)` avisa que o ambiente em uso mudou; `escolheu` diz
  // se foi a pessoa, no seletor.
  function lugar(prefixo, { dica, nenhum, aoMudar }) {
    const seletor = porId(prefixo + "envSel");
    let salvos = [];
    let escolha = "";
    let vez = 0;

    const posicao = () => salvos.findIndex((item) => item.at === escolha);
    const salvo = () => posicao() >= 0;

    function env() {
      if (escolha === "") {
        return Mesa.env;
      }
      return salvo() ? salvos[posicao()].data : null;
    }

    // Só muda quando o ambiente passa a ser outro, ou muda de terreno ou
    // tier; nome e textos retocados não contam.
    function cena() {
      const { terreno, tier } = env() || {};
      const qual = escolha === "" ? "local " + numeroDoLocal : "vez " + vez;
      return [qual, terreno, tier].join();
    }

    function mostrarEscolha() {
      seletor.value = salvo() ? posicao() : escolha;
    }

    function desenhar(itens, estado) {
      salvos = itens.filter((item) => item.data && item.data.nome);
      if (escolha !== "nenhum" && !salvo()) {
        escolha = "";
      }
      seletor.textContent = "";
      seletor.add(new Option("O local atual", ""));
      if (nenhum) {
        seletor.add(new Option(nenhum, "nenhum"));
      }
      salvos.forEach(({ data }, i) => {
        seletor.add(new Option(`${data.nome} · Tier ${data.tier}`, i));
      });
      mostrarEscolha();
      porId(prefixo + "envHint").textContent = salvos.length
        ? dica
        : "Os ambientes que você salvar aparecem aqui. " + estado;
    }

    function trocar(antigo, novo) {
      const chegou = salvos.some((item) => item.at === novo);
      if (escolha !== antigo || !chegou) {
        return;
      }
      escolha = novo;
      mostrarEscolha();
      aoMudar(false);
    }

    seletor.addEventListener("change", () => {
      const item = salvos[seletor.value];
      escolha = item ? item.at : seletor.value;
      vez++;
      aoMudar(true);
    });
    Conta.store("ambientes", "env", desenhar);
    ouvir(() => {
      if (escolha === "") {
        aoMudar(false);
      }
    });
    lugares.push(trocar);
    return { env, cena, salvo };
  }

  /* Um ambiente foi salvo de novo: quem usava o antigo usa o novo. */
  function regravado(antigo, novo) {
    lugares.forEach((trocar) => trocar(antigo, novo));
  }

  /* ===== menu lateral: uma parte por vez ===== */

  const ICONES = {
    local: '<path d="M4 54L24 16l12 20 8-12 16 30z"/>',
    mapa:
      '<path d="M4 12l18-6 20 7 18-6v45l-18 6-20-7-18 6zM20 13v33h4V13zM40 ' +
      '19v33h4V19z" fill-rule="evenodd"/>',
    bestiario: EMBLEMAS.solo,
    criar: EMBLEMAS.bruiser,
    luta:
      '<path d="M6 4l10 2 22 26-6 6L6 14zM58 4l-10 2-13 15 7 8 16-15zM26 33l' +
      '-8 9-5-5-5 5 7 7-9 9 4 4 9-9 7 7 5-5-5-5 6-7zM38 43l8 7-5 5 5 5 7-7 ' +
      '5 5 4-4-5-9 5-7-5-5-5 5-8-9z"/>',
    encontros:
      '<path d="M32 3l27 15v28L32 61 5 46V18zM32 14L16 40h32z" ' +
      'fill-rule="evenodd"/>',
    guardados:
      '<path d="M8 26c0-10 6-16 14-16h20c8 0 14 6 14 16v4H38v-4H26v4H8zM8 ' +
      '34h18v6h12v-6h18v20H8zM30 30h4v6h-4z"/>',
  };

  const GRUPOS = [
    ["Cena", [["local", "Local"], ["mapa", "Mapa"]]],
    [
      "Inimigos",
      [
        ["bestiario", "Bestiário"],
        ["criar", "Criar inimigos"],
        ["luta", "Montar luta"],
      ],
    ],
    ["Viagem", [["encontros", "Encontros aleatórios"]]],
    ["", [["guardados", "Guardados"]]],
  ];

  const nomes = {};
  let atual = "";

  function itemDoMenu(parte, nome) {
    nomes[parte] = nome;
    const link = document.createElement("a");
    link.href = "#" + parte;
    link.id = "m-" + parte;
    link.innerHTML =
      `<svg viewBox="0 0 64 64" fill="currentColor" aria-hidden="true">` +
      `${ICONES[parte]}</svg><span>${nome}</span>`;
    return link;
  }

  function montarMenu() {
    for (const [titulo, itens] of GRUPOS) {
      const grupo = document.createElement("div");
      grupo.className = "grupo";
      if (titulo) {
        const cabeca = document.createElement("b");
        cabeca.textContent = titulo;
        grupo.append(cabeca);
      }
      for (const [parte, nome] of itens) {
        grupo.append(itemDoMenu(parte, nome));
      }
      porId("lado").append(grupo);
    }
  }

  function gaveta(aberta) {
    document.body.classList.toggle("lado-aberto", aberta);
    porId("abre-lado").setAttribute("aria-expanded", aberta);
  }

  const gavetaAberta = () => document.body.classList.contains("lado-aberto");

  // Uma janela aberta é da parte que a abriu: não fica por cima de outra.
  function fecharJanelas() {
    for (const janela of document.querySelectorAll("dialog[open]")) {
      janela.close();
    }
  }

  function mostrar(parte) {
    if (!nomes[parte]) {
      parte = "local";
    }
    gaveta(false);
    if (parte === atual) {
      return;
    }
    atual = parte;
    fecharJanelas();
    for (const area of document.querySelectorAll(".area")) {
      area.hidden = area.id !== "a-" + parte;
    }
    for (const outra in nomes) {
      const item = porId("m-" + outra);
      if (outra === parte) {
        item.setAttribute("aria-current", "page");
      } else {
        item.removeAttribute("aria-current");
      }
    }
    porId("onde").textContent = nomes[parte];
    document.title = nomes[parte] + " · Forja";
    scrollTo(0, 0);
  }

  function ir(parte) {
    if (location.hash !== "#" + parte) {
      history.pushState(null, "", "#" + parte);
    }
    mostrar(parte);
  }

  /* Abre a parte que contém `el`; em tela estreita rola até ele. */
  function ver(el) {
    const area = el.closest(".area");
    if (area) {
      ir(area.id.slice(2));
    }
    if (innerWidth <= 1180) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  // "#m=<nome>" pede a carta de um monstro: abre o Bestiário (a carta é
  // montada por Mesa.abrir, quando existir) e deixa o endereço limpo.
  function nomeDoMonstro(hash) {
    if (!hash.startsWith("m=")) {
      return null;
    }
    try {
      return decodeURIComponent(hash.slice(2));
    } catch {
      return hash.slice(2);
    }
  }

  function aoMudarEndereco() {
    const hash = location.hash.slice(1);
    const monstro = nomeDoMonstro(hash);
    if (monstro === null) {
      mostrar(hash);
      return;
    }
    history.replaceState(null, "", "#bestiario");
    mostrar("bestiario");
    if (typeof Mesa.abrir === "function") {
      Mesa.abrir(monstro);
    }
  }

  function ligarMenu() {
    addEventListener("popstate", aoMudarEndereco);
    addEventListener("hashchange", aoMudarEndereco);
    porId("lado").addEventListener("click", (e) => {
      if (e.target.closest("a")) {
        gaveta(false);
      }
    });
    porId("abre-lado").onclick = () => gaveta(!gavetaAberta());
    document.addEventListener("click", (e) => {
      if (gavetaAberta() && !e.target.closest("#lado, #abre-lado")) {
        gaveta(false);
      }
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && gavetaAberta()) {
        gaveta(false);
        porId("abre-lado").focus();
      }
    });
  }

  /* ===== cartas que abrem em janela (ficha, condições) ===== */

  const FUNCOES = Object.fromEntries(
    Object.entries(Ficha.TYPES).map(([chave, v]) => [v[0], chave]),
  );

  function vestirJanela(janela) {
    const folha = janela.querySelector(".sheet");
    const partes = folha.querySelector(".sub").textContent.split(" · ");
    const nome = folha.querySelector("h2").textContent;
    const funcao = FUNCOES[partes[1]] || "standard";
    vestir(folha, nome, funcao, partes[0].replace(/\D/g, ""));
  }

  function ehFicha(no) {
    return no.nodeName === "DIALOG" && no.matches(".ficha:not(.cond-modal)");
  }

  function vigiarJanelas() {
    const vigia = new MutationObserver((mudancas) => {
      for (const mudanca of mudancas) {
        for (const no of mudanca.addedNodes) {
          if (ehFicha(no)) {
            vestirJanela(no);
          }
        }
      }
    });
    vigia.observe(document.body, { childList: true });
  }

  /* ===== início ===== */

  /* Elementos de mensagem das partes: o que escrevem vira aviso. */
  const MENSAGENS = ["bes-msg", "amb-status", "ini-status", "map-status"];

  function iniciar() {
    montarMenu();
    ligarMenu();
    // Depois de todas as partes terem montado seus campos.
    if (typeof Controles !== "undefined") {
      Controles.iniciar();
    }
    aoMudarEndereco();
    vigiarJanelas();
    for (const fonte of MENSAGENS) {
      Toast.observar(porId(fonte), fonte);
    }
  }

  return {
    env: null,
    EMB: EMBLEMAS,
    criar,
    emblema,
    vestir,
    mini,
    ouvir,
    local,
    lugar,
    regravado,
    ir,
    ver,
    iniciar,
  };
})();
