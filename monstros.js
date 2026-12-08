/* Salvar e reabrir cartas de monstros. */
(() => {
  const section = el("section");
  const note = el("p", null, "note"), list = el("table");
  section.append(el("h2", "Monstros salvos"), note, list);
  $("encontro").before(section);
  const save = el("button", "Salvar monstro");
  save.type = "button"; save.id = "save";
  $("add").after(save);

  const s = Conta.store("monstros", "dados", (items, status) => {
    note.textContent = status;
    list.textContent = "";
    if (!items.length) { const tr = el("tr"); tr.append(el("td", "Nenhum monstro salvo. Ajuste a carta e use “Salvar monstro”.")); list.append(tr); return; }
    for (const item of items) {
      const { card, sheet } = item.data;
      if (!card || !TYPES[card.type]) continue;
      const tr = el("tr"), a = el("td"), b = el("td"), open = el("button", "Abrir"), del = el("button", "Excluir", "x");
      open.type = del.type = "button";
      a.append(el("b", card.name), el("div", `Tier ${card.tier} · ${TYPES[card.type][0]}`, "note"));
      open.onclick = () => {
        $("src").value = sheet; read();
        $("type").value = card.type; $("tier").value = card.tier; manual = { type: true, tier: true }; make();
        res = JSON.parse(JSON.stringify(card)); draw();
        $("msg").textContent = `Aberto: ${card.name}.`;
        $("result").scrollIntoView({ behavior: "smooth" });
      };
      del.onclick = async () => {
        if (del.textContent === "Excluir") { del.textContent = "Confirmar"; return; }
        try { await item.remove(); } catch { note.textContent = "Não foi possível excluir. Tente de novo."; }
      };
      b.style.textAlign = "right"; b.append(open, " ", del);
      tr.append(a, b); list.append(tr);
    }
  });
  save.onclick = async () => {
    save.disabled = true;
    try { await s.add({ card: res, sheet: $("src").value }); $("msg").textContent = "Monstro salvo."; }
    catch { $("msg").textContent = "Não foi possível salvar. Verifique a conexão ou rode o banco.sql novo."; }
    save.disabled = false;
  };
})();
