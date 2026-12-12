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

(async () => {
  await espera(1500);
  await itemFichas();
  for (const tipo of ["masmorra", "caverna"]) {
    for (const semente of ["abc123", "forja7", "zz9"]) {
      await itemMapa(tipo, semente);
    }
  }
  fim();
})();
