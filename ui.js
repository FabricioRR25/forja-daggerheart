/* Interface: avisos no canto da tela, menu fixo no rodapé do celular e sombra no topo ao rolar. */
const Toast = (() => {
  const ICONES = {
    sucesso: '<path d="M20 6 9 17l-5-5"/>',
    erro: '<circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/>',
    aviso: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17.5v.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
    carregando: '<path d="M12 3a9 9 0 1 0 9 9"/>'
  };
  let caixa = null; const porFonte = new Map();
  const mk = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
  function raiz() { if (!caixa) { caixa = mk("div", "toasts"); caixa.setAttribute("aria-hidden", "true"); document.body.append(caixa); } return caixa; }
  function tirar(t) { if (!t || t.saindo) return; t.saindo = true; clearTimeout(t.timer); t.classList.add("saindo"); setTimeout(() => t.remove(), 260); for (const [k, v] of porFonte) if (v === t) porFonte.delete(k); }
  /* tipo: sucesso | erro | aviso | info | carregando. fonte: um novo aviso da mesma fonte substitui o anterior */
  function mostrar(msg, tipo = "info", fonte) {
    msg = String(msg || "").trim(); if (!msg) { if (fonte) tirar(porFonte.get(fonte)); return null; }
    if (fonte && porFonte.has(fonte)) tirar(porFonte.get(fonte));
    const t = mk("div", `toast t-${tipo}`), ic = mk("span", "t-ic"), tx = mk("span", "t-tx"), x = mk("button", "t-x");
    ic.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONES[tipo] || ICONES.info}</svg>`;
    tx.textContent = msg; x.type = "button"; x.tabIndex = -1; x.setAttribute("aria-label", "Fechar aviso"); x.textContent = "×"; x.onclick = () => tirar(t);
    t.append(ic, tx, x);
    const ms = tipo === "carregando" ? 0 : tipo === "erro" ? 8000 : tipo === "aviso" ? 6500 : 4200;
    if (ms) { const bar = mk("i", "t-bar"); bar.style.animationDuration = ms + "ms"; t.append(bar); t.timer = setTimeout(() => tirar(t), ms); t.onmouseenter = () => { clearTimeout(t.timer); bar.style.animationPlayState = "paused"; }; t.onmouseleave = () => { bar.style.animationPlayState = "running"; t.timer = setTimeout(() => tirar(t), 1800); }; }
    const c = raiz(); c.prepend(t); while (c.children.length > 4) tirar(c.lastElementChild);
    if (fonte) porFonte.set(fonte, t);
    return t;
  }
  /* decide o tipo pelo texto, para aproveitar as mensagens que o app já escreve */
  function tipoDe(txt) {
    if (/…$|\.\.\.$/.test(txt)) return "carregando";
    if (/n[ãa]o (consegui|foi poss[ií]vel|entendi|encontrei)|sem conex[ãa]o|recusou|limite de uso|falhou|incompleta|erro|n[ãa]o conferem|expirou/i.test(txt)) return "erro";
    if (/^(escolha|descreva|cole |copie|selecionei|sem chave|para reescrever|salve a chave|nenhum)/i.test(txt)) return "aviso";
    if (/pronto|salv[oa]|copiad|adicionad|gerad|aberto|atualizada|montad|conclu[ií]d|baixad|reescrita|trocad|recalculad|entrou|sincronizado/i.test(txt)) return "sucesso";
    return "info";
  }
  const de = (msg, fonte) => mostrar(msg, tipoDe(String(msg || "").trim()), fonte);
  /* observa um elemento de mensagem: o texto que o app escreve nele vira aviso, e o elemento fica só para leitores de tela */
  function observar(el, fonte) {
    if (!el) return; el.classList.add("sr-only");
    let antes = el.textContent;
    new MutationObserver(() => { const t = el.textContent.trim(); if (t === antes.trim()) return; antes = el.textContent; de(t, fonte); }).observe(el, { childList: true, characterData: true, subtree: true });
  }
  return { mostrar, de, observar, sucesso: (m, f) => mostrar(m, "sucesso", f), erro: (m, f) => mostrar(m, "erro", f), aviso: (m, f) => mostrar(m, "aviso", f), info: (m, f) => mostrar(m, "info", f) };
})();

/* entrada "gravada": a moldura e a hachura se desenham em ~0,6 s quando algo novo é gerado.
   Sem animação quando o sistema pede movimento reduzido: o conteúdo já aparece inteiro. */
const Gravar = (() => {
  const reduz = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  function entrar(el) {
    if (!el || reduz()) return;
    el.classList.remove("gravando"); void el.offsetWidth; el.classList.add("gravando");
    clearTimeout(el._gravaTimer); el._gravaTimer = setTimeout(() => el.classList.remove("gravando"), 1000);
  }
  return { entrar };
})();

/* menus: Menu.criar liga ARIA, teclado e fechamento; Menu.mais move botões que já existem para um menu "Mais" */
const Menu = (() => {
  let seq = 0, aberto = null;
  const itens = lista => [...lista.querySelectorAll('[role^="menuitem"]:not([hidden])')];
  function fundo(on) {
    let f = document.querySelector(".menu-fundo");
    if (on && !f) { f = document.createElement("div"); f.className = "menu-fundo"; document.body.append(f); }
    if (!on && f) f.remove();
  }
  function criar(gatilho, lista) {
    const id = lista.id || (lista.id = "menu-" + (++seq));
    gatilho.setAttribute("aria-haspopup", "menu"); gatilho.setAttribute("aria-expanded", "false"); gatilho.setAttribute("aria-controls", id);
    lista.hidden = true; if (!lista.getAttribute("role")) lista.setAttribute("role", "menu");
    const api = {
      gatilho, lista,
      aberto: () => !lista.hidden,
      abrir() { if (aberto && aberto !== api) aberto.fechar(); lista.hidden = false; gatilho.setAttribute("aria-expanded", "true"); aberto = api; fundo(true); },
      fechar(devolverFoco) {
        if (lista.hidden) return;
        lista.hidden = true; gatilho.setAttribute("aria-expanded", "false"); if (aberto === api) { aberto = null; fundo(false); }
        if (devolverFoco && gatilho.isConnected) gatilho.focus();
      }
    };
    const foco = i => { const l = itens(lista); if (l.length) l[(i + l.length) % l.length].focus(); };
    gatilho.addEventListener("click", () => { api.aberto() ? api.fechar() : api.abrir(); });
    gatilho.addEventListener("keydown", e => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!api.aberto()) api.abrir(); foco(e.key === "ArrowDown" ? 0 : -1); }
    });
    lista.addEventListener("keydown", e => {
      const l = itens(lista), i = l.indexOf(document.activeElement);
      if (e.key === "ArrowDown") { e.preventDefault(); foco(i + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); foco(i - 1); }
      else if (e.key === "Home") { e.preventDefault(); foco(0); }
      else if (e.key === "End") { e.preventDefault(); foco(-1); }
      else if (e.key === "Tab") api.fechar();
    });
    lista.addEventListener("click", e => { if (e.target.closest('[role^="menuitem"]')) api.fechar(!document.querySelector("dialog[open]")); });
    api.focar = foco;
    return api;
  }
  /* um único par de ouvintes serve todos os menus */
  document.addEventListener("click", e => { if (aberto && !aberto.gatilho.contains(e.target) && !aberto.lista.contains(e.target)) aberto.fechar(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && aberto) { e.stopPropagation(); aberto.fechar(true); } }, true);
  function mais(container, botoes) {
    const wrap = document.createElement("div"); wrap.className = "menu";
    const g = document.createElement("button"); g.type = "button"; g.className = "menu-gatilho"; g.textContent = "Mais";
    const lista = document.createElement("div"); lista.className = "menu-lista";
    botoes[0].before(wrap); wrap.append(g, lista);
    for (const b of botoes) { b.setAttribute("role", "menuitem"); b.tabIndex = -1; lista.append(b); }
    criar(g, lista);
    return wrap;
  }
  return { criar, mais };
})();

/* tema: "auto" (segue o sistema) | "claro" | "escuro". A escolha vai para localStorage (tolerando bloqueio) e para <html data-theme> */
const Tema = (() => {
  const raiz = document.documentElement, sistema = matchMedia("(prefers-color-scheme: dark)");
  const ROTULO = { auto: "Tema automático", claro: "Tema claro", escuro: "Tema escuro" };
  const SOL = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>';
  const LUA = '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>';
  let modo = "auto";
  const escuroAgora = () => modo === "auto" ? sistema.matches : modo === "escuro";
  const atual = () => modo;
  function pintar() {
    const g = document.getElementById("prefs-btn"); if (!g) return;
    g.querySelector("svg").innerHTML = escuroAgora() ? LUA : SOL;
    g.querySelector(".prefs-txt").textContent = ROTULO[modo];
    g.setAttribute("aria-label", "Preferências: " + ROTULO[modo]);
    for (const i of document.querySelectorAll("[data-tema]")) i.setAttribute("aria-checked", String(i.dataset.tema === modo));
  }
  function aplicar(valor) {
    modo = valor === "claro" || valor === "escuro" ? valor : "auto";
    if (modo === "claro") raiz.dataset.theme = "light"; else if (modo === "escuro") raiz.dataset.theme = "dark"; else delete raiz.dataset.theme;
    try { if (modo === "auto") localStorage.removeItem("tema"); else localStorage.setItem("tema", modo); } catch (e) { /* sem armazenamento: vale só nesta visita */ }
    pintar();
  }
  function montarMenu(barra) {
    const wrap = document.createElement("div"); wrap.className = "menu menu-prefs";
    const g = document.createElement("button"); g.type = "button"; g.id = "prefs-btn"; g.className = "menu-gatilho";
    g.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg><span class="prefs-txt"></span>';
    const lista = document.createElement("div"); lista.className = "menu-lista"; lista.setAttribute("aria-label", "Preferências");
    const gt = document.createElement("div"); gt.setAttribute("role", "group"); gt.setAttribute("aria-label", "Tema");
    gt.innerHTML = '<span class="menu-titulo" aria-hidden="true">Tema</span>';
    for (const [k, t] of [["auto", "Automático"], ["claro", "Claro"], ["escuro", "Escuro"]]) {
      const i = document.createElement("button"); i.type = "button"; i.dataset.tema = k; i.textContent = t; i.tabIndex = -1;
      i.setAttribute("role", "menuitemradio"); i.onclick = () => aplicar(k); gt.append(i);
    }
    const gc = document.createElement("div"); gc.className = "prefs-conta"; gc.setAttribute("role", "group"); gc.setAttribute("aria-label", "Conta");
    gc.innerHTML = '<span class="menu-titulo" aria-hidden="true">Conta</span>';
    lista.append(gt, gc); wrap.append(g, lista); barra.append(wrap);
    Menu.criar(g, lista);
  }
  function iniciar() {
    let salvo = null; try { salvo = localStorage.getItem("tema"); } catch (e) { /* ignorado */ }
    modo = salvo === "claro" || salvo === "escuro" ? salvo : "auto";
    if (modo === "claro") raiz.dataset.theme = "light"; else if (modo === "escuro") raiz.dataset.theme = "dark"; else delete raiz.dataset.theme;
    const barra = document.querySelector(".topbar-in");
    if (barra && !document.getElementById("prefs-btn")) montarMenu(barra);
    pintar();
    sistema.addEventListener("change", pintar);
  }
  return { aplicar, atual, iniciar };
})();
Tema.iniciar();

/* menu do rodapé (celular): nasce dos links que já existem no topo */
(function () {
  const ICO = {
    "index.html": '<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2"/>',
    "ambientes.html": '<path d="m8 3 4 8 5-5 5 15H2L8 3z"/>',
    "encontros.html": '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 8v.01M16 8v.01M12 12v.01M8 16v.01M16 16v.01"/>',
    "inimigos.html": '<circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><path d="M8 20v2h8v-2"/><path d="M16 20a2 2 0 0 0 1.56-3.25 8 8 0 1 0-11.12 0A2 2 0 0 0 8 20"/>',
    "mapas.html": '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>'
  };
  const links = [...document.querySelectorAll(".topnav a")]; if (!links.length) return;
  const nav = document.createElement("nav"); nav.className = "bnav"; nav.setAttribute("aria-label", "Páginas");
  for (const a of links) {
    const b = document.createElement("a"); b.href = a.getAttribute("href"); if (a.getAttribute("aria-current")) b.setAttribute("aria-current", "page");
    b.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[b.getAttribute("href")] || ""}</svg><span>${a.textContent}</span>`;
    nav.append(b);
  }
  document.body.append(nav); document.documentElement.classList.add("bnav-on");
  const topo = document.querySelector(".topbar"); if (topo) { const f = () => topo.classList.toggle("rolou", scrollY > 6); addEventListener("scroll", f, { passive: true }); f(); }
})();

/* mensagens que o app escreve nestes elementos viram avisos */
setTimeout(() => { for (const id of ["status", "msg"]) Toast.observar(document.getElementById(id), id); }, 250);
