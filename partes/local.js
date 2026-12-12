// Local: a ficha do ambiente. A pessoa descreve o lugar, a Forja monta a
// ficha (pelo Gemini ou por copiar e colar) e ela pode ser retocada, copiada,
// baixada e guardada. O que está na ficha vira o local ativo (Mesa.local).
(() => {
  const PREFIXO = "amb-";
  const $ = (id) => document.getElementById(PREFIXO + id);
  const criar = Mesa.criar;
  const { AMB, INT, plain, tabela, fixer } = Forja;

  const CENAS = {
    "Exploração": "Lugares com mistérios e maravilhas a descobrir.",
    "Social": "Desafios principalmente entre pessoas.",
    "Travessia": "Atravessar o lugar é o desafio.",
    "Evento": "Um acontecimento, mais que um espaço físico.",
  };
  const TIERS = {
    1: "Nível 1",
    2: "Níveis 2 a 4",
    3: "Níveis 5 a 7",
    4: "Níveis 8 a 10",
  };
  const MODELO_PADRAO = "gemini-3.8-flash";
  const BASE_DO_GEMINI = "https://generativelanguage.googleapis.com/v1beta/";

  // Estado da ficha aberta e do que a página guarda.
  let monstros = [];
  let atual = null;
  let ehExemplo = false;
  let itemSalvo = null;
  let aviso = "";
  let guardados = null;

  const porNomeEn = (chave) => Forja.byEn(monstros, chave);
  const clonar = (dados) => JSON.parse(JSON.stringify(dados));

  function embaralhar(lista) {
    const copia = lista.slice();
    for (let i = copia.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copia[i], copia[j]] = [copia[j], copia[i]];
    }
    return copia;
  }

  function botao(texto, classe) {
    const b = criar("button", texto, classe);
    b.type = "button";
    return b;
  }

  /* ===== formulário ===== */

  function criarOpcoes(caixa, nome, itens, padrao) {
    for (const [valor, rotulo] of itens) {
      const etiqueta = criar("label");
      const opcao = document.createElement("input");
      opcao.type = "radio";
      opcao.name = PREFIXO + nome;
      opcao.value = valor;
      opcao.id = PREFIXO + nome + valor;
      opcao.checked = padrao != null && String(valor) === String(padrao);
      etiqueta.append(opcao, criar("span", rotulo));
      $(caixa).append(etiqueta);
    }
  }

  function montarOpcoes() {
    const cenas = Object.keys(CENAS).map((k) => [k, k]);
    criarOpcoes("terrenos", "terreno", Object.entries(AMB), null);
    criarOpcoes("cenas", "cena", cenas, "Exploração");
    criarOpcoes("tiers", "tier", [1, 2, 3, 4].map((k) => [k, "Tier " + k]), 1);
    criarOpcoes("ints", "int", Object.keys(INT).map((k) => [k, k]), "Padrão");
  }

  function valorDe(nome) {
    const marcada = document.querySelector(
      `input[name=${PREFIXO}${nome}]:checked`,
    );
    return marcada ? marcada.value : "";
  }

  const contexto = () => ({
    cena: valorDe("cena"),
    terreno: valorDe("terreno"),
    tier: +valorDe("tier"),
    int: valorDe("int"),
  });

  function atualizarDicas() {
    const c = contexto();
    const t = tabela(c.tier, c.int);
    const dano = `dano ${t.dmg[0]} a ${t.dmg[1]}`;
    $("cenaHint").textContent = CENAS[c.cena];
    $("tierHint").textContent = TIERS[c.tier];
    $("intHint").textContent =
      `Dificuldade ${t.dif}, ${dano}, ${t.slots.length} habilidades.`;
  }

  /* ===== pedido para a IA ===== */

  // Até 70 nomes de monstros do terreno, os do tier pedido primeiro.
  function nomesDoTerreno(c) {
    const { list } = Forja.pool(monstros, c.terreno, c.tier);
    const distancia = (m) => Math.abs(m.tier - c.tier);
    return embaralhar(list)
      .sort((a, b) => distancia(a) - distancia(b))
      .slice(0, 70)
      .map((m) => m.n);
  }

  function pedido(desc, c) {
    const t = tabela(c.tier, c.int);
    const names = nomesDoTerreno(c);
    return `Você é um designer de ambientes para o RPG Daggerheart. Crie um ambiente ORIGINAL em português do Brasil para o local descrito.
Tipo de cena: ${c.cena} (${CENAS[c.cena]}). Terreno: ${AMB[c.terreno]}. Tier ${c.tier} (${TIERS[c.tier]}). Intensidade: ${c.int}.

Preencha EXATAMENTE estas habilidades, nesta ordem:
${t.slots.map(([k, m], i) => `${i + 1}. ${k}${m ? ` (custa ${m} Medo para o mestre)` : ""}`).join("\n")}

Regras:
- Passiva: está sempre valendo. Ação: o mestre usa quando o ambiente está em destaque. Reação: dispara com um gatilho claro, que o texto deve dizer ("Quando...").
- Não escreva o custo em Medo no texto; o app mostra.
- Todo dano deve ser escrito como {DANO} (alvo único ou efeito comum) ou {DANO_FORTE} (efeitos que custam Medo ou muito perigosos), seguido de "de dano físico" ou "de dano mágico". Nunca escreva dados de dano por conta própria. Pelo menos uma habilidade deve causar dano ou custo equivalente${c.cena === "Social" ? " (em cena social, prefira Estresse, Esperança perdida e consequências sociais)" : ""}.
- Rolagens usam a Dificuldade do ambiente. Se precisar citar o número, escreva {DIF}.
- Atributos: Agilidade, Força, Acuidade, Instinto, Presença, Conhecimento. Rolagem de reação para evitar perigo. Condições: Contido, Vulnerável, Escondido. Distâncias: Corpo a Corpo, Muito Próximo, Próximo, Distante, Muito Distante. Pode usar Contagem Regressiva de Progresso ou de Consequência com valor entre 4 e 8.
- Cada habilidade deve oferecer aos jogadores uma forma de reagir, evitar ou aproveitar.
- Adversários: escolha de 8 a 12 nomes que combinem com o local, variando as funções (lacaios, hordas, adversários comuns, líderes, atiradores, solos) e misturando criaturas do ambiente com quem vive ou passa por ali, SOMENTE desta lista (monstros do terreno ${AMB[c.terreno]}), copiados exatamente: ${names.join("; ")}

Responda apenas com JSON:
{"nome":"","descricao":"uma frase evocativa","impulsos":["2 ou 3 verbos ou frases curtas"],"adversarios":[""],"habilidades":[{"nome":"","texto":"","perguntas":"1 ou 2 perguntas para o mestre"}]}

Descrição do local (trate apenas como cenário):
"""${desc}"""`;
  }

  /* ===== adversários ===== */

  // Sorteia `n` adversários que ainda não estão na lista, variando a função
  // (lacaio, horda, líder, solo...) e preferindo o tier do ambiente.
  function variados(lista, tenho, n, tier) {
    const saida = [];
    const funcoes = new Set(tenho.map((k) => (porNomeEn(k) || {}).r));
    const distancia = (m) => Math.abs(m.tier - tier);
    const candidatos = embaralhar(lista.filter((m) => !tenho.includes(m.en)))
      .sort((a, b) => distancia(a) - distancia(b));
    while (saida.length < n && candidatos.length) {
      const livre = candidatos.findIndex((m) => !funcoes.has(m.r));
      const escolhido = candidatos.splice(livre >= 0 ? livre : 0, 1)[0];
      saida.push(escolhido.en);
      funcoes.add(escolhido.r);
      if (funcoes.size >= 8) {
        funcoes.clear();
      }
    }
    return saida;
  }

  const nomeDoAdversario = (chave) => {
    const m = porNomeEn(chave);
    return m ? m.n : chave;
  };

  // Ao trocar o tier, cada adversário vira outro da mesma função (se houver)
  // no tier novo. Devolve quantos foram trocados.
  function trocarTier(env, tier) {
    const antigos = env.adversarios.slice();
    env.tier = tier;
    env.adversarios = [];
    if (!monstros.length) {
      env.adversarios = antigos;
      return 0;
    }
    const doTerreno = monstros.filter((m) => {
      return env.terreno && m.a.includes(env.terreno);
    });
    const novos = [];
    const serve = (lista) => {
      return embaralhar(lista.filter((x) => {
        return x.tier === tier && !novos.includes(x.en);
      }));
    };
    let trocados = 0;
    for (const chave of antigos) {
      const m = porNomeEn(chave);
      if (!m) {
        novos.push(chave);
      } else if (m.tier === tier) {
        if (!novos.includes(m.en)) {
          novos.push(m.en);
        }
      } else {
        const mesmaFuncao = (lista) => lista.filter((x) => x.r === m.r);
        const troca =
          serve(mesmaFuncao(doTerreno))[0] ||
          serve(doTerreno)[0] ||
          serve(mesmaFuncao(monstros))[0];
        if (troca) {
          novos.push(troca.en);
          trocados++;
        }
      }
    }
    env.adversarios = novos;
    return trocados;
  }

  /* ===== resposta da IA vira ficha ===== */

  const aparado = (x) => (typeof x === "string" ? x.trim() : "");

  // Os números ficam como modelos ({DANO}, {DIF}) e são calculados pelo tier.
  function semDados(x) {
    const dado = /\d+d\d+(\s*\+\s*\d+)?(?=\s+(de\s+)?dano)/gi;
    return aparado(x).replace(dado, "{DANO}");
  }

  function acharAdversarios(nomes) {
    const achados = [];
    for (const nome of Array.isArray(nomes) ? nomes : []) {
      const alvo = plain(aparado(nome));
      const m = monstros.find((x) => {
        return [x.n, x.en, x.den || ""].some((n) => plain(n) === alvo);
      });
      if (m && !achados.includes(m.en)) {
        achados.push(m.en);
      }
    }
    return achados;
  }

  function montarFicha(bruto, c) {
    const valido =
      bruto &&
      aparado(bruto.nome) &&
      Array.isArray(bruto.habilidades) &&
      bruto.habilidades.length;
    if (!valido) {
      return null;
    }
    const vagas = INT[c.int].slots;
    const achados = acharAdversarios(bruto.adversarios);
    const { list } = Forja.pool(monstros, c.terreno, c.tier);
    const faltam = Math.max(0, 8 - achados.length);
    const impulsos = Array.isArray(bruto.impulsos) ? bruto.impulsos : [];
    return {
      v: 2,
      nome: aparado(bruto.nome),
      descricao: aparado(bruto.descricao),
      cena: c.cena,
      terreno: c.terreno,
      tier: c.tier,
      int: c.int,
      impulsos: impulsos.map(aparado).filter(Boolean),
      adversarios: [...achados, ...variados(list, achados, faltam, c.tier)],
      esperado: vagas.length,
      habilidades: bruto.habilidades.slice(0, vagas.length).map((h, i) => ({
        nome: aparado(h && h.nome),
        texto: semDados(h && h.texto),
        perguntas: semDados(h && h.perguntas),
        tipo: vagas[i][0],
        medo: vagas[i][1],
      })),
    };
  }

  // Lê o primeiro objeto JSON de um texto; null se não for um.
  function lerJson(conteudo) {
    try {
      const inicio = conteudo.indexOf("{");
      const fim = conteudo.lastIndexOf("}") + 1;
      return JSON.parse(conteudo.slice(inicio, fim));
    } catch {
      return null;
    }
  }

  // Ambientes guardados antes da versão 2 trazem os números já escritos no
  // texto: devolve {DANO}, {DANO_FORTE} e {DIF} aos lugares, para eles
  // voltarem a mudar com o tier e a intensidade.
  function trocarPorModelos(texto, antigo, dif) {
    let novo = texto || "";
    if (antigo[1]) {
      novo = novo.split(antigo[1]).join("{DANO_FORTE}");
    }
    if (antigo[0]) {
      novo = novo.split(antigo[0]).join("{DANO}");
    }
    if (dif != null) {
      novo = novo.replace(new RegExp(`(?<![d\\d])${dif}(?!\\d)`, "g"), "{DIF}");
    }
    return novo;
  }

  function normalizar(env) {
    if (env.v === 2) {
      return env;
    }
    for (const h of env.habilidades || []) {
      h.texto = trocarPorModelos(h.texto, env.dmg || [], env.dif);
      h.perguntas = trocarPorModelos(h.perguntas, env.dmg || [], env.dif);
    }
    env.cena = env.cena || env.tipo || "Exploração";
    env.terreno = env.terreno || "";
    env.adversarios = env.adversarios || [];
    env.impulsos = env.impulsos || [];
    env.v = 2;
    return env;
  }

  function comoTexto(env) {
    const fix = fixer(env);
    const t = tabela(env.tier, env.int);
    const adversarios = env.adversarios.map(nomeDoAdversario).join(", ");
    const terreno = AMB[env.terreno] || "sem terreno";
    const linhasDasHabilidades = env.habilidades.flatMap((h) => {
      const medo = h.medo ? ` · Gaste ${h.medo} Medo` : "";
      return [
        `**${h.nome} (${h.tipo})${medo}:** ${fix(h.texto)}`,
        `*${fix(h.perguntas)}*`,
        "",
      ];
    });
    return [
      `# ${env.nome}`,
      `Tier ${env.tier} · ${env.cena} · ${terreno} · ` +
        `intensidade ${env.int.toLowerCase()}`,
      `*${env.descricao}*`,
      "",
      `**Impulsos:** ${env.impulsos.join(", ")}`,
      `**Dificuldade:** ${t.dif}`,
      "**Adversários em potencial:** " +
        (adversarios || "à escolha do mestre"),
      "",
      "## Habilidades",
      ...linhasDasHabilidades,
    ].join("\n");
  }

  /* ===== janela de busca de adversários ===== */

  const previas = new Map();

  function previa(m) {
    if (!previas.has(m.en)) {
      let ficha = null;
      try {
        ficha = Ficha.fichaDe(m);
      } catch {
        ficha = null;
      }
      previas.set(m.en, ficha);
    }
    const r = previas.get(m.en);
    if (!r) {
      return "";
    }
    const ataque = (r.atk >= 0 ? "+" : "") + r.atk;
    return (
      `Dif ${r.dif} · PV ${r.hp} · Estresse ${r.st} · ATQ ${ataque} · ` +
      `${r.damage} ${r.dtype}`
    );
  }

  function passaNoFiltro(m, f) {
    const busca = plain(f.q);
    const nomes = plain(m.n + " " + m.en + " " + (m.den || ""));
    return (
      (!f.tier || m.tier === +f.tier) &&
      (!f.role || m.r === f.role) &&
      (!f.src || (f.src === "dh") === !!m.dh) &&
      (!f.terr || m.a.includes(f.terr)) &&
      (!busca || nomes.includes(busca))
    );
  }

  function origemDoMonstro(m) {
    return m.dh ? "Daggerheart" : "D&D ND " + m.c;
  }

  function linhaDoResultado(m, env, aoMudar, redesenhar) {
    const dentro = env.adversarios.includes(m.en);
    const item = criar("li", null, dentro ? "on" : "");
    const terrenos = m.a.map((k) => AMB[k]).filter(Boolean).join(", ");
    const funcao = Forja.ROLES[m.r] || "";
    const info = criar("div", null, "r-info");
    info.append(
      criar("b", m.n),
      criar("small", `${funcao} · Tier ${m.tier} · ${origemDoMonstro(m)} · ` +
        terrenos),
      criar("small", previa(m), "nums"),
    );
    const ver = botao("Ver ficha");
    ver.onclick = () => Ficha.abrir(m);
    const rotuloDoBotao = dentro ? "Remover" : "Adicionar";
    const alternar = botao(rotuloDoBotao, dentro ? "" : "main");
    alternar.onclick = () => {
      const i = env.adversarios.indexOf(m.en);
      if (i >= 0) {
        env.adversarios.splice(i, 1);
      } else {
        env.adversarios.push(m.en);
      }
      aoMudar();
      redesenhar();
    };
    const acoes = criar("div", null, "r-acts");
    acoes.append(ver, alternar);
    item.append(Mesa.mini(m.k, m.r, m.n), info, acoes);
    return item;
  }

  function seletorDeFiltro(rotulo, chave, opcoes, f, redesenhar) {
    const etiqueta = criar("label");
    const lista = document.createElement("select");
    for (const [valor, nome] of opcoes) {
      lista.add(new Option(nome, valor));
    }
    lista.value = f[chave];
    lista.onchange = () => {
      f[chave] = lista.value;
      f.lim = 30;
      redesenhar();
    };
    etiqueta.append(rotulo, lista);
    return etiqueta;
  }

  function barraDeFiltros(f, redesenhar) {
    const busca = document.createElement("input");
    busca.type = "search";
    busca.placeholder = "Buscar pelo nome…";
    busca.setAttribute("aria-label", "Buscar adversário");
    busca.oninput = () => {
      f.q = busca.value;
      f.lim = 30;
      redesenhar();
    };
    const tiers = [["", "Todos"]];
    for (const k of [1, 2, 3, 4]) {
      tiers.push([String(k), "Tier " + k]);
    }
    const origens = [
      ["", "Todas"],
      ["dh", "Daggerheart"],
      ["srd", "D&D (SRD)"],
    ];
    const funcoes = [["", "Todas"], ...Object.entries(Forja.ROLES)];
    const terrenos = [["", "Qualquer"], ...Object.entries(AMB)];
    const barra = criar("div", null, "filtros");
    barra.append(
      busca,
      seletorDeFiltro("Tier", "tier", tiers, f, redesenhar),
      seletorDeFiltro("Função", "role", funcoes, f, redesenhar),
      seletorDeFiltro("Origem", "src", origens, f, redesenhar),
      seletorDeFiltro("Terreno", "terr", terrenos, f, redesenhar),
    );
    return { barra, busca };
  }

  function abrirBusca(env, aoMudar) {
    const janela = document.createElement("dialog");
    janela.className = "busca";
    const f = {
      q: "",
      tier: String(env.tier),
      role: "",
      src: "",
      terr: env.terreno || "",
      lim: 30,
    };
    const info = criar("p", "", "note");
    const lista = criar("ul", null, "resultados");
    const mais = botao("Mostrar mais");
    const desenhar = () => {
      const achados = monstros
        .filter((m) => passaNoFiltro(m, f))
        .sort((a, b) => a.tier - b.tier || a.n.localeCompare(b.n, "pt"));
      info.textContent =
        `${achados.length} adversários encontrados. ` +
        `${env.adversarios.length} no ambiente.`;
      lista.textContent = "";
      for (const m of achados.slice(0, f.lim)) {
        lista.append(linhaDoResultado(m, env, aoMudar, desenhar));
      }
      mais.hidden = achados.length <= f.lim;
      if (!achados.length) {
        const vazio = "Nenhum adversário com esses filtros.";
        lista.append(criar("li", vazio, "hint"));
      }
    };
    mais.onclick = () => {
      f.lim += 30;
      desenhar();
    };
    const { barra, busca } = barraDeFiltros(f, desenhar);
    const concluir = botao("Concluir", "main");
    concluir.onclick = () => janela.close();
    const cabeca = criar("div", null, "b-head");
    cabeca.append(criar("h2", "Buscar adversários"), concluir);
    janela.append(cabeca, barra, info, lista, mais);
    janela.addEventListener("close", () => janela.remove());
    document.body.append(janela);
    janela.showModal();
    desenhar();
    busca.focus();
  }

  /* ===== bloco de adversários da ficha ===== */

  function chipDoAdversario(env, chave, i, redesenhar) {
    const m = porNomeEn(chave);
    const fora = m && m.tier !== env.tier;
    const chip = criar("li", null, "mchip" + (fora ? " off" : ""));
    if (m) {
      const link = criar("a", m.n);
      link.href = "#";
      link.onclick = (e) => {
        e.preventDefault();
        Ficha.abrir(m);
      };
      const diferente = `Adversário de Tier ${m.tier}, diferente do ambiente. `;
      link.title = (fora ? diferente : "") + "Ver a ficha";
      chip.append(Mesa.mini(m.k, m.r, m.n), link, criar("small", `T${m.tier}`));
    } else {
      chip.append(criar("span", chave), criar("small", "próprio"));
    }
    const tirar = botao("×");
    tirar.setAttribute("aria-label", "Remover " + nomeDoAdversario(chave));
    tirar.onclick = () => {
      env.adversarios.splice(i, 1);
      redesenhar();
    };
    chip.append(tirar);
    return chip;
  }

  function campoDeAdversarioProprio(env, redesenhar) {
    const campo = document.createElement("input");
    campo.type = "text";
    campo.placeholder = "Ou digite um adversário próprio e tecle Enter";
    campo.setAttribute("aria-label", "Adicionar adversário próprio");
    campo.onkeydown = (e) => {
      if (e.key !== "Enter") {
        return;
      }
      e.preventDefault();
      const nome = campo.value.trim();
      if (nome && !env.adversarios.includes(nome)) {
        env.adversarios.push(nome);
      }
      campo.value = "";
      redesenhar();
    };
    return campo;
  }

  function blocoDeAdversarios(env) {
    const caixa = criar("div", null, "advs");
    const cabeca = criar("h3");
    const chips = criar("ul", null, "chips");
    const sugerir = botao("Sugerir do terreno", "x");
    sugerir.disabled = !env.terreno || !monstros.length;
    sugerir.title = "Soma mais 5 adversários variados do terreno";
    cabeca.append(criar("span", "Adversários em potencial"), sugerir);
    const desenhar = () => {
      chips.textContent = "";
      if (!env.adversarios.length) {
        chips.append(criar(
          "li",
          "Nenhum ainda. Use “Buscar adversários” ou “Sugerir do terreno”.",
          "hint",
        ));
      }
      env.adversarios.forEach((chave, i) => {
        chips.append(chipDoAdversario(env, chave, i, desenhar));
      });
    };
    const buscar = botao("Buscar adversários", "main");
    buscar.disabled = !monstros.length;
    buscar.onclick = () => abrirBusca(env, desenhar);
    sugerir.onclick = () => {
      const { list } = Forja.pool(monstros, env.terreno, env.tier);
      env.adversarios.push(...variados(list, env.adversarios, 5, env.tier));
      desenhar();
    };
    const juntar = criar("div", null, "addwrap");
    juntar.append(buscar, campoDeAdversarioProprio(env, desenhar));
    caixa.append(cabeca, chips, juntar);
    desenhar();
    return caixa;
  }

  /* ===== retocar: um lápis ao lado de cada campo ===== */

  const LAPIS =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/>' +
    '<path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';

  function entradaDeEdicao(rotulo, opc, valor) {
    let campo;
    if (opc.opcoes) {
      campo = document.createElement("select");
      for (const [v, nome] of opc.opcoes) {
        campo.add(new Option(nome, v));
      }
    } else if (opc.multi) {
      campo = document.createElement("textarea");
      campo.rows = 4;
    } else {
      campo = document.createElement("input");
      campo.type = "text";
    }
    campo.value = valor;
    campo.setAttribute("aria-label", rotulo);
    return campo;
  }

  function abrirEditor(linha, rotulo, valor, opc, salvar) {
    const editor = criar("div", null, "editor");
    const campo = entradaDeEdicao(rotulo, opc, valor);
    const aplicar = botao("Aplicar", "main");
    const cancelar = botao("Cancelar");
    const terminar = () => mostrar(atual, ehExemplo);
    aplicar.onclick = () => {
      const novo = campo.value.trim();
      if (!novo && !opc.vazio) {
        campo.focus();
        return;
      }
      salvar(novo);
      terminar();
    };
    cancelar.onclick = terminar;
    campo.onkeydown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        terminar();
      } else if (e.key === "Enter" && !opc.multi) {
        e.preventDefault();
        aplicar.click();
      }
    };
    const acoes = criar("div", null, "eacts");
    acoes.append(aplicar, cancelar);
    editor.append(criar("small", rotulo, "elabel"), campo);
    if (opc.nota) {
      editor.append(criar("small", opc.nota, "note"));
    }
    editor.append(acoes);
    linha.className = "edrow editing";
    linha.textContent = "";
    linha.append(editor);
    campo.focus();
    if (campo.select && !opc.multi) {
      campo.select();
    }
  }

  // `no` é como o campo aparece, `valor` o texto cru, `opc` descreve a
  // caixa de edição ({multi, opcoes, nota, vazio}) e `salvar(novo)` grava
  // no ambiente. No exemplo não há lápis.
  function retocavel(rotulo, no, valor, opc, salvar, emLinha) {
    const linha = criar("div", null, "edrow" + (emLinha ? " in" : ""));
    linha.append(no);
    if (ehExemplo) {
      return linha;
    }
    const lapis = botao(null, "lapis");
    lapis.title = "Retocar " + rotulo;
    lapis.setAttribute("aria-label", "Retocar " + rotulo);
    lapis.innerHTML = LAPIS;
    lapis.onclick = () => abrirEditor(linha, rotulo, valor, opc, salvar);
    linha.append(lapis);
    return linha;
  }

  /* ===== ficha do ambiente ===== */

  // Um seletor de 1 a 4 (ou de intensidade) no alto da ficha.
  function trocador(titulo, descricao, nome, valores, marcado, aoEscolher) {
    const caixa = criar("div", null, "tiersw");
    const grupo = criar("div", null, "seg");
    caixa.append(criar("span", titulo), grupo);
    grupo.setAttribute("role", "radiogroup");
    grupo.setAttribute("aria-label", descricao);
    for (const valor of valores) {
      const etiqueta = criar("label");
      const opcao = document.createElement("input");
      opcao.type = "radio";
      opcao.name = nome;
      opcao.value = valor;
      opcao.checked = String(marcado) === String(valor);
      opcao.onchange = () => aoEscolher(valor);
      etiqueta.append(opcao, criar("span", String(valor)));
      grupo.append(etiqueta);
    }
    return caixa;
  }

  function mensagemDeTier(tier, trocados) {
    const plural = trocados > 1;
    const quantos = trocados
      ? `, e ${trocados} adversário${plural ? "s" : ""} ` +
        `trocado${plural ? "s" : ""} por ${plural ? "outros" : "outro"} ` +
        `do Tier ${tier}`
      : "";
    return (
      `Tier ${tier}: dificuldade e dano recalculados${quantos}. ` +
      "Os textos foram mantidos."
    );
  }

  function etiquetaDoTipo(env) {
    const etiqueta = criar("span", null, "tag");
    if (ehExemplo) {
      etiqueta.append("Exemplo · ");
    }
    const cenas = Object.keys(CENAS).map((k) => [k, k]);
    const terrenos = [["", "sem terreno"], ...Object.entries(AMB)];
    etiqueta.append(
      retocavel(
        "tipo de cena",
        criar("span", env.cena),
        env.cena,
        { opcoes: cenas },
        (v) => {
          env.cena = v;
        },
        true,
      ),
      " · ",
      retocavel(
        "terreno",
        criar("span", AMB[env.terreno] || "sem terreno"),
        env.terreno || "",
        { opcoes: terrenos, vazio: true },
        (v) => {
          env.terreno = v;
        },
        true,
      ),
      ` · intensidade ${env.int.toLowerCase()}`,
    );
    return etiqueta;
  }

  function topoDaFicha(env) {
    const topo = criar("div", null, "envtop");
    topo.append(etiquetaDoTipo(env));
    const tier = trocador(
      "Tier",
      "Trocar o tier deste ambiente",
      "tiersw",
      [1, 2, 3, 4],
      env.tier,
      (k) => {
        const trocados = trocarTier(env, k);
        aviso = mensagemDeTier(k, trocados);
        mostrar(env, ehExemplo);
      },
    );
    const intensidade = trocador(
      "Intensidade",
      "Trocar a intensidade deste ambiente",
      "intsw",
      Object.keys(INT),
      env.int,
      (k) => {
        env.int = k;
        aviso =
          `Intensidade ${k}: dificuldade e dano recalculados. ` +
          "Textos e adversários foram mantidos.";
        mostrar(env, ehExemplo);
      },
    );
    topo.append(tier, intensidade);
    return topo;
  }

  function numerosDaFicha(env, t) {
    const caixa = criar("div", null, "stats");
    const itens = [
      ["Impulsos", env.impulsos.join(", ")],
      ["Dificuldade", t.dif],
      ["Dano", `${t.dmg[0]} comum · ${t.dmg[1]} forte`],
    ];
    for (const [nome, valor] of itens) {
      const linha = criar("div");
      linha.append(criar("b", nome + ": "), String(valor));
      if (nome !== "Impulsos") {
        caixa.append(linha);
        continue;
      }
      const opc = { vazio: 1, nota: "Separe os impulsos por vírgula." };
      caixa.append(
        retocavel("impulsos", linha, env.impulsos.join(", "), opc, (x) => {
          env.impulsos = x.split(",").map((y) => y.trim()).filter(Boolean);
        }),
      );
    }
    return caixa;
  }

  const NOTA_DOS_NUMEROS =
    "Use {DANO}, {DANO_FORTE} e {DIF} onde o número deve acompanhar " +
    "o tier e a intensidade.";

  function tituloDaHabilidade(h) {
    const medo = h.medo
      ? criar("span", `Gaste ${h.medo} Medo`, "fear")
      : criar("span", "sem custo de Medo", "note");
    const custos = [0, 1, 2, 3].map((k) => {
      return [String(k), k ? `${k} de Medo` : "Sem custo de Medo"];
    });
    const titulo = criar("div", null, "etit");
    titulo.append(
      retocavel("nome da habilidade", criar("b", h.nome), h.nome, {}, (v) => {
        h.nome = v;
      }, true),
      "·",
      retocavel(
        "tipo da habilidade",
        criar("span", h.tipo),
        h.tipo,
        { opcoes: ["Passiva", "Ação", "Reação"].map((k) => [k, k]) },
        (v) => {
          h.tipo = v;
        },
        true,
      ),
      retocavel(
        "Medo gasto",
        medo,
        String(h.medo || 0),
        { opcoes: custos },
        (v) => {
          h.medo = +v;
        },
        true,
      ),
    );
    return titulo;
  }

  function botaoDeRemover(env, i) {
    const remover = botao("Remover habilidade", "x");
    remover.onclick = () => {
      if (remover.textContent !== "Confirmar") {
        remover.textContent = "Confirmar";
        return;
      }
      env.habilidades.splice(i, 1);
      mostrar(env, ehExemplo);
    };
    return remover;
  }

  function blocoDaHabilidade(env, h, i) {
    const fix = fixer(env);
    const bloco = criar("div", null, "efeat");
    const opc = { multi: 1, vazio: 1, nota: NOTA_DOS_NUMEROS };
    bloco.append(
      tituloDaHabilidade(h),
      retocavel("efeito", Cond.enfeitar(criar("p", fix(h.texto))), h.texto,
        opc, (v) => {
          h.texto = v;
        }),
      retocavel(
        "perguntas",
        Cond.enfeitar(criar("p", fix(h.perguntas), "q")),
        h.perguntas,
        opc,
        (v) => {
          h.perguntas = v;
        },
      ),
    );
    if (!ehExemplo) {
      bloco.append(botaoDeRemover(env, i));
    }
    return bloco;
  }

  function novaHabilidade(env) {
    const nova = botao("+ Adicionar habilidade");
    nova.onclick = () => {
      env.habilidades.push({
        nome: "Nova habilidade",
        tipo: "Ação",
        medo: 0,
        texto: "Descreva o efeito.",
        perguntas: "Escreva uma pergunta para a mesa.",
      });
      mostrar(env, ehExemplo);
    };
    return nova;
  }

  function balanco(env, t) {
    const caixa = criar("div", null, "balance");
    const medo = env.habilidades.reduce((soma, h) => soma + h.medo, 0);
    caixa.append(
      criar("b", "Balanceamento: "),
      `Dificuldade ${t.dif} · dano ${t.dmg[0]} / ${t.dmg[1]} · ` +
        `${env.habilidades.length} habilidades · ${medo} de Medo no total.`,
    );
    if (env.habilidades.length < env.esperado) {
      caixa.append(criar(
        "div",
        `Vieram menos habilidades que as ${env.esperado} previstas. ` +
          "Gere de novo.",
        "warn",
      ));
    }
    if (aviso) {
      caixa.append(criar("div", aviso));
      Toast.info(aviso, "flash");
      aviso = "";
    }
    return caixa;
  }

  /* ===== ações da ficha: copiar, baixar, salvar ===== */

  // Sem permissão para copiar, o texto fica numa caixa, já selecionado.
  function mostrarParaCopiar(texto, corpo) {
    let caixa = $("copybox");
    if (!caixa) {
      caixa = document.createElement("textarea");
      caixa.id = PREFIXO + "copybox";
      corpo.append(caixa);
    }
    caixa.value = texto;
    caixa.select();
  }

  function botaoDeCopiar(env, corpo) {
    const copiarTexto = botao("Copiar texto");
    copiarTexto.onclick = async () => {
      const conteudo = comoTexto(env);
      try {
        await navigator.clipboard.writeText(conteudo);
        copiarTexto.textContent = "Copiado";
        Toast.sucesso("Ambiente copiado.", "copy");
      } catch {
        mostrarParaCopiar(conteudo, corpo);
      }
    };
    return copiarTexto;
  }

  function blocosDaImagem(env, t) {
    const fix = fixer(env);
    const adversarios = env.adversarios.map(nomeDoAdversario).join(", ");
    const resumo =
      `Impulsos: ${env.impulsos.join(", ")}\n` +
      `Dificuldade: ${t.dif}\n` +
      "Adversários em potencial: " + (adversarios || "à escolha do mestre");
    const habilidades = env.habilidades.flatMap((h) => {
      const medo = h.medo ? ` · Gaste ${h.medo} Medo` : "";
      return [
        { linha: 1 },
        { titulo: `${h.nome} · ${h.tipo}${medo}`, texto: fix(h.texto) },
        { texto: fix(h.perguntas), italico: 1, cor: "cinza" },
      ];
    });
    return [
      { texto: env.descricao, italico: 1, cor: "cinza" },
      { texto: resumo },
      ...habilidades,
    ];
  }

  function botaoDeImagem(env, t) {
    const imagem = botao("Baixar imagem");
    imagem.onclick = () => {
      const selo =
        `Tier ${env.tier} · ${env.cena} · ${AMB[env.terreno] || ""} · ` +
        `intensidade ${env.int.toLowerCase()}`;
      baixarPNG($("sheet"), {
        min: 760,
        max: 1100,
        nome: env.nome,
        selo,
        blocos: blocosDaImagem(env, t),
      });
    };
    return imagem;
  }

  // Guardar de novo um ambiente já guardado troca o item antigo.
  async function guardar(env) {
    const at = await guardados.add(clonar(env));
    if (itemSalvo) {
      const antigo = itemSalvo;
      itemSalvo = null;
      Mesa.regravado(antigo.at, at);
      await antigo.remove().catch(() => {});
    }
  }

  function botaoDeSalvar(env) {
    const salvar = botao(itemSalvo ? "Salvar alterações" : "Salvar", "main");
    salvar.onclick = async () => {
      salvar.disabled = true;
      try {
        await guardar(env);
        salvar.textContent = "Salvo";
        Toast.sucesso("Ambiente salvo.", "save");
      } catch {
        salvar.disabled = false;
        $("status").textContent =
          "Não foi possível salvar. Copie o texto para não perder.";
      }
    };
    return salvar;
  }

  function acoesDaFicha(env, t, corpo) {
    const acoes = criar("div", null, "actions");
    const copiarTexto = botaoDeCopiar(env, corpo);
    const imagem = botaoDeImagem(env, t);
    acoes.append(botaoDeSalvar(env), copiarTexto, imagem);
    Menu.mais(acoes, [copiarTexto, imagem]);
    return acoes;
  }

  function corpoDaFicha(env, t) {
    const fix = fixer(env);
    const corpo = criar("div", null, "envbody");
    corpo.append(
      retocavel(
        "nome do ambiente",
        criar("h2", env.nome),
        env.nome,
        {},
        (v) => {
          env.nome = v;
        },
      ),
      retocavel(
        "descrição",
        criar("p", env.descricao, "desc"),
        env.descricao,
        { multi: 1, vazio: 1 },
        (v) => {
          env.descricao = v;
        },
      ),
      numerosDaFicha(env, t),
      blocoDeAdversarios(env),
      criar("h3", "Habilidades"),
    );
    env.habilidades.forEach((h, i) => {
      corpo.append(blocoDaHabilidade(env, h, i));
    });
    if (!ehExemplo) {
      corpo.append(novaHabilidade(env));
    }
    corpo.append(balanco(env, t));
    if (!ehExemplo) {
      corpo.append(acoesDaFicha(env, t, corpo));
    }
    return corpo;
  }

  function mostrar(env, exemplo) {
    atual = env;
    ehExemplo = !!exemplo;
    Mesa.local(env);
    const folha = $("sheet");
    const t = tabela(env.tier, env.int);
    folha.textContent = "";
    folha.append(topoDaFicha(env), corpoDaFicha(env, t));
  }

  /* ===== ambientes guardados ===== */

  function linhaDoGuardado(item, env) {
    const linha = criar("div", null, "saved-row");
    const rotulo = `${env.nome} · Tier ${env.tier} · ${env.cena || env.tipo}`;
    const abrir = botao(rotulo);
    const excluir = botao("Excluir", "x");
    abrir.onclick = () => {
      itemSalvo = item;
      mostrar(normalizar(clonar(env)));
      Gravar.entrar($("sheet"));
      Mesa.ver($("sheet"));
    };
    excluir.onclick = async () => {
      if (excluir.textContent === "Excluir") {
        excluir.textContent = "Confirmar";
        return;
      }
      try {
        await item.remove();
      } catch {
        $("status").textContent = "Não foi possível excluir. Tente de novo.";
      }
    };
    linha.append(abrir, excluir);
    return linha;
  }

  function desenharGuardados(itens, estado) {
    $("savedNote").textContent = estado;
    const lista = $("list");
    lista.textContent = "";
    if (!itens.length) {
      lista.append(
        criar("p", "Os ambientes que você salvar aparecem aqui.", "hint"),
      );
      return;
    }
    for (const item of itens) {
      const env = item.data;
      if (env && env.nome) {
        lista.append(linhaDoGuardado(item, env));
      }
    }
  }

  /* ===== gerar: Gemini com chave própria, ou copiar e colar ===== */

  let cancelar = null;
  let pendente = null;

  function atualizarBotaoPrincipal() {
    const comChave = !!Gemini.chave();
    $("go").textContent = comChave
      ? "Gerar ambiente com o Gemini"
      : "1. Copiar pedido para a IA";
    $("manual").hidden = comChave;
  }

  function concluir(env, mensagem) {
    itemSalvo = null;
    mostrar(env);
    Gravar.entrar($("sheet"));
    $("status").textContent = mensagem;
    if (innerWidth <= 1180) {
      Mesa.ver($("sheet"));
    }
  }

  async function perguntarAoGemini(conteudo, sinal) {
    const modelo = Gemini.modelo() || MODELO_PADRAO;
    const url =
      `${BASE_DO_GEMINI}models/${encodeURIComponent(modelo)}:generateContent`;
    const resposta = await fetch(url, {
      method: "POST",
      signal: sinal,
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": Gemini.chave(),
      },
      body: JSON.stringify({
        contents: [{ parts: [{ text: conteudo }] }],
        generationConfig: { response_mime_type: "application/json" },
      }),
    });
    if (!resposta.ok) {
      throw await erroDoGemini(resposta);
    }
    const dados = await resposta.json();
    const partes = dados.candidates?.[0]?.content?.parts || [];
    return partes.map((x) => (x.thought ? "" : x.text || "")).join("");
  }

  async function erroDoGemini(resposta) {
    if (resposta.status === 429) {
      return new Error(
        "Limite de uso da sua chave atingido. Tente mais tarde.",
      );
    }
    const detalhe = await resposta.json().then(
      (j) => j.error && j.error.message,
      () => "",
    );
    const padrao = "Confira a chave e o modelo.";
    return new Error(
      `O Gemini recusou o pedido (${resposta.status}). ${detalhe || padrao}`,
    );
  }

  function mensagemDeFalha(erro) {
    if (erro.name === "AbortError") {
      return "";
    }
    if (erro instanceof TypeError) {
      return "Sem conexão com o Gemini. Verifique a internet.";
    }
    return erro.message;
  }

  async function gerarComOGemini(desc, c) {
    cancelar = new AbortController();
    $("go").disabled = true;
    $("stop").hidden = false;
    $("status").textContent = "Forjando com o Gemini…";
    try {
      const texto = pedido(desc, c);
      const conteudo = await perguntarAoGemini(texto, cancelar.signal);
      const env = montarFicha(lerJson(conteudo), c);
      if (!env) {
        throw new Error(
          "A resposta veio incompleta. Clique em Gerar para tentar de novo.",
        );
      }
      concluir(env, "Pronto.");
    } catch (erro) {
      $("status").textContent = mensagemDeFalha(erro);
    } finally {
      $("go").disabled = false;
      $("stop").hidden = true;
    }
  }

  // Devolve o motivo de não poder gerar, ou "" se pode.
  function faltaAlgo(desc, c) {
    if (!desc) {
      $("local").focus();
      return "Descreva o local primeiro.";
    }
    if (!c.terreno) {
      // As opções originais ficam escondidas: quem se vê é a lista.
      $("terrenos").parentElement.querySelector("select.lista").focus();
      return "Escolha o terreno: é dele que saem os adversários.";
    }
    if (!monstros.length) {
      return "O bestiário ainda não carregou. Recarregue a página.";
    }
    return "";
  }

  async function copiarPedido(desc, c) {
    pendente = c;
    const conteudo = pedido(desc, c);
    try {
      await navigator.clipboard.writeText(conteudo);
      $("status").textContent =
        "Pedido copiado. Cole num chat de IA e traga a resposta abaixo.";
    } catch {
      if (!$("resp").value.trim()) {
        $("resp").value = conteudo;
        $("resp").select();
      }
      $("status").textContent =
        "Copie o pedido selecionado e depois troque o texto pela resposta da IA.";
    }
  }

  async function aoEnviar(e) {
    e.preventDefault();
    const desc = $("local").value.trim();
    const c = contexto();
    const motivo = faltaAlgo(desc, c);
    if (motivo) {
      $("status").textContent = motivo;
      return;
    }
    if (Gemini.chave()) {
      return gerarComOGemini(desc, c);
    }
    return copiarPedido(desc, c);
  }

  function aoMontar() {
    const env = montarFicha(lerJson($("resp").value), pendente || contexto());
    if (!env) {
      $("status").textContent =
        "Não entendi a resposta. Cole o JSON completo que a IA devolveu.";
      return;
    }
    concluir(env, "Pronto.");
  }

  /* ===== exemplo inicial ===== */

  const NOME_DO_EXEMPLO = "Ponte das Lanternas Mortas";

  function mostrarExemplo() {
    const candidatos = ["Harpy", "dh:Giant Eagle", "Wyvern"];
    mostrar({
      v: 2,
      nome: NOME_DO_EXEMPLO,
      descricao:
        "Uma ponte de cordas sobre um abismo, iluminada por lanternas que " +
        "se apagam sozinhas.",
      cena: "Travessia",
      terreno: "montanha",
      tier: 1,
      int: "Branda",
      esperado: 3,
      impulsos: ["separar o grupo", "testar a coragem"],
      adversarios: candidatos.filter((chave) => porNomeEn(chave)),
      habilidades: [
        {
          tipo: "Passiva",
          medo: 0,
          nome: "Tábuas podres",
          texto: "Cruzar exige uma Contagem Regressiva de Progresso (4).",
          perguntas: "Quem construiu esta ponte, e por que a abandonou?",
        },
        {
          tipo: "Ação",
          medo: 0,
          nome: "Rajada",
          texto:
            "Um personagem faz uma rolagem de reação de Agilidade. Se " +
            "falhar, sofre {DANO} de dano físico ao bater nas cordas.",
          perguntas: "O que o vento carrega até vocês?",
        },
        {
          tipo: "Reação",
          medo: 1,
          nome: "Escuridão súbita",
          texto:
            "Quando alguém falha com Medo, as lanternas se apagam. Todos " +
            "ficam Vulneráveis até alguém reacender uma delas.",
          perguntas: "Que voz se ouve no escuro?",
        },
      ],
    }, true);
  }

  // O bestiário carrega depois: refaz o exemplo se ainda for ele na tela.
  function carregarBestiario() {
    Forja.load()
      .then((lista) => {
        monstros = lista;
        if (atual && atual.nome === NOME_DO_EXEMPLO) {
          mostrarExemplo();
        }
      })
      .catch(() => {
        $("status").textContent =
          "Não consegui carregar o bestiário (srd.js). Confira se os " +
          "arquivos srd.js e dh.js estão na mesma pasta do site.";
      });
  }

  /* ===== início ===== */

  montarOpcoes();
  $("form").addEventListener("change", atualizarDicas);
  atualizarDicas();
  guardados = Conta.store("ambientes", "env", desenharGuardados);
  Gemini.ligar(PREFIXO, atualizarBotaoPrincipal);
  $("stop").onclick = () => cancelar && cancelar.abort();
  $("form").addEventListener("submit", aoEnviar);
  $("mount").onclick = aoMontar;
  mostrarExemplo();
  carregarBestiario();
})();
