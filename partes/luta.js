// Luta: os monstros que o mestre juntou, a quantidade de cada um e o
// orçamento de pontos de batalha. Fica guardada no navegador (chave "enc").
const Luta = (() => {
  const { TYPES, T, clamp, costOf, budget, tierOfLevel } = Ficha;
  const porId = (id) => document.getElementById(id);
  const CHAVE = "enc";
  const MAXIMO_POR_CARTA = 20;

  function ler() {
    let guardado = null;
    try {
      guardado = JSON.parse(localStorage.getItem(CHAVE));
    } catch {
      guardado = null;
    }
    const itens = Array.isArray(guardado) ? guardado : [];
    return itens
      .filter((item) => item && Object.hasOwn(T, item.type))
      .map((item) => ({ ...item, qty: Math.max(1, Number(item.qty) || 1) }));
  }

  let itens = ler();

  function guardar() {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(itens));
    } catch {
      // Sem armazenamento: a luta vale só até fechar a página.
    }
  }

  const pontos = (n) => n + (n > 1 ? " pontos" : " ponto");

  /* ===== resumo: barra, total e etiqueta do topo ===== */

  function opcoesDeDificuldade() {
    return {
      easy: porId("bes-easy").checked,
      hard: porId("bes-hard").checked,
      plus: porId("bes-plus").checked,
    };
  }

  function calcular() {
    const pcs = clamp(Number(porId("bes-pcs").value) || 4, 1, 8);
    const nivel = tierOfLevel(Number(porId("bes-level").value));
    const resultado = budget(itens, pcs, nivel, opcoesDeDificuldade());
    return { pcs, ...resultado };
  }

  function desenharBarra(gasto, total) {
    const barra = porId("bes-fill");
    barra.style.width = clamp((gasto / total) * 100, 0, 100) + "%";
    barra.style.background = gasto > total ? "var(--warn)" : "var(--accent)";
  }

  function situacao(gasto, total) {
    if (gasto > total) {
      const frase = `Passou ${gasto - total}: a luta está acima do orçamento.`;
      return [frase, "warn"];
    }
    if (gasto < total) {
      return [`Sobram ${total - gasto}.`, ""];
    }
    return ["Luta no orçamento.", ""];
  }

  function desenharTotal({ b: total, spent: gasto, why: motivos }) {
    const caixa = porId("bes-total");
    caixa.textContent = "";
    const [frase, classe] = situacao(gasto, total);
    caixa.append(
      Mesa.criar("b", `${gasto} de ${total} pontos. `),
      Mesa.criar("span", frase, classe),
      Mesa.criar("div", motivos.join(", "), "note"),
    );
    if (porId("bes-plus").checked) {
      const lembrete = "Lembre de somar +1d4 (ou +2) ao dano de todos.";
      caixa.append(Mesa.criar("div", lembrete, "note"));
    }
  }

  function desenharEtiqueta(gasto, total) {
    const etiqueta = porId("bes-chip");
    etiqueta.textContent = `Luta: ${gasto} de ${total}`;
    etiqueta.append(Mesa.criar("span", " pontos", "largo"));
    etiqueta.classList.toggle("over", gasto > total);
  }

  /* ===== cartas ===== */

  function remover(posicao) {
    itens.splice(posicao, 1);
    salvar();
  }

  function mudarQuantidade(item, campo) {
    item.qty = Math.max(1, Number(campo.value) || 1);
    salvar();
  }

  // A luta se refaz a cada mudança: o foco volta para o mesmo botão.
  function devolverFoco(posicao, botao) {
    const campo = porId("bes-q" + posicao);
    if (!campo) {
      return;
    }
    const novo = campo.parentNode.querySelectorAll("button")[botao];
    (novo.disabled ? campo : novo).focus();
  }

  function campoDeQuantidade(item, posicao) {
    const campo = Mesa.criar("input");
    campo.type = "number";
    campo.min = 1;
    campo.max = MAXIMO_POR_CARTA;
    campo.value = item.qty;
    campo.id = "bes-q" + posicao;
    campo.setAttribute("aria-label", "Quantidade de " + item.name);
    campo.onchange = () => mudarQuantidade(item, campo);
    return campo;
  }

  function contagem(item, posicao) {
    const campo = campoDeQuantidade(item, posicao);
    const caixa = Controles.conta(campo, item.name);
    caixa.querySelectorAll("button").forEach((botao, k) => {
      const passo = botao.onclick;
      botao.disabled = k === 0 && item.qty <= 1;
      botao.onclick = (e) => {
        passo(e);
        devolverFoco(posicao, k);
      };
    });
    return caixa;
  }

  function fichaDoMonstro(nome) {
    const todos = (window.SRD || []).concat(window.DH || []);
    return todos.find((m) => m.n === nome);
  }

  function botaoDoNome(item) {
    const botao = Mesa.criar("button", item.name, "nome");
    const ficha = fichaDoMonstro(item.name);
    botao.type = "button";
    botao.disabled = !ficha;
    botao.title = ficha ? "Ver a ficha" : "";
    botao.onclick = () => Ficha.abrir({ ...ficha, tier: item.tier });
    return botao;
  }

  function botaoRemover(item, posicao) {
    const botao = Mesa.criar("button", "×", "x");
    botao.title = "Remover";
    botao.setAttribute("aria-label", "Remover " + item.name);
    botao.onclick = () => remover(posicao);
    return botao;
  }

  function legendaDaCarta(item, pcs) {
    const tipo = `${TYPES[item.type][0]}, tier ${item.tier}`;
    const grupo = item.type === "minion" ? `. Grupos de ${pcs}` : "";
    return Mesa.criar("small", tipo + grupo);
  }

  function carta(item, posicao, pcs) {
    const cartao = Mesa.criar("article", null, "mini-carta");
    Mesa.vestir(cartao, item.name, item.type, item.tier);
    const pe = Mesa.criar("div", null, "pe");
    const custo = costOf(item.type) * item.qty;
    pe.append(contagem(item, posicao), Mesa.criar("span", pontos(custo)));
    cartao.append(
      botaoRemover(item, posicao),
      botaoDoNome(item),
      legendaDaCarta(item, pcs),
      pe,
    );
    return cartao;
  }

  function desenharCartas(pcs) {
    const mao = porId("bes-enc");
    mao.textContent = "";
    if (!itens.length) {
      const vazio = "Nenhum adversário ainda. Escolha um no bestiário e use " +
        "“Adicionar à luta”.";
      mao.append(Mesa.criar("p", vazio, "note"));
      return;
    }
    itens.forEach((item, posicao) => mao.append(carta(item, posicao, pcs)));
  }

  /* ===== o que as outras partes usam ===== */

  function desenhar() {
    const resumo = calcular();
    desenharBarra(resumo.spent, resumo.b);
    desenharTotal(resumo);
    desenharEtiqueta(resumo.spent, resumo.b);
    desenharCartas(resumo.pcs);
  }

  function salvar() {
    guardar();
    desenhar();
  }

  const mesmo = (a, b) => {
    return a.name === b.name && a.type === b.type && +a.tier === +b.tier;
  };

  /* Soma 1 à quantidade do monstro, ou o põe na luta. */
  function adicionar({ name, type, tier }) {
    const novo = { name, type, tier, qty: 1 };
    const igual = itens.find((item) => mesmo(item, novo));
    if (igual) {
      igual.qty++;
    } else {
      itens.push(novo);
    }
    salvar();
  }

  const CAMPOS = ["bes-pcs", "bes-level", "bes-easy", "bes-hard", "bes-plus"];
  for (const id of CAMPOS) {
    porId(id).addEventListener("change", desenhar);
  }
  desenhar();

  return { adicionar, desenhar };
})();
