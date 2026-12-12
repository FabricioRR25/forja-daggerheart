// Menu lateral, topo e avisos da página nova.

const PARTES = [
  "local",
  "mapa",
  "bestiario",
  "criar",
  "luta",
  "encontros",
  "guardados",
];

const porId = (id) => document.getElementById(id);

function areasAbertas() {
  return [...document.querySelectorAll(".area:not([hidden])")];
}

// Espera só a parte `nome` ficar aberta.
function abriu(nome) {
  return ate(() => {
    const abertas = areasAbertas();
    return abertas.length === 1 && abertas[0].id === "a-" + nome;
  });
}

async function itensAbrem() {
  for (const nome of PARTES) {
    porId("m-" + nome).click();
    if (!(await abriu(nome))) {
      return "não abriu " + nome;
    }
    const marcados = document.querySelectorAll("#lado [aria-current]");
    const atual = porId("m-" + nome).getAttribute("aria-current");
    if (marcados.length !== 1 || atual !== "page") {
      return "aria-current errado em " + nome;
    }
  }
  return true;
}

async function voltar() {
  porId("m-luta").click();
  await abriu("luta");
  porId("m-mapa").click();
  await abriu("mapa");
  history.back();
  return (await abriu("luta")) || "não voltou: " + location.hash;
}

async function enderecoDesconhecido() {
  location.hash = "inexistente";
  return (await abriu("local")) || "não abriu Local";
}

async function enderecoDeMonstro() {
  location.hash = "m=Goblin%20King";
  if (!(await abriu("bestiario"))) {
    return "não abriu o Bestiário";
  }
  return location.hash === "#bestiario" || "endereço: " + location.hash;
}

function botaoDaConta() {
  const botao = document.querySelector(".conta-btn");
  if (!botao) {
    return "sem .conta-btn";
  }
  if (!botao.parentElement.classList.contains("topbar-in")) {
    return "não é filho de .topbar-in";
  }
  if (botao.closest(".menu-prefs")) {
    return "está em .menu-prefs";
  }
  botao.click();
  const janela = document.querySelector("dialog.conta[open]");
  if (!janela) {
    return "a janela não abriu";
  }
  janela.close();
  return true;
}

function menuDeTema() {
  const opcoes = [...document.querySelectorAll(".menu-prefs [data-tema]")];
  const nomes = opcoes.map((o) => o.textContent.trim()).join("|");
  if (nomes !== "Automático|Claro|Escuro") {
    return "opções: " + nomes;
  }
  if (document.querySelector(".prefs-conta")) {
    return "ainda há o grupo Conta";
  }
  const raiz = document.documentElement;
  document.querySelector("[data-tema=claro]").click();
  const claro = raiz.dataset.theme;
  document.querySelector("[data-tema=escuro]").click();
  const escuro = raiz.dataset.theme;
  document.querySelector("[data-tema=auto]").click();
  const auto = raiz.dataset.theme;
  if (claro === "light" && escuro === "dark" && auto === undefined) {
    return true;
  }
  return [claro, escuro, auto].join("/");
}

function aberto() {
  return porId("abre-lado").getAttribute("aria-expanded") === "true";
}

async function gaveta() {
  const botao = porId("abre-lado");
  botao.click();
  if (!aberto()) {
    return "não abriu";
  }
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  if (aberto()) {
    return "Esc não fechou";
  }
  botao.click();
  document.querySelector(".brand").click();
  if (aberto()) {
    return "clicar fora não fechou";
  }
  botao.click();
  porId("m-mapa").click();
  if (aberto()) {
    return "escolher um item não fechou";
  }
  return true;
}

async function cincoAvisos() {
  for (let i = 1; i <= 5; i++) {
    Toast.info("Aviso " + i);
  }
  await espera(500);
  const total = document.querySelectorAll(".toasts .toast:not(.saindo)");
  return total.length <= 4 || "avisos: " + total.length;
}
// Confere cada parte de `janela` (a página ou um iframe) na largura dela.
async function semRolagemLateral(janela) {
  const doc = janela.document;
  const largura = janela.innerWidth;
  for (const nome of PARTES) {
    doc.getElementById("m-" + nome).click();
    await ate(() => !doc.getElementById("a-" + nome).hidden);
    const raiz = doc.documentElement;
    if (raiz.scrollWidth > largura) {
      return nome + ": página com " + raiz.scrollWidth + " de " + largura;
    }
    const pecas = doc
      .getElementById("a-" + nome)
      .querySelectorAll(".peca, .folha, .panel, .trio > *");
    for (const peca of pecas) {
      if (peca.getBoundingClientRect().right > largura + 1) {
        return nome + ": passa da tela (" + (peca.id || peca.className) + ")";
      }
    }
  }
  return true;
}

// O Chrome sem tela não cria janelas tão estreitas: usa um iframe.
async function semRolagemEm360() {
  const quadro = document.createElement("iframe");
  quadro.style.cssText = "position:fixed;top:0;left:0;width:360px;height:740px";
  quadro.src = location.pathname;
  document.body.append(quadro);
  await ate(() => quadro.contentDocument.getElementById("m-mapa"), 8000);
  const resposta = await semRolagemLateral(quadro.contentWindow);
  quadro.remove();
  return resposta;
}

(async () => {
  await espera(1500);
  await T("cada item abre só a sua parte", itensAbrem);
  await T("voltar do navegador", voltar);
  await T("endereço desconhecido abre Local", enderecoDesconhecido);
  await T("#m= abre o Bestiário", enderecoDeMonstro);
  await T("botão da conta no topo", botaoDaConta);
  await T("menu de tema", menuDeTema);
  await T("gaveta do menu", gaveta);
  await T("cinco avisos", cincoAvisos);
  await T("sem rolagem lateral (" + innerWidth + ")", () => {
    return semRolagemLateral(window);
  });
  await T("sem rolagem lateral (360, iframe)", semRolagemEm360);
  fim();
})();
