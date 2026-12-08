/* Desenha uma ficha em um canvas e baixa como PNG.
   blocos: [{texto, titulo?, cor?, italico?, linha?}] */
async function baixarPNG(nome, selo, blocos) {
  await document.fonts.ready;
  const W = 1080, M = 64, escuro = "#1c1b29", roxo = "#5b2a86", ouro = "#8a6100", cinza = "#5d5c70";
  const c = document.createElement("canvas"), x = c.getContext("2d");
  const fonte = (tam, peso = 400, it) => `${it ? "italic " : ""}${peso} ${tam}px Alegreya, Georgia, serif`;
  function quebra(texto, largura) {
    const linhas = [];
    for (const par of String(texto).split("\n")) {
      let l = "";
      for (let p of par.split(/\s+/)) {
        const t = l ? l + " " + p : p;
        if (x.measureText(t).width > largura && l) { linhas.push(l); l = p; } else l = t;
      }
      linhas.push(l);
    }
    return linhas;
  }
  function desenha(pintar) {
    let y = M;
    const escreve = (texto, tam, peso, cor, it) => {
      x.font = fonte(tam, peso, it);
      for (const l of quebra(texto, W - 2 * M)) { y += tam * 1.3; if (pintar) { x.fillStyle = cor; x.fillText(l, M, y - tam * .3); } }
    };
    escreve(nome, 58, 800, roxo);
    escreve(selo, 28, 700, ouro);
    y += 18;
    if (pintar) { x.fillStyle = roxo; x.fillRect(M, y, W - 2 * M, 4); }
    y += 20;
    for (const b of blocos) {
      if (b.linha) { y += 8; if (pintar) { x.fillStyle = "#d4d5e0"; x.fillRect(M, y, W - 2 * M, 2); } y += 10; continue; }
      if (b.titulo) escreve(b.titulo, 31, 700, escuro);
      if (b.texto) escreve(b.texto, 29, 400, b.cor === "cinza" ? cinza : escuro, b.italico);
      y += 12;
    }
    return y + M - 20;
  }
  c.width = W; c.height = Math.ceil(desenha(false));
  x.fillStyle = "#fff"; x.fillRect(0, 0, W, c.height);
  x.fillStyle = roxo; x.fillRect(0, 0, W, 14);
  desenha(true);
  const blob = await new Promise(r => c.toBlob(r, "image/png"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (nome.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "ficha") + ".png";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
