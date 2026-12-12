// Controles: grupos de opções viram listas, campos numéricos ganham − e +
// e o alinhamento do Bestiário vira uma lista de caixas de marcar.
const Controles = (() => {
  const porId = (id) => document.getElementById(id);

  function avisar(campo, tipo) {
    campo.dispatchEvent(new Event(tipo, { bubbles: true }));
  }

  /* ===== grupo de opções vira uma lista ===== */

  // As opções originais continuam no documento, escondidas, e seguem
  // mandando no resto da página: a lista só clica nelas.
  function nomeDaLista(grupo) {
    const legenda = grupo.closest("fieldset")?.querySelector("legend");
    const rotulo = grupo.getAttribute("aria-label");
    return rotulo || legenda?.textContent || "Opções";
  }

  function montarLista(opcoes, grupo) {
    const lista = Mesa.criar("select", null, "lista");
    lista.setAttribute("aria-label", nomeDaLista(grupo));
    if (!opcoes.some((opcao) => opcao.checked)) {
      const vazia = new Option("Escolha…", "");
      vazia.disabled = true;
      lista.add(vazia);
    }
    for (const opcao of opcoes) {
      const texto = opcao.nextElementSibling.textContent;
      lista.add(new Option(texto, opcao.value));
    }
    return lista;
  }

  const listasDa = (ficha) => [...ficha.querySelectorAll("select.lista")];

  // A ficha do local se refaz ao mudar uma opção: a lista nova precisa
  // receber o foco no lugar da que saiu.
  function devolverFoco(ficha, lista, posicao) {
    if (!lista.isConnected) {
      listasDa(ficha)[posicao]?.focus();
    }
  }

  function aoEscolher(lista, opcoes) {
    lista.addEventListener("change", (e) => {
      e.stopPropagation();
      const opcao = opcoes.find((o) => o.value === lista.value);
      const ficha = lista.closest("#amb-sheet");
      const posicao = ficha ? listasDa(ficha).indexOf(lista) : -1;
      opcao?.click();
      if (ficha) {
        setTimeout(() => devolverFoco(ficha, lista, posicao));
      }
    });
  }

  function lista(grupo) {
    if (grupo.dataset.virou || !grupo.querySelector("input")) {
      return;
    }
    grupo.dataset.virou = "1";
    grupo.hidden = true;
    const opcoes = [...grupo.querySelectorAll("input")];
    const nova = montarLista(opcoes, grupo);
    const sincronizar = () => {
      const marcada = opcoes.find((opcao) => opcao.checked);
      nova.value = marcada ? marcada.value : "";
    };
    aoEscolher(nova, opcoes);
    grupo.addEventListener("change", sincronizar);
    grupo.addEventListener("sinc", sincronizar);
    sincronizar();
    grupo.after(nova);
  }

  // Grupos feitos depois do carregamento (a ficha do local, por exemplo)
  // também viram lista.
  function vigiarGrupos() {
    const virar = () => {
      document.querySelectorAll(".seg, .pills").forEach((g) => lista(g));
    };
    virar();
    new MutationObserver(virar).observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  /* ===== − n + ===== */

  function passo(campo, direcao) {
    const atual = Number(campo.value) || 0;
    const maximo = campo.max === "" ? 99 : Number(campo.max);
    const minimo = campo.min === "" ? 0 : Number(campo.min);
    const novo = Math.min(maximo, Math.max(minimo, atual + direcao));
    if (novo === atual) {
      return;
    }
    campo.value = novo;
    avisar(campo, "input");
    avisar(campo, "change");
  }

  function botaoDePasso(campo, nome, texto, direcao, verbo) {
    const botao = Mesa.criar("button", texto);
    botao.type = "button";
    botao.setAttribute("aria-label", `${verbo}: ${nome}`);
    botao.onclick = (e) => {
      e.preventDefault();
      passo(campo, direcao);
    };
    return botao;
  }

  /* Envolve o campo numérico em − e +; devolve o invólucro. */
  function conta(campo, nome) {
    const existente = campo.closest(".conta-n");
    if (existente) {
      return existente;
    }
    const caixa = Mesa.criar("span", null, "conta-n");
    const rotulo = campo.closest("label");
    if (rotulo && campo.id) {
      rotulo.htmlFor = campo.id;
    }
    if (campo.parentNode) {
      campo.replaceWith(caixa);
    }
    caixa.append(
      botaoDePasso(campo, nome, "−", -1, "Diminuir"),
      campo,
      botaoDePasso(campo, nome, "+", 1, "Aumentar"),
    );
    return caixa;
  }

  /* ===== alinhamento: vários, numa lista com caixas de marcar ===== */

  function resumoDoAlinhamento(botoes) {
    const marcados = botoes.filter((b) => {
      return b.getAttribute("aria-pressed") === "true";
    });
    if (!marcados.length) {
      return "Todos";
    }
    if (marcados.length === 1) {
      return marcados[0].textContent;
    }
    return marcados.length + " marcados";
  }

  function fecharAoSair(detalhes, resumo) {
    document.addEventListener("click", (e) => {
      if (!detalhes.contains(e.target)) {
        detalhes.open = false;
      }
    });
    detalhes.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        detalhes.open = false;
        resumo.focus();
      }
    });
  }

  function alinhamento() {
    const original = porId("bes-align").closest("fieldset");
    const botoes = [...original.querySelectorAll("button")];
    const detalhes = Mesa.criar("details", null, "varios");
    const resumo = Mesa.criar("summary");
    const caixas = Mesa.criar("div", null, "varios-cx");
    const campo = Mesa.criar("div", null, "campo-al");
    caixas.append(...original.querySelectorAll("div"));
    detalhes.append(resumo, caixas);
    campo.append(Mesa.criar("b", "Alinhamento"), detalhes);
    const atualizar = () => {
      resumo.textContent = resumoDoAlinhamento(botoes);
    };
    new MutationObserver(atualizar).observe(caixas, {
      subtree: true,
      attributeFilter: ["aria-pressed"],
    });
    atualizar();
    fecharAoSair(detalhes, resumo);
    porId("bes-ff").closest(".grid").append(campo);
    original.remove();
  }

  /* ===== início ===== */

  const CONTAS = [
    ["bes-pcs", "personagens"],
    ["bes-level", "nível do grupo"],
    ["enc-nmin", "mínimo de inimigos"],
    ["enc-nmax", "máximo de inimigos"],
    ["enc-pcs", "personagens"],
    ["ini-qtd", "inimigos"],
  ];

  // Escolhas que ocupam só metade da linha.
  const MEIAS = [
    "amb-tiers",
    "amb-ints",
    "enc-terrenos",
    "enc-tiers",
    "enc-kinds",
    "enc-dice",
  ];

  /* ===== linha de um item guardado: o nome abre, a lixeira exclui ===== */

  const LIXEIRA =
    '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>';
  const TEMPO_DE_CONFIRMAR = 3500;

  // O primeiro clique só pede a confirmação; sem o segundo, a lixeira volta.
  function lixeira(nome, excluir) {
    const botao = Mesa.criar("button", null, "x lixeira");
    const rotulo = `Excluir ${nome}`;
    let confirmando = false;
    const voltar = () => {
      confirmando = false;
      botao.innerHTML = LIXEIRA;
      botao.title = rotulo;
      botao.setAttribute("aria-label", rotulo);
    };
    botao.type = "button";
    botao.onclick = () => {
      if (confirmando) {
        excluir();
        return;
      }
      confirmando = true;
      botao.textContent = "Confirmar";
      botao.setAttribute("aria-label", `Confirmar: excluir ${nome}`);
      setTimeout(voltar, TEMPO_DE_CONFIRMAR);
    };
    voltar();
    return botao;
  }

  function linhaSalva({ nome, detalhes, dica, abrir, excluir }) {
    const linha = Mesa.criar("div", null, "saved-row");
    const rotulo = [nome, ...detalhes].join(" · ");
    const botao = Mesa.criar("button", rotulo);
    botao.type = "button";
    botao.title = dica || "";
    botao.onclick = abrir;
    linha.append(botao, lixeira(nome, excluir));
    return linha;
  }

  function iniciar() {
    vigiarGrupos();
    for (const [id, nome] of CONTAS) {
      conta(porId(id), nome);
    }
    for (const id of MEIAS) {
      porId(id).closest("fieldset").classList.add("meia");
    }
    alinhamento();
  }

  return { iniciar, lista, conta, linhaSalva };
})();
