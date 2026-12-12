// Local (ficha do ambiente) e os campos do Gemini da página nova.

const porId = (id) => document.getElementById(id);
const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
const um = (seletor, raiz = document) => raiz.querySelector(seletor);

function abrirParte(nome) {
  porId("m-" + nome).click();
}

function avisar(campo, tipo = "change") {
  campo.dispatchEvent(new Event(tipo, { bubbles: true }));
}

/* ===== o Gemini nunca é chamado de verdade ===== */

const pedidos = [];
let aoPedir = null;
const fetchOriginal = window.fetch.bind(window);

window.fetch = (url, opcoes) => {
  if (!String(url).includes("generativelanguage.googleapis.com")) {
    return fetchOriginal(url, opcoes);
  }
  pedidos.push({ url: String(url), opcoes });
  return aoPedir(opcoes);
};

function ambienteDeResposta() {
  return {
    nome: "Cripta do Gemini",
    descricao: "Uma cripta que responde.",
    impulsos: ["ecoar", "prender"],
    adversarios: [],
    habilidades: [1, 2, 3, 4].map((i) => ({
      nome: "Habilidade " + i,
      texto: "Sofre {DANO} de dano mágico contra {DIF}.",
      perguntas: "Por quê?",
    })),
  };
}

function respostaDoGemini() {
  const texto = JSON.stringify(ambienteDeResposta());
  const corpo = { candidates: [{ content: { parts: [{ text: texto }] } }] };
  return Promise.resolve(new Response(JSON.stringify(corpo)));
}

function respostaDeErro(codigo) {
  const corpo = { error: { message: "Detalhe do erro" } };
  return Promise.resolve(
    new Response(JSON.stringify(corpo), { status: codigo }),
  );
}

// Fica pendente até o pedido ser cancelado.
function respostaPendente(opcoes) {
  return new Promise((resolve, rejeitar) => {
    opcoes.signal.addEventListener("abort", () => {
      rejeitar(new DOMException("cancelado", "AbortError"));
    });
  });
}

/* ===== formulário ===== */

function trocaDeTierNoExemplo() {
  const troca = todos("#amb-sheet .tiersw")[0];
  troca.querySelectorAll("input")[2].click();
  const resumo = um(".balance").textContent;
  return /Dificuldade 1[4-9]/.test(resumo) || resumo;
}

function trocaDeIntensidade() {
  const troca = todos("#amb-sheet .tiersw")[1];
  troca.querySelectorAll("input")[2].click();
  return /brutal/.test(um("#amb-sheet .tag").textContent);
}

async function copiarPedido() {
  const antes = copiados.length;
  porId("amb-local").value = "Biblioteca submersa";
  porId("amb-terrenofloresta").click();
  porId("amb-cenaSocial").click();
  porId("amb-tier2").click();
  porId("amb-intBrutal").click();
  botao("amb-form", "1. Copiar").click();
  await espera(300);
  const pedido = copiados[copiados.length - 1] || "";
  const certo = /Biblioteca submersa/.test(pedido) && /Floresta/.test(pedido);
  return (copiados.length > antes && certo) || "copiados " + copiados.length;
}

function dicasDoFormulario() {
  const dica = porId("amb-intHint").textContent;
  return /Dificuldade 15, dano 2d8\+4 a 2d10\+2, 5 habil/.test(dica) || dica;
}

function montarAmbiente() {
  const resposta = {
    nome: "Biblioteca Submersa",
    descricao: "Livros sussurram sob a maré.",
    impulsos: ["afogar", "revelar"],
    adversarios: [],
    habilidades: [1, 2, 3, 4, 5, 6].map((i) => ({
      nome: "Hab " + i,
      texto: "Sofre {DANO} de dano mágico e fica Vulnerável contra {DIF}.",
      perguntas: "Por quê?",
    })),
  };
  porId("amb-resp").value = JSON.stringify(resposta);
  porId("amb-mount").click();
  const folha = porId("amb-sheet");
  const titulo = um("h2", folha).textContent;
  return (
    (titulo === "Biblioteca Submersa" && folha.dataset.t === "floresta") ||
    titulo + porId("amb-status").textContent
  );
}

function pedidoSemTerreno() {
  porId("amb-resp").value = "";
  porId("amb-terrenofloresta").checked = false;
  porId("amb-form").requestSubmit();
  const aviso = porId("amb-status").textContent;
  const lista = porId("amb-terrenos").nextElementSibling;
  const foco = document.activeElement === lista && lista.matches(".lista");
  porId("amb-terrenofloresta").click();
  return (/Escolha o terreno/.test(aviso) && foco) || [aviso, foco];
}

/* ===== ficha ===== */

function lapisNomeEDescricao() {
  um("#amb-sheet .envbody .lapis").click();
  um(".editing input").value = "Arquivo Afogado";
  botao(um(".editing"), "Aplicar").click();
  return um("#amb-sheet h2").textContent === "Arquivo Afogado";
}

function todosOsLapisAbrem() {
  const total = todos("#amb-sheet .lapis").length;
  for (let i = 0; i < total; i++) {
    todos("#amb-sheet .lapis")[i].click();
    const aberto = um(".editing");
    if (!aberto) {
      return "campo " + i;
    }
    botao(aberto, "Cancelar").click();
  }
  return total > 8 || total;
}

function lapisDoTerreno() {
  todos("#amb-sheet .tag .lapis")[1].click();
  const lista = um(".editing select");
  lista.value = "ruinas";
  botao(um(".editing"), "Aplicar").click();
  return porId("amb-sheet").dataset.t === "ruinas";
}

function adicionarERemoverHabilidade() {
  const antes = todos(".efeat").length;
  botao("amb-sheet", "+ Adicionar").click();
  const depois = todos(".efeat").length;
  const ultima = todos(".efeat")[depois - 1];
  botao(ultima, "Remover").click();
  botao(todos(".efeat")[depois - 1], "Confirmar").click();
  const fim = todos(".efeat").length;
  return (depois === antes + 1 && fim === antes) || [antes, depois, fim];
}

async function condicaoClicavel() {
  um("#amb-sheet .cond").click();
  await espera(30);
  const janela = um("dialog.cond-modal[open]");
  const certo = !!janela && janela.textContent.length > 60;
  janela?.close();
  return certo;
}

async function copiarBaixarESalvar() {
  const copias = copiados.length;
  const baixas = baixados.length;
  botao("amb-sheet", "Copiar texto").click();
  botao("amb-sheet", "Baixar imagem").click();
  botao("amb-sheet", "Salvar").click();
  await ate(() => baixados.length > baixas, 8000);
  await espera(300);
  const nome = /Arquivo Afogado/.test(porId("amb-list").textContent);
  const certo = copiados.length > copias && baixados.length > baixas;
  return (certo && nome) || porId("amb-list").textContent;
}

function abrirAmbienteSalvo() {
  botao("amb-list", "Arquivo").click();
  return um("#amb-sheet h2").textContent === "Arquivo Afogado";
}

// Troca o tier pela lista da ficha: a ficha se refaz, e o foco volta para
// a lista nova (a regra de Controles para #amb-sheet).
async function listaDeTierNaFicha() {
  abrirParte("local");
  const lista = um("#amb-sheet select.lista");
  lista.focus();
  lista.value = "3";
  avisar(lista);
  await espera(50);
  const nova = um("#amb-sheet select.lista");
  const certo =
    document.activeElement === nova &&
    nova.value === "3" &&
    todos("#amb-sheet select.lista").length === 2;
  return certo || [document.activeElement.tagName, nova.value];
}

function linkDeAdversarioAbreFicha() {
  const links = todos("#amb-sheet .mchip a");
  if (!links.length) {
    return "sem adversários";
  }
  links[0].click();
  const janela = um("dialog.ficha[open]");
  janela?.close();
  return !!janela;
}

async function excluirAmbienteSalvo() {
  const excluir = botao("amb-list", "Excluir");
  excluir.click();
  excluir.click();
  await espera(200);
  return !botao("amb-list", "Excluir");
}

/* ===== ambientes que já estavam guardados ===== */

const SALVOS = [
  {
    at: 2,
    env: {
      v: 2,
      nome: "Salão do Eco",
      descricao: "Um salão que repete tudo.",
      cena: "Exploração",
      terreno: "ruinas",
      tier: 2,
      int: "Padrão",
      impulsos: ["repetir"],
      adversarios: [],
      esperado: 1,
      habilidades: [
        {
          nome: "Eco",
          tipo: "Passiva",
          medo: 0,
          texto: "Sofre {DANO} de dano físico.",
          perguntas: "Quem fala?",
        },
      ],
    },
  },
  {
    at: 1,
    env: {
      nome: "Poço Antigo",
      descricao: "Guardado antes da versão 2.",
      tipo: "Travessia",
      tier: 1,
      int: "Branda",
      dif: 10,
      dmg: ["1d6+1", "1d6+3"],
      impulsos: ["cair"],
      habilidades: [
        {
          nome: "Queda",
          tipo: "Ação",
          medo: 0,
          texto: "Sofre 1d6+1 de dano físico, dificuldade 10.",
          perguntas: "Quem cai?",
        },
      ],
    },
  },
];

// Abre a página de novo, numa janela interna, com `ambientes` já gravado.
async function paginaComArmazenamento(valores) {
  const antes = {};
  for (const chave of Object.keys(valores)) {
    antes[chave] = localStorage.getItem(chave);
    if (valores[chave] === null) {
      localStorage.removeItem(chave);
    } else {
      localStorage.setItem(chave, valores[chave]);
    }
  }
  const quadro = document.createElement("iframe");
  quadro.style.cssText = "position:fixed;top:0;left:0;width:900px;height:700px";
  quadro.src = location.pathname;
  document.body.append(quadro);
  const pronta = () => {
    try {
      return !!quadro.contentDocument.getElementById("amb-list");
    } catch {
      return false;
    }
  };
  await ate(pronta, 8000);
  await espera(600);
  const restaurar = () => {
    quadro.remove();
    for (const chave of Object.keys(antes)) {
      if (antes[chave] === null) {
        localStorage.removeItem(chave);
      } else {
        localStorage.setItem(chave, antes[chave]);
      }
    }
  };
  return { quadro, doc: quadro.contentDocument, restaurar };
}

async function ambienteGuardadoAbre() {
  const { doc, restaurar } = await paginaComArmazenamento({
    ambientes: JSON.stringify(SALVOS),
  });
  const lista = doc.getElementById("amb-list");
  const textos = [...lista.querySelectorAll("button")].map((b) => {
    return b.textContent;
  });
  botao(lista, "Salão").click();
  const titulo = doc.querySelector("#amb-sheet h2").textContent;
  botao(lista, "Poço").click();
  const antigo = doc.getElementById("amb-sheet").textContent;
  restaurar();
  const certo =
    titulo === "Salão do Eco" &&
    textos.some((t) => /Poço Antigo · Tier 1 · Travessia/.test(t)) &&
    /Poço Antigo/.test(antigo) &&
    /\{DANO\}|1d6\+1/.test(antigo);
  return certo || [titulo, textos, antigo.slice(0, 80)];
}

/* ===== campos do Gemini ===== */

function botaoPrincipal() {
  return porId("amb-go").textContent;
}

async function semChaveCopiaPedido() {
  const certo =
    botaoPrincipal() === "1. Copiar pedido para a IA" &&
    !porId("amb-manual").hidden;
  return certo || botaoPrincipal();
}

async function comChaveGeraComGemini() {
  porId("amb-ia").open = true;
  mudar("amb-gkey", " chave-nova ");
  mudar("amb-gmodel", "modelo-teste");
  const rotulo = botaoPrincipal() === "Gerar ambiente com o Gemini";
  const oculto = porId("amb-manual").hidden;
  return (rotulo && oculto) || botaoPrincipal();
}

async function gerarComOGemini(descricao) {
  aoPedir = respostaDoGemini;
  porId("amb-local").value = descricao;
  porId("amb-form").requestSubmit();
  await ate(() => /Pronto/.test(porId("amb-status").textContent), 8000);
  return pedidos[pedidos.length - 1];
}

async function geraComChaveEModelo() {
  const pedido = await gerarComOGemini("Uma cripta que responde");
  const cabecalho = pedido.opcoes.headers["x-goog-api-key"];
  const corpo = JSON.parse(pedido.opcoes.body);
  const config = corpo.generationConfig.response_mime_type;
  const certo =
    pedido.url.includes("/models/modelo-teste:generateContent") &&
    cabecalho === "chave-nova" &&
    config === "application/json" &&
    /Uma cripta que responde/.test(corpo.contents[0].parts[0].text) &&
    um("#amb-sheet h2").textContent === "Cripta do Gemini";
  return certo || [pedido.url, cabecalho, porId("amb-status").textContent];
}

async function botaoParar() {
  aoPedir = respostaPendente;
  porId("amb-form").requestSubmit();
  await espera(100);
  const visivel = !porId("amb-stop").hidden && porId("amb-go").disabled;
  porId("amb-stop").click();
  await espera(100);
  const volta = porId("amb-stop").hidden && !porId("amb-go").disabled;
  const limpo = porId("amb-status").textContent === "";
  return (visivel && volta && limpo) || [visivel, volta];
}

async function errosDoGemini() {
  aoPedir = () => respostaDeErro(429);
  porId("amb-form").requestSubmit();
  await ate(() => /Limite de uso/.test(porId("amb-status").textContent));
  const limite = porId("amb-status").textContent;
  aoPedir = () => respostaDeErro(400);
  porId("amb-form").requestSubmit();
  await ate(() => /recusou/.test(porId("amb-status").textContent));
  const recusa = porId("amb-status").textContent;
  aoPedir = () => Promise.reject(new TypeError("falhou"));
  porId("amb-form").requestSubmit();
  await ate(() => /Sem conexão/.test(porId("amb-status").textContent));
  const rede = porId("amb-status").textContent;
  const certo =
    /Limite de uso da sua chave/.test(limite) &&
    /O Gemini recusou o pedido \(400\)\. Detalhe do erro/.test(recusa) &&
    /Sem conexão com o Gemini/.test(rede);
  return certo || [limite, recusa, rede];
}

function lembrarGravaEApaga() {
  const caixa = porId("amb-gkeep");
  caixa.click();
  const gravou = localStorage.getItem("gkey") === "chave-nova";
  const modelo = localStorage.getItem("gmodel") === "modelo-teste";
  caixa.click();
  const apagou = localStorage.getItem("gkey") === null;
  return (gravou && modelo && apagou) || [gravou, modelo, apagou];
}

// Desmarcado, a chave só vale até fechar a página, mas vale.
async function semLembrarAindaGera() {
  const caixa = porId("amb-gkeep");
  if (caixa.checked) {
    caixa.click();
  }
  const memoria = Gemini.chave() === "chave-nova";
  const pedido = await gerarComOGemini("Outra cripta");
  const cabecalho = pedido.opcoes.headers["x-goog-api-key"];
  const certo =
    memoria &&
    cabecalho === "chave-nova" &&
    localStorage.getItem("gkey") === null;
  return certo || [memoria, cabecalho, localStorage.getItem("gkey")];
}

function esvaziarApagaAChave() {
  porId("amb-gkeep").click();
  const gravada = localStorage.getItem("gkey") === "chave-nova";
  mudar("amb-gkey", "");
  const apagada = localStorage.getItem("gkey") === null;
  const rotulo = botaoPrincipal() === "1. Copiar pedido para a IA";
  mudar("amb-gkey", "chave-nova");
  return (gravada && apagada && rotulo) || [gravada, apagada, rotulo];
}

// Um campo que ninguém tocou não apaga a chave que estava guardada.
async function campoIntocadoNaoApaga() {
  const { quadro, doc, restaurar } = await paginaComArmazenamento({
    gkey: "chave-guardada",
    gmodel: "modelo-guardado",
  });
  const gemini = quadro.contentWindow.eval("Gemini");
  const carregou =
    doc.getElementById("amb-gkey").value === "chave-guardada" &&
    doc.getElementById("amb-gkeep").checked &&
    gemini.modelo() === "modelo-guardado";
  gemini.ligar("ini-", () => {});
  const outro = doc.getElementById("ini-gkey");
  const copiou = outro.value === "chave-guardada";
  outro.dispatchEvent(new Event("change", { bubbles: true }));
  const modelo = doc.getElementById("ini-gmodel");
  modelo.dispatchEvent(new Event("input", { bubbles: true }));
  const guardada = localStorage.getItem("gkey") === "chave-guardada";
  restaurar();
  const certo = carregou && copiou && guardada;
  return certo || [carregou, copiou, guardada];
}

// Mudar num campo muda no outro, nas duas direções.
async function camposCompartilhados() {
  const { quadro, doc, restaurar } = await paginaComArmazenamento({
    gkey: null,
    gmodel: null,
  });
  const gemini = quadro.contentWindow.eval("Gemini");
  let avisos = 0;
  gemini.ligar("amb-", () => {});
  gemini.ligar("ini-", () => {
    avisos++;
  });
  const campo = (id) => doc.getElementById(id);
  const digitar = (id, valor) => {
    campo(id).value = valor;
    campo(id).dispatchEvent(new Event("input", { bubbles: true }));
  };
  digitar("ini-gkey", "chave-b");
  const aqui = campo("amb-gkey").value === "chave-b";
  digitar("amb-gmodel", "modelo-a");
  const la = campo("ini-gmodel").value === "modelo-a";
  campo("ini-gkeep").click();
  const marca = campo("amb-gkeep").checked;
  const gravou = localStorage.getItem("gkey") === "chave-b";
  campo("amb-gkeep").click();
  const desmarca = !campo("ini-gkeep").checked;
  const apagou = localStorage.getItem("gkey") === null;
  const valendo = gemini.chave() === "chave-b";
  restaurar();
  const certo = [aqui, la, marca, gravou, desmarca, apagou, valendo];
  return (certo.every(Boolean) && avisos > 0) || certo.concat(avisos);
}

(async () => {
  await espera(1500);
  await T("troca de tier no exemplo", trocaDeTierNoExemplo);
  await T("troca de intensidade", trocaDeIntensidade);
  await T("form ambiente: copiar pedido", copiarPedido);
  await T("form ambiente: dica de intensidade", dicasDoFormulario);
  await T("montar ambiente", montarAmbiente);
  await T("pedido sem terreno avisa", pedidoSemTerreno);
  await T("lápis: nome, descrição", lapisNomeEDescricao);
  await T("lápis: todos os campos abrem", todosOsLapisAbrem);
  await T("lápis: trocar terreno", lapisDoTerreno);
  await T("adicionar/remover habilidade", adicionarERemoverHabilidade);
  await T("condição clicável", condicaoClicavel);
  await T("copiar texto/png/salvar ambiente", copiarBaixarESalvar);
  await T("abrir ambiente salvo", abrirAmbienteSalvo);
  await T("lista de tier na ficha do local", listaDeTierNaFicha);
  await T("excluir ambiente salvo", excluirAmbienteSalvo);
  await T("ambiente guardado antes aparece e abre", ambienteGuardadoAbre);
  await T("sem chave: copiar pedido", semChaveCopiaPedido);
  await T("com chave: gerar com o Gemini", comChaveGeraComGemini);
  await T("pedido ao Gemini: url, chave e corpo", geraComChaveEModelo);
  await T("adversário da ficha abre a ficha", linkDeAdversarioAbreFicha);
  await T("botão Parar cancela o pedido", botaoParar);
  await T("erros do Gemini", errosDoGemini);
  await T("Lembrar grava e desmarcar apaga gkey", lembrarGravaEApaga);
  await T("sem Lembrar a chave ainda vale", semLembrarAindaGera);
  await T("esvaziar a chave apaga gkey", esvaziarApagaAChave);
  await T("campo intocado não apaga a chave", campoIntocadoNaoApaga);
  await T("campos compartilhados", camposCompartilhados);
  fim();
})();
