// Mapa e Guardados da página nova.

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

function respostaCom(texto) {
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

const CHAVE = "chave-de-teste";

function comChave(valor) {
  if (valor) {
    localStorage.setItem("gkey", CHAVE);
  } else {
    localStorage.removeItem("gkey");
  }
}

/* ===== o desenho, chamada a chamada ===== */

// Grava as chamadas ao contexto 2D de `janela` até a função devolvida rodar.
function gravarCanvas(janela = window) {
  const proto = janela.CanvasRenderingContext2D.prototype;
  const original = {};
  const registro = [];
  for (const nome of Object.getOwnPropertyNames(proto)) {
    const d = Object.getOwnPropertyDescriptor(proto, nome);
    original[nome] = d;
    if (typeof d.value === "function" && nome !== "constructor") {
      const novo = { ...d };
      novo.value = function (...args) {
        registro.push(nome + "(" + args.join(",") + ")");
        return d.value.apply(this, args);
      };
      Object.defineProperty(proto, nome, novo);
    } else if (d.set) {
      const novo = { ...d };
      novo.set = function (valor) {
        registro.push(nome + "=" + valor);
        d.set.call(this, valor);
      };
      Object.defineProperty(proto, nome, novo);
    }
  }
  return () => {
    for (const nome of Object.keys(original)) {
      Object.defineProperty(proto, nome, original[nome]);
    }
    // O rodapé leva o título, que muda com o local; o resto é o desenho.
    return registro.filter((r) => !/^fillText\(.*semente/.test(r)).join("\n");
  };
}

/* ===== ajudantes ===== */

const porId = (id) => document.getElementById(id);
const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
const um = (seletor, raiz = document) => raiz.querySelector(seletor);

function abrirParte(nome) {
  porId("m-" + nome).click();
}

function aberta(parte, doc = document) {
  const area = doc.getElementById("a-" + parte);
  const item = doc.getElementById("m-" + parte);
  const atual = item.getAttribute("aria-current") === "page";
  return (!area.hidden && atual) || "parte errada: " + parte;
}

function gerarMapa(semente, tipo = "masmorra") {
  mudar("map-tipo", tipo);
  mudar("map-seed", semente);
  porId("map-gerar").click();
}

const imagem = () => porId("map-cv").toDataURL();
const linhasSalvas = () => todos("#map-salvos .saved-row");
const mapasGuardados = () => JSON.parse(localStorage.getItem("mapas") || "[]");

function montarAmbiente(nome, terreno, tier) {
  porId("amb-local").value = "Um lugar chamado " + nome;
  porId("amb-terreno" + terreno).click();
  porId("amb-tier" + tier).click();
  const resposta = {
    nome,
    descricao: nome + " guarda segredos. Nada aqui é o que parece.",
    impulsos: ["afogar", "revelar"],
    adversarios: [],
    habilidades: [1, 2, 3, 4].map((i) => ({
      nome: "Hab " + i,
      texto: "Sofre {DANO} de dano mágico e fica Vulnerável contra {DIF}.",
      perguntas: "Por quê?",
    })),
  };
  porId("amb-resp").value = JSON.stringify(resposta);
  porId("amb-mount").click();
  return um("#amb-sheet h2").textContent === nome;
}

/* ===== gerar ===== */

function mapaNaTela() {
  const salas = todos("#map-legenda .leg").length;
  const info = porId("map-info").textContent;
  const certo = salas >= 3 && info.startsWith(salas + " salas");
  return (certo && porId("map-cv").width > 0) || [salas, info];
}

function mesmaSementeMesmoDesenho() {
  gerarMapa("abc123");
  const a = imagem();
  gerarMapa("abc123");
  const b = imagem();
  gerarMapa("forja7");
  return (a === b && a !== imagem()) || "desenho mudou com a semente";
}

function semSementeSempreNovo() {
  mudar("map-seed", "");
  porId("map-gerar").click();
  const a = porId("map-info").textContent;
  porId("map-gerar").click();
  const b = porId("map-info").textContent;
  return a !== b || a;
}

function caverna() {
  gerarMapa("zz9", "caverna");
  const info = porId("map-info").textContent;
  const leg = um("#map-legenda .leg-h b").textContent;
  const certo = /áreas/.test(info) && /^1\. Entrada/.test(leg);
  return certo || [info, leg];
}

function camposDeMasmorraSomem() {
  mudar("map-tipo", "caverna");
  const sumiu = todos(".so-masmorra").every((e) => e.hidden);
  mudar("map-tipo", "masmorra");
  const voltou = todos(".so-masmorra").every((e) => !e.hidden);
  return (sumiu && voltou) || [sumiu, voltou];
}

/* ===== as quatro ações ===== */

async function salvarMapa() {
  gerarMapa("abc123");
  porId("map-salvar").click();
  await ate(() => linhasSalvas().length === 1);
  const guardado = mapasGuardados()[0];
  const chaves = guardado ? Object.keys(guardado).join() : "";
  const dados = guardado ? Object.keys(guardado.dados).join() : "";
  const formato = chaves === "at,dados" && dados.startsWith("v,titulo,o,m");
  return (linhasSalvas().length === 1 && formato) || [chaves, dados];
}

async function baixarImagem() {
  const antes = baixados.length;
  porId("map-png").click();
  await ate(() => baixados.length > antes, 8000);
  const nome = baixados[baixados.length - 1] || "";
  return /^mapa-.+-abc123\.png$/.test(nome) || nome;
}

async function copiarSemente() {
  porId("map-copiar").click();
  await ate(() => porId("map-copiar").textContent === "Copiada");
  return copiados[copiados.length - 1] === "abc123" || copiados;
}

async function copiarLegenda() {
  porId("map-copiaLeg").click();
  await ate(() => porId("map-copiaLeg").textContent === "Copiada");
  const texto = copiados[copiados.length - 1] || "";
  const certo = /\n1\. /.test(texto) && /\(sala .*entrada/.test(texto);
  return certo || texto.slice(0, 80);
}

function menuMaisDoMapa() {
  const caixa = porId("map-salvar").parentElement;
  const gatilho = um(".menu-gatilho", caixa);
  const dentro = (id) => !!um("#" + id, um(".menu-lista", caixa));
  const solto = (id) => !um("#" + id, um(".menu-lista", caixa));
  const certo =
    !!gatilho &&
    dentro("map-png") &&
    dentro("map-copiar") &&
    solto("map-salvar") &&
    !porId("map-copiaLeg").closest(".menu-lista");
  return certo || "menu Mais do mapa fora do lugar";
}

/* ===== o local e os ambientes salvos ===== */

function localMudaOTitulo() {
  const montou = montarAmbiente("Arquivo Afogado", "ruinas", 3);
  const titulo = porId("map-titulo").textContent;
  const primeira = um("#map-legenda .leg-h b").textContent;
  const certo = montou && titulo === "Arquivo Afogado";
  return (certo && /^1\. Entrada/.test(primeira)) || [titulo, primeira];
}

async function salvarAmbiente() {
  botao("amb-sheet", "Salvar").click();
  await ate(() => /Arquivo Afogado/.test(porId("amb-list").textContent));
  return /Arquivo Afogado/.test(porId("map-envSel").textContent);
}

function ambienteMontaALegenda() {
  comChave(false);
  mudar("map-envSel", "0");
  const titulo = porId("map-titulo").textContent;
  const tipo = porId("map-tipo").value;
  const desc = um("#map-legenda .leg p").textContent;
  const status = porId("map-status").textContent;
  const certo =
    titulo === "Arquivo Afogado" &&
    tipo === "masmorra" &&
    /guarda segredos/.test(desc) &&
    /Legenda montada com o ambiente/.test(status);
  return certo || [titulo, tipo, desc, status];
}

/* ===== descrições com o Gemini ===== */

const SALAS_DA_IA = {
  titulo: "O arquivo que respira",
  salas: [
    { n: 1, nome: "Átrio", descricao: "Poças no chão." },
    {
      n: 2,
      nome: "Biblioteca",
      descricao: "Livros molhados.",
      inimigos: ["Goblin"],
      segredo: "Uma estante gira.",
    },
  ],
};

async function pedidoSemChave() {
  comChave(false);
  const antes = copiados.length;
  porId("map-desc").click();
  await ate(() => copiados.length > antes);
  const texto = copiados[copiados.length - 1] || "";
  const certo =
    /Descreva as \d+ salas de uma masmorra/.test(texto) &&
    /Responda apenas com JSON/.test(texto) &&
    /Ambiente: Arquivo Afogado/.test(texto) &&
    !porId("map-manual").hidden;
  return certo || texto.slice(0, 80);
}

async function descreveComOGemini() {
  comChave(true);
  const antes = pedidos.length;
  aoPedir = () => respostaCom(JSON.stringify(SALAS_DA_IA));
  porId("map-desc").click();
  await ate(() => /Pronto\. Os números/.test(porId("map-status").textContent));
  const itens = todos("#map-legenda .leg");
  const nomes = itens.map((i) => um("b", i).textContent).slice(0, 2);
  const corpo = JSON.parse(pedidos[pedidos.length - 1].opcoes.body);
  const certo =
    pedidos.length === antes + 1 &&
    nomes.join() === "1. Átrio,2. Biblioteca" &&
    /Inimigos: Goblin/.test(itens[1].textContent) &&
    /Segredo: Uma estante gira\./.test(itens[1].textContent) &&
    um("#map-legenda .desc").textContent === SALAS_DA_IA.titulo &&
    /Descreva as/.test(corpo.contents[0].parts[0].text);
  return certo || [nomes, itens[1].textContent];
}

async function respostaIncompleta() {
  const erros = window.ER.length;
  const textos = ["{}", '{"salas":[]}', '{"salas":[null,5,"x"]}', "sem json"];
  const resultados = [];
  for (const texto of textos) {
    aoPedir = () => respostaCom(texto);
    porId("map-desc").click();
    await ate(() => porId("map-desc").disabled);
    await ate(() => !porId("map-desc").disabled);
    resultados.push(porId("map-status").textContent);
  }
  const incompleta = (r) => /^A resposta veio incompleta/.test(r);
  const certo = resultados.every(incompleta) && window.ER.length === erros;
  return certo || resultados;
}

async function respostaComCamposEstranhos() {
  const erros = window.ER.length;
  const estranha = {
    titulo: 42,
    salas: [{ n: "1", nome: 7, inimigos: "x", segredo: null }, null],
  };
  aoPedir = () => respostaCom(JSON.stringify(estranha));
  porId("map-desc").click();
  await ate(() => /^Pronto\./.test(porId("map-status").textContent));
  const primeira = um("#map-legenda .leg-h b").textContent;
  const certo = primeira === "1. Entrada" && window.ER.length === erros;
  return certo || [primeira, porId("map-status").textContent];
}

function aplicarNaMao() {
  const erros = window.ER.length;
  const ruins = [
    '{"salas":[null]}',
    '{"salas":{"n":1}}',
    '{"salas":[{"n":"a"}]}',
  ];
  const mensagens = ruins.map((texto) => {
    porId("map-resp").value = texto;
    porId("map-mount").click();
    return porId("map-status").textContent;
  });
  const bom = /^Não entendi a resposta/;
  porId("map-resp").value = JSON.stringify(SALAS_DA_IA);
  porId("map-mount").click();
  const certo =
    mensagens.every((m) => bom.test(m)) &&
    porId("map-status").textContent === "Pronto." &&
    window.ER.length === erros;
  return certo || mensagens;
}

async function limiteDeUso() {
  aoPedir = () => respostaDeErro(429);
  porId("map-desc").click();
  await ate(() => /Limite de uso/.test(porId("map-status").textContent));
  return /A legenda do ambiente continua valendo\.$/.test(
    porId("map-status").textContent,
  );
}

async function semConexao() {
  aoPedir = () => Promise.reject(new TypeError("falhou"));
  porId("map-desc").click();
  await ate(() => /Sem conexão/.test(porId("map-status").textContent));
  return !porId("map-desc").disabled || "botão ficou travado";
}

async function pararODescrever() {
  aoPedir = respostaPendente;
  porId("map-desc").click();
  await ate(() => !porId("map-stop").hidden);
  const travou = porId("map-desc").disabled;
  porId("map-stop").click();
  await ate(() => porId("map-stop").hidden);
  const livre = !porId("map-desc").disabled;
  const vazio = porId("map-status").textContent === "";
  return (travou && livre && vazio) || [travou, livre];
}

async function comChaveDescreveSozinho() {
  comChave(true);
  mudar("map-envSel", "");
  const antes = pedidos.length;
  aoPedir = () => respostaCom(JSON.stringify(SALAS_DA_IA));
  mudar("map-envSel", "0");
  await ate(() => pedidos.length === antes + 1);
  await ate(() => /^Pronto\. Os números/.test(porId("map-status").textContent));
  comChave(false);
  return pedidos.length === antes + 1 || pedidos.length - antes;
}

/* ===== reabrir ===== */

async function abrirMapaSalvo() {
  mudar("map-envSel", "");
  gerarMapa("forja7");
  const outro = imagem();
  abrirParte("guardados");
  um("button", linhasSalvas()[0]).click();
  await espera(100);
  const certo = /semente abc123/.test(porId("map-info").textContent);
  const parte = aberta("mapa");
  return (certo && parte === true && imagem() !== outro) || [parte, certo];
}

/* ===== Guardados ===== */

async function salvarMonstro() {
  abrirParte("bestiario");
  todos("#bes-lib button")[0].click();
  porId("bes-save").click();
  await espera(300);
  return um(".saved-row", secaoDeMonstros()) !== null;
}

const secaoDeMonstros = () => porId("guardados").lastElementChild;

function abrirGuardadoVoltaAParteCerta() {
  const respostas = [];
  abrirParte("guardados");
  botao("amb-list", "Arquivo").click();
  respostas.push(aberta("local"));
  abrirParte("guardados");
  um(".saved-row button", secaoDeMonstros()).click();
  respostas.push(aberta("bestiario"));
  abrirParte("guardados");
  um("button", linhasSalvas()[0]).click();
  respostas.push(aberta("mapa"));
  return respostas.every((r) => r === true) || respostas;
}

function duploCliqueExclui(raiz) {
  const excluir = botao(raiz, "Excluir");
  excluir.click();
  const pediu = excluir.textContent === "Confirmar";
  excluir.click();
  return pediu;
}

// Sem o segundo clique, a lixeira volta sozinha e nada é excluído.
async function lixeiraDesiste() {
  const excluir = botao("amb-list", "Excluir");
  const icone = um("svg", excluir) !== null;
  excluir.click();
  const pediu = excluir.textContent === "Confirmar";
  await espera(4000);
  const voltou = um("svg", excluir) !== null && excluir.isConnected;
  return (icone && pediu && voltou) || [icone, pediu, voltou];
}

async function excluirAmbienteSalvo() {
  const pediu = duploCliqueExclui("amb-list");
  await ate(() => !botao("amb-list", "Excluir"));
  const vazio = /Os ambientes que você salvar aparecem aqui/.test(
    porId("amb-list").textContent,
  );
  const seletor = !/Arquivo/.test(porId("map-envSel").textContent);
  return (pediu && vazio && seletor) || [pediu, vazio, seletor];
}

async function excluirMonstroSalvo() {
  const pediu = duploCliqueExclui(secaoDeMonstros());
  await ate(() => !botao(secaoDeMonstros(), "Excluir"));
  const vazio = /Nenhum monstro salvo/.test(secaoDeMonstros().textContent);
  return (pediu && vazio) || [pediu, vazio];
}

async function excluirMapaSalvo() {
  const pediu = duploCliqueExclui(linhasSalvas()[0]);
  await ate(() => linhasSalvas().length === 0);
  const vazio = /Os mapas que você salvar aparecem aqui/.test(
    porId("map-salvos").textContent,
  );
  return (pediu && vazio && mapasGuardados().length === 0) || [pediu, vazio];
}

/* ===== mapas que já estavam guardados ===== */

// Um mapa salvo pelo site de antes: semente abc123, tamanho pequeno.
const MAPA_ANTIGO = [
  '[{"at":1797070335686,"dados":{"v":1,"titulo":"Masmorra","o":{"tipo',
  '":"masmorra","tam":"p","W":44,"H":44,"disp":"media","forma":"rect"',
  ',"corr":"torto","becos":"alguns","secr":"algumas","esc":true,"col"',
  ':true,"seedN":623698779,"semente":"abc123"},"m":{"W":44,"H":44,"g"',
  ':"0:313,1:6,0:38,1:6,0:38,1:6,0:38,1:6,0:41,2:1,0:43,2:2,0:43,1:7,',
  '2:2,0:35,1:7,0:1,2:1,0:1,1:4,0:30,1:2,3:1,1:1,3:1,1:2,0:1,2:1,0:1,',
  '1:4,0:30,1:7,0:1,2:1,0:1,1:4,0:30,1:2,3:1,1:1,3:1,1:2,0:1,2:1,0:1,',
  '1:4,0:30,1:7,2:3,1:4,2:1,0:29,1:7,0:1,2:1,0:4,2:10,0:24,2:1,0:4,2:',
  '1,0:5,2:1,0:7,2:1,0:24,2:1,0:4,2:8,0:1,1:4,0:1,2:4,0:21,2:1,0:5,2:',
  '1,0:5,2:2,1:4,0:1,2:1,0:24,2:1,0:5,2:1,0:5,2:2,1:4,0:1,2:1,0:24,2:',
  '1,0:5,2:1,0:7,1:4,2:2,0:24,2:1,0:5,2:1,0:7,1:4,0:1,2:1,0:24,2:1,0:',
  '5,2:1,0:2,2:5,1:4,0:1,2:1,0:24,2:2,0:7,2:1,0:4,1:4,0:1,2:4,0:22,2:',
  '1,0:3,1:3,2:2,0:12,2:2,0:21,2:1,0:3,1:3,0:15,2:1,0:21,2:1,0:3,1:3,',
  '0:13,2:3,0:21,2:1,0:3,1:3,0:13,2:1,0:1,2:1,0:19,1:3,0:1,2:2,1:3,0:',
  '11,1:6,0:18,1:3,0:1,2:1,0:1,1:3,0:11,1:6,0:18,1:3,2:2,0:15,1:6,0:3',
  '9,2:1,0:43,2:1,0:43,2:1,0:43,2:1,0:43,2:1,0:43,2:1,0:43,2:1,0:43,2',
  ':1,0:43,2:1,0:11","salas":[{"x":31,"y":32,"w":6,"h":3,"pilares":[]',
  ',"n":1,"lx":34,"ly":33,"portas":3,"secretas":0,"lig":[2,3]},{"x":2',
  '6,"y":21,"w":4,"h":7,"pilares":[],"n":2,"lx":28,"ly":24,"portas":4',
  ',"secretas":0,"lig":[1,4,3,5]},{"x":19,"y":14,"w":4,"h":5,"pilares',
  '":[],"n":3,"lx":21,"ly":16,"portas":3,"secretas":0,"lig":[2,5,1]},',
  '{"x":17,"y":28,"w":3,"h":6,"pilares":[],"n":4,"lx":18,"ly":31,"por',
  'tas":2,"secretas":0,"lig":[2,6]},{"x":9,"y":13,"w":7,"h":7,"pilare',
  's":[],"n":5,"lx":12,"ly":16,"portas":4,"secretas":1,"lig":[3,7,6,2',
  '],"colunas":true},{"x":11,"y":32,"w":3,"h":3,"pilares":[],"n":6,"l',
  'x":12,"ly":33,"portas":2,"secretas":1,"lig":[4,5],"escada":true},{',
  '"x":5,"y":7,"w":6,"h":4,"pilares":[],"n":7,"lx":8,"ly":9,"portas":',
  '1,"secretas":0,"lig":[5]}],"portas":[{"cx":32,"cy":35,"rx":32,"ry"',
  ':34,"secret":false,"a":1},{"rx":35,"ry":32,"cx":35,"cy":31,"secret',
  '":false,"a":1},{"rx":29,"ry":24,"cx":30,"cy":24,"secret":false,"a"',
  ':3},{"rx":26,"ry":26,"cx":25,"cy":26,"secret":false,"a":3},{"rx":1',
  '9,"ry":28,"cx":20,"cy":28,"secret":false,"a":2},{"rx":17,"ry":32,"',
  'cx":16,"cy":32,"secret":false,"a":2},{"rx":13,"ry":34,"cx":14,"cy"',
  ':34,"secret":true,"a":6},{"rx":26,"ry":22,"cx":25,"cy":22,"secret"',
  ':false,"a":3},{"rx":22,"ry":18,"cx":23,"cy":18,"secret":false,"a":',
  '5},{"rx":19,"ry":18,"cx":18,"cy":18,"secret":false,"a":5},{"rx":15',
  ',"ry":13,"cx":16,"cy":13,"secret":false,"a":0},{"rx":9,"ry":13,"cx',
  '":9,"cy":12,"secret":true,"a":0},{"rx":8,"ry":10,"cx":8,"cy":11,"s',
  'ecret":false,"a":4},{"rx":12,"ry":19,"cx":12,"cy":20,"secret":fals',
  'e,"a":0},{"rx":13,"ry":32,"cx":13,"cy":31,"secret":false,"a":6},{"',
  'rx":33,"ry":32,"cx":33,"cy":31,"secret":false,"a":1},{"rx":22,"ry"',
  ':18,"cx":22,"cy":19,"secret":false,"a":5},{"rx":26,"ry":23,"cx":25',
  ',"cy":23,"secret":false,"a":3},{"rx":15,"ry":18,"cx":16,"cy":18,"s',
  'ecret":false,"a":0}],"becos":[{"x":18,"y":26,"secret":true,"dx":0,',
  '"dy":1},{"x":34,"y":21,"secret":true,"dx":1,"dy":0}],"escadas":[{"',
  'x":11,"y":32,"w":3}],"entrada":{"x":32,"y":43},"tipo":"masmorra"},',
  '"desc":null,"descTitulo":"","local":false,"em":1797070335686}}]',
].join("");

function comDescricao() {
  const registro = JSON.parse(MAPA_ANTIGO)[0];
  registro.at += 1;
  registro.dados.titulo = "Arquivo Esquecido";
  registro.dados.descTitulo = "Um gancho antigo";
  registro.dados.desc = [
    [1, { nome: "Vestíbulo", descricao: "Pó e eco.", inimigos: [] }],
    [
      2,
      {
        nome: "Biblioteca",
        descricao: "Livros molhados.",
        inimigos: ["Goblin"],
        segredo: "Uma estante gira.",
      },
    ],
  ];
  return registro;
}

// Abre a página de novo, numa janela interna, com `mapas` já gravado.
async function paginaComMapas(lista) {
  const antes = localStorage.getItem("mapas");
  localStorage.setItem("mapas", JSON.stringify(lista));
  const quadro = document.createElement("iframe");
  quadro.style.cssText = "position:fixed;top:0;left:0;width:900px;height:700px";
  quadro.src = location.pathname;
  document.body.append(quadro);
  const pronta = () => {
    try {
      return !!quadro.contentDocument.getElementById("map-salvos");
    } catch {
      return false;
    }
  };
  await ate(pronta, 8000);
  await espera(800);
  const restaurar = () => {
    quadro.remove();
    if (antes === null) {
      localStorage.removeItem("mapas");
    } else {
      localStorage.setItem("mapas", antes);
    }
  };
  const janela = quadro.contentWindow;
  return { janela, doc: quadro.contentDocument, restaurar };
}

function mudarEm(doc, id, valor) {
  const campo = doc.getElementById(id);
  campo.value = valor;
  campo.dispatchEvent(new Event("change", { bubbles: true }));
}

function clicarEm(doc, id) {
  doc.getElementById(id).click();
}

function linhaSalvaComTitulo(doc, titulo) {
  const linhas = [...doc.querySelectorAll("#map-salvos .saved-row")];
  return linhas.find((l) => l.textContent.startsWith(titulo));
}

async function mapaAntigoAbre() {
  const lista = [comDescricao(), JSON.parse(MAPA_ANTIGO)[0]];
  const { janela, doc, restaurar } = await paginaComMapas(lista);
  const resultado = [];
  try {
    // O mesmo mapa, sorteado agora pela página nova.
    mudarEm(doc, "map-tam", "p");
    mudarEm(doc, "map-seed", "abc123");
    let parar = gravarCanvas(janela);
    clicarEm(doc, "map-gerar");
    const novo = parar();
    const linhas = [...doc.querySelectorAll("#map-salvos .saved-row")];
    resultado.push("linhas " + linhas.length);
    parar = gravarCanvas(janela);
    linhaSalvaComTitulo(doc, "Masmorra").firstElementChild.click();
    const aberto = parar();
    resultado.push(aberto === novo ? "desenho igual" : "desenho diferente");
    const info = doc.getElementById("map-info").textContent;
    resultado.push(info);
    resultado.push(doc.getElementById("map-status").textContent);
    resultado.push(aberta("mapa", doc));
    const primeira = doc.querySelector("#map-legenda .leg-h b").textContent;
    resultado.push(primeira);
    parar = gravarCanvas(janela);
    linhaSalvaComTitulo(doc, "Arquivo Esquecido").firstElementChild.click();
    resultado.push(parar() === novo ? "desenho igual" : "desenho diferente");
    resultado.push(doc.getElementById("map-legenda").textContent);
  } finally {
    restaurar();
  }
  const [linhas, igual, info, status, parte, primeira, igual2, legenda] =
    resultado;
  const certo =
    linhas === "linhas 2" &&
    igual === "desenho igual" &&
    igual2 === "desenho igual" &&
    /^7 salas · semente abc123$/.test(info) &&
    status === "Mapa aberto: Masmorra." &&
    parte === true &&
    primeira === "1. Entrada" &&
    /Um gancho antigo/.test(legenda) &&
    /1\. Vestíbulo/.test(legenda) &&
    /Pó e eco\./.test(legenda) &&
    /2\. Biblioteca/.test(legenda) &&
    /Inimigos: Goblin/.test(legenda) &&
    /Segredo: Uma estante gira\./.test(legenda);
  return certo || resultado;
}

/* ===== qual ambiente o mapa usa ===== */

const textoEscolhido = () => {
  return porId("map-envSel").selectedOptions[0].textContent;
};

function escolherLugar(texto) {
  const opcoes = [...porId("map-envSel").options];
  const achada = opcoes.find((o) => o.textContent.startsWith(texto));
  if (!achada) {
    throw new Error("sem opção " + texto);
  }
  mudar("map-envSel", achada.value);
}

const nomesGuardados = () => {
  return todos("#amb-list .saved-row").map((r) => um("button", r).textContent);
};

// Salva o que está na ficha e espera o item antigo, se houver, sair.
// O relógio do Chrome sem tela só anda com as esperas, e o `at` é a hora.
async function salvarFicha(nome, quantos) {
  await espera(5);
  botao("amb-sheet", "Salvar").click();
  const pronto = () => {
    const nomes = nomesGuardados();
    return (
      nomes.length === quantos && nomes.some((n) => n.startsWith(nome + " ·"))
    );
  };
  if (!(await ate(pronto))) {
    throw new Error("não salvou " + nome + ": " + nomesGuardados());
  }
}

async function guardarNovo(nome, terreno, tier) {
  montarAmbiente(nome, terreno, tier);
  await salvarFicha(nome, nomesGuardados().length + 1);
}

function renomearLocal(nome) {
  um("#amb-sheet .envbody .lapis").click();
  um("#amb-sheet .editing input").value = nome;
  botao(um("#amb-sheet .editing"), "Aplicar").click();
}

const titulo = () => porId("map-titulo").textContent;
const textoDaLegenda = () => porId("map-legenda").textContent;

async function salvarOutroNaoTrocaAEscolha() {
  await guardarNovo("Alfa", "floresta", 1);
  escolherLugar("Alfa");
  await guardarNovo("Beta", "costa", 4);
  porId("map-gerar").click();
  const certo =
    /^Alfa/.test(textoEscolhido()) &&
    titulo() === "Alfa" &&
    /Alfa guarda segredos/.test(textoDaLegenda());
  return certo || [textoEscolhido(), titulo()];
}

async function salvarAlteracoesMantemAEscolha() {
  botao("amb-list", "Alfa").click();
  renomearLocal("Alfa Nova");
  await salvarFicha("Alfa Nova", nomesGuardados().length);
  const seguiu = titulo();
  porId("map-gerar").click();
  const certo =
    /^Alfa Nova/.test(textoEscolhido()) &&
    seguiu === "Alfa Nova" &&
    titulo() === "Alfa Nova";
  return certo || [textoEscolhido(), seguiu, titulo()];
}

async function nenhumAmbienteNoMapa() {
  const opcoes = [...porId("map-envSel").options].map((o) => o.textContent);
  const ordem =
    opcoes[0] === "O local atual" &&
    opcoes[1] === "Nenhum: só gerar o desenho";
  if (!ordem) {
    return opcoes;
  }
  mudar("map-tipo", "masmorra");
  escolherLugar("O local atual");
  mudar("map-tipo", "masmorra");
  porId("map-gerar").click();
  escolherLugar("Nenhum");
  const aoEscolher = titulo() + "|" + textoDaLegenda();
  montarAmbiente("Gama", "costa", 2);
  const depoisDoLocal = titulo() + "|" + textoDaLegenda();
  porId("map-gerar").click();
  const copias = copiados.length;
  porId("map-copiaLeg").click();
  await ate(() => copiados.length > copias);
  porId("map-desc").click();
  await ate(() => copiados.length > copias + 1);
  const textos = [aoEscolher, textoDaLegenda(), ...copiados.slice(copias)];
  const limpo = !/Alfa|Beta|Gama|Hab \d|segredos\./.test(textos.join("\n"));
  const certo =
    limpo &&
    /^Masmorra\|1\. Entrada/.test(aoEscolher) &&
    depoisDoLocal === aoEscolher &&
    titulo() === "Masmorra" &&
    /Ambiente: Masmorra\./.test(copiados[copiados.length - 1]);
  return certo || [limpo, titulo(), aoEscolher, depoisDoLocal];
}

// A resposta pedida para um ambiente não chega depois de escolher Nenhum.
async function nenhumCancelaODescrever() {
  comChave(true);
  let responder = null;
  aoPedir = (opcoes) => new Promise((resolve, rejeitar) => {
    responder = () => resolve(respostaCom(JSON.stringify(SALAS_DA_IA)));
    opcoes.signal.addEventListener("abort", () => {
      rejeitar(new DOMException("cancelado", "AbortError"));
    });
  });
  escolherLugar("Alfa Nova");
  await ate(() => responder);
  escolherLugar("Nenhum");
  responder();
  await espera(100);
  comChave(false);
  const legenda = textoDaLegenda();
  return !/Átrio|Alfa/.test(legenda) || legenda.slice(0, 80);
}

async function mapaAbertoNaoSegueOLocal() {
  escolherLugar("O local atual");
  montarAmbiente("Delta", "ruinas", 2);
  gerarMapa("abc123");
  const antes = linhasSalvas().length;
  porId("map-salvar").click();
  await ate(() => linhasSalvas().length === antes + 1);
  montarAmbiente("Épsilon", "ruinas", 2);
  const gerado = titulo();
  um("button", linhasSalvas()[0]).click();
  const aberto = titulo() + textoDaLegenda();
  const desenho = imagem();
  renomearLocal("Zeta");
  montarAmbiente("Eta", "costa", 4);
  const ficou =
    titulo() + textoDaLegenda() === aberto && imagem() === desenho;
  porId("map-gerar").click();
  const certo =
    gerado === "Épsilon" &&
    /^Delta/.test(aberto) &&
    ficou &&
    titulo() === "Eta";
  return certo || [gerado, aberto.slice(0, 40), ficou, titulo()];
}

function fonteQueAPaginaCarrega() {
  const proto = CanvasRenderingContext2D.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, "font");
  const fontes = [];
  Object.defineProperty(proto, "font", {
    ...original,
    set(valor) {
      fontes.push(valor);
      original.set.call(this, valor);
    },
  });
  gerarMapa("abc123");
  Object.defineProperty(proto, "font", original);
  const certas = fontes.every((f) => /px "Alegreya Sans",/.test(f));
  return (fontes.length > 0 && certas) || fontes[0];
}

/* ===== roteiro ===== */

(async () => {
  await espera(1500);
  abrirParte("mapa");
  await T("mapa aparece na tela", mapaNaTela);
  await T("mesma semente, mesmo desenho", mesmaSementeMesmoDesenho);
  await T("sem semente, cada clique é novo", semSementeSempreNovo);
  await T("caverna", caverna);
  await T("campos de masmorra somem na caverna", camposDeMasmorraSomem);
  await T("ação: salvar mapa", salvarMapa);
  await T("ação: baixar imagem", baixarImagem);
  await T("ação: copiar semente", copiarSemente);
  await T("ação: copiar legenda", copiarLegenda);
  await T("menus Mais do mapa", menuMaisDoMapa);
  await T("mapa gravado pelo site de antes abre igual", mapaAntigoAbre);
  await T("local muda o título do mapa", localMudaOTitulo);
  await T("ambiente salvo aparece no mapa", salvarAmbiente);
  await T("ambiente escolhido monta a legenda", ambienteMontaALegenda);
  await T("pedido sem chave é copiado", pedidoSemChave);
  await T("descrever com o Gemini", descreveComOGemini);
  await T("resposta incompleta", respostaIncompleta);
  await T("resposta com campos estranhos", respostaComCamposEstranhos);
  await T("aplicar à mão", aplicarNaMao);
  await T("erro 429", limiteDeUso);
  await T("sem conexão", semConexao);
  await T("botão Parar", pararODescrever);
  await T("ambiente com chave descreve sozinho", comChaveDescreveSozinho);
  await T("abrir mapa salvo", abrirMapaSalvo);
  await T("salvar monstro", salvarMonstro);
  await T("abrir guardado volta à parte certa", abrirGuardadoVoltaAParteCerta);
  abrirParte("guardados");
  await T("lixeira volta sem o segundo clique", lixeiraDesiste);
  await T("excluir ambiente salvo", excluirAmbienteSalvo);
  await T("excluir monstro salvo", excluirMonstroSalvo);
  await T("excluir mapa salvo", excluirMapaSalvo);
  comChave(false);
  await T("salvar outro não troca a escolha", salvarOutroNaoTrocaAEscolha);
  await T("salvar alterações mantém a escolha", salvarAlteracoesMantemAEscolha);
  await T("mapa sem ambiente algum", nenhumAmbienteNoMapa);
  await T("Nenhum cancela o descrever", nenhumCancelaODescrever);
  await T("mapa salvo aberto não segue o local", mapaAbertoNaoSegueOLocal);
  await T("letras do mapa na fonte da página", fonteQueAPaginaCarrega);
  fim();
})();
