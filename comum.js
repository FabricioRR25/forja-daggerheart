/* Dados e funções usados pelas páginas de Ambientes e Encontros. */
const Forja = {
  AMB: { floresta: "Floresta", planicie: "Planície", colina: "Colina", montanha: "Montanha", pantano: "Pântano", deserto: "Deserto", artico: "Ártico", costa: "Costa", agua: "Aquático", subterraneo: "Subterrâneo", cidade: "Cidade", ruinas: "Ruínas e masmorras", planos: "Outros planos" },
  ROLES: { standard: "Padrão", bruiser: "Brutamontes", skulk: "Furtivo", ranged: "À Distância", solo: "Solo", leader: "Líder", support: "Suporte", horde: "Horda", minion: "Lacaio", social: "Social" },
  POINTS: { standard: 2, bruiser: 4, skulk: 2, ranged: 2, solo: 5, leader: 3, support: 1, horde: 2, minion: 1, social: 1 },
  tierOfCR: c => { const n = /\//.test(c) ? eval(c) : parseFloat(c); return n <= 2 ? 1 : n <= 7 ? 2 : n <= 14 ? 3 : 4; },
  plain: s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(),
  /* carrega o bestiário e devolve a lista, já com o tier de cada monstro */
  async load() {
    const r = await fetch("srd.json?v=4");
    if (!r.ok) throw new Error("srd");
    const list = await r.json();
    for (const m of list) m.tier = Forja.tierOfCR(m.c);
    return list;
  },
  /* monstros de um terreno; se houver poucos no tier pedido, inclui tiers vizinhos */
  pool(list, terreno, tier) {
    const own = list.filter(m => m.a.includes(terreno));
    const exact = own.filter(m => m.tier === tier);
    return { list: exact.length >= 6 ? exact : own.filter(m => Math.abs(m.tier - tier) <= 1), widened: exact.length < 6 };
  },
  link: m => `index.html#m=${encodeURIComponent(m.en)}`,
  topo(atual) {
    const l = [["index.html", "Adversários"], ["ambientes.html", "Ambientes"], ["encontros.html", "Encontros"]];
    return `<header class="topbar"><div class="topbar-in"><a class="brand" href="index.html"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2l12 7v14l-12 7L4 23V9z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 2v28M4 9l24 14M28 9L4 23" stroke="currentColor" stroke-width="1.4" opacity=".55"/></svg>Forja</a><nav class="topnav" aria-label="Páginas">${l.map(([h, t]) => `<a href="${h}"${h === atual ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></div></header>`;
  }
};
