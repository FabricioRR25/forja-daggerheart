// Bestiário, luta e controles (listas, − n +, alinhamento) da página nova.

const porId = (id) => document.getElementById(id);
const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
const um = (seletor, raiz = document) => raiz.querySelector(seletor);
const numero = (id) => parseInt(porId(id).textContent);

// Uma parte só é visível quando o menu a abre.
function abrirParte(nome) {
  porId("m-" + nome).click();
}

function cartasDaLuta() {
  return todos("#bes-enc .mini-carta");
}

function tituloDaCarta() {
  return um("#bes-card h3").textContent;
}

// Escolhe na lista o monstro de nome exato `nome`.
function escolherPeloNome(nome) {
  mudar("bes-fq", nome.toLowerCase());
  const itens = todos("#bes-lib li button");
  const achado = itens.find((b) => um("b", b).textContent === nome);
  if (!achado) {
    return false;
  }
  achado.click();
  limparBusca();
  return true;
}

function limparBusca() {
  mudar("bes-fq", "");
}

/* ===== luta guardada ===== */

function lutaComecaVazia() {
  const n = cartasDaLuta().length;
  return n === 0 || n + " cartas";
}

// O aviso da luta vazia ocupa a largura toda, não uma coluna de carta.
function avisoDaLutaVazia() {
  const mao = porId("bes-enc");
  const largura = um(".note", mao).getBoundingClientRect().width;
  return largura >= mao.clientWidth - 10 || largura + "/" + mao.clientWidth;
}

// Abre a página de novo, numa janela interna, com `valor` já gravado em
// `chave`; devolve o que `ler` achar no documento quando `pronta` valer.
async function naPaginaCom(chave, valor, pronta, ler) {
  const antes = localStorage.getItem(chave);
  localStorage.setItem(chave, JSON.stringify(valor));
  const quadro = document.createElement("iframe");
  quadro.style.cssText = "position:fixed;top:0;left:0;width:900px;height:700px";
  quadro.src = location.pathname;
  document.body.append(quadro);
  await ate(() => pronta(quadro.contentDocument), 8000);
  const lido = ler(quadro.contentDocument);
  quadro.remove();
  if (antes === null) {
    localStorage.removeItem(chave);
  } else {
    localStorage.setItem(chave, antes);
  }
  return lido;
}

function lerLuta(guardada) {
  const pronta = (doc) => doc.querySelector("#bes-enc .mini-carta");
  return naPaginaCom("enc", guardada, pronta, (doc) => {
    const cartas = [...doc.querySelectorAll("#bes-enc .mini-carta")];
    return cartas.map((c) => c.querySelector("input").value).join();
  });
}

async function lutaGuardada() {
  const guardada = [{ name: "Goblin", type: "skulk", tier: 1, qty: 2 }];
  const quantidades = await lerLuta(guardada);
  return quantidades === "2" || quantidades;
}

async function lutaGuardadaComEstragos() {
  const quantidades = await lerLuta([
    null,
    "texto",
    { name: "Estranho", type: "nada", tier: 1, qty: 1 },
    { name: "Estranho", type: "constructor", tier: 1, qty: 1 },
    { name: "Goblin", type: "skulk", tier: 1 },
    { name: "Ogro", type: "bruiser", tier: 1, qty: 3 },
  ]);
  return quantidades === "1,3" || quantidades;
}

async function monstroGuardadoVazio() {
  const carta = { name: "Ogro Guardado", type: "bruiser", tier: 1 };
  const guardados = [
    { at: 3, dados: null },
    { at: 2, dados: { card: null } },
    { at: 1, dados: { card: carta, sheet: "" } },
  ];
  const secao = (doc) => doc.getElementById("guardados")?.lastElementChild;
  const pronta = (doc) => {
    return doc.readyState === "complete" && secao(doc)?.querySelector("td");
  };
  const ler = (doc) => secao(doc)?.textContent || "sem seção";
  const texto = await naPaginaCom("monstros", guardados, pronta, ler);
  return /Ogro Guardado/.test(texto) || texto;
}

/* ===== filtros ===== */

function filtroPorNome() {
  mudar("bes-fq", "dragão");
  const n = numero("bes-count");
  limparBusca();
  return (n > 0 && n < 100) || n;
}

function filtroTierEFuncao() {
  mudar("bes-ft", "3");
  mudar("bes-ff", "solo");
  const n = numero("bes-count");
  return (n > 0 && n < 100) || n;
}

function filtroDeAlinhamento() {
  botao(porId("bes-reset").closest("div"), "Limpar").click();
  const antes = numero("bes-count");
  botao("bes-align", "Leal e Mau").click();
  const depois = numero("bes-count");
  return (depois > 0 && depois < antes) || antes + "/" + depois;
}

function filtroDeND() {
  porId("bes-reset").click();
  const opcoes = [...porId("bes-fmin").options];
  mudar("bes-fmin", opcoes[opcoes.length - 5].value);
  const n = numero("bes-count");
  porId("bes-reset").click();
  return n < 300 || n;
}

function ordemETipo() {
  const lista = () => porId("bes-lib").textContent.slice(0, 60);
  const a = lista();
  porId("bes-fs").selectedIndex = 1;
  porId("bes-fs").dispatchEvent(new Event("change", { bubbles: true }));
  const b = lista();
  porId("bes-fk").selectedIndex = 2;
  porId("bes-fk").dispatchEvent(new Event("change", { bubbles: true }));
  const n = numero("bes-count");
  porId("bes-reset").click();
  return (a !== b && n < 300) || n;
}

async function copiarTodas() {
  porId("bes-all").click();
  await espera(400);
  const grande = porId("bes-bulk").value.length > 1000;
  return copiados.length > 0 || grande || "nada copiado";
}

/* ===== carta ===== */

function escolherMonstro() {
  const botaoDoMonstro = todos("#bes-lib button")[3];
  const nome = um("b", botaoDoMonstro).textContent;
  botaoDoMonstro.click();
  return tituloDaCarta() === nome || tituloDaCarta() + " x " + nome;
}

function funcaoETierManuais() {
  mudar("bes-type", "leader");
  mudar("bes-tier", "4");
  const carta = porId("bes-card");
  return (
    (carta.dataset.f === "leader" &&
      um("#bes-card .selo-tier").textContent === "4") ||
    carta.dataset.f
  );
}

function corrigirValores() {
  mudar("bes-ac", "25");
  mudar("bes-hp", "300");
  mudar("bes-dpr", "90");
  mudar("bes-atk", "14");
  mudar("bes-name", "Teste X");
  return tituloDaCarta() === "Teste X" || tituloDaCarta();
}

function removerHabilidade() {
  const antes = todos("#bes-card .feat").length;
  um("#bes-card .feat button").click();
  return todos("#bes-card .feat").length === antes - 1;
}

/* ===== luta ===== */

function adicionarAoEncontro() {
  const antes = cartasDaLuta().length;
  porId("bes-add").click();
  return cartasDaLuta().length === antes + 1;
}

function mudarQuantidade() {
  const antes = porId("bes-chip").textContent;
  const campo = um("#bes-enc input");
  campo.value = 3;
  campo.dispatchEvent(new Event("change", { bubbles: true }));
  return porId("bes-chip").textContent !== antes;
}

function removerDaLuta() {
  const antes = cartasDaLuta().length;
  um("#bes-enc .mini-carta > .x").click();
  return cartasDaLuta().length === antes - 1;
}

function opcoesDeDificuldade() {
  const a = porId("bes-total").textContent;
  for (const k of ["easy", "hard", "plus"]) {
    porId("bes-" + k).click();
  }
  const b = porId("bes-total").textContent;
  for (const k of ["easy", "hard", "plus"]) {
    porId("bes-" + k).click();
  }
  mudar("bes-pcs", "6");
  const c = porId("bes-total").textContent;
  mudar("bes-pcs", "4");
  return (a !== b && a !== c) || [a, b, c].join(" | ");
}

// O nível do grupo muda o tier: um monstro de tier 1 passa a ser "menor".
function nivelRedesenhaALuta() {
  escolherPeloNome("Goblin");
  porId("bes-add").click();
  mudar("bes-level", "1");
  const antes = porId("bes-total").textContent;
  mudar("bes-level", "8");
  const depois = porId("bes-total").textContent;
  mudar("bes-level", "1");
  const certo = !/tier menor/.test(antes) && /tier menor/.test(depois);
  return certo || antes + " | " + depois;
}

function botoesDeQuantidade() {
  const carta = () => um("#bes-enc .mini-carta");
  const campo = () => um("input", carta());
  const passo = (k) => todos(".conta-n button", carta())[k];
  while (!passo(0).disabled) {
    passo(0).click();
  }
  const um1 = +campo().value;
  const desativado = passo(0).disabled;
  passo(1).click();
  passo(1).click();
  const tres = +campo().value;
  const foco = document.activeElement === passo(1);
  passo(0).click();
  const certo = um1 === 1 && desativado && tres === 3 && +campo().value === 2;
  return (certo && foco) || [um1, desativado, tres, campo().value, foco];
}

function maisEmPersonagens() {
  const antes = porId("bes-total").textContent;
  const valor = +porId("bes-pcs").value;
  porId("bes-pcs").nextElementSibling.click();
  const certo = +porId("bes-pcs").value === valor + 1;
  return (certo && porId("bes-total").textContent !== antes) || valor;
}

function excluirComX() {
  const antes = cartasDaLuta().length;
  um("#bes-enc .mini-carta > .x").click();
  return (antes > 0 && cartasDaLuta().length === antes - 1) || antes;
}

/* ===== ficha pela carta da luta ===== */

function abrirFichaDaLuta() {
  um("#bes-enc .nome:not(:disabled)").click();
  return !!um("dialog.ficha[open]");
}

async function linkDaFicha() {
  await espera(50);
  const janela = um("dialog.ficha[open]");
  const gravura = !!um(".gravura", janela);
  const link = um('a[href^="#m="]', janela);
  if (!link) {
    janela.close();
    return "sem link";
  }
  link.click();
  const mostrou = await ate(() => {
    return tituloDaCarta() === "Goblin" && location.hash === "#bestiario";
  });
  const fechou = !um("dialog[open]");
  return (gravura && mostrou && fechou) || [gravura, mostrou, fechou];
}

// Repete o caminho: outra carta no lugar, a ficha da luta, o link.
async function linkDeNovo() {
  todos("#bes-lib button")[0].click();
  if (tituloDaCarta() === "Goblin") {
    return "a carta não mudou";
  }
  abrirFichaDaLuta();
  return linkDaFicha();
}

/* ===== endereço #m= ===== */

async function abrirPorEndereco() {
  todos("#bes-lib button")[0].click();
  location.hash = "m=Goblin";
  const abriu = await ate(() => tituloDaCarta() === "Goblin");
  const limpo = await ate(() => location.hash === "#bestiario");
  return (abriu && limpo) || [tituloDaCarta(), location.hash];
}

async function abrirPorEnderecoDeNovo() {
  todos("#bes-lib button")[1].click();
  location.hash = "m=Goblin";
  const abriu = await ate(() => tituloDaCarta() === "Goblin");
  return abriu || tituloDaCarta();
}

/* ===== rolar até a carta em tela estreita ===== */

function escolherComRolagem() {
  const chamadas = [];
  const original = HTMLElement.prototype.scrollIntoView;
  HTMLElement.prototype.scrollIntoView = function () {
    chamadas.push(this.id);
  };
  todos("#bes-lib button")[2].click();
  HTMLElement.prototype.scrollIntoView = original;
  return chamadas;
}

function rolarAteACarta() {
  const chamadas = escolherComRolagem();
  if (innerWidth > 1180) {
    return chamadas.length === 0 || "rolou em tela larga: " + chamadas;
  }
  const lista = porId("bes-lib").getBoundingClientRect();
  const carta = porId("bes-result").getBoundingClientRect();
  const empilhado = carta.top >= lista.bottom - 1;
  const rolou = chamadas.includes("bes-result");
  return (empilhado && rolou) || [empilhado, rolou, chamadas];
}

/* ===== copiar, colar e salvar ===== */

async function copiarCartaEImagem() {
  const antes = copiados.length;
  porId("bes-copy").click();
  porId("bes-png").click();
  const baixou = await ate(() => baixados.length > 0, 8000);
  const copiou = copiados.length > antes;
  return (copiou && baixou) || [copiou, baixados];
}

function colarFicha() {
  porId("bes-tab-paste").click();
  const visivel = !porId("bes-pane-paste").hidden;
  mudar(
    "bes-src",
    "Ogro de Teste\nLarge giant, chaotic evil\nArmor Class 11\n" +
      "Hit Points 59 (7d10 + 21)\nSpeed 40 ft.\nChallenge 2 (450 XP)\n" +
      "Actions\nGreatclub. Melee Weapon Attack: +6 to hit, reach 5 ft., " +
      "one target. Hit: 13 (2d8 + 4) bludgeoning damage.",
  );
  porId("bes-go").click();
  const nome = tituloDaCarta();
  porId("bes-clear").click();
  porId("bes-tab-lib").click();
  const vazio = porId("bes-src").value === "";
  return (visivel && /Ogro/.test(nome) && vazio) || nome;
}

function secaoDeSalvos() {
  const secoes = todos("#guardados section");
  return secoes.find((s) => um("h2", s).textContent === "Monstros salvos");
}

async function salvarMonstro() {
  porId("bes-save").click();
  await espera(300);
  return /Ogro/.test(secaoDeSalvos().textContent);
}

async function abrirMonstroSalvo() {
  todos("#bes-lib button")[0].click();
  um(".saved-row button", secaoDeSalvos()).click();
  return /Ogro/.test(tituloDaCarta()) || tituloDaCarta();
}

/* ===== controles ===== */

// Cria um grupo depois do carregamento, como a ficha do local fará.
async function grupoNovoViraLista() {
  const grupo = document.createElement("div");
  grupo.className = "seg";
  grupo.innerHTML =
    '<label><input type="radio" name="t" value="a"><span>Alfa</span></label>' +
    '<label><input type="radio" name="t" value="b"><span>Beta</span></label>';
  porId("a-luta").append(grupo);
  await ate(() => grupo.nextElementSibling?.classList.contains("lista"));
  const lista = grupo.nextElementSibling;
  lista.value = "b";
  lista.dispatchEvent(new Event("change", { bubbles: true }));
  const marcado = um("input:checked", grupo)?.value;
  const textos = [...lista.options].map((o) => o.textContent);
  grupo.remove();
  lista.remove();
  return (marcado === "b" && textos.includes("Beta")) || [marcado, textos];
}

function gruposViraramListas() {
  const grupos = todos(".seg, .pills");
  const comOpcoes = grupos.filter((g) => um("input", g));
  const soltos = comOpcoes.filter((g) => !g.hidden || !g.dataset.virou);
  const listas = todos("select.lista").length;
  return (soltos.length === 0 && listas === comOpcoes.length) || soltos.length;
}

function alinhamentoViraLista() {
  const resumo = um(".varios summary");
  porId("bes-reset").click();
  const antes = resumo.textContent;
  botao("bes-align", "Neutro e Mau").click();
  return new Promise((resolve) => {
    setTimeout(() => {
      const depois = resumo.textContent;
      porId("bes-reset").click();
      const certo = antes === "Todos" && depois === "Neutro e Mau";
      resolve(certo || antes + "/" + depois);
    }, 50);
  });
}

(async () => {
  await espera(1500);
  abrirParte("luta");
  await T("sem nada salvo, a luta começa vazia", lutaComecaVazia);
  await T("aviso da luta vazia na largura toda", avisoDaLutaVazia);
  await T("luta guardada abre com a quantidade", lutaGuardada);
  await T("luta guardada com itens estragados", lutaGuardadaComEstragos);
  await T("monstro guardado sem dados", monstroGuardadoVazio);
  abrirParte("bestiario");
  await T("filtro nome", filtroPorNome);
  await T("filtro tier+funcao", filtroTierEFuncao);
  await T("alinhamento", filtroDeAlinhamento);
  await T("mais filtros ND", filtroDeND);
  await T("ordem/tipo", ordemETipo);
  await T("copiar todas", copiarTodas);
  await T("escolher monstro", escolherMonstro);
  await T("carta tem gravura", () => {
    return !!um("#bes-card .gravura") && !!porId("bes-card").dataset.f;
  });
  await T("função/tier manual", funcaoETierManuais);
  await T("corrigir valores", corrigirValores);
  await T("editar habilidade na carta", () => {
    return !!um("#bes-card [contenteditable=true]");
  });
  await T("remover habilidade", removerHabilidade);
  await T("add ao encontro", adicionarAoEncontro);
  await T("quantidade", mudarQuantidade);
  await T("remover da luta", removerDaLuta);
  await T("opções de dificuldade", opcoesDeDificuldade);
  await T("nível do grupo redesenha a luta", nivelRedesenhaALuta);
  await T("abrir ficha pela carta da luta", abrirFichaDaLuta);
  await T("ficha: gravura e link para a carta", linkDaFicha);
  await T("ficha: link de novo, no mesmo monstro", linkDeNovo);
  await T("abrir #m= mostra a carta", abrirPorEndereco);
  await T("abrir #m= do mesmo monstro de novo", abrirPorEnderecoDeNovo);
  await T("escolher monstro rola até a carta", rolarAteACarta);
  await T("copiar carta + png", copiarCartaEImagem);
  await T("colar ficha", colarFicha);
  await T("salvar monstro", salvarMonstro);
  await T("abrir monstro salvo", abrirMonstroSalvo);
  await T("grupo feito depois vira lista", grupoNovoViraLista);
  await T("listas no lugar dos botões", gruposViraramListas);
  abrirParte("luta");
  await T("− e + nas cartas da luta", botoesDeQuantidade);
  await T("− e + em personagens", maisEmPersonagens);
  await T("× remove a carta", excluirComX);
  abrirParte("bestiario");
  await T("alinhamento vira lista", alinhamentoViraLista);
  fim();
})();
