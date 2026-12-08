/* Ambientes salvos: no navegador quando não há login, no Supabase quando há. */
function nuvem() {
  const cfg = window.FORJA_DB || {}, url = (cfg.url || "").replace(/\/+$/, ""), on = !!(url && cfg.key);
  const ls = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  };
  let session = ls.get("sessao");
  const box = el("div"), msg = el("p", "hint");
  $("list").before(box);

  async function auth(type, body) {
    const r = await fetch(`${url}/auth/v1/token?grant_type=${type}`, { method: "POST", headers: { apikey: cfg.key, "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) { const e = new Error("auth"); e.status = r.status; throw e; }
    const j = await r.json();
    session = { access: j.access_token, refresh: j.refresh_token, email: j.user && j.user.email };
    ls.set("sessao", session);
  }
  async function api(path, opt = {}, retry = true) {
    const r = await fetch(`${url}/rest/v1/${path}`, { ...opt, headers: { apikey: cfg.key, Authorization: `Bearer ${session.access}`, "Content-Type": "application/json", ...opt.headers } });
    if (r.status === 401 && retry) {
      try { await auth("refresh_token", { refresh_token: session.refresh }); }
      catch (e) { if (e.status) { logout(); } throw e; }
      return api(path, opt, false);
    }
    if (!r.ok) throw new Error("banco " + r.status);
    return r;
  }
  const insert = rows => api("ambientes?on_conflict=user_id,at", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates" }, body: JSON.stringify(rows) });

  function showLocal() {
    saved = (ls.get("ambientes") || []).map(d => ({ ...d, ref: { delete: async () => { ls.set("ambientes", (ls.get("ambientes") || []).filter(x => x.at !== d.at)); showLocal(); } } }));
    renderList();
  }
  async function refresh() {
    const rows = await (await api("ambientes?select=id,at,env&order=at.desc")).json();
    saved = rows.map(d => ({ env: d.env, at: d.at, ref: { delete: async () => { await api("ambientes?id=eq." + d.id, { method: "DELETE" }); await refresh(); } } }));
    renderList();
  }
  async function sync() {
    const local = ls.get("ambientes") || [];
    if (local.length) { await insert(local.map(d => ({ at: d.at, env: d.env }))); ls.set("ambientes", []); }
    await refresh();
    msg.textContent = `Sincronizado na conta ${session.email}.`;
  }
  const fail = () => { msg.textContent = "Não consegui falar com o banco. Verifique a internet e se o projeto no Supabase está ativo."; };

  function logout() { session = null; localStorage.removeItem("sessao"); form(); showLocal(); }
  function form() {
    box.textContent = "";
    if (!on) { msg.textContent = "Banco não configurado: os ambientes ficam só neste aparelho. Veja o LEIA-ME."; box.append(msg); return; }
    if (session) {
      const out = el("button", null, "Sair"), up = el("button", null, "Atualizar");
      out.type = up.type = "button"; out.onclick = logout; up.onclick = () => sync().catch(fail);
      box.append(msg, up, " ", out);
      return;
    }
    const f = el("form"), mail = el("input"), pass = el("input"), go = el("button", null, "Entrar");
    f.style.cssText = "display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;padding:0;border:0;background:none";
    mail.type = "email"; mail.id = "mail"; mail.placeholder = "E-mail"; mail.autocomplete = "username";
    pass.type = "password"; pass.id = "pass"; pass.placeholder = "Senha"; pass.autocomplete = "current-password";
    for (const i of [mail, pass]) { i.required = true; i.setAttribute("aria-label", i.placeholder); i.style.cssText = "flex:1 1 150px;min-width:0;font:inherit;padding:8px;color:var(--ink);background:var(--bg);border:1px solid var(--line);border-radius:4px"; }
    f.append(mail, pass, go);
    msg.textContent = "Entre para ver os mesmos ambientes em todos os aparelhos.";
    f.onsubmit = async ev => {
      ev.preventDefault(); go.disabled = true;
      try { await auth("password", { email: mail.value, password: pass.value }); form(); await sync(); }
      catch (e) { go.disabled = false; if (e.status) msg.textContent = "E-mail ou senha não conferem."; else fail(); }
    };
    box.append(msg, f);
  }

  col = {
    add: async d => {
      if (on && session) { await insert([{ at: d.at, env: d.env }]); await refresh(); }
      else { ls.set("ambientes", [d, ...(ls.get("ambientes") || [])]); showLocal(); }
    }
  };
  form();
  if (on && session) sync().catch(fail); else showLocal();
  document.addEventListener("visibilitychange", () => { if (!document.hidden && on && session) refresh().catch(fail); });
}
