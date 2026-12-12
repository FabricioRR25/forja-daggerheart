// A virada: index.html é a página única, as antigas viram desvios,
// o portão e o login levam de volta ao endereço pedido.
// Nada aqui faz login de verdade: a rede do Supabase é trocada por um
// de mentira dentro do quadro de login.

const quadros = [];

function abrirQuadro(endereco, largura = 1000) {
  const quadro = document.createElement("iframe");
  quadro.style.cssText =
    "position:fixed;left:0;top:0;height:800px;width:" + largura + "px;";
  quadro.src = endereco;
  document.body.append(quadro);
  quadros.push(quadro);
  return quadro;
}

function fecharQuadro(quadro) {
  quadro.remove();
}

function onde(quadro) {
  try {
    return quadro.contentWindow.location;
  } catch {
    return null;
  }
}

function esta(quadro, arquivo, hash) {
  const local = onde(quadro);
  const pronto = quadro.contentDocument &&
    quadro.contentDocument.readyState === "complete";
  return !!local &&
    pronto &&
    local.pathname.endsWith("/" + arquivo) &&
    (hash === undefined || local.hash === hash);
}

function resumo(quadro) {
  const local = onde(quadro);
  return local ? local.pathname + local.search + local.hash : "?";
}

// Roda `corpo` com o portão fechado (sem "portao" nem "sessao").
async function comPortaoFechado(corpo) {
  const guardado = {
    portao: localStorage.getItem("portao"),
    sessao: localStorage.getItem("sessao"),
  };
  localStorage.removeItem("portao");
  localStorage.removeItem("sessao");
  try {
    return await corpo();
  } finally {
    for (const chave in guardado) {
      if (guardado[chave] === null) {
        localStorage.removeItem(chave);
      } else {
        localStorage.setItem(chave, guardado[chave]);
      }
    }
  }
}

async function texto(arquivo) {
  const resposta = await fetch(arquivo);
  return resposta.ok ? await resposta.text() : null;
}

/* ===== desvios ===== */

const DESVIOS = [
  ["ambientes.html", "#local"],
  ["encontros.html", "#encontros"],
  ["inimigos.html", "#criar"],
  ["mapas.html", "#mapa"],
];

async function desvioVaiParaAParte(arquivo, hash) {
  const quadro = abrirQuadro(arquivo);
  const chegou = await ate(() => esta(quadro, "index.html", hash), 6000);
  const final = resumo(quadro);
  fecharQuadro(quadro);
  return chegou || final;
}

async function desviosSaoPequenos() {
  for (const [arquivo, hash] of DESVIOS) {
    const html = await texto(arquivo);
    const certo = html !== null &&
      html.length < 1500 &&
      html.includes("location.replace") &&
      html.includes('http-equiv="refresh"') &&
      html.includes('href="index.html' + hash + '"') &&
      !html.includes("estilo.css");
    if (!certo) {
      return arquivo + ": " + (html ? html.length : "sem arquivo");
    }
  }
  return true;
}

function tituloDaCarta(quadro) {
  const titulo = quadro.contentDocument.querySelector("#bes-card h3");
  return titulo ? titulo.textContent : "";
}

async function tituloDireto(nome) {
  const quadro = abrirQuadro("index.html#m=" + encodeURIComponent(nome));
  await ate(() => tituloDaCarta(quadro) !== "", 6000);
  const titulo = tituloDaCarta(quadro);
  fecharQuadro(quadro);
  return titulo;
}

async function desvioMantemOMonstro(arquivo, nome) {
  const esperado = await tituloDireto(nome);
  if (esperado === "") {
    return "o monstro não abriu direto: " + nome;
  }
  const quadro = abrirQuadro(arquivo + "#m=" + encodeURIComponent(nome));
  const abriu = await ate(() => tituloDaCarta(quadro) === esperado, 6000);
  const final = resumo(quadro) + " " + tituloDaCarta(quadro);
  fecharQuadro(quadro);
  return abriu || final;
}

/* ===== portão ===== */

function proximoDoLogin(quadro) {
  const local = onde(quadro);
  return new URLSearchParams(local.search).get("next");
}

async function portaoEnvia(destino, esperado) {
  return comPortaoFechado(async () => {
    const quadro = abrirQuadro(destino);
    const foi = await ate(() => esta(quadro, "login.html"), 6000);
    const proximo = foi ? proximoDoLogin(quadro) : null;
    const aceito = foi ? quadro.contentWindow.eval("next") : null;
    const final = resumo(quadro);
    fecharQuadro(quadro);
    if (!foi) {
      return "não foi ao login: " + final;
    }
    if (proximo !== esperado) {
      return "next = " + proximo;
    }
    return aceito === esperado || "o login recusou " + aceito;
  });
}

const portaoLuta = () => portaoEnvia("index.html#luta", "index.html#luta");

const NOMES = [
  "Will-o'-Wisp",
  "Adult Black Dragon",
  "Café d'Água",
];

async function portaoGuardaOMonstro() {
  for (const nome of NOMES) {
    const hash = "#m=" + encodeURIComponent(nome);
    const resposta = await portaoEnvia(
      "index.html" + hash,
      "index.html" + hash
    );
    if (resposta !== true) {
      return nome + ": " + resposta;
    }
  }
  return true;
}

async function semContaVoltaPara(destino, esperado) {
  return comPortaoFechado(async () => {
    const quadro = abrirQuadro(destino);
    await ate(() => esta(quadro, "login.html"), 6000);
    const botaoSem = quadro.contentDocument.getElementById("semconta");
    botaoSem.click();
    const voltou = await ate(() => esta(quadro, "index.html", esperado), 6000);
    const final = resumo(quadro);
    const portao = localStorage.getItem("portao");
    fecharQuadro(quadro);
    return (voltou && portao === "1") || final + " portao=" + portao;
  });
}

const semContaLuta = () => semContaVoltaPara("index.html#luta", "#luta");

async function semContaAbreOMonstro(nome) {
  const esperado = await tituloDireto(nome);
  return comPortaoFechado(async () => {
    const hash = "#m=" + encodeURIComponent(nome);
    const quadro = abrirQuadro("index.html" + hash);
    await ate(() => esta(quadro, "login.html"), 6000);
    quadro.contentDocument.getElementById("semconta").click();
    const abriu = await ate(() => tituloDaCarta(quadro) === esperado, 6000);
    const final = resumo(quadro) + " " + tituloDaCarta(quadro);
    fecharQuadro(quadro);
    return (abriu && esperado !== "") || final;
  });
}

/* ===== o login só aceita destino dentro do site ===== */

async function destinoDoLogin(valor) {
  const quadro = abrirQuadro("login.html?next=" + valor);
  await ate(() => esta(quadro, "login.html"), 6000);
  const aceito = quadro.contentWindow.eval("next");
  fecharQuadro(quadro);
  return aceito;
}

const PERIGOSOS = [
  "https%3A%2F%2Fexemplo.com",
  "%2F%2Fexemplo.com",
  "javascript%3Aalert(1)",
  "%5C%5Cexemplo.com",
  encodeURIComponent('index.html#x" onmouseover='),
  "%252F%252Fexemplo.com",
  "",
  "index.html%0A",
  "http%3A%2F%2Fexemplo.com%2Findex.html",
  "..%2Findex.html",
  "index.html%23a%20b",
  "INDEX.html",
];

async function destinosPerigososViramIndex() {
  for (const valor of PERIGOSOS) {
    const aceito = await destinoDoLogin(valor);
    if (aceito !== "index.html") {
      return valor + " -> " + aceito;
    }
  }
  return true;
}

const VALIDOS = [
  ["index.html", "index.html"],
  ["index.html%23luta", "index.html#luta"],
  ["index.html%23m%3DWill-o'-Wisp", "index.html#m=Will-o'-Wisp"],
  [
    "index.html%23m%3DAdult%2520Black%2520Dragon",
    "index.html#m=Adult%20Black%20Dragon",
  ],
];

async function destinosValidosPassam() {
  for (const [valor, esperado] of VALIDOS) {
    const aceito = await destinoDoLogin(valor);
    if (aceito !== esperado) {
      return valor + " -> " + aceito;
    }
  }
  return true;
}

async function perigososNavegamParaIndex() {
  const tres = [
    "https%3A%2F%2Fexemplo.com",
    "%2F%2Fexemplo.com",
    "javascript%3Aalert(1)",
  ];
  for (const valor of tres) {
    const resposta = await comPortaoFechado(async () => {
      const quadro = abrirQuadro("login.html?next=" + valor);
      await ate(() => esta(quadro, "login.html"), 6000);
      quadro.contentDocument.getElementById("semconta").click();
      const foi = await ate(() => esta(quadro, "index.html"), 6000);
      const final = resumo(quadro);
      fecharQuadro(quadro);
      return foi || final;
    });
    if (resposta !== true) {
      return valor + " -> " + resposta;
    }
  }
  return true;
}

/* ===== entrar com a rede de mentira ===== */

function redeDeMentira(quadro, resposta) {
  const pedidos = [];
  quadro.contentWindow.fetch = async (url, opcoes) => {
    pedidos.push({ url: String(url), corpo: opcoes && opcoes.body });
    return resposta(url);
  };
  return pedidos;
}

function preencher(quadro) {
  const doc = quadro.contentDocument;
  doc.getElementById("mail").value = "mestre@exemplo.com";
  doc.getElementById("pass").value = "segredo";
  doc.getElementById("f").requestSubmit();
}

async function entrarComSucesso() {
  const antes = localStorage.getItem("sessao");
  return comPortaoFechado(async () => {
    const quadro = abrirQuadro(
      "login.html?next=" + encodeURIComponent("index.html#luta")
    );
    await ate(() => esta(quadro, "login.html"), 6000);
    const pedidos = redeDeMentira(quadro, () => ({
      ok: true,
      status: 200,
      json: async () => ({
        access_token: "a",
        refresh_token: "r",
        user: { email: "mestre@exemplo.com" },
      }),
    }));
    // O destino não abre: o index.html chamaria o banco de verdade
    // com a sessão falsa. `ir` só anota para onde iria.
    quadro.contentWindow.eval("ir = () => { window.iriaPara = next; }");
    preencher(quadro);
    await ate(() => quadro.contentWindow.iriaPara);
    const sessao = localStorage.getItem("sessao");
    const final = String(quadro.contentWindow.iriaPara);
    fecharQuadro(quadro);
    localStorage.removeItem("sessao");
    const certo = final === "index.html#luta" &&
      pedidos.length === 1 &&
      pedidos[0].url.includes("/auth/v1/token?grant_type=password") &&
      sessao !== null &&
      sessao.includes("mestre@exemplo.com") &&
      antes === null;
    return certo || final + " " + pedidos.length + " " + sessao;
  });
}

async function entrarComErro(status, esperado) {
  return comPortaoFechado(async () => {
    const quadro = abrirQuadro("login.html");
    await ate(() => esta(quadro, "login.html"), 6000);
    redeDeMentira(quadro, () => {
      if (status === 0) {
        throw new TypeError("sem rede");
      }
      return { ok: false, status };
    });
    preencher(quadro);
    const doc = quadro.contentDocument;
    const achou = await ate(
      () => doc.getElementById("msg").textContent.includes(esperado),
      3000
    );
    const mensagem = doc.getElementById("msg").textContent;
    const reabilitou = !doc.getElementById("go").disabled;
    const semSessao = localStorage.getItem("sessao") === null;
    fecharQuadro(quadro);
    return (achou && reabilitou && semSessao) || mensagem;
  });
}

/* ===== visual do login ===== */

async function loginUsaForjaCss() {
  const html = await texto("login.html");
  const quadro = abrirQuadro("login.html");
  await ate(() => esta(quadro, "login.html"), 6000);
  const folhas = [...quadro.contentDocument.styleSheets]
    .map((f) => f.href || "")
    .filter((h) => h.includes("forja.css"));
  const principal = quadro.contentDocument.querySelector("main");
  const borda = principal
    ? quadro.contentWindow.getComputedStyle(principal).borderImageSource
    : "";
  fecharQuadro(quadro);
  const certo = html.includes("forja.css") &&
    !html.includes("estilo.css") &&
    folhas.length === 1 &&
    borda.includes("url(");
  return certo || html.includes("forja.css") + " " + borda.slice(0, 30);
}

async function loginSemRolagemLateral() {
  for (const largura of [360, 320]) {
    const quadro = abrirQuadro("login.html", largura);
    await ate(() => esta(quadro, "login.html"), 6000);
    const raiz = quadro.contentDocument.documentElement;
    const sobra = raiz.scrollWidth - raiz.clientWidth;
    fecharQuadro(quadro);
    if (sobra > 0) {
      return largura + " px: sobram " + sobra;
    }
  }
  return true;
}

async function loginMantemOsTextos() {
  const quadro = abrirQuadro("login.html");
  await ate(() => esta(quadro, "login.html"), 6000);
  const doc = quadro.contentDocument;
  const visivel = doc.body.innerText;
  const partes = [
    "Forja",
    "Monstros e ambientes de Daggerheart",
    "E-mail",
    "Senha",
    "Entrar",
    "Continuar sem conta",
    "Sem conta, o que você salvar fica só neste aparelho.",
  ];
  const faltou = partes.filter((p) => !visivel.includes(p));
  fecharQuadro(quadro);
  return faltou.length === 0 || "faltou: " + faltou.join(" | ");
}

/* ===== arquivos ===== */

const ARQUIVOS = [
  "index.html",
  "login.html",
  "ambientes.html",
  "encontros.html",
  "inimigos.html",
  "mapas.html",
  "portao.js",
  "ui.js",
  "comum.js",
  "conta.js",
  "imagem.js",
  "ficha.js",
  "condicoes.js",
  "forja.css",
  "partes/mesa.js",
  "partes/controles.js",
  "partes/foto.js",
  "partes/gemini.js",
  "partes/luta.js",
  "partes/bestiario.js",
  "partes/encontros.js",
  "partes/mapa.js",
  "partes/criar.js",
  "partes/local.js",
];

const PROIBIDOS = [
  "estilo.css",
  "monstros.js",
  "nova.html",
  "Salvar em Adversários",
  "Salvar todos em Adversários",
  "em Adversários (seção",
  "Adicionar ao encontro",
  "Forja versão 6",
  "página de Ambientes",
  "página Ambientes",
];

async function nenhumArquivoCitaOQueSaiu() {
  const achados = [];
  for (const arquivo of ARQUIVOS) {
    const conteudo = await texto(arquivo);
    if (conteudo === null) {
      achados.push(arquivo + " (não abre)");
      continue;
    }
    for (const proibido of PROIBIDOS) {
      if (conteudo.includes(proibido)) {
        achados.push(arquivo + ": " + proibido);
      }
    }
  }
  return achados.length === 0 || achados.join("; ");
}

async function arquivosApagadosSumiram() {
  const restam = [];
  for (const arquivo of ["estilo.css", "monstros.js", "mapa.js", "nova.html"]) {
    if ((await texto(arquivo)) !== null) {
      restam.push(arquivo);
    }
  }
  return restam.length === 0 || "ainda existem: " + restam.join(", ");
}

function comumSemTopoELink() {
  const sobrou = ["topo", "link"].filter((n) => n in Forja);
  return sobrou.length === 0 || "sobrou em Forja: " + sobrou.join(", ");
}

async function janelaDaContaDizVersao7() {
  const entrar = document.querySelector(".conta-btn");
  entrar.click();
  const caixa = document.querySelector("dialog.conta");
  const abriu = await ate(() => caixa.open);
  const dizSete = caixa.textContent.includes("Forja versão 7");
  caixa.close();
  return (abriu && dizSete) || caixa.textContent;
}

(async () => {
  await espera(1500);
  await T("desvios são pequenos e têm as 3 saídas", desviosSaoPequenos);
  for (const [arquivo, hash] of DESVIOS) {
    await T(arquivo + " termina em index.html" + hash, () =>
      desvioVaiParaAParte(arquivo, hash)
    );
  }
  for (const [arquivo] of DESVIOS) {
    await T(arquivo + " com #m= abre o monstro", () =>
      desvioMantemOMonstro(arquivo, "Will-o'-Wisp")
    );
  }
  await T("index.html#m=... antigo ainda abre", () =>
    desvioMantemOMonstro("index.html", "Adult Black Dragon")
  );
  await T("portão leva index.html#luta ao login", portaoLuta);
  await T(
    "portão guarda #m= com espaço, acento e apóstrofo",
    portaoGuardaOMonstro
  );
  await T("Continuar sem conta volta para #luta", semContaLuta);
  await T("Continuar sem conta abre o monstro com espaço", () =>
    semContaAbreOMonstro("Adult Black Dragon")
  );
  await T("Continuar sem conta abre o monstro com apóstrofo", () =>
    semContaAbreOMonstro("Will-o'-Wisp")
  );
  await T("next de fora do site vira index.html", destinosPerigososViramIndex);
  await T("next do site passa inteiro", destinosValidosPassam);
  await T("os três destinos do brief navegam para index.html",
    perigososNavegamParaIndex);
  await T("entrar (rede de mentira) volta para #luta", entrarComSucesso);
  await T("entrar com senha errada avisa", () =>
    entrarComErro(400, "E-mail ou senha não conferem.")
  );
  await T("entrar sem rede avisa", () =>
    entrarComErro(0, "Não consegui falar com o banco")
  );
  await T("login usa forja.css e a moldura", loginUsaForjaCss);
  await T("login sem rolagem lateral em 360 px", loginSemRolagemLateral);
  await T("login mantém os textos de hoje", loginMantemOsTextos);
  await T("nenhum arquivo cita o que saiu", nenhumArquivoCitaOQueSaiu);
  await T("arquivos apagados sumiram", arquivosApagadosSumiram);
  await T("comum.js sem topo e link", comumSemTopoELink);
  await T("janela da conta diz versão 7", janelaDaContaDizVersao7);
  fim();
})();
