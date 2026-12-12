/* Conta única da Forja: janela de login e listas salvas.
   Sem login, tudo fica no navegador; com login, vai para o Supabase. */
const Conta = (() => {
  const cfg = window.FORJA_DB || {};
  const url = (cfg.url || "").trim().replace(/\/+$/, "").replace(/\/rest\/v1$/, "");
  const on = !!(url && cfg.key);
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  };
  let session = ls.get("sessao");
  const stores = [];
  const make = (tag, text) => { const e = document.createElement(tag); if (text) e.textContent = text; return e; };

  async function auth(type, body) {
    const r = await fetch(`${url}/auth/v1/token?grant_type=${type}`, { method: "POST", headers: { apikey: cfg.key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) { const e = new Error("auth"); e.status = r.status; throw e; }
    const j = await r.json();
    session = { access: j.access_token, refresh: j.refresh_token, email: j.user && j.user.email };
    ls.set("sessao", session);
  }
  /* o refresh_token só vale uma vez: as listas esperam todas a mesma renovação.
     Só a recusa (400 ou 401) encerra a sessão; rede, 429 e 5xx passam. */
  let renewing = null;
  function renew() {
    renewing ||= auth("refresh_token", { refresh_token: session.refresh })
      .catch(e => { if (e.status === 400 || e.status === 401) logout(); throw e; })
      .finally(() => { renewing = null; });
    return renewing;
  }
  async function api(path, opt = {}, retry = true) {
    const used = session.access;
    const r = await fetch(`${url}/rest/v1/${path}`, { ...opt, headers: { apikey: cfg.key, Authorization: `Bearer ${used}`, "Content-Type": "application/json", ...opt.headers } });
    if (r.status === 401 && retry) {
      /* outra aba, ou outra lista, pode já ter renovado a sessão */
      const other = ls.get("sessao");
      if (other && other.access !== used) session = other;
      else await renew();
      return api(path, opt, false);
    }
    if (!r.ok) { const e = new Error("banco"); e.status = r.status; throw e; }
    return r;
  }
  const explain = e => e && e.status === 404 ? "Falta uma tabela no banco. Rode o banco.sql novo no Supabase." : "Não consegui falar com o banco. Verifique a internet e se o projeto no Supabase está ativo.";

  /* lista salva: tabela, coluna JSON (também usada no navegador) e função que desenha */
  function store(table, field, render) {
    let error = "";
    const local = () => ls.get(table) || [];
    const logged = () => on && !!session;
    const insert = rows => api(`${table}?on_conflict=user_id,at`, { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(rows) });
    async function refresh() {
      if (!logged()) {
        render(local().map(d => ({ at: d.at, data: d[field], remove: async () => { ls.set(table, local().filter(x => x.at !== d.at)); await refresh(); } })), "Salvos só neste aparelho. Use “Entrar” para ver em todos.");
        return;
      }
      try {
        if (local().length) { await insert(local().map(d => ({ at: d.at, [field]: d[field] }))); ls.set(table, []); }
        const rows = await (await api(`${table}?select=id,at,${field}&order=at.desc`)).json();
        error = "";
        render(rows.map(d => ({ at: d.at, data: d[field], remove: async () => { await api(`${table}?id=eq.${d.id}`, { method: "DELETE" }); await refresh(); } })), `Sincronizado na conta ${session.email}.`);
      } catch (e) {
        error = explain(e);
        if (logged()) render(local().map(d => ({ at: d.at, data: d[field], remove: async () => {} })), error);
      }
    }
    async function add(data) {
      const row = { at: Date.now(), [field]: data };
      if (logged()) { await insert([row]); await refresh(); }
      else { ls.set(table, [row, ...local()]); await refresh(); }
      return row.at;
    }
    const s = { add, refresh };
    stores.push(s);
    refresh();
    return s;
  }

  /* janela de login */
  const css = make("style");
  const btn = make("button"), box = make("dialog");
  btn.type = "button"; btn.className = "conta-btn"; box.className = "conta";
  document.head.append(css);
  document.querySelector(".topbar-in").append(btn);
  document.body.append(box);

  const refreshAll = () => Promise.all(stores.map(s => s.refresh()));
  function logout() { session = null; localStorage.removeItem("sessao"); label(); refreshAll(); }
  function label() { btn.textContent = on && session ? "Minha conta" : "Entrar"; }
  function open() {
    box.textContent = "";
    box.append(make("h2", on && session ? "Minha conta" : "Entrar"));
    const msg = make("p"), close = make("button", on && session ? "Fechar" : "Continuar sem entrar");
    close.type = "button"; close.onclick = () => box.close(); msg.setAttribute("role", "status");
    if (!on) {
      msg.textContent = "O banco ainda não foi configurado. Preencha o arquivo config.js seguindo o LEIA-ME.";
      box.append(msg, close);
    } else if (session) {
      msg.textContent = `Conectado como ${session.email}. Ambientes e monstros salvos aparecem em todos os aparelhos com esta conta.`;
      const out = make("button", "Sair"); out.type = "button"; out.onclick = () => { logout(); box.close(); };
      box.append(msg, close, " ", out);
    } else {
      const f = make("form"), mail = make("input"), pass = make("input"), go = make("button", "Entrar");
      mail.type = "email"; mail.id = "mail"; mail.placeholder = "E-mail"; mail.autocomplete = "username";
      pass.type = "password"; pass.id = "pass"; pass.placeholder = "Senha"; pass.autocomplete = "current-password";
      for (const i of [mail, pass]) { i.required = true; i.setAttribute("aria-label", i.placeholder); }
      go.id = "entrar";
      msg.textContent = "Salve ambientes e monstros e veja em todos os seus aparelhos.";
      f.append(mail, pass, go, close);
      f.onsubmit = async ev => {
        ev.preventDefault(); go.disabled = true;
        try { await auth("password", { email: mail.value, password: pass.value }); try { localStorage.setItem("portao", "1"); } catch {} label(); box.close(); await refreshAll(); }
        catch (e) { go.disabled = false; msg.textContent = e.status ? "E-mail ou senha não conferem." : explain(e); }
      };
      box.append(msg, f);
    }
    const v = make("p", "Forja versão 7"); v.style.cssText = "margin:12px 0 0;font-size:11px;opacity:.6";
    box.append(v);
    box.showModal();
  }
  btn.onclick = open;
  label();
  /* o portão (portao.js + login.html) já cuida de pedir login ou "continuar sem conta"
     antes de chegar aqui; este botão só fica disponível para entrar ou sair depois. */
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { session = ls.get("sessao"); label(); refreshAll(); } });
  return { store };
})();
