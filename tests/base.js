// Ajudantes dos roteiros de teste (injetado por tests/servidor.pl).
// Um roteiro faz: await T("nome", () => ...); ...; fim();
const resultados = [];
const copiados = [];
const baixados = [];

function registrar(linha) {
  resultados.push(linha);
  console.log(linha);
}

// Texto copiado vai para `copiados`, sem tocar na área de transferência.
Object.defineProperty(navigator, "clipboard", {
  value: {
    writeText: async (texto) => {
      copiados.push(texto);
    },
  },
  configurable: true,
});

// Baixar uma imagem vira só um registro em `baixados`.
const cliqueOriginal = HTMLAnchorElement.prototype.click;
HTMLAnchorElement.prototype.click = function () {
  if (this.download) {
    baixados.push(this.download);
    return;
  }
  cliqueOriginal.call(this);
};

HTMLElement.prototype.scrollIntoView = () => {};

// Roda um teste: ok quando a função devolve true; qualquer outro valor
// é FALHA e uma exceção é ERRO.
async function T(nome, funcao) {
  try {
    const resposta = await funcao();
    if (resposta === true) {
      registrar("ok   " + nome);
    } else {
      registrar("FALHA " + nome + " -> " + resposta);
    }
  } catch (erro) {
    const onde = (erro.stack || "").split("\n")[1] || "";
    registrar("ERRO " + nome + " -> " + erro.message + " " + onde);
  }
}

function espera(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Espera `funcao` devolver algo verdadeiro; devolve false no limite.
async function ate(funcao, limiteMs = 3000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limiteMs) {
    if (await funcao()) {
      return true;
    }
    await espera(50);
  }
  return false;
}

// Troca o valor de um campo como o usuário faria (input e change).
function mudar(id, valor) {
  const campo = document.getElementById(id);
  if (!campo) {
    throw new Error("sem #" + id);
  }
  campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
}

// Primeiro botão de `raiz` (elemento ou id) cujo texto começa com `texto`.
function botao(raiz, texto) {
  const base = typeof raiz === "string" ? document.getElementById(raiz) : raiz;
  const botoes = [...base.querySelectorAll("button")];
  // Botão só com desenho é achado pelo nome que o leitor de tela diz.
  const nome = (b) => b.textContent.trim() || b.getAttribute("aria-label");
  const achado = botoes.find((b) => nome(b)?.startsWith(texto));
  return achado || null;
}

// Fecha o roteiro: escreve o resultado em #rr, que o testar.sh lê.
// Espera um pouco antes, para pegar promessas rejeitadas sem tratamento.
async function fim() {
  await espera(200);
  const erros = window.ER.join("\n") || "nenhum";
  const pre = document.createElement("pre");
  pre.id = "rr";
  pre.textContent = resultados.join("\n") + "\nerros: " + erros + "\nfim";
  document.body.append(pre);
}
