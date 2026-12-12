// Foto da ficha: a imagem baixada é uma cópia da ficha que está na tela,
// sem lápis nem botões. Se o navegador recusar, baixa o desenho simples.

const Foto = (() => {
  const XML_INVALIDO =
    /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;
  const GRAVURA = /[\w.+-]+:\/\/[^\s"'()&]*\/arte\/[\w-]+\.webp/g;
  // Numa imagem nada rola: a barra só cobriria o texto.
  const ROLAGEM = /(overflow-[a-z]+):(?:auto|scroll);/g;
  // Propriedades que não fazem sentido dentro de uma imagem parada.
  const PULAR = new RegExp(
    "^(animation|transition|-webkit-(locale|user-modify)|inline-size|" +
      "block-size|(min|max)-(inline|block)-size|(margin|padding|inset|" +
      "border)-(inline|block)|container|contain$|content-visibility|" +
      "cursor|will-change|perspective-origin|app-region|interactivity)",
  );
  const EDICAO =
    "button,input,select,textarea,script,.menu,.actions,.dice,.ctl," +
    ".addwrap,.rolled,.gravando,[hidden]";
  const ESCALA_MAX = 2;
  const ALTURA_MAX = 8000;
  const cache = new Map();
  const fotosEmCurso = new WeakSet();
  // Em ms. Os testes encurtam: as fotos de verdade ficam muito abaixo.
  const limites = { foto: 15000, fontes: 6000 };

  const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

  function comLimite(promessa, ms, motivo) {
    return new Promise((ok, falhou) => {
      const timer = setTimeout(() => {
        falhou(new Error("tempo esgotado: " + motivo));
      }, ms);
      promessa.then(ok, falhou).finally(() => clearTimeout(timer));
    });
  }

  function lerComoDados(blob) {
    return new Promise((ok, falhou) => {
      const leitor = new FileReader();
      leitor.onload = () => ok(leitor.result);
      leitor.onerror = falhou;
      leitor.readAsDataURL(blob);
    });
  }

  // Cada endereço é buscado uma vez. Falha ou demora demais: sai do cache.
  function guardar(chave, buscar, ms) {
    if (!cache.has(chave)) {
      const promessa = comLimite(buscar(), ms, chave);
      cache.set(chave, promessa);
      promessa.catch(() => {
        if (cache.get(chave) === promessa) {
          cache.delete(chave);
        }
      });
    }
    return cache.get(chave);
  }

  function buscarComoDados(url, ms = limites.foto) {
    const buscar = async () => {
      const resposta = await fetch(url);
      if (!resposta.ok) {
        throw new Error("sem " + url);
      }
      return lerComoDados(await resposta.blob());
    };
    return guardar(url, buscar, ms);
  }

  /* ===== fontes: só os trechos que têm as letras usadas ===== */

  function cssDasFontes() {
    const buscar = async () => {
      const link = document.querySelector('link[href*="fonts.googleapis"]');
      return link ? (await fetch(link.href)).text() : "";
    };
    return guardar("fontes", buscar, limites.fontes);
  }

  function faixaTemLetra(faixa, codigos) {
    const [de, ate] = faixa.trim().slice(2).split("-");
    const inicio = parseInt(de, 16);
    const fim = parseInt(ate || de, 16);
    return codigos.some((c) => c >= inicio && c <= fim);
  }

  function blocoUsado(bloco, codigos) {
    const faixas = /unicode-range:([^;}]+)/.exec(bloco);
    return !faixas || faixas[1].split(",").some((f) => {
      return faixaTemLetra(f, codigos);
    });
  }

  async function blocoComDados(bloco) {
    const url = /url\(([^)]+)\)/.exec(bloco)[1].replace(/["']/g, "");
    const dados = await buscarComoDados(url, limites.fontes);
    return bloco.replace(url, dados);
  }

  async function fontesEmbutidas(texto) {
    const css = await cssDasFontes();
    const codigos = [...new Set(texto)].map((c) => c.codePointAt(0));
    const blocos = css.match(/@font-face\s*\{[^}]*\}/g) || [];
    const usados = blocos.filter((b) => blocoUsado(b, codigos));
    return (await Promise.all(usados.map(blocoComDados))).join("\n");
  }

  /* ===== a cópia: tira o que é de editar, o que é de ler fica ===== */

  function condicoesViramTexto(copia) {
    copia.querySelectorAll(".cond").forEach((botao) => {
      const texto = document.createElement("span");
      texto.className = "cond";
      texto.textContent = botao.textContent;
      botao.replaceWith(texto);
    });
  }

  // Os seletores de tier e de intensidade viram só "Tier 2".
  function seletoresViramTexto(copia) {
    const [tier, intensidade] = copia.querySelectorAll(".tiersw");
    if (tier) {
      const marcado = tier.querySelector("input:checked");
      tier.textContent = marcado ? "Tier " + marcado.value : "";
    }
    intensidade?.remove();
  }

  function limpar(copia) {
    condicoesViramTexto(copia);
    seletoresViramTexto(copia);
    copia.querySelectorAll(EDICAO).forEach((e) => e.remove());
    copia.querySelectorAll(".envcard>.note").forEach((e) => e.remove());
    if (copia.matches(".envcard")) {
      copia.querySelectorAll(":scope>.note").forEach((e) => e.remove());
    }
    copia.querySelectorAll(".hit").forEach((e) => e.classList.remove("hit"));
    copia.querySelectorAll("[contenteditable]").forEach((e) => {
      e.removeAttribute("contenteditable");
    });
    copia.classList.remove("gravando");
  }

  /* ===== o estilo que o navegador calculou vai para cada elemento ===== */

  function estiloEscrito(elemento, pseudo) {
    const calculado = getComputedStyle(elemento, pseudo);
    let texto = "";
    for (const nome of calculado) {
      const valor = calculado.getPropertyValue(nome);
      if (valor && !nome.startsWith("--") && !PULAR.test(nome)) {
        texto += `${nome}:${valor};`;
      }
    }
    return texto.replace(ROLAGEM, "$1:visible;");
  }

  function temConteudo(elemento, pseudo) {
    const conteudo = getComputedStyle(elemento, pseudo).content;
    return conteudo && conteudo !== "none" && conteudo !== "normal";
  }

  // ::before e ::after não têm atributo style: viram regras com um marcador.
  function regrasDosPseudos(elemento, marcador) {
    const regras = [];
    for (const pseudo of ["::before", "::after"]) {
      if (temConteudo(elemento, pseudo)) {
        elemento.dataset.px = marcador;
        const alvo = `[data-px="${marcador}"]${pseudo}`;
        regras.push(`${alvo}{${estiloEscrito(elemento, pseudo)}}`);
      }
    }
    return regras;
  }

  // O bloco que decide onde quebra a linha de um texto.
  function blocoDoTexto(elemento) {
    let bloco = elemento;
    while (getComputedStyle(bloco).display === "inline") {
      bloco = bloco.parentElement;
    }
    return bloco;
  }

  function blocosComTexto(raiz) {
    const blocos = new Set();
    const nos = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    while (nos.nextNode()) {
      if (nos.currentNode.data.trim()) {
        blocos.add(blocoDoTexto(nos.currentNode.parentElement));
      }
    }
    return [...blocos];
  }

  // Com entrelinha justa, as caixas de duas linhas se encostam. Por isso vale
  // o centro: na mesma linha, ele cai dentro da caixa mais alta.
  function temUmaLinha(bloco) {
    const trecho = document.createRange();
    trecho.selectNodeContents(bloco);
    const partes = [...trecho.getClientRects()].filter((r) => r.width);
    const maior = (a, b) => (b.height > a.height ? b : a);
    const alta = partes.reduce(maior, partes[0]);
    const centro = (r) => r.top + r.height / 2;
    return partes.every(
      (r) => Math.abs(centro(r) - centro(alta)) < alta.height / 2,
    );
  }

  // A imagem é desenhada em outra escala, e nela o texto pode ficar uma
  // fração de pixel mais largo que a caixa medida aqui. O que coube em uma
  // linha não quebra; o que já tinha várias ganha 1 px de folga.
  function estilosDeLinha(raiz) {
    const estilos = new Map();
    for (const bloco of blocosComTexto(raiz)) {
      const { width, marginRight } = getComputedStyle(bloco);
      const folga =
        `width:${parseFloat(width) + 1}px;` +
        `margin-right:${parseFloat(marginRight) - 1}px;`;
      if (temUmaLinha(bloco)) {
        // Cada elemento leva o próprio estilo, então os de dentro também.
        const juntos = [bloco, ...bloco.querySelectorAll("*")];
        juntos.forEach((e) => estilos.set(e, "white-space:nowrap;"));
      } else {
        estilos.set(bloco, folga);
      }
    }
    return estilos;
  }

  // Dentro da imagem não existe folha de estilo: tudo vai escrito.
  function fixarEstilos(raiz) {
    const linhas = estilosDeLinha(raiz);
    const regras = [];
    const elementos = [...raiz.querySelectorAll("*"), raiz];
    const feitos = elementos
      .filter((e) => !e.ownerSVGElement)
      .map((e) => {
        regras.push(...regrasDosPseudos(e, regras.length + 1));
        return [e, estiloEscrito(e) + (linhas.get(e) || "")];
      });
    for (const [elemento, estilo] of feitos) {
      elemento.setAttribute("style", estilo);
      elemento.removeAttribute("class");
      elemento.removeAttribute("id");
    }
    return regras.join("\n");
  }

  /* ===== montagem ===== */

  // A cópia fica fora da tela, dentro do mesmo diálogo quando a ficha está
  // num, para que as regras que dependem do diálogo ainda valham.
  function montarFora(el, largura, sessao) {
    const fora = document.createElement("div");
    const fundo = document.createElement("div");
    const folha = document.createElement("div");
    const copia = el.cloneNode(true);
    limpar(copia);
    fora.className = "foto-fora";
    fundo.className = "foto";
    folha.className = "folha";
    folha.style.width = largura + "px";
    fora.setAttribute("aria-hidden", "true");
    fora.inert = true;
    folha.append(copia);
    fundo.append(folha);
    fora.append(fundo);
    sessao.fora = fora;
    (el.closest("dialog") || document.body).append(fora);
    return { fora, fundo };
  }

  // Espera as fontes da página e mede; o fundo sai pronto para serializar.
  async function medirEFixar(fundo) {
    await document.fonts.ready;
    await espera(0);
    const largura = Math.ceil(fundo.offsetWidth);
    const altura = Math.ceil(fundo.offsetHeight);
    return { largura, altura, regras: fixarEstilos(fundo) };
  }

  async function estiloComFontes(fundo, regras) {
    const texto = fundo.textContent + "0123456789";
    // Sem as fontes do Google a foto sai com as de reserva.
    const pedido = comLimite(fontesEmbutidas(texto), limites.fontes, "fontes");
    const fontes = await pedido.catch(() => "");
    const estilo = document.createElement("style");
    estilo.textContent = fontes + regras;
    return estilo;
  }

  async function comGravuras(texto) {
    const urls = [...new Set(texto.match(GRAVURA))];
    const dados = await Promise.all(urls.map((url) => buscarComoDados(url)));
    let saida = texto;
    urls.forEach((url, i) => {
      saida = saida.split(url).join(dados[i]);
    });
    return saida;
  }

  async function serializar(fundo) {
    const xhtml = new XMLSerializer().serializeToString(fundo);
    return comGravuras(xhtml.replace(XML_INVALIDO, ""));
  }

  function svgDe(xhtml, largura, altura, escala) {
    const dentro = `<foreignObject width="${largura}" height="${altura}">`;
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" ` +
      `width="${largura * escala}" height="${altura * escala}" ` +
      `viewBox="0 0 ${largura} ${altura}">${dentro}${xhtml}</foreignObject>` +
      "</svg>"
    );
  }

  async function desenharNoCanvas(svg, largura, altura, escala) {
    const imagem = new Image();
    imagem.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    await imagem.decode();
    await espera(150);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(largura * escala);
    canvas.height = Math.round(altura * escala);
    const pincel = canvas.getContext("2d");
    pincel.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  // Uma tentativa que passou do limite não faz mais nada.
  function seguir(sessao) {
    if (sessao.encerrada) {
      throw new Error("foto cancelada");
    }
  }

  async function pintar(el, min, max, sessao = {}) {
    const largura = Math.round(Math.min(max, Math.max(min, el.offsetWidth)));
    const { fora, fundo } = montarFora(el, largura, sessao);
    let medidas;
    try {
      medidas = await medirEFixar(fundo);
    } finally {
      fora.remove();
    }
    seguir(sessao);
    const { largura: w, altura: h, regras } = medidas;
    fundo.prepend(await estiloComFontes(fundo, regras));
    seguir(sessao);
    const escala = Math.min(ESCALA_MAX, ALTURA_MAX / h);
    const svg = svgDe(await serializar(fundo), w, h, escala);
    seguir(sessao);
    return desenharNoCanvas(svg, w, h, escala);
  }

  function nomeDoArquivo(nome) {
    const limpo = nome.replace(/[^\p{L}\p{N} _-]/gu, "").trim();
    return (limpo || "ficha") + ".png";
  }

  function salvar(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = nomeDoArquivo(nome);
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  function canvasEmPng(canvas) {
    return new Promise((ok, falhou) => {
      const aoTerminar = (b) => (b ? ok(b) : falhou(new Error("vazia")));
      canvas.toBlob(aoTerminar, "image/png");
    });
  }

  async function fotoEmPng(el, opcoes, sessao) {
    const { min, max } = opcoes;
    return canvasEmPng(await pintar(el, min, max, sessao));
  }

  // Devolve o PNG, ou null se a foto falhou ou passou do limite.
  async function tentarFoto(el, opcoes) {
    const sessao = {};
    const feita = fotoEmPng(el, opcoes, sessao);
    feita.catch(() => {});
    try {
      return await comLimite(feita, limites.foto, "foto");
    } catch (erro) {
      console.warn("foto", erro);
      return null;
    } finally {
      sessao.encerrada = true;
      sessao.fora?.remove();
    }
  }

  async function baixarVersaoSimples(opcoes) {
    const { nome, selo, blocos } = opcoes;
    try {
      const pronta = baixarSimples(nome, selo, blocos);
      await comLimite(pronta, limites.foto, "versão simples");
      Toast.aviso("Baixei uma versão simples.", "foto");
    } catch (erro) {
      console.warn("foto simples", erro);
      Toast.erro("Não consegui baixar a imagem.", "foto");
    }
  }

  async function baixarSePuder(el, opcoes) {
    const png = await tentarFoto(el, opcoes);
    if (!png) {
      await baixarVersaoSimples(opcoes);
      return;
    }
    salvar(png, opcoes.nome);
    Toast.sucesso("Imagem baixada.", "foto");
  }

  // Enquanto uma foto do mesmo elemento está sendo feita, outro clique
  // não faz nada.
  async function baixar(el, opcoes) {
    if (fotosEmCurso.has(el)) {
      return;
    }
    fotosEmCurso.add(el);
    Toast.mostrar("Preparando a imagem…", "carregando", "foto");
    try {
      await baixarSePuder(el, opcoes);
    } catch (erro) {
      console.warn("foto", erro);
      Toast.erro("Não consegui baixar a imagem.", "foto");
    } finally {
      fotosEmCurso.delete(el);
    }
  }

  return { pintar, salvar, baixar, limites };
})();

// Baixa uma foto de `el`, entre `min` e `max` px de largura.
function baixarPNG(el, opcoes) {
  return Foto.baixar(el, opcoes);
}
