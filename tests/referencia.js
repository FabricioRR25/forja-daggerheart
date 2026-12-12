// Referência de comportamento: o que o Bestiário e o gerador de mapas
// produzem hoje. Serve para provar que a reescrita não mudou nada.
// Cada item imprime uma linha; se uma parte faltar, só o seu item falha.
// Linhas de resultado esperadas: tests/referencia.txt.

async function sha256(texto) {
  const normal = texto.replace(/\r\n/g, "\n");
  const bytes = new TextEncoder().encode(normal);
  const resumo = await crypto.subtle.digest("SHA-256", bytes);
  const hex = [...new Uint8Array(resumo)].map((b) => {
    return b.toString(16).padStart(2, "0");
  });
  return hex.join("");
}

async function textoDeCopiarTodas() {
  await ate(() => parseInt(document.getElementById("bes-count").textContent));
  const antes = copiados.length;
  document.getElementById("bes-all").click();
  const copiou = await ate(() => copiados.length > antes);
  if (!copiou) {
    throw new Error("Copiar todas não copiou nada");
  }
  return copiados[copiados.length - 1];
}

async function itemFichas() {
  let nome = "fichas";
  let corpo = () => true;
  try {
    const texto = await textoDeCopiarTodas();
    nome = "fichas " + (await sha256(texto));
  } catch (erro) {
    corpo = () => {
      throw erro;
    };
  }
  await T(nome, corpo);
}

function legendas() {
  const pequenos = document.querySelectorAll("#map-legenda .leg-h small");
  return [...pequenos].map((s) => s.textContent.trim()).join(" | ");
}

async function itemMapa(tipo, semente) {
  let nome = "mapa " + tipo + " " + semente;
  let corpo = () => true;
  try {
    mudar("map-tipo", tipo);
    mudar("map-seed", semente);
    document.getElementById("map-gerar").click();
    nome += ": " + legendas();
  } catch (erro) {
    corpo = () => {
      throw erro;
    };
  }
  await T(nome, corpo);
}

// O nome da família em `font` não conta como desenho: a maquete ainda pede
// a fonte do site antigo, que a página nova não carrega.
const semFamilia = (valor) => {
  return String(valor).replace(/px "[^"]+"/, 'px "FAMILIA"');
};

// O mapa é desenhado num canvas: não há marcação para comparar. Em vez
// disso, grava toda chamada ao contexto 2D (métodos e propriedades, com os
// argumentos) enquanto "Gerar mapa novo" roda. Qualquer sorteio fora de
// ordem muda uma coordenada e, portanto, o resumo.
function gravarCanvas() {
  const proto = CanvasRenderingContext2D.prototype;
  const original = {};
  const registro = [];
  for (const nome of Object.getOwnPropertyNames(proto)) {
    const d = Object.getOwnPropertyDescriptor(proto, nome);
    original[nome] = d;
    if (typeof d.value === "function" && nome !== "constructor") {
      const funcao = d.value;
      const novo = { ...d };
      novo.value = function (...args) {
        registro.push(nome + "(" + args.join(",") + ")");
        return funcao.apply(this, args);
      };
      Object.defineProperty(proto, nome, novo);
    } else if (d.set) {
      const novo = { ...d };
      novo.set = function (valor) {
        const dito = nome === "font" ? semFamilia(valor) : valor;
        registro.push(nome + "=" + dito);
        d.set.call(this, valor);
      };
      Object.defineProperty(proto, nome, novo);
    }
  }
  const parar = () => {
    for (const nome of Object.keys(original)) {
      Object.defineProperty(proto, nome, original[nome]);
    }
    return registro;
  };
  return parar;
}

async function itemDesenho(tipo, semente) {
  let nome = "desenho " + tipo + " " + semente;
  let corpo = () => true;
  try {
    mudar("map-tipo", tipo);
    mudar("map-seed", semente);
    const parar = gravarCanvas();
    document.getElementById("map-gerar").click();
    const registro = parar();
    const cv = document.getElementById("map-cv");
    registro.push("tamanho " + cv.width + "x" + cv.height);
    nome += ": " + (await sha256(registro.join("\n")));
  } catch (erro) {
    corpo = () => {
      throw erro;
    };
  }
  await T(nome, corpo);
}

(async () => {
  await espera(1500);
  await itemFichas();
  for (const tipo of ["masmorra", "caverna"]) {
    for (const semente of ["abc123", "forja7", "zz9"]) {
      await itemMapa(tipo, semente);
    }
  }
  for (const tipo of ["masmorra", "caverna"]) {
    for (const semente of ["abc123", "forja7", "zz9"]) {
      await itemDesenho(tipo, semente);
    }
  }
  fim();
})();
