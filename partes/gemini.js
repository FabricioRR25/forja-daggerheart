// Gemini: a chave, o modelo e o "Lembrar" são um só para a página inteira.
// Cada parte que usa o Gemini tem os mesmos três campos (<prefixo>gkey,
// <prefixo>gmodel, <prefixo>gkeep); mudar num deles muda nos outros.
const Gemini = (() => {
  const porId = (id) => document.getElementById(id);

  function lerGuardado(nome) {
    try {
      return localStorage.getItem(nome) || "";
    } catch {
      return "";
    }
  }

  function gravar(nome, valor) {
    try {
      if (valor === "") {
        localStorage.removeItem(nome);
      } else {
        localStorage.setItem(nome, valor);
      }
    } catch {
      // Sem armazenamento: vale só até fechar a página.
    }
  }

  // O estado nasce do que está guardado. Os campos só o mudam quando a
  // pessoa mexe neles: um campo que ninguém tocou nunca apaga a chave.
  const estado = {
    chave: lerGuardado("gkey"),
    modelo: lerGuardado("gmodel"),
    lembrar: lerGuardado("gkey") !== "",
  };

  const partes = [];

  /* ===== guardar ===== */

  // Com "Lembrar", a chave fica no navegador; sem ele, só na memória.
  function guardarChave() {
    gravar("gkey", estado.lembrar ? estado.chave : "");
  }

  function guardar() {
    guardarChave();
    gravar("gmodel", estado.modelo);
  }

  /* ===== campos ===== */

  function campos(parte) {
    return {
      chave: porId(parte.prefixo + "gkey"),
      modelo: porId(parte.prefixo + "gmodel"),
      lembrar: porId(parte.prefixo + "gkeep"),
    };
  }

  function mostrar(parte) {
    const { chave, modelo, lembrar } = campos(parte);
    if (chave.value.trim() !== estado.chave) {
      chave.value = estado.chave;
    }
    if (modelo.value.trim() !== estado.modelo) {
      modelo.value = estado.modelo;
    }
    lembrar.checked = estado.lembrar;
  }

  function avisarTodas() {
    for (const parte of partes) {
      mostrar(parte);
      parte.aoMudar();
    }
  }

  // Lê os campos da parte em que a pessoa mexeu e passa ao estado.
  function aoMexer(parte) {
    const { chave, modelo, lembrar } = campos(parte);
    estado.chave = chave.value.trim();
    estado.modelo = modelo.value.trim();
    estado.lembrar = lembrar.checked;
    guardar();
    avisarTodas();
  }

  /* ===== uso ===== */

  /* Liga os campos de `prefixo`; `aoMudar` roda na hora e a cada mudança. */
  function ligar(prefixo, aoMudar = () => {}) {
    const parte = { prefixo, aoMudar };
    partes.push(parte);
    mostrar(parte);
    const detalhes = porId(prefixo + "ia");
    if (detalhes && estado.chave) {
      detalhes.open = true;
    }
    const { chave, modelo, lembrar } = campos(parte);
    // Texto muda em "input"; a caixa de marcar, em "change". Ouvir os dois
    // nos três campos rodaria tudo em dobro.
    for (const campo of [chave, modelo]) {
      campo.addEventListener("input", () => aoMexer(parte));
    }
    lembrar.addEventListener("change", () => aoMexer(parte));
    aoMudar();
  }

  return {
    ligar,
    chave: () => estado.chave,
    modelo: () => estado.modelo,
  };
})();
