// Encontros aleatórios e Criar inimigos da página nova.

const porId = (id) => document.getElementById(id);
const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
const um = (seletor, raiz = document) => raiz.querySelector(seletor);

function abrirParte(nome) {
  porId("m-" + nome).click();
}

function avisar(campo, tipo = "change") {
  campo.dispatchEvent(new Event(tipo, { bubbles: true }));
}

const linhasDaTabela = () => todos("#enc-table tr").length - 1;
const avisoTermina = (regex) => {
  return regex.test(porId("ini-status").textContent);
};
const secaoDeMonstros = () => porId("guardados").lastElementChild;
// Cada monstro salvo tem um botão Abrir; a tabela vazia tem só um aviso.
const linhasGuardadas = () => {
  const botoes = todos("button", secaoDeMonstros());
  return botoes.filter((b) => b.textContent === "Abrir").length;
};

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

function adversario(nome, funcao) {
  return {
    nome,
    funcao,
    descricao: "Descrição de " + nome + ".",
    arma: "Garra",
    alcance: "Próximo",
    dano: "magico",
    experiencias: ["Memória"],
    habilidades: [
      { nome: "Borrão", tipo: "Ação", texto: "Causa {DANO} de dano mágico." },
    ],
  };
}

const doisInimigos = () => ({
  adversarios: [
    adversario("Escriba Afogado", "support"),
    adversario("Traça Voraz", "horde"),
  ],
});

function respostaComTexto(texto) {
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

/* ===== o local alimenta encontros e criação ===== */

function montarAmbiente(nome, terreno, tier) {
  porId("amb-local").value = "Um lugar chamado " + nome;
  porId("amb-terreno" + terreno).click();
  porId("amb-tier" + tier).click();
  const resposta = {
    nome,
    descricao: nome + " guarda segredos.",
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

function localAlimentaEncontrosECriacao() {
  const montou = montarAmbiente("Biblioteca Submersa", "floresta", 2);
  const titulo = porId("enc-title").textContent;
  const mapa = porId("map-titulo").textContent;
  const descricao = porId("ini-desc").value;
  const certo =
    montou &&
    /Biblioteca/.test(mapa) &&
    /Biblioteca/.test(titulo) &&
    /Biblioteca/.test(descricao) &&
    porId("ini-tier").value === "2" &&
    porId("ini-terreno").value === "floresta";
  return certo || [montou, mapa, titulo, descricao, porId("ini-tier").value];
}

async function salvarAmbiente() {
  montarAmbiente("Arquivo Afogado", "ruinas", 3);
  botao("amb-sheet", "Salvar").click();
  await ate(() => /Arquivo Afogado/.test(porId("amb-list").textContent));
  return /Arquivo Afogado/.test(porId("amb-list").textContent);
}

function ambienteSalvoNosSeletores() {
  const faltam = ["enc", "ini", "map"].filter((parte) => {
    return !/Arquivo Afogado/.test(porId(parte + "-envSel").textContent);
  });
  return faltam.length === 0 || faltam;
}

function usarAmbienteSalvoEmEncontros() {
  abrirParte("encontros");
  const lista = porId("enc-envSel");
  lista.value = "0";
  avisar(lista);
  const titulo = porId("enc-title").textContent;
  const ruinas = um("input[name=enc-terreno]:checked").value === "ruinas";
  const tier3 = um("input[name=enc-tier]:checked").value === "3";
  const listas =
    porId("enc-terrenos").nextElementSibling.value === "ruinas" &&
    porId("enc-tiers").nextElementSibling.value === "3";
  lista.value = "";
  avisar(lista);
  const certo = /Arquivo/.test(titulo) && ruinas && tier3 && listas;
  return certo || [titulo, ruinas, tier3, listas];
}

/* ===== encontros ===== */

function dadosDeD4AD20() {
  const medidas = [];
  for (const dado of todos("#enc-dice input")) {
    dado.click();
    medidas.push(linhasDaTabela());
  }
  return medidas.join() === "4,6,8,10,12,20" || medidas.join();
}

function eventosTiposEQuantidade() {
  todos("#enc-evts input").forEach((opcao) => opcao.click());
  todos("#enc-kinds input")[1].click();
  mudar("enc-nmin", "2");
  mudar("enc-nmax", "5");
  mudar("enc-pcs", "5");
  return linhasDaTabela() > 3 || linhasDaTabela();
}

function trocarLinha() {
  const texto = () => todos("#enc-table tr")[1].textContent;
  const antes = texto();
  let vezes = 0;
  while (texto() === antes && vezes++ < 8) {
    botao(todos("#enc-table tr")[1], "Outro").click();
  }
  return texto() !== antes;
}

function gerarDeNovoERolar() {
  const antes = porId("enc-table").textContent;
  porId("enc-again").click();
  porId("enc-roll").click();
  const rolou = !porId("enc-rolled").hidden && !!um("#enc-table .hit");
  const mudou = antes !== porId("enc-table").textContent;
  return (mudou && rolou) || [mudou, rolou];
}

// O sorteio "evento ou luta" vale para a linha toda: repetir por causa de
// uma linha igual às outras não pode trocar luta por evento.
async function repeticaoMantemOTipoDaLinha() {
  abrirParte("encontros");
  porId("enc-evt1").click();
  const original = Math.random;
  const linha = () => todos("#enc-table tr")[1];
  const ehLuta = () => !!um(".items a", linha());
  try {
    Math.random = () => 0.9;
    porId("enc-again").click();
    if (!ehLuta()) {
      return "a linha 1 não é luta";
    }
    let chamadas = 0;
    Math.random = () => {
      chamadas++;
      return 0.9;
    };
    botao(linha(), "Outro").click();
    const porTentativa = (chamadas - 1) / 25;
    if (!Number.isInteger(porTentativa)) {
      return "chamadas " + chamadas;
    }
    let n = 0;
    Math.random = () => (n++ === 1 + porTentativa ? 0.1 : 0.9);
    botao(linha(), "Outro").click();
    return ehLuta() || "a luta virou evento";
  } finally {
    Math.random = original;
  }
}

function fichaPelaTabela() {
  todos("#enc-evts input")[0].click();
  const link = um("#enc-table .items a");
  if (!link) {
    return "sem monstro na tabela";
  }
  link.click();
  const janela = um("dialog.ficha[open]");
  janela?.close();
  return !!janela;
}

async function copiarEBaixarTabela() {
  const copias = copiados.length;
  const baixas = baixados.length;
  porId("enc-copy").click();
  porId("enc-png").click();
  await ate(() => baixados.length > baixas, 8000);
  const copiou = copiados.length > copias;
  const texto = copiados[copiados.length - 1] || "";
  const certo = /^Encontros aleatórios: /.test(texto) && /1\. /.test(texto);
  return (copiou && baixados.length > baixas && certo) || texto.slice(0, 60);
}

function menuMaisDosEncontros() {
  const caixa = porId("enc-roll").parentElement;
  const gatilho = um(".menu-gatilho", caixa);
  return !!gatilho || "sem menu Mais";
}

function quantidadeNaTabela() {
  const antes = +porId("enc-nmax").value;
  porId("enc-nmax").previousElementSibling.click();
  return +porId("enc-nmax").value === antes - 1 || porId("enc-nmax").value;
}

/* ===== criar inimigos ===== */

async function criarCopiaOPedido() {
  const antes = copiados.length;
  mudar("ini-qtd", "2");
  botao("ini-form", "1. Copiar").click();
  await espera(200);
  const pedido = copiados[copiados.length - 1] || "";
  return (copiados.length > antes && /Crie 2/.test(pedido)) || pedido;
}

function criarMontaCartas() {
  porId("ini-resp").value = JSON.stringify(doisInimigos());
  porId("ini-mount").click();
  const cartas = todos("#ini-cards .envcard").length;
  const gravuras = todos("#ini-cards .gravura").length;
  return (cartas === 2 && gravuras === 2) || [cartas, gravuras];
}

function criarFuncaoNaCarta() {
  const listas = todos("#ini-cards .ctl select");
  listas[0].value = "solo";
  avisar(listas[0]);
  return um("#ini-cards .envcard").dataset.f === "solo";
}

function criarRotulosDosBotoes() {
  const salvar = botao("ini-cards", "Salvar monstro");
  const todosOs = porId("ini-saveAll").textContent;
  const certo = !!salvar && todosOs === "Salvar todos";
  return certo || [salvar && salvar.textContent, todosOs];
}

async function criarSalvarUmETodos() {
  const antes = linhasGuardadas();
  const baixas = baixados.length;
  botao("ini-cards", "Baixar").click();
  await ate(() => baixados.length > baixas, 8000);
  botao("ini-cards", "Salvar monstro").click();
  await ate(() => avisoTermina(/foi salvo em Guardados\.$/));
  const aviso = porId("ini-status").textContent;
  await ate(() => linhasGuardadas() === antes + 1);
  const depoisDeUm = linhasGuardadas();
  porId("ini-saveAll").click();
  await ate(() => avisoTermina(/salvos em Guardados\.$/));
  await ate(() => linhasGuardadas() === antes + 3);
  const todosAviso = porId("ini-status").textContent;
  const certo =
    baixados.length > baixas &&
    /foi salvo em Guardados\.$/.test(aviso) &&
    depoisDeUm === antes + 1 &&
    linhasGuardadas() === antes + 3 &&
    /^2 inimigos salvos em Guardados\.$/.test(todosAviso);
  return certo || [aviso, depoisDeUm - antes, todosAviso, linhasGuardadas()];
}

function criarRemover() {
  const cartas = todos("#ini-cards .envcard");
  botao(cartas[1], "Remover").click();
  return todos("#ini-cards .envcard").length === 1;
}

function criarUsaAmbienteSalvo() {
  const lista = porId("ini-envSel");
  lista.value = "0";
  avisar(lista);
  const certo =
    /Arquivo Afogado/.test(porId("ini-desc").value) &&
    porId("ini-tier").value === "3" &&
    porId("ini-terreno").value === "ruinas";
  lista.value = "";
  avisar(lista);
  return certo || [porId("ini-desc").value, porId("ini-tier").value];
}

// JSON válido com campos faltando ou de tipo errado nunca solta exceção.
function criarRespostasTortas() {
  const cartas = () => todos("#ini-cards .envcard").length;
  const antes = cartas();
  const resposta = (conteudo) => {
    porId("ini-resp").value = conteudo;
    porId("ini-mount").click();
    return porId("ini-status").textContent;
  };
  const incompleta = [
    '{"adversarios":"oi"}',
    '{"adversarios":[null,5,{"funcao":"solo"}]}',
    "[1,2,3]",
    "sem json nenhum",
    "{ quebrado",
  ].map(resposta);
  const todasAvisam = incompleta.every((t) => /Não entendi a resposta/.test(t));
  const torta = {
    adversarios: [
      null,
      7,
      {
        nome: "Torto",
        funcao: 5,
        alcance: {},
        dano: [],
        experiencias: "Perícia",
        habilidades: [null, { nome: 1 }, { nome: "Ok", texto: "Texto." }],
      },
    ],
  };
  const aviso = resposta(JSON.stringify(torta));
  const certo =
    todasAvisam && cartas() === antes + 1 && /1 inimigo gerado/.test(aviso);
  return certo || [incompleta, aviso, cartas() - antes];
}

/* ===== a chave do Gemini é uma só ===== */

function chaveSobreviveAoChangeDeOutroCampo() {
  mudar("amb-gkey", "abc");
  if (!porId("amb-gkeep").checked) {
    porId("amb-gkeep").click();
  }
  avisar(porId("ini-gmodel"));
  const guardada = localStorage.getItem("gkey") === "abc";
  const mostrada = porId("ini-gkey").value === "abc";
  return (guardada && mostrada) || [localStorage.getItem("gkey"), mostrada];
}

function botaoMudaComAChave() {
  const gerar = porId("ini-go").textContent;
  const manual = porId("ini-manual").hidden;
  const certo = gerar === "Gerar inimigos com o Gemini" && manual;
  return certo || [gerar, manual];
}

async function criarGeraComOGemini() {
  mudar("ini-gmodel", "modelo-teste");
  aoPedir = () => respostaComTexto(JSON.stringify(doisInimigos()));
  const antes = todos("#ini-cards .envcard").length;
  porId("ini-form").requestSubmit();
  await ate(() => /gerados/.test(porId("ini-status").textContent), 8000);
  const pedido = pedidos[pedidos.length - 1];
  const corpo = JSON.parse(pedido.opcoes.body);
  const certo =
    pedido.url.includes("/models/modelo-teste:generateContent") &&
    pedido.opcoes.headers["x-goog-api-key"] === "abc" &&
    corpo.generationConfig.response_mime_type === "application/json" &&
    /Crie 2/.test(corpo.contents[0].parts[0].text) &&
    todos("#ini-cards .envcard").length === antes + 2;
  return certo || [pedido.url, porId("ini-status").textContent];
}

async function criarBotaoParar() {
  aoPedir = respostaPendente;
  porId("ini-form").requestSubmit();
  await espera(100);
  const visivel = !porId("ini-stop").hidden && porId("ini-go").disabled;
  porId("ini-stop").click();
  await espera(100);
  const volta = porId("ini-stop").hidden && !porId("ini-go").disabled;
  const limpo = porId("ini-status").textContent === "";
  return (visivel && volta && limpo) || [visivel, volta, limpo];
}

async function criarErrosDoGemini() {
  const falhar = async (resposta, padrao) => {
    aoPedir = resposta;
    porId("ini-form").requestSubmit();
    await ate(() => padrao.test(porId("ini-status").textContent));
    return porId("ini-status").textContent;
  };
  const limite = await falhar(() => respostaDeErro(429), /Limite de uso/);
  const recusa = await falhar(() => respostaDeErro(400), /recusou/);
  const rede = await falhar(
    () => Promise.reject(new TypeError("falhou")),
    /Sem conexão/,
  );
  const vazia = await falhar(
    () => respostaComTexto('{"adversarios":[null]}'),
    /incompleta/,
  );
  const torta = await falhar(() => respostaComTexto("nada"), /incompleta/);
  const certo =
    /Limite de uso da sua chave/.test(limite) &&
    /O Gemini recusou o pedido \(400\)\. Detalhe do erro/.test(recusa) &&
    /Sem conexão com o Gemini/.test(rede) &&
    /A resposta veio incompleta/.test(vazia) &&
    /A resposta veio incompleta/.test(torta);
  return certo || [limite, recusa, rede, vazia, torta];
}

async function criarSemDescricaoAvisa() {
  const descricao = porId("ini-desc").value;
  porId("ini-desc").value = "";
  const antes = pedidos.length;
  porId("ini-form").requestSubmit();
  const aviso = porId("ini-status").textContent;
  porId("ini-desc").value = descricao;
  const certo = /descreva o ambiente primeiro/.test(aviso);
  return (certo && pedidos.length === antes) || aviso;
}

/* ===== listas no lugar dos botões ===== */

function gruposDasPartes() {
  return todos(".seg, .pills").filter((grupo) => {
    return /^(amb|enc|ini)-/.test(grupo.id) && um("input", grupo);
  });
}

function gruposViraramListas() {
  const grupos = gruposDasPartes();
  const soltos = grupos.filter((g) => {
    const lista = g.nextElementSibling;
    return !g.hidden || !g.dataset.virou || !lista?.matches("select.lista");
  });
  const daPrefixo = (p) => grupos.filter((g) => g.id.startsWith(p)).length;
  const contas = [daPrefixo("amb-"), daPrefixo("enc-")];
  const certo = soltos.length === 0 && contas[0] === 4 && contas[1] === 5;
  return certo || [soltos.map((g) => g.id), contas];
}

function listaMudaATabela() {
  abrirParte("encontros");
  const lista = porId("enc-dice").nextElementSibling;
  lista.value = "12";
  avisar(lista);
  return linhasDaTabela() === 12 || linhasDaTabela();
}

function listaAcompanhaOLocal() {
  const lista = porId("enc-terrenos").nextElementSibling;
  const marcada = um("input:checked", porId("enc-terrenos"));
  return lista.value === marcada.value || [lista.value, marcada.value];
}

/* ===== qual ambiente cada parte usa ===== */

const textoEscolhido = (parte) => {
  return porId(parte + "-envSel").selectedOptions[0].textContent;
};

// Escolhe no seletor da parte a opção cujo texto começa com `texto`.
function escolherLugar(parte, texto) {
  const lista = porId(parte + "-envSel");
  const opcoes = [...lista.options];
  const achada = opcoes.find((o) => o.textContent.startsWith(texto));
  if (!achada) {
    throw new Error("sem opção " + texto);
  }
  lista.value = achada.value;
  avisar(lista);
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

function retocar(lapis, valor) {
  lapis.click();
  um("#amb-sheet .editing input, #amb-sheet .editing textarea").value = valor;
  botao(um("#amb-sheet .editing"), "Aplicar").click();
}

function renomearLocal(nome) {
  retocar(todos("#amb-sheet .envbody > .edrow .lapis")[0], nome);
}

function descreverLocal(texto) {
  retocar(todos("#amb-sheet .envbody > .edrow .lapis")[1], texto);
}

function trocarTierDoLocal(tier) {
  um("#amb-sheet .tiersw").querySelectorAll("input")[tier - 1].click();
}

const camposDeCriar = () => {
  const { value: terreno } = porId("ini-terreno");
  const { value: tier } = porId("ini-tier");
  return [terreno, tier, porId("ini-desc").value.split(".")[0]].join();
};

const tabela = () => porId("enc-table").textContent;
const titulo = () => porId("enc-title").textContent;

async function salvarOutroNaoTrocaAEscolha() {
  await guardarNovo("Alfa", "floresta", 1);
  escolherLugar("ini", "Alfa");
  escolherLugar("enc", "Alfa");
  await guardarNovo("Beta", "costa", 4);
  const certo =
    /^Alfa/.test(textoEscolhido("ini")) &&
    /^Alfa/.test(textoEscolhido("enc")) &&
    camposDeCriar() === "floresta,1,Ambiente: Alfa" &&
    /^Alfa · Floresta · Tier 1/.test(titulo());
  return certo || [textoEscolhido("ini"), textoEscolhido("enc"), titulo()];
}

async function salvarAlteracoesMantemAEscolha() {
  escolherLugar("ini", "Alfa");
  escolherLugar("enc", "Alfa");
  const antes = tabela();
  botao("amb-list", "Alfa").click();
  renomearLocal("Alfa Nova");
  await salvarFicha("Alfa Nova", nomesGuardados().length);
  const certo =
    /^Alfa Nova/.test(textoEscolhido("ini")) &&
    /^Alfa Nova/.test(textoEscolhido("enc")) &&
    camposDeCriar() === "floresta,1,Ambiente: Alfa Nova" &&
    /^Alfa Nova · Floresta · Tier 1/.test(titulo());
  if (!certo) {
    return [textoEscolhido("ini"), textoEscolhido("enc"), titulo()];
  }
  return tabela() === antes || "a tabela foi sorteada de novo";
}

async function salvarAlteracoesLevaOTier() {
  botao("amb-list", "Alfa Nova").click();
  trocarTierDoLocal(3);
  await salvarFicha("Alfa Nova", nomesGuardados().length);
  const tier = um("input[name=enc-tier]:checked").value;
  const certo =
    /^Alfa Nova · Tier 3/.test(textoEscolhido("enc")) &&
    /^Alfa Nova · Floresta · Tier 3/.test(titulo()) &&
    tier === "3" &&
    camposDeCriar() === "floresta,3,Ambiente: Alfa Nova";
  return certo || [textoEscolhido("enc"), titulo(), tier, camposDeCriar()];
}

// Reabrir o mesmo ambiente traz outra cópia dele sem que Mesa.local avise.
function edicoesDoLocalEntramNaProximaTabela() {
  escolherLugar("enc", "O local atual");
  botao("amb-list", "Beta").click();
  botao("amb-list", "Beta").click();
  while (um("#amb-sheet .mchip button")) {
    um("#amb-sheet .mchip button").click();
  }
  const campo = um("#amb-sheet .addwrap input");
  campo.value = "Goblin";
  const enter = { key: "Enter", bubbles: true, cancelable: true };
  campo.dispatchEvent(new KeyboardEvent("keydown", enter));
  retocar(um("#amb-sheet .efeat .lapis"), "Maré Viva");
  const original = Math.random;
  Math.random = () => 0;
  try {
    porId("enc-evt0").click();
    porId("enc-again").click();
    const lutas = todos("#enc-table .items").map((i) => i.textContent);
    porId("enc-evt2").click();
    porId("enc-again").click();
    const eventos = tabela();
    const certo =
      lutas.length > 0 &&
      lutas.every((t) => /× Goblin$/.test(t)) &&
      /Perigo do ambiente: Maré Viva/.test(eventos);
    return certo || [lutas[0], eventos.slice(0, 120)];
  } finally {
    Math.random = original;
    porId("enc-evt1").click();
  }
}

function criarVoltaAoLocalAtual() {
  botao("amb-list", "Beta").click();
  escolherLugar("ini", "Alfa Nova");
  const salvo = camposDeCriar();
  escolherLugar("ini", "O local atual");
  const certo =
    salvo === "floresta,3,Ambiente: Alfa Nova" &&
    camposDeCriar() === "costa,4,Ambiente: Beta";
  return certo || [salvo, camposDeCriar()];
}

function criarGuardaOTextoDigitado() {
  botao("amb-list", "Beta").click();
  escolherLugar("ini", "Alfa Nova");
  escolherLugar("ini", "O local atual");
  renomearLocal("Beta Dois");
  const seguiu = camposDeCriar();
  porId("ini-desc").value = "Só meu";
  renomearLocal("Beta Três");
  const digitado = porId("ini-desc").value;
  escolherLugar("ini", "Alfa Nova");
  const escolhido = camposDeCriar();
  const certo =
    seguiu === "costa,4,Ambiente: Beta Dois" &&
    digitado === "Só meu" &&
    escolhido === "floresta,3,Ambiente: Alfa Nova";
  escolherLugar("ini", "O local atual");
  return certo || [seguiu, digitado, escolhido];
}

function criarGuardaOTierEscolhido() {
  mudar("ini-tier", "2");
  renomearLocal("Beta Quatro");
  const mantido = porId("ini-tier").value;
  trocarTierDoLocal(1);
  const novo = porId("ini-tier").value;
  return (mantido === "2" && novo === "1") || [mantido, novo];
}

function soNomeNaoSorteiaDeNovo() {
  escolherLugar("enc", "O local atual");
  montarAmbiente("Gama", "pantano", 2);
  const antes = tabela();
  renomearLocal("Gama Nova");
  descreverLocal("Outra descrição.");
  const igual = tabela() === antes && /^Gama Nova · Pântano/.test(titulo());
  trocarTierDoLocal(3);
  const mudou = tabela() !== antes && /Tier 3/.test(titulo());
  const noTier3 = tabela();
  montarAmbiente("Delta", "pantano", 3);
  const outro = tabela() !== noTier3 && /^Delta/.test(titulo());
  return (igual && mudou && outro) || [igual, mudou, outro, titulo()];
}

async function nenhumAmbienteEmEncontros() {
  const opcoes = [...porId("enc-envSel").options].map((o) => o.textContent);
  const ordem =
    opcoes[0] === "O local atual" &&
    opcoes[1] === "Nenhum: usar só o terreno e o tier";
  if (!ordem) {
    return opcoes;
  }
  escolherLugar("enc", "O local atual");
  montarAmbiente("Épsilon", "pantano", 2);
  escolherLugar("enc", "Nenhum");
  const original = Math.random;
  Math.random = () => 0.1;
  porId("enc-evt2").click();
  Math.random = original;
  const antes = tabela();
  const tituloAntes = titulo();
  montarAmbiente("Zeta", "deserto", 4);
  await guardarNovo("Eta", "deserto", 4);
  const copias = copiados.length;
  porId("enc-copy").click();
  await ate(() => copiados.length > copias);
  const copia = copiados[copiados.length - 1];
  const limpo = !/Épsilon|Zeta|Eta|Perigo do ambiente/.test(
    antes + tituloAntes + copia,
  );
  const certo =
    limpo &&
    /^Pântano · Tier 2/.test(tituloAntes) &&
    /^Encontros aleatórios: Pântano/.test(copia) &&
    tabela() === antes &&
    titulo() === tituloAntes &&
    /^Nenhum/.test(textoEscolhido("enc"));
  porId("enc-evt1").click();
  return certo || [tituloAntes, titulo(), copia.slice(0, 80), limpo];
}

// Excluir o ambiente em uso não mexe na tabela que está na tela.
async function excluirOEscolhidoVoltaAoLocal() {
  escolherLugar("enc", "Eta");
  const antes = tabela();
  montarAmbiente("Teta", "artico", 1);
  const linha = todos("#amb-list .saved-row").find((r) => {
    return r.textContent.startsWith("Eta");
  });
  botao(linha, "Excluir").click();
  botao(linha, "Confirmar").click();
  await ate(() => !nomesGuardados().some((n) => n.startsWith("Eta")));
  const ficou = tabela() === antes;
  const escolha = textoEscolhido("enc");
  porId("enc-tier2").click();
  const certo =
    ficou &&
    escolha === "O local atual" &&
    /^Teta · Ártico · Tier 2/.test(titulo());
  return certo || [ficou, escolha, titulo()];
}

async function salvarTodosVoltaComNovos() {
  const receber = () => {
    porId("ini-resp").value = JSON.stringify(doisInimigos());
    porId("ini-mount").click();
  };
  const todosOs = porId("ini-saveAll");
  receber();
  todosOs.click();
  await ate(() => todosOs.textContent === "Salvos", 8000);
  const parado = todosOs.disabled;
  const antes = linhasGuardadas();
  receber();
  const ativo = !todosOs.disabled && todosOs.textContent === "Salvar todos";
  todosOs.click();
  await ate(() => todosOs.textContent === "Salvos", 8000);
  const novos = linhasGuardadas() - antes;
  return (parado && ativo && novos === 2) || [parado, ativo, novos];
}

(async () => {
  await espera(1500);
  await T(
    "local alimenta mapa/encontros/criação",
    localAlimentaEncontrosECriacao,
  );
  await T("ambiente salvo (para os seletores)", salvarAmbiente);
  await T("ambiente salvo aparece nos 3 seletores", ambienteSalvoNosSeletores);
  await T("usar ambiente salvo em encontros", usarAmbienteSalvoEmEncontros);
  abrirParte("encontros");
  await T("dados d4..d20", dadosDeD4AD20);
  await T("eventos, tipos, quantidade", eventosTiposEQuantidade);
  await T("trocar linha", trocarLinha);
  await T("gerar de novo + rolar", gerarDeNovoERolar);
  await T("repetir não troca luta por evento", repeticaoMantemOTipoDaLinha);
  await T("ficha pela tabela", fichaPelaTabela);
  await T("copiar/baixar tabela", copiarEBaixarTabela);
  await T("menu Mais dos encontros", menuMaisDosEncontros);
  await T("quantidade de inimigos na tabela", quantidadeNaTabela);
  abrirParte("criar");
  await T("criar: pedido", criarCopiaOPedido);
  await T("criar: montar", criarMontaCartas);
  await T("criar: função na carta", criarFuncaoNaCarta);
  await T("criar: botões Salvar monstro e Salvar todos", criarRotulosDosBotoes);
  await T("criar: salvar um, todos, png", criarSalvarUmETodos);
  await T("criar: remover", criarRemover);
  await T("criar: ambiente salvo", criarUsaAmbienteSalvo);
  await T("criar: respostas tortas", criarRespostasTortas);
  await T("chave sobrevive ao change", chaveSobreviveAoChangeDeOutroCampo);
  await T("criar: com chave o botão muda", botaoMudaComAChave);
  await T("criar: gera com o Gemini", criarGeraComOGemini);
  await T("criar: botão Parar", criarBotaoParar);
  await T("criar: erros do Gemini", criarErrosDoGemini);
  await T("criar: sem descrição avisa", criarSemDescricaoAvisa);
  await T("listas no lugar dos botões (amb, enc)", gruposViraramListas);
  await T("lista muda a tabela", listaMudaATabela);
  await T("lista acompanha o local", listaAcompanhaOLocal);
  await T("salvar outro não troca a escolha", salvarOutroNaoTrocaAEscolha);
  await T("salvar alterações mantém a escolha", salvarAlteracoesMantemAEscolha);
  await T("salvar alterações leva o tier novo", salvarAlteracoesLevaOTier);
  await T(
    "edições do local entram na próxima tabela",
    edicoesDoLocalEntramNaProximaTabela,
  );
  await T("criar: voltar ao local atual", criarVoltaAoLocalAtual);
  await T("criar: texto digitado fica", criarGuardaOTextoDigitado);
  await T("criar: tier escolhido fica", criarGuardaOTierEscolhido);
  await T("só nome e descrição não sorteiam", soNomeNaoSorteiaDeNovo);
  await T("encontros sem ambiente algum", nenhumAmbienteEmEncontros);
  await T("excluir o escolhido volta ao local", excluirOEscolhidoVoltaAoLocal);
  await T("criar: Salvar todos volta com novos", salvarTodosVoltaComNovos);
  fim();
})();
