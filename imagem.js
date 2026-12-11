/* Desenha uma ficha em um canvas e baixa como PNG, no mesmo estilo de tinta e papel do site.
   blocos: [{texto, titulo?, cor?, italico?, linha?}]. O tier lido do selo ("Tier 3 · ...") vira a hachura de ameaça. */
async function baixarPNG(nome, selo, blocos) {
  const DISPLAY = '"IM Fell DW Pica", Georgia, serif', UI = '"Barlow Semi Condensed", "Arial Narrow", sans-serif', LEITURA = 'Newsreader, Georgia, serif';
  try { await Promise.all([`400 58px ${DISPLAY}`, `600 30px ${UI}`, `400 29px ${LEITURA}`, `600 29px ${LEITURA}`].map(f => document.fonts.load(f))); } catch (e) { /* segue com as fontes de reserva */ }
  await document.fonts.ready;
  const W = 1080, M = 72, papel = "#dcdcd2", tinta = "#15130f", suave = "#4d4a42", sangue = "#9c1b1b";
  const tier = +((/Tier (\d)/.exec(selo) || [])[1]) || 1, PASSO = [14, 10, 7, 4][tier - 1], corHachura = tier >= 3 ? sangue : tinta;
  const c = document.createElement("canvas"), x = c.getContext("2d");
  const fonte = (tam, peso = 400, it, fam = LEITURA) => `${it ? "italic " : ""}${peso} ${tam}px ${fam}`;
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
  function hachura(y, h) {
    x.save(); x.beginPath(); x.rect(M, y, W - 2 * M, h); x.clip(); x.strokeStyle = corHachura; x.lineWidth = 2;
    for (let i = -h; i < W; i += PASSO) { x.beginPath(); x.moveTo(M + i, y + h); x.lineTo(M + i + h, y); x.stroke(); }
    x.restore(); x.strokeStyle = tinta; x.lineWidth = 2; x.strokeRect(M, y, W - 2 * M, h);
  }
  function desenha(pintar) {
    let y = M + 14;
    const escreve = (texto, tam, peso, cor, it, fam) => {
      x.font = fonte(tam, peso, it, fam);
      for (const l of quebra(texto, W - 2 * M)) { y += tam * 1.3; if (pintar) { x.fillStyle = cor; x.fillText(l, M, y - tam * .3); } }
    };
    escreve(nome, 64, 400, tinta, false, DISPLAY);
    escreve(selo, 30, 600, suave, false, UI);
    y += 14;
    if (pintar) hachura(y, 18);
    y += 18 + 22;
    for (const b of blocos) {
      if (b.linha) { y += 8; if (pintar) { x.fillStyle = tinta; x.fillRect(M, y, W - 2 * M, 2); } y += 12; continue; }
      if (b.titulo) escreve(b.titulo, 30, 600, tinta, false, UI);
      if (b.texto) escreve(b.texto, 29, 400, b.cor === "cinza" ? suave : tinta, b.italico);
      y += 12;
    }
    return y + M - 20;
  }
  c.width = W; c.height = Math.ceil(desenha(false));
  x.fillStyle = papel; x.fillRect(0, 0, W, c.height);
  /* moldura de fio duplo, como as cartas do site */
  x.strokeStyle = tinta; x.lineWidth = 2; x.strokeRect(28, 28, W - 56, c.height - 56); x.lineWidth = 1; x.strokeRect(36, 36, W - 72, c.height - 72);
  desenha(true);
  const blob = await new Promise(r => c.toBlob(r, "image/png"));
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = (nome.replace(/[^\p{L}\p{N} _-]/gu, "").trim() || "ficha") + ".png";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
