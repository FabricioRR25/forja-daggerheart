// Bestiário: filtros e lista de monstros, leitura de ficha colada, carta de
// Daggerheart ajustável e monstros salvos. A luta fica em luta.js.
(() => {
  const {
    TYPES,
    parseCR,
    tierOfCR,
    tierOfLevel,
    parse,
    suggest,
    convert,
    costOf,
    lines,
  } = Ficha;
  const $ = (id) => document.getElementById("bes-" + id);
  const criar = Mesa.criar;

  const EXEMPLO = `Matriarca do Lodo
Monstruosidade Grande, neutra e má
Classe de Armadura 15
Pontos de Vida 142 (15d10 + 60)
Deslocamento 9 m, natação 12 m
Perícias Percepção +6, Furtividade +4
Nível de Desafio 6
Traços
Regeneração. A matriarca recupera 10 pontos de vida no início do turno dela.
Ações
Ataques Múltiplos. A matriarca faz dois ataques de garra.
Garra. Ataque corpo a corpo com arma: +7 para atingir, alcance 3 m, um alvo. Acerto: 15 (2d10 + 4) de dano cortante.
Vômito Cáustico (Recarga 5-6). A matriarca cospe ácido em um cone de 9 m. Cada criatura na área deve fazer um teste de resistência de Destreza, sofrendo 36 (8d8) de dano ácido em caso de falha, ou metade em caso de sucesso.`;

  // O que o mestre já escolheu à mão: a sugestão não troca esses campos.
  let manual = { type: false, tier: false };
  let monstro = null;
  let carta = null;

  function rotulo(c) {
    const funcao = TYPES[c.type][0];
    const custo = costOf(c.type);
    const unidade = custo > 1 ? "pontos" : "ponto";
    return `Tier ${c.tier} · ${funcao} · ${custo} ${unidade} de batalha`;
  }

  /* ===== a carta ===== */

  function editavel(el, gravar) {
    el.contentEditable = "true";
    el.spellcheck = false;
    el.oninput = () => gravar(el.textContent);
    return el;
  }

  function linhaDeHabilidade(habilidade, posicao) {
    const linha = criar("div", null, "feat");
    const texto = criar("div");
    const nome = criar("b", `${habilidade.name} · ${habilidade.kind}. `);
    const corpo = editavel(criar("span", habilidade.text), (v) => {
      habilidade.text = v;
    });
    texto.append(nome, Cond.editavel(corpo));
    const tirar = criar("button", "×", "x");
    tirar.setAttribute("aria-label", "Remover " + habilidade.name);
    tirar.onclick = () => {
      carta.features.splice(posicao, 1);
      desenharCarta();
    };
    linha.append(texto, tirar);
    return linha;
  }

  function hachura(tier) {
    const el = criar("div", null, "hachura");
    el.dataset.nivel = tier;
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", "Nível de ameaça: tier " + tier);
    return el;
  }

  function desenharCarta() {
    const cartao = $("card");
    cartao.textContent = "";
    Mesa.vestir(cartao, carta.name, carta.type, carta.tier);
    const titulo = editavel(criar("h3", carta.name), (v) => {
      carta.name = v;
    });
    cartao.append(
      titulo,
      criar("div", rotulo(carta), "sub"),
      hachura(carta.tier),
    );
    if (carta.desc) {
      cartao.append(criar("p", carta.desc, "desc"));
    }
    const valores = criar("div", null, "stats");
    valores.dataset.nivel = carta.tier;
    lines(carta).forEach((l) => valores.append(criar("div", l)));
    cartao.append(valores, criar("div", "Habilidades", "sub"));
    carta.features.forEach((h, i) => cartao.append(linhaDeHabilidade(h, i)));
    if (!carta.features.length) {
      cartao.append(criar("p", "Sem habilidades especiais."));
    }
    const fora = carta.left.join(", ");
    $("left").textContent = carta.left.length
      ? `Ficaram de fora (adicione à mão se fizerem falta): ${fora}.`
      : "";
  }

  /* ===== leitura da ficha e sugestões ===== */

  const CAMPOS_LIDOS = ["name", "cr", "ac", "hp", "atk", "dpr"];

  function copiarCampos() {
    for (const k of ["name", "cr"]) {
      monstro[k] = $(k).value;
    }
    for (const k of ["ac", "hp", "atk", "dpr"]) {
      monstro[k] = Number($(k).value) || 0;
    }
  }

  const FALTAS = [
    ["ND", /challenge|desafio|\bCR\b|\bND\b/i],
    ["CA", /armor|armadura|\bAC\b|\bCA\b/i],
    ["PV", /hit points|pontos de vida|\bHP\b|\bPV\b/i],
  ];

  function camposAusentes() {
    const texto = $("src").value;
    return FALTAS.filter(([, regex]) => !regex.test(texto)).map(([n]) => n);
  }

  // Sugestão de função ou de tier, com o botão para voltar a ela se o
  // mestre já mexeu no campo.
  function linhaDeSugestao(chave, nome, valor, motivo, sugerido) {
    const linha = criar("div", `${nome}: ${valor} (${motivo}). `);
    if (manual[chave] && $(chave).value !== String(sugerido)) {
      const botao = criar("button", "Usar sugestão");
      botao.onclick = () => {
        manual[chave] = false;
        montar();
      };
      linha.append(criar("b", "Você alterou. "), botao);
    }
    return linha;
  }

  function avisoDeCampos() {
    const ausentes = camposAusentes();
    if (!ausentes.length || !$("src").value.trim()) {
      return null;
    }
    const nomes = ausentes.join(", ");
    const texto = `Não encontrei ${nomes} no texto; confira os campos. `;
    return criar("span", texto, "warn");
  }

  function avisoDoGrupo() {
    const doGrupo = tierOfLevel(Number($("level").value));
    if (doGrupo === carta.tier) {
      return [];
    }
    const aviso = criar(
      "span",
      `O grupo é Tier ${doGrupo} e o adversário é Tier ${carta.tier}. `,
      "warn",
    );
    const botao = criar("button", `Ajustar para Tier ${doGrupo}`);
    botao.onclick = () => {
      $("tier").value = doGrupo;
      manual.tier = true;
      montar();
    };
    return [aviso, botao];
  }

  const FAIXAS_DE_ND = ["ND até 2", "ND 3 a 7", "ND 8 a 14", "ND 15 ou mais"];

  function escreverSugestoes(funcao, motivo, tierSugerido) {
    const caixa = $("why");
    caixa.textContent = "";
    const nome = TYPES[funcao][0];
    const faixa = FAIXAS_DE_ND[tierSugerido - 1];
    const motivoDoTier = `ND ${monstro.cr || 0}; ${faixa}`;
    caixa.append(
      linhaDeSugestao("type", "Função sugerida", nome, motivo, funcao),
      linhaDeSugestao(
        "tier",
        "Tier sugerido",
        tierSugerido,
        motivoDoTier,
        tierSugerido,
      ),
    );
    const ausentes = avisoDeCampos();
    if (ausentes) {
      caixa.append(ausentes);
    }
    caixa.append(...avisoDoGrupo());
  }

  /* Recalcula a carta com o que está nos campos. */
  function montar() {
    copiarCampos();
    const [funcao, motivo] = suggest(monstro);
    const tierSugerido = tierOfCR(parseCR(monstro.cr) || 0);
    if (!manual.type) {
      $("type").value = funcao;
    }
    if (!manual.tier) {
      $("tier").value = tierSugerido;
    }
    carta = convert(monstro, $("type").value, Number($("tier").value));
    escreverSugestoes(funcao, motivo, tierSugerido);
    desenharCarta();
  }

  /* Lê o texto da ficha, preenche os campos e monta a carta. */
  function ler(manter) {
    const texto = $("src").value;
    monstro = parse(texto);
    for (const k of CAMPOS_LIDOS) {
      $(k).value = monstro[k] || (k === "cr" ? "1" : "");
    }
    monstro.cr = $("cr").value;
    if (manter !== true) {
      manual = { type: false, tier: false };
    }
    montar();
    if (texto.trim()) {
      Gravar.entrar($("card"));
    }
    const aviso = `Carta atualizada: ${carta.name}.`;
    $("msg").textContent = texto.trim() ? aviso : "";
  }

  /* ===== filtros e lista ===== */

  const TIPOS_DE_CRIATURA = {
    aberration: "Aberração",
    beast: "Fera",
    celestial: "Celestial",
    construct: "Constructo",
    dragon: "Dragão",
    elemental: "Elemental",
    fey: "Fada",
    fiend: "Corruptor",
    giant: "Gigante",
    humanoid: "Humanoide",
    monstrosity: "Monstruosidade",
    ooze: "Limo",
    plant: "Planta",
    swarm: "Enxame",
    undead: "Morto-vivo",
  };
  const TAMANHOS = {
    Tiny: "Miúdo",
    Small: "Pequeno",
    Medium: "Médio",
    Large: "Grande",
    Huge: "Enorme",
    Gargantuan: "Imenso",
  };
  const AMBIENTES = {
    floresta: "Floresta",
    planicie: "Planície",
    colina: "Colina",
    montanha: "Montanha",
    pantano: "Pântano",
    deserto: "Deserto",
    artico: "Ártico",
    costa: "Costa",
    agua: "Aquático",
    subterraneo: "Subterrâneo",
    cidade: "Cidade",
    ruinas: "Ruínas e masmorras",
    planos: "Outros planos",
  };
  const NDS = [
    "0",
    "1/8",
    "1/4",
    "1/2",
    ...Array.from({ length: 30 }, (_, i) => String(i + 1)),
  ];
  const FILTROS = ["fq", "fa", "fk", "fs", "fmin", "fmax", "ft", "ff"];

  // Grade 3×3 do alinhamento, mais as duas opções fora dela.
  const GRADE = [
    ["lg", "Leal e Bom"],
    ["ng", "Neutro e Bom"],
    ["cg", "Caótico e Bom"],
    ["ln", "Leal e Neutro"],
    ["nn", "Neutro"],
    ["cn", "Caótico e Neutro"],
    ["le", "Leal e Mau"],
    ["ne", "Neutro e Mau"],
    ["ce", "Caótico e Mau"],
  ];
  const EXTRAS = [
    ["u", "Sem alinhamento"],
    ["any", "Qualquer"],
  ];
  const ORDEM = { lawful: "l", neutral: "n", chaotic: "c" };
  const MORAL = { good: "g", neutral: "n", evil: "e" };
  const PAR = /(lawful|neutral|chaotic) (good|neutral|evil)|neutral/g;

  // "Any non-good alignment" e parecidos: quais casas da grade valem.
  const RESTRICOES = {
    "non-good": (k) => k[1] !== "g",
    "non-lawful": (k) => k[0] !== "l",
    evil: (k) => k[1] === "e",
    chaotic: (k) => k[0] === "c",
  };

  const escolhidos = new Set();
  let biblioteca = [];
  let mostrados = [];
  let atual = "";

  function alinhamentosDe(linha) {
    const texto = linha.slice(linha.lastIndexOf(", ") + 2).toLowerCase();
    if (texto === "unaligned") {
      return ["u"];
    }
    if (texto.startsWith("any")) {
      const chave = Object.keys(RESTRICOES).find((k) => texto.includes(k));
      const casas = GRADE.map((g) => g[0]);
      return ["any", ...(chave ? casas.filter(RESTRICOES[chave]) : casas)];
    }
    return [...texto.matchAll(PAR)].map((m) => {
      return m[1] ? ORDEM[m[1]] + MORAL[m[2]] : "nn";
    });
  }

  function nomeDoAlinhamento(chaves) {
    if (chaves.includes("any")) {
      return "Qualquer alinhamento";
    }
    const todos = [...GRADE, ...EXTRAS];
    return chaves.map((k) => todos.find((g) => g[0] === k)[1]).join(" ou ");
  }

  const simples = (texto) => {
    return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  };

  function preencher(id, pares) {
    for (const [valor, texto] of pares) {
      $(id).add(new Option(texto, valor));
    }
  }

  function preencherSelects() {
    for (const k in TYPES) {
      $("type").add(new Option(TYPES[k][0], k));
    }
    for (let i = 1; i < 5; i++) {
      $("tier").add(new Option("Tier " + i, i));
    }
    const todos = [["", "Todos"]];
    const nds = NDS.map((c) => [c, c]);
    const tiers = [1, 2, 3, 4].map((i) => [i, "Tier " + i]);
    const funcoes = Object.entries(TYPES).map(([k, v]) => [k, v[0]]);
    preencher("fa", [...todos, ...Object.entries(AMBIENTES)]);
    preencher("fk", [...todos, ...Object.entries(TIPOS_DE_CRIATURA)]);
    preencher("fs", [...todos, ...Object.entries(TAMANHOS)]);
    preencher("fmin", nds);
    preencher("fmax", nds);
    preencher("ft", [...todos, ...tiers]);
    preencher("ff", [["", "Todas"], ...funcoes]);
  }

  function alternarAlinhamento(botao, chave) {
    if (escolhidos.has(chave)) {
      escolhidos.delete(chave);
    } else {
      escolhidos.add(chave);
    }
    botao.setAttribute("aria-pressed", escolhidos.has(chave));
    filtrar();
  }

  function criarBotoesDeAlinhamento() {
    for (const [id, itens] of [["align", GRADE], ["align-extra", EXTRAS]]) {
      for (const [chave, texto] of itens) {
        const botao = criar("button", texto);
        botao.type = "button";
        botao.dataset.k = chave;
        botao.setAttribute("aria-pressed", "false");
        botao.onclick = () => alternarAlinhamento(botao, chave);
        $(id).append(botao);
      }
    }
  }

  function limparFiltros() {
    FILTROS.forEach((k) => {
      $(k).value = "";
    });
    $("fmin").value = "0";
    $("fmax").value = "30";
    escolhidos.clear();
    document.querySelectorAll("#bes-pane-lib .align button").forEach((b) => {
      b.setAttribute("aria-pressed", "false");
    });
  }

  const TESTES = [
    (m, v) => simples(m.n + " " + m.en).includes(simples(v.fq.trim())),
    (m, v) => !v.fa || m.a.includes(v.fa),
    (m, v) => !v.fk || m.k === v.fk,
    (m, v) => !v.fs || m.s === v.fs,
    (m, v) => m.num >= parseCR(v.fmin) && m.num <= parseCR(v.fmax),
    (m, v) => !v.ft || String(m.tier) === v.ft,
    (m, v) => !v.ff || m.role === v.ff,
    (m) => !escolhidos.size || m.al.some((k) => escolhidos.has(k)),
  ];

  function escolher(m, botao) {
    atual = m.n;
    $("lib").querySelectorAll("button").forEach((b) => {
      b.setAttribute("aria-current", b === botao);
    });
    $("src").value = m.t;
    ler();
    Mesa.ver($("result"));
  }

  function itemDaLista(m) {
    const item = criar("li");
    const botao = criar("button");
    const esquerda = criar("span");
    const etiqueta = criar("em", `ND ${m.c} · T${m.tier}`);
    const tipo = TIPOS_DE_CRIATURA[m.k] || m.k;
    esquerda.append(
      criar("b", m.n),
      criar("small", `${tipo} · ${nomeDoAlinhamento(m.al)}`),
      criar("small", m.a.map((k) => AMBIENTES[k]).join(", ")),
    );
    etiqueta.append(criar("small", TYPES[m.role][0]));
    botao.append(Mesa.mini(m.k, m.role, m.n), esquerda, etiqueta);
    botao.title = m.en;
    botao.setAttribute("aria-current", m.n === atual);
    botao.onclick = () => escolher(m, botao);
    item.append(botao);
    return item;
  }

  function filtrar() {
    const v = Object.fromEntries(FILTROS.map((k) => [k, $(k).value]));
    mostrados = biblioteca.filter((m) => TESTES.every((t) => t(m, v)));
    const total = biblioteca.length;
    $("count").textContent = `${mostrados.length} de ${total} monstros`;
    $("bulk").hidden = true;
    const lista = $("lib");
    lista.textContent = "";
    for (const m of mostrados) {
      lista.append(itemDaLista(m));
    }
    if (!mostrados.length) {
      const vazio =
        "Nenhum monstro com esses filtros. Remova algum ou use " +
        "“Limpar filtros”.";
      lista.append(criar("li", vazio, "empty"));
    }
  }

  /* ===== copiar e baixar ===== */

  function textoDaFicha(c) {
    return [
      c.name,
      `Tier ${c.tier} ${TYPES[c.type][0]}`,
      ...lines(c),
      ...c.features.map((f) => `${f.name} (${f.kind}): ${f.text}`),
    ].join("\n");
  }

  // Sem permissão para copiar, deixa o texto selecionado para Ctrl+C.
  function copiar(texto, aoCopiar, selecionar) {
    if (!navigator.clipboard) {
      selecionar();
      return;
    }
    navigator.clipboard.writeText(texto).then(aoCopiar, selecionar);
  }

  function copiarTodas() {
    if (!mostrados.length) {
      return;
    }
    const fichas = mostrados.map((m) => {
      return textoDaFicha(convert(parse(m.t), m.role, m.tier));
    });
    const texto = fichas.join("\n\n---\n\n");
    const aoCopiar = () => {
      $("count").textContent = `${mostrados.length} fichas copiadas.`;
    };
    const selecionar = () => {
      const caixa = $("bulk");
      caixa.hidden = false;
      caixa.value = texto;
      caixa.select();
      $("count").textContent = "Selecionei as fichas abaixo. Copie com Ctrl+C.";
    };
    copiar(texto, aoCopiar, selecionar);
  }

  function copiarCarta() {
    const texto = [
      carta.name,
      `Tier ${carta.tier} ${TYPES[carta.type][0]}`,
      ...lines(carta),
      "",
      "HABILIDADES",
      ...carta.features.map((f) => `${f.name} (${f.kind}): ${f.text}`),
    ].join("\n");
    const aoCopiar = () => {
      $("msg").textContent = "Ficha copiada.";
    };
    const selecionar = () => {
      const trecho = document.createRange();
      trecho.selectNodeContents($("card"));
      getSelection().removeAllRanges();
      getSelection().addRange(trecho);
      $("msg").textContent = "Ficha selecionada. Copie com Ctrl+C.";
    };
    copiar(texto, aoCopiar, selecionar);
  }

  function baixarImagem() {
    const blocos = [
      ...lines(carta).map((texto) => ({ texto })),
      { linha: 1 },
      ...carta.features.map((f) => {
        return { titulo: `${f.name} · ${f.kind}`, texto: f.text };
      }),
    ];
    baixarPNG($("card"), {
      min: 620,
      max: 620,
      nome: carta.name,
      selo: rotulo(carta),
      blocos,
    });
  }

  /* ===== monstros salvos (parte Guardados) ===== */

  function abrirSalvo(salvo) {
    $("src").value = salvo.sheet;
    ler();
    $("type").value = salvo.card.type;
    $("tier").value = salvo.card.tier;
    manual = { type: true, tier: true };
    montar();
    carta = JSON.parse(JSON.stringify(salvo.card));
    desenharCarta();
    $("msg").textContent = `Aberto: ${salvo.card.name}.`;
    Mesa.ver($("result"));
  }

  // O primeiro clique em Excluir só pede a confirmação.
  async function excluir(item, botao, nota) {
    if (botao.textContent === "Excluir") {
      botao.textContent = "Confirmar";
      return;
    }
    try {
      await item.remove();
    } catch {
      nota.textContent = "Não foi possível excluir. Tente de novo.";
    }
  }

  function linhaSalva(item, nota) {
    const { card, sheet } = item.data;
    const linha = criar("tr");
    const descricao = criar("td");
    const acoes = criar("td");
    const abrir = criar("button", "Abrir");
    const apagar = criar("button", "Excluir", "x");
    abrir.type = apagar.type = "button";
    descricao.append(
      criar("b", card.name),
      criar("div", `Tier ${card.tier} · ${TYPES[card.type][0]}`, "note"),
    );
    abrir.onclick = () => abrirSalvo({ card, sheet });
    apagar.onclick = () => excluir(item, apagar, nota);
    acoes.style.textAlign = "right";
    acoes.append(abrir, " ", apagar);
    linha.append(descricao, acoes);
    return linha;
  }

  function desenharSalvos(itens, estado, nota, tabela) {
    nota.textContent = estado;
    tabela.textContent = "";
    if (!itens.length) {
      const vazio = criar("tr");
      const aviso =
        "Nenhum monstro salvo. Ajuste a carta e use “Salvar monstro”.";
      vazio.append(criar("td", aviso));
      tabela.append(vazio);
      return;
    }
    for (const item of itens) {
      const ficha = item.data && item.data.card;
      if (ficha && TYPES[ficha.type]) {
        tabela.append(linhaSalva(item, nota));
      }
    }
  }

  async function salvarMonstro(salvos, botao) {
    botao.disabled = true;
    try {
      await salvos.add({ card: carta, sheet: $("src").value });
      $("msg").textContent = "Monstro salvo.";
    } catch {
      $("msg").textContent =
        "Não foi possível salvar. Verifique a conexão ou rode o " +
        "banco.sql novo.";
    }
    botao.disabled = false;
  }

  function montarSalvos() {
    const secao = criar("section");
    const nota = criar("p", null, "note");
    const tabela = criar("table");
    secao.append(criar("h2", "Monstros salvos"), nota, tabela);
    document.getElementById("guardados").append(secao);
    const salvos = Conta.store("monstros", "dados", (itens, estado) => {
      desenharSalvos(itens, estado, nota, tabela);
    });
    const botao = criar("button", "Salvar monstro");
    botao.type = "button";
    botao.id = "bes-save";
    botao.onclick = () => salvarMonstro(salvos, botao);
    $("add").after(botao);
  }

  /* ===== ligações ===== */

  // Colar uma ficha completa troca o texto anterior; senão a página
  // continuaria lendo a primeira.
  function ehFichaCompleta(texto) {
    const valor = (rotulos) => new RegExp(`(${rotulos})\\s*:?\\s*\\d`, "i");
    const armadura = valor("armor class|classe de armadura|\\bAC\\b|\\bCA\\b");
    const vida = valor("hit points|pontos de vida|\\bHP\\b|\\bPV\\b");
    return armadura.test(texto) && vida.test(texto);
  }

  let espera;

  function aoColar(e) {
    const texto = e.clipboardData.getData("text");
    const trocar = $("src").value === EXEMPLO || ehFichaCompleta(texto);
    if (texto.trim() && trocar) {
      e.preventDefault();
      clearTimeout(espera);
      $("src").value = texto;
      ler();
    }
  }

  function ligarTexto() {
    $("go").onclick = () => ler();
    $("clear").onclick = () => {
      $("src").value = "";
      $("src").focus();
    };
    $("src").addEventListener("paste", aoColar);
    $("src").addEventListener("input", () => {
      clearTimeout(espera);
      espera = setTimeout(() => {
        if ($("src").value.trim()) {
          ler(true);
        }
      }, 500);
    });
  }

  function ligarCarta() {
    $("add").onclick = () => {
      Luta.adicionar(carta);
      $("msg").textContent = "Adicionado à luta.";
    };
    $("copy").onclick = copiarCarta;
    $("png").onclick = baixarImagem;
    for (const k of [...CAMPOS_LIDOS, "level"]) {
      $(k).onchange = montar;
    }
    for (const k of ["type", "tier"]) {
      $(k).onchange = () => {
        manual[k] = true;
        montar();
      };
    }
  }

  function ligarAbas() {
    const abas = ["lib", "paste"];
    for (const k of abas) {
      $("tab-" + k).onclick = () => {
        for (const j of abas) {
          $("tab-" + j).setAttribute("aria-selected", j === k);
          $("pane-" + j).hidden = j !== k;
        }
      };
    }
  }

  function ligarFiltros() {
    for (const k of FILTROS) {
      $(k).addEventListener(k === "fq" ? "input" : "change", filtrar);
    }
    $("reset").onclick = () => {
      limparFiltros();
      filtrar();
    };
    $("all").onclick = copiarTodas;
    ligarAbas();
  }

  /* ===== a biblioteca (SRD) ===== */

  function prepararMonstro(m) {
    const num = parseCR(m.c);
    return {
      ...m,
      num,
      tier: tierOfCR(num),
      role: suggest(parse(m.t))[0],
      al: alinhamentosDe(m.t.split("\n")[1]),
    };
  }

  function carregar(dados) {
    biblioteca = dados
      .map(prepararMonstro)
      .sort((a, b) => a.n.localeCompare(b.n, "pt"));
    filtrar();
  }

  function falhouAoCarregar() {
    $("count").textContent =
      "Não consegui carregar o bestiário. Recarregue a página; colar " +
      "fichas continua funcionando.";
  }

  const dados = window.SRD ? Promise.resolve(window.SRD) : Promise.reject();
  const pronto = dados.then(carregar).catch(falhouAoCarregar);

  /* Mostra a carta do monstro de nome em inglês `en`, esperando a lista. */
  Mesa.abrir = async (en) => {
    await pronto;
    const m = biblioteca.find((x) => x.en === en);
    if (!m) {
      return;
    }
    atual = m.n;
    $("src").value = m.t;
    ler();
    filtrar();
    Mesa.ver($("result"));
  };

  /* ===== início ===== */

  preencherSelects();
  criarBotoesDeAlinhamento();
  limparFiltros();
  ligarFiltros();
  ligarTexto();
  ligarCarta();
  Menu.mais($("add").parentElement, [$("copy"), $("png")]);
  montarSalvos();
  $("src").value = EXEMPLO;
  ler();
})();
