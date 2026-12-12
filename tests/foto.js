// Foto da ficha: a imagem baixada é a ficha da tela.

const porId = (id) => document.getElementById(id);
const todos = (seletor, raiz = document) => [...raiz.querySelectorAll(seletor)];
const um = (seletor, raiz = document) => raiz.querySelector(seletor);

function abrirParte(nome) {
  porId("m-" + nome).click();
}

/* ===== o que o navegador baixou, de verdade ===== */

const arquivos = [];
const criarUrl = URL.createObjectURL.bind(URL);
URL.createObjectURL = (blob) => {
  arquivos.push(blob);
  return criarUrl(blob);
};

const falhas = { arte: false, fontes: false };
const fetchOriginal = window.fetch.bind(window);

// As fontes do Google viram um arquivo mínimo: o teste não depende da rede.
const cssDeFontes =
  "@font-face{font-family:Teste;src:url(https://fonts.gstatic.com/a.woff2)}";
function fontePequena(texto) {
  const corpo = texto.includes("googleapis") ? cssDeFontes : "fonte";
  return Promise.resolve(new Response(corpo));
}

window.fetch = (url, opcoes) => {
  const texto = String(url);
  const arte = /\/arte\/[^/]+\.webp/.test(texto);
  const fonte = /fonts\.g(oogleapis|static)/.test(texto);
  if ((arte && falhas.arte) || (fonte && falhas.fontes)) {
    return Promise.reject(new TypeError("falha de teste"));
  }
  return fonte ? fontePequena(texto) : fetchOriginal(url, opcoes);
};

// A largura sai do cabeçalho do PNG: assinatura (8) + IHDR (8) + largura.
async function larguraDoPng(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const assinatura = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!assinatura.every((b, i) => bytes[i] === b)) {
    return 0;
  }
  return new DataView(bytes.buffer).getUint32(16);
}

const versaoSimples = () => {
  const avisos = todos(".toast .t-tx").map((t) => t.textContent);
  return avisos.includes("Baixei uma versão simples.");
};

// Clica e espera o arquivo. Devolve { nome, largura, simples }.
async function baixarDe(clicar) {
  const antes = baixados.length;
  clicar();
  const veio = await ate(() => baixados.length > antes, 20000);
  if (!veio) {
    return null;
  }
  await espera(100);
  return {
    nome: baixados[baixados.length - 1],
    largura: await larguraDoPng(arquivos[arquivos.length - 1]),
    simples: versaoSimples(),
  };
}

// A foto tem a largura da ficha na tela mais 26 px de cada lado, em dobro.
function fotoBoa(r, el, min, max) {
  if (!r) {
    return "nada baixado";
  }
  const tela = Math.min(max, Math.max(min, el.offsetWidth));
  const certo =
    /\.png$/.test(r.nome) &&
    !r.simples &&
    r.largura === (tela + 52) * 2;
  return certo || JSON.stringify([r, tela]);
}

const semResto = () => todos(".foto-fora").length === 0 || "sobrou .foto-fora";

/* ===== as fichas ===== */

const baixarCarta = () => porId("bes-png").click();

function escolherMonstro() {
  abrirParte("bestiario");
  todos("#bes-lib button")[3].click();
  return !!um("#bes-card h3");
}

function montarInimigo() {
  abrirParte("criar");
  const adversario = {
    nome: "Escriba",
    tipo: "support",
    tier: 2,
    descricao: "Rói a margem das páginas.",
    habilidades: [{ nome: "Tinta", tipo: "Ação", texto: "Faz {DANO}." }],
  };
  porId("ini-resp").value = JSON.stringify({ adversarios: [adversario] });
  porId("ini-mount").click();
  return todos("#ini-cards .envcard").length > 0;
}

async function semGravura() {
  falhas.arte = true;
  const r = await baixarDe(baixarCarta);
  falhas.arte = false;
  const certo = r && r.simples && r.largura === 1080 && /\.png$/.test(r.nome);
  return (certo && semResto()) || r || "sem arquivo";
}

async function semFontesDoGoogle() {
  falhas.fontes = true;
  const r = await baixarDe(baixarCarta);
  falhas.fontes = false;
  return (r && !r.simples && r.largura === 1344) || r || "sem arquivo";
}

// Dois cliques seguidos no mesmo botão fazem uma foto só.
async function cartaCom1344() {
  const antes = baixados.length;
  const r = await baixarDe(() => {
    porId("bes-png").click();
    porId("bes-png").click();
  });
  await espera(1500);
  const arquivos = baixados.length - antes;
  const certo = fotoBoa(r, porId("bes-card"), 620, 620);
  const bom = certo === true && r.largura === 1344 && arquivos === 1;
  return (bom && semResto()) || JSON.stringify([certo, arquivos]);
}

async function caracteresEspeciais() {
  um("#bes-card h3").textContent = "Rei & <Rainha>\u0001";
  const r = await baixarDe(baixarCarta);
  const certo = fotoBoa(r, porId("bes-card"), 620, 620);
  return (certo === true && r.largura === 1344) || certo;
}

async function tabelaDeEncontros() {
  abrirParte("encontros");
  const tabela = porId("enc-table").closest(".peca");
  const r = await baixarDe(() => porId("enc-png").click());
  return fotoBoa(r, tabela, 700, 960);
}

async function inimigoCriado() {
  montarInimigo();
  const botaoDaCarta = botao("ini-cards", "Baixar imagem");
  const r = await baixarDe(() => botaoDaCarta.click());
  return fotoBoa(r, botaoDaCarta.closest(".envcard"), 460, 620);
}

function montarLocal() {
  abrirParte("local");
  const habilidade = (i) => ({
    nome: "Hab " + i,
    texto: "Sofre {DANO} de dano mágico contra {DIF}.",
    perguntas: "Por quê?",
  });
  porId("amb-resp").value = JSON.stringify({
    nome: "Biblioteca Submersa & <Velha>",
    descricao: "Livros sussurram sob a maré.",
    impulsos: ["afogar", "revelar"],
    adversarios: [],
    habilidades: [1, 2, 3, 4, 5, 6].map(habilidade),
  });
  porId("amb-mount").click();
  return !!botao("amb-sheet", "Baixar imagem");
}

async function localSemMexerNaTela() {
  abrirParte("local");
  const marcadas = () => todos("#amb-sheet input:checked").length;
  const antes = marcadas();
  const clicar = () => botao("amb-sheet", "Baixar imagem").click();
  const r = await baixarDe(clicar);
  const certo = fotoBoa(r, porId("amb-sheet"), 760, 1100);
  const bom = certo === true && antes === 2 && marcadas() === 2;
  return bom || [certo, antes, marcadas()];
}

async function fichaDoLink() {
  abrirParte("bestiario");
  porId("bes-add").click();
  abrirParte("luta");
  const nome = um("#bes-enc .nome:not(:disabled)");
  if (!nome) {
    return "sem carta na luta";
  }
  nome.click();
  await espera(100);
  const janela = um("dialog.ficha[open]");
  const folha = um(".sheet", janela);
  const clicar = () => botao(janela, "Baixar imagem").click();
  const r = await baixarDe(clicar);
  const certo = fotoBoa(r, folha, 360, 620);
  janela.close();
  return (certo === true && semResto()) || certo;
}

// Sem nenhum relógio pendente, o Chrome sem janela acaba o tempo virtual
// enquanto espera a imagem ser decodificada. Este pulso o mantém andando.
setInterval(() => {}, 50);

(async () => {
  await espera(1500);
  await T("carta escolhida", escolherMonstro);
  await T("sem a gravura, baixa a versão simples e avisa", semGravura);
  await T("sem as fontes do Google, a foto sai", semFontesDoGoogle);
  await T("carta: 1344 px, um arquivo só, sem sobra", cartaCom1344);
  await T("nome com & < > e caractere de controle", caracteresEspeciais);
  await T("tabela de encontros", tabelaDeEncontros);
  await T("inimigo criado", inimigoCriado);
  await T("local montado", montarLocal);
  await T("local: foto e escolhas da tela intactas", localSemMexerNaTela);
  await T("ficha aberta pelo link", fichaDoLink);
  fim();
})();
