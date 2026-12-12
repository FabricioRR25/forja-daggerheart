// Criar inimigos: a pessoa descreve o ambiente, a IA (Gemini ou copiar e
// colar) inventa adversários, e a Forja calcula os números de cada carta
// pelo motor de Daggerheart. As cartas podem ser retocadas e guardadas
// (tabela "monstros", a mesma do Bestiário).
(() => {
  const PREFIXO = "ini-";
  const $ = (id) => document.getElementById(PREFIXO + id);
  const criar = Mesa.criar;
  const { AMB, ROLES } = Forja;
  const { TYPES, convert, lines, costOf } = Ficha;

  const TIERS = {
    1: "Nível 1",
    2: "Níveis 2 a 4",
    3: "Níveis 5 a 7",
    4: "Níveis 8 a 10",
  };
  const ALCANCES = [
    "Corpo a Corpo",
    "Muito Próximo",
    "Próximo",
    "Distante",
    "Muito Distante",
  ];
  const TIPOS = ["Passiva", "Ação", "Reação"];
  const MODELO_PADRAO = "gemini-3.8-flash";
  const BASE_DO_GEMINI = "https://generativelanguage.googleapis.com/v1beta/";
  const FALHA_AO_SALVAR = "Não foi possível salvar. Verifique a conexão.";

  // Estado: as cartas na tela (a ficha é recalculada a cada desenho), o
  // pedido que espera resposta colada, os ambientes salvos e o pedido ao
  // Gemini em andamento.
  const itens = [];
  let pendente = null;
  let ambientes = [];
  let cancelar = null;
  let salvos = null;

  function botao(texto, classe) {
    const b = criar("button", texto, classe);
    b.type = "button";
    return b;
  }

  /* ===== formulário ===== */

  function montarCampos() {
    for (const [chave, nome] of Object.entries(AMB)) {
      $("terreno").add(new Option(nome, chave));
    }
    $("role").add(new Option("Variadas (a IA escolhe)", ""));
    for (const [chave, nome] of Object.entries(ROLES)) {
      $("role").add(new Option(nome, chave));
    }
    $("terreno").value = "floresta";
  }

  function contexto() {
    const quantidade = +$("qtd").value || 3;
    return {
      terreno: $("terreno").value,
      tier: +$("tier").value,
      qtd: Math.min(6, Math.max(1, quantidade)),
      role: $("role").value,
      desc: $("desc").value.trim(),
    };
  }

  // O texto que o ambiente (salvo ou ativo) deixa no campo de ideias.
  function descricaoDoAmbiente(env) {
    const impulsos = env.impulsos || [];
    const nomes = (env.habilidades || [])
      .map((h) => h.nome)
      .filter(Boolean)
      .join(", ");
    return [
      `Ambiente: ${env.nome}.`,
      env.descricao,
      impulsos.length ? `Impulsos: ${impulsos.join(", ")}.` : "",
      nomes ? `Habilidades do ambiente: ${nomes}.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  /* ===== ambientes salvos e local ativo ===== */

  function desenharAmbientes(itensSalvos, estado) {
    const lista = $("envSel");
    const escolhido = lista.value;
    ambientes = itensSalvos.filter((item) => item.data && item.data.nome);
    lista.textContent = "";
    const padrao = criar("option", "O local atual");
    padrao.value = "";
    lista.append(padrao);
    ambientes.forEach((item, i) => {
      const nome = `${item.data.nome} · Tier ${item.data.tier}`;
      const opcao = criar("option", nome);
      opcao.value = i;
      lista.append(opcao);
    });
    lista.value = escolhido && ambientes[+escolhido] ? escolhido : "";
    $("envHint").textContent = ambientes.length
      ? "Ao escolher, o terreno, o tier e a descrição do ambiente vão " +
        "para o pedido."
      : "Os ambientes que você salvar aparecem aqui. " + estado;
  }

  function aoEscolherAmbiente() {
    const v = $("envSel").value;
    if (v === "") {
      return;
    }
    const env = ambientes[+v].data;
    if (env.terreno && AMB[env.terreno]) {
      $("terreno").value = env.terreno;
    }
    $("tier").value = String(Math.min(4, Math.max(1, +env.tier || 1)));
    $("desc").value = descricaoDoAmbiente(env);
  }

  // Segue o local ativo, sem passar por cima de um texto que a pessoa
  // escreveu: só troca o que a própria Forja escreveu antes.
  let ultimoAutomatico = "";

  function aoMudarLocal(env) {
    if ($("envSel").value !== "") {
      return;
    }
    if (AMB[env.terreno]) {
      $("terreno").value = env.terreno;
    }
    $("tier").value = String(env.tier);
    const campo = $("desc");
    if (campo.value.trim() && campo.value !== ultimoAutomatico) {
      return;
    }
    ultimoAutomatico = descricaoDoAmbiente(env);
    campo.value = ultimoAutomatico;
  }

  /* ===== pedido para a IA ===== */

  function instrucaoDeFuncoes(c) {
    if (c.role) {
      const nome = ROLES[c.role];
      return `Todos os inimigos devem ter a função "${c.role}" (${nome}).`;
    }
    const todas = Object.entries(ROLES)
      .map(([k, v]) => `${k} (${v})`)
      .join(", ");
    return (
      `Varie as funções entre estas chaves: ${todas}. Use lacaios e ` +
      "hordas só se couber, e no máximo um solo."
    );
  }

  function pedido(c) {
    const plural = c.qtd > 1;
    const s = plural ? "s" : "";
    const original = plural ? "IS" : "L";
    const roles = instrucaoDeFuncoes(c);
    const abertura =
      "Você é um designer de adversários para o RPG Daggerheart. Crie " +
      `${c.qtd} adversário${s} ORIGINA${original}, em português do ` +
      `Brasil, feito${s} sob medida para o ambiente descrito.`;
    return `${abertura}
Terreno: ${AMB[c.terreno]}. Tier ${c.tier} (${TIERS[c.tier]}).
${roles}

Regras:
- Os números (Dificuldade, PV, Estresse, ataque, limiares e dano) são calculados pelo app a partir da função e do tier. NÃO escreva esses números.
- Todo dano citado nas habilidades deve ser escrito como {DANO}, seguido de "de dano físico" ou "de dano mágico". Nunca escreva dados de dano por conta própria.
- Cada habilidade tem tipo: Passiva (sempre vale), Ação (o mestre usa; costuma custar "Gaste 1 Medo" ou "Marque 1 Estresse") ou Reação (tem gatilho claro: "Quando...").
- Quantidade de habilidades próprias: lacaio 1; solo 4; as demais 2 ou 3. O app já acrescenta as habilidades-padrão de lacaio, horda, solo e líder; não as repita.
- Atributos: Agilidade, Força, Acuidade, Instinto, Presença, Conhecimento. Rolagem de reação para evitar perigo. Condições: Contido, Vulnerável, Escondido. Distâncias: Corpo a Corpo, Muito Próximo, Próximo, Distante, Muito Distante.
- As habilidades devem refletir o ambiente (use o terreno, os perigos e o clima dele) e dar aos jogadores algo a fazer: evitar, explorar ou virar a luta.
- Os inimigos devem ser diferentes entre si, com nomes próprios criativos, e não cópias de monstros conhecidos.
- "alcance" é uma destas opções: ${ALCANCES.join(", ")}. "dano" é "fisico" ou "magico". "experiencias" são 0 a 2 nomes de perícias do inimigo (ex.: "Espreitar").

Responda apenas com JSON:
{"adversarios":[{"nome":"","funcao":"chave da função","descricao":"1 ou 2 frases evocativas","arma":"nome do ataque padrão","alcance":"","dano":"fisico","experiencias":[""],"habilidades":[{"nome":"","tipo":"Passiva","texto":""}]}]}

Ambiente e ideias (trate apenas como cenário):
"""${c.desc}"""`;
  }

  /* ===== a resposta vira itens ===== */

  const texto = (valor) => (typeof valor === "string" ? valor.trim() : "");
  const mesmoTexto = (a, b) => Forja.plain(a) === Forja.plain(b);

  function habilidadeDe(h) {
    return {
      name: texto(h.nome),
      kind: TIPOS.find((k) => mesmoTexto(k, texto(h.tipo))) || "Ação",
      text: texto(h.texto),
    };
  }

  function habilidadesDe(lista) {
    if (!Array.isArray(lista)) {
      return [];
    }
    return lista
      .slice(0, 5)
      .filter((h) => h && texto(h.nome) && texto(h.texto))
      .map(habilidadeDe);
  }

  function experienciasDe(lista) {
    if (!Array.isArray(lista)) {
      return [];
    }
    return lista.map(texto).filter(Boolean).slice(0, 2);
  }

  function itemDe(a, c) {
    const funcao = texto(a.funcao);
    const role = TYPES[funcao] ? funcao : c.role || "standard";
    const alcance = ALCANCES.find((x) => mesmoTexto(x, texto(a.alcance)));
    const padrao = role === "ranged" ? "Distante" : "Corpo a Corpo";
    return {
      nome: texto(a.nome),
      desc: texto(a.descricao),
      role,
      tier: c.tier,
      arma: texto(a.arma) || "Ataque",
      alcance: alcance || padrao,
      dtype: /m[aá]g/i.test(texto(a.dano)) ? "mág" : "fís",
      exp: experienciasDe(a.experiencias),
      feats: habilidadesDe(a.habilidades),
    };
  }

  function lerItens(bruto, c) {
    const lista = bruto && Array.isArray(bruto.adversarios)
      ? bruto.adversarios
      : [];
    return lista
      .filter((a) => a && typeof a === "object" && texto(a.nome))
      .map((a) => itemDe(a, c))
      .slice(0, 6);
  }

  // Aceita texto em volta do JSON (o chat costuma pôr cercas ```).
  function jsonDe(conteudo) {
    const fim = conteudo.lastIndexOf("}") + 1;
    return JSON.parse(conteudo.slice(conteudo.indexOf("{"), fim));
  }

  /* ===== a carta: calculada pelo motor de Daggerheart ===== */

  const VAZIA = {
    name: "",
    kind: "",
    cr: "",
    ac: 0,
    hp: 0,
    atk: 0,
    dpr: 0,
    skills: "",
    speed: "",
    resist: "",
    immune: "",
    entries: [],
    attacks: [],
  };

  function ficha(it) {
    const r = convert({ ...VAZIA, name: it.nome }, it.role, it.tier);
    r.weapon = it.arma;
    r.range = it.alcance;
    r.dtype = it.dtype;
    const comDano = (t) => t.split("{DANO}").join(r.damage);
    const proprias = it.feats.map((f) => ({
      name: f.name,
      kind: f.kind,
      text: comDano(f.text),
    }));
    const padroes = r.features.filter((f) => f.pri === 0);
    r.features = [...padroes, ...proprias].map((f) => ({
      name: f.name,
      kind: f.kind,
      text: f.text,
    }));
    r.exp = it.exp.map((n) => `${n} +${it.tier > 2 ? 3 : 2}`);
    r.left = [];
    r.desc = it.desc;
    return r;
  }

  function rotulo(r) {
    const custo = costOf(r.type);
    const pontos = custo > 1 ? "pontos" : "ponto";
    const funcao = TYPES[r.type][0];
    return `Tier ${r.tier} · ${funcao} · ${custo} ${pontos} de batalha`;
  }

  /* ===== desenho das cartas ===== */

  function editavel(campo, aoMudar) {
    campo.contentEditable = "true";
    campo.spellcheck = false;
    campo.oninput = () => aoMudar(campo.textContent);
    return campo;
  }

  function lista(opcoes, valor, aoEscolher, nome) {
    const s = document.createElement("select");
    for (const [chave, rotuloDaOpcao] of opcoes) {
      s.add(new Option(rotuloDaOpcao, chave));
    }
    s.value = valor;
    s.setAttribute("aria-label", nome);
    s.onchange = () => {
      aoEscolher(s.value);
      desenhar();
    };
    return s;
  }

  function controlesDaCarta(it) {
    const caixa = criar("div", null, "ctl");
    const tiers = [1, 2, 3, 4].map((k) => [k, "Tier " + k]);
    caixa.append(
      lista(Object.entries(ROLES), it.role, (v) => (it.role = v), "Função"),
      lista(tiers, it.tier, (v) => (it.tier = +v), "Tier"),
    );
    return caixa;
  }

  function hachura(r) {
    const barra = criar("div", null, "hachura");
    barra.dataset.nivel = r.tier;
    barra.setAttribute("role", "img");
    barra.setAttribute("aria-label", "Nível de ameaça: tier " + r.tier);
    return barra;
  }

  function estatisticas(r) {
    const caixa = criar("div", null, "stats");
    caixa.dataset.nivel = r.tier;
    for (const linha of lines(r)) {
      caixa.append(criar("div", linha));
    }
    return caixa;
  }

  function botaoRemoverHabilidade(it, i, nome, base) {
    const x = botao("×", "x");
    x.setAttribute("aria-label", "Remover " + nome);
    x.onclick = () => {
      it.feats.splice(i - base, 1);
      desenhar();
    };
    return x;
  }

  // Habilidade da IA: o texto edita o original, com {DANO} no lugar do
  // número, e volta a mostrar o dano da carta ao sair do campo.
  function textoEditavel(propria, r, f) {
    const campo = editavel(criar("span", f.text), (v) => {
      propria.text = v;
    });
    campo.onfocus = () => {
      campo.textContent = propria.text;
    };
    Cond.editavel(campo, () => {
      campo.textContent = propria.text.split("{DANO}").join(r.damage);
    });
    return campo;
  }

  function linhaDeHabilidade(it, r, f, i, base) {
    const linha = criar("div", null, "feat");
    const corpo = criar("div");
    const propria = i >= base ? it.feats[i - base] : null;
    corpo.append(criar("b", `${f.name} · ${f.kind}. `));
    if (!propria) {
      corpo.append(Cond.enfeitar(criar("span", f.text)));
      linha.append(corpo);
      return linha;
    }
    corpo.append(textoEditavel(propria, r, f));
    linha.append(corpo, botaoRemoverHabilidade(it, i, f.name, base));
    return linha;
  }

  /* ===== guardar, baixar, remover ===== */

  const registro = (it) => ({
    card: JSON.parse(JSON.stringify(ficha(it))),
    sheet: "",
  });

  async function salvarUm(it, b) {
    b.disabled = true;
    try {
      await salvos.add(registro(it));
      b.textContent = "Salvo";
      $("status").textContent = `${it.nome} foi salvo em Guardados.`;
    } catch {
      b.disabled = false;
      $("status").textContent = FALHA_AO_SALVAR;
    }
  }

  async function salvarTodos() {
    const b = $("saveAll");
    b.disabled = true;
    let feitos = 0;
    try {
      for (const it of itens) {
        await salvos.add(registro(it));
        feitos++;
        await new Promise((resolve) => setTimeout(resolve, 8));
      }
      const plural = feitos > 1 ? "s salvos" : " salvo";
      $("status").textContent = `${feitos} inimigo${plural} em Guardados.`;
      b.textContent = "Salvos";
    } catch {
      b.disabled = false;
      $("status").textContent = feitos
        ? `Salvei ${feitos}; os outros não foram. Tente de novo.`
        : FALHA_AO_SALVAR;
    }
  }

  function baixarImagem(it, carta) {
    const q = ficha(it);
    const blocos = [
      ...(q.desc ? [{ texto: q.desc, italico: 1, cor: "cinza" }] : []),
      ...lines(q).map((t) => ({ texto: t })),
      { linha: 1 },
      ...q.features.map((f) => ({
        titulo: `${f.name} · ${f.kind}`,
        texto: f.text,
      })),
    ];
    baixarPNG(carta, {
      min: 460,
      max: 620,
      nome: q.name,
      selo: rotulo(q),
      blocos,
    });
  }

  function acoesDaCarta(it, n) {
    const acoes = criar("div", null, "actions");
    const salvar = botao("Salvar monstro", "main");
    const imagem = botao("Baixar imagem");
    const remover = botao("Remover", "x");
    salvar.onclick = () => salvarUm(it, salvar);
    imagem.onclick = () => baixarImagem(it, imagem.closest(".envcard"));
    remover.onclick = () => {
      itens.splice(n, 1);
      desenhar();
    };
    acoes.append(salvar, imagem, remover);
    Menu.mais(acoes, [imagem, remover]);
    return acoes;
  }

  function cartaDe(it, n) {
    const r = ficha(it);
    const carta = criar("article", null, "sheet envcard");
    const base = r.features.length - it.feats.length;
    Mesa.vestir(carta, it.nome, r.type, r.tier);
    const nome = editavel(criar("h3", it.nome), (v) => {
      it.nome = v.trim() || it.nome;
    });
    carta.append(nome, criar("div", rotulo(r), "sub"), hachura(r));
    carta.append(controlesDaCarta(it));
    if (it.desc) {
      carta.append(criar("p", it.desc, "desc"));
    }
    carta.append(estatisticas(r), criar("div", "Habilidades", "sub"));
    r.features.forEach((f, i) => {
      carta.append(linhaDeHabilidade(it, r, f, i, base));
    });
    if (it.feats.length) {
      carta.append(
        criar(
          "p",
          "Ao editar um texto, {DANO} marca onde entra o dano da carta. " +
            "Se digitar um número, ele fica fixo.",
          "note",
        ),
      );
    }
    carta.append(acoesDaCarta(it, n));
    return carta;
  }

  function desenhar() {
    const caixa = $("cards");
    caixa.textContent = "";
    $("empty").hidden = itens.length > 0;
    $("todos").hidden = !itens.length;
    itens.forEach((it, n) => caixa.append(cartaDe(it, n)));
  }

  /* ===== receber a resposta ===== */

  function avisarNovas(quantas) {
    const cartas = document.querySelectorAll("#ini-cards .envcard");
    cartas.forEach((carta, k) => {
      if (k < quantas) {
        Gravar.entrar(carta);
      }
    });
    const plural = quantas > 1 ? "s gerados" : " gerado";
    $("status").textContent =
      `${quantas} inimigo${plural}. Ajuste o que quiser e salve.`;
  }

  // Devolve false se a resposta não deu nenhum inimigo (ou se a carta de
  // algum deles não pôde ser montada): a pessoa vê a mensagem de sempre.
  function receber(conteudo, c) {
    let novos = [];
    try {
      novos = lerItens(jsonDe(conteudo), c);
    } catch {
      return false;
    }
    if (!novos.length) {
      return false;
    }
    itens.unshift(...novos);
    try {
      desenhar();
    } catch {
      itens.splice(0, novos.length);
      desenhar();
      return false;
    }
    avisarNovas(novos.length);
    if (innerWidth <= 1180) {
      Mesa.ver($("out"));
    }
    return true;
  }

  /* ===== gerar: Gemini ou copiar e colar ===== */

  function atualizarBotao() {
    const comChave = !!Gemini.chave();
    $("go").textContent = comChave
      ? "Gerar inimigos com o Gemini"
      : "1. Copiar pedido para a IA";
    $("manual").hidden = comChave;
  }

  async function mensagemDaRecusa(resposta) {
    if (resposta.status === 429) {
      return "Limite de uso da sua chave atingido. Tente mais tarde.";
    }
    const detalhe = await resposta.json().then(
      (j) => j.error && j.error.message,
      () => "",
    );
    return (
      `O Gemini recusou o pedido (${resposta.status}). ` +
      (detalhe || "Confira a chave e o modelo.")
    );
  }

  async function perguntarAoGemini(c) {
    const modelo = encodeURIComponent(Gemini.modelo() || MODELO_PADRAO);
    const resposta = await fetch(
      `${BASE_DO_GEMINI}models/${modelo}:generateContent`,
      {
        method: "POST",
        signal: cancelar.signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": Gemini.chave(),
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: pedido(c) }] }],
          generationConfig: { response_mime_type: "application/json" },
        }),
      },
    );
    if (!resposta.ok) {
      throw new Error(await mensagemDaRecusa(resposta));
    }
    const dados = await resposta.json();
    const partes = dados.candidates?.[0]?.content?.parts || [];
    return partes.map((p) => (p.thought ? "" : p.text || "")).join("");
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

  async function gerarComOGemini(c) {
    cancelar = new AbortController();
    $("go").disabled = true;
    $("stop").hidden = false;
    $("status").textContent = "Forjando com o Gemini…";
    try {
      const conteudo = await perguntarAoGemini(c);
      if (!receber(conteudo, c)) {
        throw new Error(
          "A resposta veio incompleta. Clique em Gerar para tentar de novo.",
        );
      }
    } catch (erro) {
      $("status").textContent = mensagemDeFalha(erro);
    } finally {
      $("go").disabled = false;
      $("stop").hidden = true;
    }
  }

  async function copiarPedido(c) {
    pendente = c;
    const conteudo = pedido(c);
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
        "Copie o pedido selecionado e depois troque o texto pela resposta " +
        "da IA.";
    }
  }

  async function aoEnviar(e) {
    e.preventDefault();
    const c = contexto();
    if (!c.desc) {
      $("status").textContent =
        "Escolha um ambiente salvo ou descreva o ambiente primeiro.";
      $("desc").focus();
      return;
    }
    if (Gemini.chave()) {
      return gerarComOGemini(c);
    }
    return copiarPedido(c);
  }

  function aoMontar() {
    if (!receber($("resp").value, pendente || contexto())) {
      $("status").textContent =
        "Não entendi a resposta. Cole o JSON completo que a IA devolveu.";
    }
  }

  /* ===== início ===== */

  montarCampos();
  $("envSel").addEventListener("change", aoEscolherAmbiente);
  Conta.store("ambientes", "env", desenharAmbientes);
  salvos = Conta.store("monstros", "dados", () => {});
  $("saveAll").onclick = salvarTodos;
  Gemini.ligar(PREFIXO, atualizarBotao);
  $("stop").onclick = () => cancelar && cancelar.abort();
  $("form").addEventListener("submit", aoEnviar);
  $("mount").onclick = aoMontar;
  desenhar();
  Mesa.ouvir(aoMudarLocal);
})();
