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
  fim();
})();
