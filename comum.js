/* Dados e funções usados pelas páginas de Ambientes e Encontros. */
const Forja = {
  AMB: { floresta: "Floresta", planicie: "Planície", colina: "Colina", montanha: "Montanha", pantano: "Pântano", deserto: "Deserto", artico: "Ártico", costa: "Costa", agua: "Aquático", subterraneo: "Subterrâneo", cidade: "Cidade", ruinas: "Ruínas e masmorras", planos: "Outros planos" },
  ROLES: { standard: "Padrão", bruiser: "Brutamontes", skulk: "Furtivo", ranged: "À Distância", solo: "Solo", leader: "Líder", support: "Suporte", horde: "Horda", minion: "Lacaio", social: "Social" },
  POINTS: { standard: 2, bruiser: 4, skulk: 2, ranged: 2, solo: 5, leader: 3, support: 1, horde: 2, minion: 1, social: 1 },
  tierOfCR: c => { const n = /\//.test(c) ? c.split("/").reduce((a, b) => parseFloat(a) / parseFloat(b)) : parseFloat(c); return n <= 2 ? 1 : n <= 7 ? 2 : n <= 14 ? 3 : 4; },
  plain: s => String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(),
  /* bestiário do SRD 5.1 (srd.js) mais os adversários oficiais do Daggerheart (dh.js), já com o tier de cada um */
  async load() {
    if (!window.SRD) throw new Error("srd");
    const list = window.SRD.map(m => ({ ...m, tier: Forja.tierOfCR(m.c) }));
    for (const d of window.DH || []) list.push({ ...d, c: "DH" });
    return list;
  },
  /* acha pela chave guardada (en); ambientes antigos guardaram só o nome inglês do adversário do Daggerheart */
  byEn: (list, k) => list.find(m => m.en === k) || list.find(m => m.den === k),
  kind: m => m.dh ? "Daggerheart" : `ND ${m.c}`,
  /* monstros de um terreno; se houver poucos no tier pedido, inclui tiers vizinhos */
  pool(list, terreno, tier) {
    const own = list.filter(m => m.a.includes(terreno));
    const exact = own.filter(m => m.tier === tier);
    return { list: exact.length >= 6 ? exact : own.filter(m => Math.abs(m.tier - tier) <= 1), widened: exact.length < 6 };
  },
  /* só monstros do SRD 5.1 têm ficha para converter; os do Daggerheart já são adversários */
  link: m => m.dh ? "" : `index.html#m=${encodeURIComponent(m.en)}`,
  /* números de um ambiente: dependem só do tier e da intensidade */
  DIF: { 1: 11, 2: 14, 3: 17, 4: 20 },
  INT: {
    "Branda": { mod: -1, slots: [["Passiva", 0], ["Ação", 0], ["Reação", 1]], dmg: { 1: ["1d6+1", "1d6+3"], 2: ["2d6+3", "2d8+2"], 3: ["3d8+3", "3d8+3"], 4: ["4d8+3", "4d8+6"] } },
    "Padrão": { mod: 0, slots: [["Passiva", 0], ["Ação", 0], ["Ação", 1], ["Reação", 0]], dmg: { 1: ["1d6+2", "1d8+2"], 2: ["2d8+2", "2d10+1"], 3: ["3d8+3", "3d10+1"], 4: ["4d8+6", "4d10+5"] } },
    "Brutal": { mod: 1, slots: [["Passiva", 0], ["Ação", 0], ["Ação", 1], ["Reação", 0], ["Ação", 2]], dmg: { 1: ["1d8+2", "1d8+3"], 2: ["2d8+4", "2d10+2"], 3: ["3d8+4", "3d10+1"], 4: ["4d10+4", "4d10+10"] } } },
  tabela: (tier, int) => ({ dif: Forja.DIF[tier] + Forja.INT[int].mod, dmg: Forja.INT[int].dmg[tier], slots: Forja.INT[int].slots }),
  fixer: env => { const t = Forja.tabela(env.tier, env.int); return x => String(x || "").replace(/\{DANO_FORTE\}/g, t.dmg[1]).replace(/\{DANO\}/g, t.dmg[0]).replace(/\{DIF\}/g, t.dif); },
  /* pergunta ao Gemini com a chave que a pessoa salvou na página de Ambientes; devolve o texto */
  async ask(prompt, signal) {
    let key = "", model = "";
    try { key = localStorage.getItem("gkey") || ""; model = localStorage.getItem("gmodel") || ""; } catch {}
    if (!key) throw new Error("sem chave");
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || "gemini-3.8-flash")}:generateContent`, { method: "POST", signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": key }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
    if (!r.ok) throw new Error(r.status === 429 ? "Limite de uso da sua chave atingido. Tente mais tarde." : `O Gemini recusou o pedido (${r.status}).`);
    return ((await r.json()).candidates?.[0]?.content?.parts || []).map(x => x.thought ? "" : x.text || "").join("").trim();
  },
  topo(atual) {
    const l = [["index.html", "Adversários"], ["ambientes.html", "Ambientes"], ["encontros.html", "Encontros"], ["inimigos.html", "Inimigos"], ["mapas.html", "Mapas"]];
    return `<header class="topbar"><div class="topbar-in"><a class="brand" href="index.html"><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2l12 7v14l-12 7L4 23V9z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M16 2v28M4 9l24 14M28 9L4 23" stroke="currentColor" stroke-width="1.4" opacity=".55"/></svg>Forja</a><nav class="topnav" aria-label="Páginas">${l.map(([h, t]) => `<a href="${h}"${h === atual ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav></div></header>`;
  }
};
