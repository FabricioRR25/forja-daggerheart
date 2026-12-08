/* Liga a lista "Ambientes salvos" à conta. */
function nuvem() {
  const note = el("p", "hint");
  $("list").before(note);
  const s = Conta.store("ambientes", "env", (items, status) => {
    note.textContent = status;
    saved = items.map(i => ({ env: i.data, at: i.at, ref: { delete: i.remove } }));
    renderList();
  });
  col = { add: d => s.add(d.env) };
}
