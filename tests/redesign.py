"""Teste de fumaça do visual da Forja. Uso: python3 tests/redesign.py [--pagina index]"""
import colorsys, functools, http.server, os, re, sys, threading
from playwright.sync_api import sync_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PAGINAS = ["index", "ambientes", "encontros", "inimigos", "mapas", "login"]
DOURADOS = {(133, 89, 10), (226, 181, 82)}
RUIDO = re.compile(r"ERR_TUNNEL|ERR_NAME|ERR_INTERNET|fonts\.g|Failed to load resource")

JS_CORES = """() => {
  const out = new Set();
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const s = getComputedStyle(el);
    if (s.visibility === 'hidden' || s.display === 'none') continue;
    out.add(s.color);
    out.add(s.backgroundColor);
    if (parseFloat(s.borderTopWidth) > 0) out.add(s.borderTopColor);
  }
  return [...out];
}"""

def rgba(s):
    m = re.match(r"rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)", s)
    if not m: return None
    r, g, b = (int(float(m.group(i))) for i in (1, 2, 3))
    a = float(m.group(4)) if m.group(4) is not None else 1.0
    return r, g, b, a

def cor_antiga(s):
    c = rgba(s)
    if not c or c[3] < 0.2: return False
    r, g, b, _ = c
    if (r, g, b) in DOURADOS: return True
    h, l, sat = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
    return 255 <= h * 360 <= 295 and sat > 0.25 and 0.1 < l < 0.9

class _Mudo(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

def servir():
    """Serve a raiz por http: localStorage em file:// é instável entre recargas."""
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(_Mudo, directory=RAIZ))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{srv.server_address[1]}"

BASE = servir()

def abrir(p, pagina, tema, largura):
    b = p.chromium.launch()
    ctx = b.new_context(viewport={"width": largura, "height": 900}, color_scheme=tema)
    ctx.add_init_script("localStorage.setItem('portao','1')")
    pg = ctx.new_page(); pg.erros = []
    pg.on("pageerror", lambda e: pg.erros.append(str(e)))
    pg.on("console", lambda m: m.type == "error" and not RUIDO.search(m.text) and pg.erros.append(m.text))
    pg.goto(f"{BASE}/{pagina}.html"); pg.wait_for_timeout(700)
    return b, pg

def checar_tokens(pg):
    v = pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()")
    return [] if v else ["token --paper ausente"]

def checar_cores_antigas(pg):
    ruins = [c for c in pg.evaluate(JS_CORES) if cor_antiga(c)]
    return [f"cor violeta/dourada antiga em uso: {ruins[:3]}"] if ruins else []

def checar_sem_estouro(pg):
    sw, iw = pg.evaluate("[document.documentElement.scrollWidth, innerWidth]")
    return [f"estouro horizontal {sw}>{iw}"] if sw > iw else []

def checar_erros(pg):
    return [f"erro de console/página: {e[:120]}" for e in pg.erros]

def checar_fonte(pg):
    f = pg.evaluate("(document.querySelector('h1')||{}) && getComputedStyle(document.querySelector('h1')).fontFamily")
    return [] if "IM Fell" in (f or "") else [f"h1 sem IM Fell: {f}"]

JS_CONTROLES = """() => {
  const ex = '.lapis,.x,.t-x,.cond,.mchip button,#why button,.sugg button,.lib button,.saved-row button,.align button,.cond-outras button';
  const sel = 'button,input:not([type=checkbox]):not([type=radio]):not([type=hidden]):not([type=file]),select,textarea';
  const erros = [];
  document.body.focus();
  for (const el of document.querySelectorAll(sel)) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height || el.closest('[hidden],dialog:not([open]),details:not([open])')) continue;
    const nome = (el.id || el.className || el.tagName).toString().slice(0, 30);
    const s = getComputedStyle(el);
    if (parseFloat(s.borderTopLeftRadius) > 0) erros.push('canto arredondado: ' + nome);
    if (!el.matches(ex) && r.height < 40 && !el.closest('.seg,.pills,.align')) erros.push('altura ' + Math.round(r.height) + ' < 40: ' + nome);
    el.focus({focusVisible: true}); const f = getComputedStyle(el);
    const w = f.outlineStyle !== 'none' ? parseFloat(f.outlineWidth) : 0, sombra = f.boxShadow !== 'none';
    if (w < 2 && !sombra) erros.push('sem foco visível: ' + nome);
  }
  return erros;
}"""

def checar_controles(pg):
    return [f"controle: {e}" for e in pg.evaluate(JS_CONTROLES)[:6]]

JS_ESTILO = """() => {
  const erros = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.matches('input[type=checkbox],input[type=radio],svg,svg *,.t-ic,.t-bar')) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(el), nome = el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : '');
    if (parseFloat(s.borderTopLeftRadius) > 0 || s.borderTopLeftRadius.includes('%')) erros.push('canto arredondado ' + nome);
    if (s.textTransform === 'uppercase') erros.push('caixa-alta ' + nome);
    if (s.boxShadow.includes('rgba(0, 0, 0, 0.1') || /blur|backdrop/.test(s.backdropFilter || '') ) erros.push('sombra/vidro ' + nome);
  }
  return [...new Set(erros)];
}"""

def checar_estilo(pg):
    return [f"estilo: {e}" for e in pg.evaluate(JS_ESTILO)[:6]]

CHECAGENS = [checar_estilo, checar_controles, checar_tokens, checar_cores_antigas, checar_sem_estouro, checar_erros, checar_fonte]

def testar_tema(p):
    """Menus 2: menu Preferências (tema automático/claro/escuro + conta), rótulo que muda, persistência e tolerância a localStorage ruim."""
    falhas = []
    for pagina in PAGINAS:
        if pagina == "login": continue
        b, pg = abrir(p, pagina, "light", 1280)
        if pg.locator("#tema-btn").count() != 0: falhas.append(f"{pagina}: #tema-btn antigo ainda existe")
        if pg.locator("#prefs-btn").count() != 1:
            falhas.append(f"{pagina}: #prefs-btn ausente"); b.close(); continue
        if pg.evaluate("typeof Menu") != "object": falhas.append(f"{pagina}: Menu não existe antes dos scripts da página")
        texto = lambda: pg.locator("#prefs-btn").inner_text().strip()
        escolher = lambda k: (pg.click("#prefs-btn"), pg.wait_for_timeout(120), pg.click(f"[data-tema={k}]"), pg.wait_for_timeout(150))
        tema = lambda: pg.evaluate("document.documentElement.dataset.theme || null")
        if not texto().startswith("Tema automático"): falhas.append(f"{pagina}: primeiro acesso deveria dizer 'Tema automático' (diz '{texto()}')")
        escolher("escuro")
        if tema() != "dark" or texto() != "Tema escuro": falhas.append(f"{pagina}: escolher Escuro -> tema={tema()} texto='{texto()}'")
        pg.click("#prefs-btn"); pg.wait_for_timeout(120)
        if pg.get_attribute("[data-tema=escuro]", "aria-checked") != "true" or pg.get_attribute("[data-tema=claro]", "aria-checked") != "false": falhas.append(f"{pagina}: aria-checked não marca Escuro")
        if not pg.locator(".prefs-conta .conta-btn").is_visible() or pg.locator(".prefs-conta .conta-btn").inner_text().strip() != "Entrar": falhas.append(f"{pagina}: botão de conta não está no menu")
        pg.keyboard.press("Escape")
        pg.reload(); pg.wait_for_timeout(500)
        if pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()") != "#0e0f0c" or texto() != "Tema escuro": falhas.append(f"{pagina}: tema escuro não persistiu")
        escolher("claro")
        if tema() != "light" or texto() != "Tema claro": falhas.append(f"{pagina}: escolher Claro -> tema={tema()} texto='{texto()}'")
        escolher("auto")
        if tema() is not None or pg.evaluate("localStorage.getItem('tema')") is not None or texto() != "Tema automático": falhas.append(f"{pagina}: Automático não limpou (tema={tema()}, texto='{texto()}')")
        # automático acompanha o sistema ao vivo (ícone)
        icone = lambda: pg.evaluate("document.querySelector('#prefs-btn svg').innerHTML")
        antes = icone(); pg.emulate_media(color_scheme="dark"); pg.wait_for_timeout(200)
        if icone() == antes: falhas.append(f"{pagina}: ícone não acompanhou o sistema em automático")
        # valor inválido salvo: cai em automático, sem erro
        pg.evaluate("localStorage.setItem('tema','lixo')"); pg.reload(); pg.wait_for_timeout(500)
        if tema() is not None or texto() != "Tema automático": falhas.append(f"{pagina}: valor inválido deveria cair em automático")
        # gravação bloqueada: alterna na sessão sem exceção
        pg.evaluate("(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='tema')throw new Error('bloqueado');return o.call(this,k,v)}})()")
        escolher("escuro")
        if tema() != "dark": falhas.append(f"{pagina}: sem localStorage não alternou")
        falhas += [f"{pagina}: {m}" for m in checar_erros(pg)]
        b.close()
    return falhas

def testar_adversarios(p):
    """Task 5: hachura de ameaça na carta e na ficha; nome longo não estoura a 390 px."""
    falhas = []
    b, pg = abrir(p, "index", "light", 1280)
    nivel = lambda: pg.evaluate("(document.querySelector('#card .hachura')||{dataset:{}}).dataset.nivel||null")
    for t in ("1", "4"):
        pg.select_option("#tier", t); pg.wait_for_timeout(200)
        if nivel() != t: falhas.append(f"carta: hachura do tier {t} ausente (veio {nivel()})")
    passo, cor, sangue = pg.evaluate("""() => { const h = document.querySelector('#card .hachura'); if (!h) return [null, null, null];
      const s = getComputedStyle(h), r = getComputedStyle(document.documentElement);
      return [s.getPropertyValue('--p').trim(), s.getPropertyValue('--hc').trim(), r.getPropertyValue('--blood').trim()]; }""")
    if passo != "3px" or cor != sangue: falhas.append(f"carta tier 4: passo {passo}, cor {cor}, esperado 3px e {sangue}")
    pg.select_option("#tier", "1"); pg.wait_for_timeout(200)
    passo1, cor1 = pg.evaluate("(()=>{const s=getComputedStyle(document.querySelector('#card .hachura')||document.body);return [s.getPropertyValue('--p').trim(),s.getPropertyValue('--hc').trim()]})()")
    if passo1 != "10px" or cor1 == sangue: falhas.append(f"carta tier 1: passo {passo1}, cor {cor1}, esperado 10px e tinta")
    pg.evaluate("Ficha.abrir({dh:1,n:'Lobo das Cinzas',r:'bruiser',tier:4})"); pg.wait_for_timeout(300)
    if pg.locator("dialog.ficha .hachura[data-nivel='4']").count() != 1: falhas.append("ficha em janela sem hachura tier 4")
    falhas += checar_erros(pg); b.close()
    b, pg = abrir(p, "index", "light", 390)
    pg.evaluate("""() => { const h = document.querySelector('#card h3'); h.textContent = 'Gigantesco Devorador de Mundos Esquecidos e Supercalifragilisticoexpialidosamente Antigo'; h.dispatchEvent(new Event('input')); }""")
    pg.wait_for_timeout(200)
    falhas += [f"390px: {m}" for m in checar_sem_estouro(pg)]
    b.close()
    return falhas

ENV = {"v": 2, "nome": "Biblioteca Submersa", "descricao": "Livros sussurram sob a maré.", "cena": "Exploração", "terreno": "subterraneo", "tier": 1, "int": "Padrão",
       "esperado": 1, "impulsos": ["a", "b"], "adversarios": ["Harpy"],
       "habilidades": [{"nome": "Maré Alta", "tipo": "Ação", "medo": 0, "texto": "Quem falhar sofre {DANO} e fica Vulnerável.", "perguntas": "q"}]}

def testar_ambientes(p):
    """Task 6: ambiente salvo aberto — estilo, lápis 'Retocar', janela de condição, sem erros."""
    import json
    falhas = []
    for tema in ("light", "dark"):
        for largura in (1280, 390):
            b = p.chromium.launch(); ctx = b.new_context(viewport={"width": largura, "height": 900}, color_scheme=tema)
            ctx.add_init_script("localStorage.setItem('portao','1')")
            ctx.add_init_script("localStorage.setItem('ambientes', %s)" % json.dumps(json.dumps([{"at": 1, "env": ENV}])))
            pg = ctx.new_page(); pg.erros = []; pg.on("pageerror", lambda e, pg=pg: pg.erros.append(str(e)))
            pg.goto(f"{BASE}/ambientes.html"); pg.wait_for_timeout(600)
            pg.locator(".saved-row button").first.click(); pg.wait_for_timeout(400)
            rot = f"ambientes salvo {tema} {largura}px"
            falhas += [f"{rot}: {m}" for m in checar_estilo(pg) + checar_sem_estouro(pg)]
            n = pg.locator("button.lapis").count()
            if n == 0 or pg.locator("button.lapis[aria-label^='Retocar']").count() != n: falhas.append(f"{rot}: lápis sem 'Retocar' ({n} lápis)")
            if pg.locator("button.cond").count():
                pg.locator("button.cond").first.scroll_into_view_if_needed(); pg.locator("button.cond").first.click(); pg.wait_for_timeout(400)
                if pg.locator("dialog.cond-modal[open]").count() != 1: falhas.append(f"{rot}: janela de condição não abriu")
                falhas += [f"{rot}: janela: {m}" for m in checar_estilo(pg)]
            falhas += [f"{rot}: erro {e[:100]}" for e in pg.erros]
            b.close()
    return falhas

FALSO = {"adversarios": [
  {"nome": "Guardião da Maré", "funcao": "bruiser", "descricao": "Um colosso de coral.", "arma": "Punho de Coral", "alcance": "Corpo a Corpo", "dano": "fisico",
   "experiencias": ["Força Bruta"], "habilidades": [{"nome": "Maré Alta", "tipo": "Ação", "temor": 1, "texto": "Alvos Próximos sofrem {DANO}."}]},
  {"nome": "Sussurro de Tinta", "funcao": "minion", "descricao": "Nuvem de tinta.", "arma": "Toque", "alcance": "Próximo", "dano": "magico",
   "experiencias": [], "habilidades": [{"nome": "Mancha", "tipo": "Reação", "temor": 0, "texto": "Cega quem toca."}]}]}

def testar_inimigos(p):
    """Task 7: Gemini simulado gera cartas com hachura; estilo e largura ok em claro/escuro, 1280 e 390."""
    import json
    falhas = []
    for tema in ("light", "dark"):
        for largura in (1280, 390):
            b = p.chromium.launch(); ctx = b.new_context(viewport={"width": largura, "height": 900}, color_scheme=tema)
            ctx.add_init_script("localStorage.setItem('portao','1')")
            ctx.route("**/generativelanguage.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="application/json",
                body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(FALSO)}]}}]})))
            pg = ctx.new_page(); pg.erros = []; pg.on("pageerror", lambda e, pg=pg: pg.erros.append(str(e)))
            pg.goto(f"{BASE}/inimigos.html"); pg.wait_for_timeout(500)
            pg.fill("#desc", "Guardiões de uma biblioteca submersa"); pg.click("#ia summary"); pg.fill("#gkey", "falsa"); pg.click("#go"); pg.wait_for_timeout(1200)
            rot = f"inimigos {tema} {largura}px"
            if pg.locator(".envcard").count() != 2: falhas.append(f"{rot}: esperava 2 cartas, veio {pg.locator('.envcard').count()}")
            if pg.locator(".envcard .hachura[data-nivel]").count() != 2: falhas.append(f"{rot}: cartas sem hachura")
            falhas += [f"{rot}: {m}" for m in checar_estilo(pg) + checar_sem_estouro(pg) + checar_controles(pg)]
            falhas += [f"{rot}: erro {e[:100]}" for e in pg.erros]
            b.close()
    return falhas

def testar_mapas(p):
    """Task 8: o desenho do mapa é papel/tinta fixos (igual nos dois temas), reabre idêntico e não estoura."""
    import json
    falhas = []; desenhos = {}
    for tema in ("light", "dark"):
        for largura in (1280, 390):
            b = p.chromium.launch(); ctx = b.new_context(viewport={"width": largura, "height": 900}, color_scheme=tema, accept_downloads=True)
            ctx.add_init_script("localStorage.setItem('portao','1')")
            ctx.add_init_script("localStorage.setItem('ambientes', %s)" % json.dumps(json.dumps([{"at": 1, "env": ENV}])))
            pg = ctx.new_page(); pg.erros = []; pg.on("pageerror", lambda e, pg=pg: pg.erros.append(str(e)))
            pg.goto(f"{BASE}/mapas.html"); pg.wait_for_timeout(600)
            pg.select_option("#envSel", "0"); pg.fill("#seed", "forja-42"); pg.click("#gerar"); pg.wait_for_timeout(500)
            rot = f"mapas {tema} {largura}px"
            desenhos[(tema, largura)] = pg.evaluate("document.getElementById('cv').toDataURL()")
            pixel = pg.evaluate("Array.from(document.getElementById('cv').getContext('2d').getImageData(1,1,1,1).data).slice(0,3)")
            if pixel != [220, 220, 210]: falhas.append(f"{rot}: fundo do canvas {pixel}, esperado papel [220,220,210]")
            pg.click("#salvar"); pg.wait_for_timeout(500); pg.reload(); pg.wait_for_timeout(700)
            pg.locator("#salvos .saved-row button").first.click(); pg.wait_for_timeout(500)
            if pg.evaluate("document.getElementById('cv').toDataURL()") != desenhos[(tema, largura)]: falhas.append(f"{rot}: mapa reaberto difere do salvo")
            falhas += [f"{rot}: {m}" for m in checar_estilo(pg) + checar_sem_estouro(pg) + checar_controles(pg)]
            falhas += [f"{rot}: erro {e[:100]}" for e in pg.erros]
            b.close()
    if desenhos[("light", 1280)] != desenhos[("dark", 1280)]: falhas.append("mapas: desenho difere entre tema claro e escuro")
    return falhas

def testar_gravar(p):
    """Task 9: entrada 'gravada' e avisos; movimento reduzido mostra tudo sem animar."""
    falhas = []
    b = p.chromium.launch()
    for reduzido in (False, True):
        ctx = b.new_context(viewport={"width": 1280, "height": 900}, color_scheme="light", reduced_motion="reduce" if reduzido else "no-preference")
        ctx.add_init_script("localStorage.setItem('portao','1')")
        pg = ctx.new_page(); pg.erros = []; pg.on("pageerror", lambda e, pg=pg: pg.erros.append(str(e)))
        pg.goto(f"{BASE}/index.html"); pg.wait_for_timeout(600)
        rot = "movimento reduzido" if reduzido else "movimento normal"
        pg.evaluate("Gravar.entrar(document.getElementById('card'))")
        tem = pg.evaluate("document.getElementById('card').classList.contains('gravando')")
        if reduzido:
            vis = pg.evaluate("(()=>{const s=getComputedStyle(document.getElementById('card'));return [s.opacity,s.clipPath]})()")
            if tem or vis != ["1", "none"]: falhas.append(f"{rot}: carta deveria aparecer inteira sem animar (classe {tem}, estilo {vis})")
        else:
            if not tem: falhas.append(f"{rot}: classe gravando não aplicada")
            pg.wait_for_timeout(1300)
            if pg.evaluate("document.getElementById('card').classList.contains('gravando')"): falhas.append(f"{rot}: classe gravando não saiu")
        pg.evaluate("Toast.erro('Não foi possível salvar. Tente de novo.','t'); Toast.sucesso('Salvo.','u')"); pg.wait_for_timeout(500)
        cores = pg.evaluate("(()=>{const r=getComputedStyle(document.documentElement).getPropertyValue('--blood').trim(),m=getComputedStyle(document.documentElement).getPropertyValue('--moss').trim();return [getComputedStyle(document.querySelector('.t-erro')).getPropertyValue('--c').trim()==r,getComputedStyle(document.querySelector('.t-sucesso')).getPropertyValue('--c').trim()==m]})()")
        if cores != [True, True]: falhas.append(f"{rot}: cores dos avisos (erro=sangue, sucesso=verdete) {cores}")
        if pg.evaluate("[...document.querySelectorAll('.toasts[aria-hidden=true] button')].some(b => b.tabIndex >= 0)"):
            falhas.append(f"{rot}: botão focável dentro de .toasts aria-hidden (axe aria-hidden-focus)")
        falhas += [f"{rot}: erro {e[:100]}" for e in pg.erros]
        ctx.close()
    b.close()
    return falhas

def testar_png(p):
    """Task 10: a ficha em PNG usa papel e tinta (e não o violeta antigo)."""
    import io
    from PIL import Image
    falhas = []
    b, pg = abrir(p, "index", "dark", 1280)
    pg.click(".menu:not(.menu-prefs) .menu-gatilho"); pg.wait_for_timeout(150)
    with pg.expect_download() as d: pg.click("#png")
    caminho = d.value.path(); img = Image.open(caminho).convert("RGB")
    if img.getpixel((2, 2)) != (220, 220, 210): falhas.append(f"png: canto {img.getpixel((2, 2))}, esperado papel (220,220,210)")
    cores = {c for _, c in (img.getcolors(maxcolors=1 << 20) or [])}
    violeta = [c for c in cores if cor_antiga("rgb(%d, %d, %d)" % c)]
    if violeta: falhas.append(f"png: tem violeta/dourado antigo {violeta[:3]}")
    falhas += checar_erros(pg); b.close()
    return falhas

def testar_nome_longo(p):
    """Review Focus: nomes enormes e textos sem espaço não estouram a moldura a 390 px."""
    import json
    nome = "Supercalifragilisticoespialidosamente" * 2
    env = dict(ENV, nome=nome, descricao="x" * 120, tier=3, impulsos=["a" * 60],
               habilidades=[{"nome": nome, "tipo": "Ação", "medo": 1, "texto": "y" * 150 + " {DANO}", "perguntas": "q" * 100}])
    falhas = []
    for pagina in ("ambientes", "encontros", "mapas", "inimigos"):
        for tema in ("light", "dark"):
            b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 900}, color_scheme=tema)
            ctx.add_init_script("localStorage.setItem('portao','1')")
            ctx.add_init_script("localStorage.setItem('ambientes', %s)" % json.dumps(json.dumps([{"at": 1, "env": env}])))
            pg = ctx.new_page(); pg.goto(f"{BASE}/{pagina}.html"); pg.wait_for_timeout(600)
            if pagina == "ambientes": pg.locator(".saved-row button").first.click(); pg.wait_for_timeout(800)
            if pagina in ("mapas", "inimigos"): pg.select_option("#envSel", "0"); pg.wait_for_timeout(300)
            falhas += [f"nome longo {pagina} {tema}: {m}" for m in checar_sem_estouro(pg)]
            b.close()
    return falhas

def testar_menu(p):
    """Menus 1: Menu.mais — ARIA, teclado, fechamento e tamanho no celular."""
    falhas = []
    for largura in (1280, 390):
        b, pg = abrir(p, "index", "light", largura); rot = f"menu {largura}px"
        try:
            pg.evaluate("""() => {
              window.__n = 0;
              for (const k of ['A', 'B']) {
                const c = document.createElement('div'); c.id = 'fx' + k; c.className = 'actions';
                const bs = ['a', 'b', 'c'].map(t => { const x = document.createElement('button'); x.type = 'button'; x.id = k + t; x.textContent = 'Item ' + k + t; x.onclick = () => { window.__n++; }; return x; });
                const pr = document.createElement('button'); pr.type = 'button'; pr.textContent = 'Principal ' + k;
                c.append(pr, ...bs); document.querySelector('main').prepend(c); Menu.mais(c, bs);
              }
            }""")
        except Exception as e:
            falhas.append(f"{rot}: Menu.mais indisponível ({str(e).splitlines()[0][:80]})"); b.close(); continue
        ativo = lambda: pg.evaluate("document.activeElement.id || document.activeElement.className")
        aberto = lambda k: pg.locator(f"#fx{k} .menu-gatilho").get_attribute("aria-expanded") == "true"
        if pg.locator("#fxA .menu-lista").is_visible() or pg.locator("#Aa").is_visible(): falhas.append(f"{rot}: lista visível com o menu fechado")
        if pg.locator("#fxA .menu-gatilho").inner_text().strip() != "Mais": falhas.append(f"{rot}: gatilho deveria dizer 'Mais'")
        if pg.locator("#fxA .menu-gatilho").get_attribute("aria-haspopup") != "menu": falhas.append(f"{rot}: gatilho sem aria-haspopup=menu")
        pg.click("#fxA .menu-gatilho"); pg.wait_for_timeout(200)
        if not aberto("A") or not pg.locator("#fxA .menu-lista").is_visible(): falhas.append(f"{rot}: clique no gatilho não abriu")
        if largura == 390:
            r = pg.evaluate("""() => { const l = document.querySelector('#fxA .menu-lista').getBoundingClientRect(), bn = document.querySelector('.bnav');
              const z = e => parseInt(getComputedStyle(e).zIndex) || 0;
              return { dentro: l.left >= 0 && l.right <= innerWidth && l.top >= 0 && l.bottom <= innerHeight,
                       acima: !bn || z(document.querySelector('#fxA .menu-lista')) > z(bn),
                       itens: [...document.querySelectorAll('#fxA .menu-lista [role=menuitem]')].map(i => Math.round(i.getBoundingClientRect().height)) }; }""")
            if not r["dentro"]: falhas.append(f"{rot}: menu aberto fora da tela")
            if not r["acima"]: falhas.append(f"{rot}: menu atrás da barra inferior")
            if min(r["itens"] or [0]) < 44: falhas.append(f"{rot}: item com menos de 44 px {r['itens']}")
        pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(50)
        if ativo() != "Aa": falhas.append(f"{rot}: ArrowDown não focou o primeiro item ({ativo()})")
        pg.keyboard.press("End"); 
        if ativo() != "Ac": falhas.append(f"{rot}: End não focou o último ({ativo()})")
        pg.keyboard.press("Home")
        if ativo() != "Aa": falhas.append(f"{rot}: Home não focou o primeiro ({ativo()})")
        pg.keyboard.press("Escape"); pg.wait_for_timeout(100)
        if aberto("A") or "menu-gatilho" not in str(ativo()): falhas.append(f"{rot}: Escape deveria fechar e devolver o foco ao gatilho ({ativo()})")
        pg.click("#fxA .menu-gatilho"); pg.wait_for_timeout(100); pg.click("h1", position={"x": 5, "y": 5}); pg.wait_for_timeout(100)
        if aberto("A"): falhas.append(f"{rot}: clique fora não fechou")
        pg.click("#fxA .menu-gatilho"); pg.wait_for_timeout(100); pg.click("#fxB .menu-gatilho", force=True); pg.wait_for_timeout(150)
        if aberto("A") or not aberto("B"): falhas.append(f"{rot}: abrir outro menu deveria fechar o primeiro")
        if largura == 1280:
            pg.click("#Bb"); pg.wait_for_timeout(100)
            if pg.evaluate("window.__n") != 1 or aberto("B"): falhas.append(f"{rot}: item deveria executar o handler e fechar (n={pg.evaluate('window.__n')})")
        b.close()
    return falhas

def testar_menus_estaticos(p):
    """Menus 3: Adversários e Encontros — Copiar/Baixar imagem dentro de 'Mais'; ação principal solta."""
    falhas = []
    for pagina, soltos, dentro in (("index", ["#add"], ["#copy", "#png"]), ("encontros", ["#roll", "#again"], ["#copy", "#png"])):
        b, pg = abrir(p, pagina, "light", 1280)
        if pg.locator(".menu:not(.menu-prefs)").count() != 1: falhas.append(f"{pagina}: deveria haver exatamente um menu 'Mais' ({pg.locator('.menu:not(.menu-prefs)').count()})")
        for sel in soltos:
            if not pg.locator(sel).is_visible() or pg.locator(f".menu-lista {sel}").count(): falhas.append(f"{pagina}: {sel} deveria ficar solto e visível")
        for sel in dentro:
            if pg.locator(f".menu-lista {sel}").count() != 1: falhas.append(f"{pagina}: {sel} não está dentro do menu"); continue
            if pg.locator(sel).is_visible(): falhas.append(f"{pagina}: {sel} visível com o menu fechado")
        if pagina == "index":
            pg.select_option("#tier", "2"); pg.wait_for_timeout(200)
        pg.click(".menu:not(.menu-prefs) .menu-gatilho"); pg.wait_for_timeout(150)
        try:
            with pg.expect_download(timeout=4000): pg.click(".menu-lista #png")
        except Exception: falhas.append(f"{pagina}: Baixar imagem pelo menu não baixou")
        if pg.locator(".menu:not(.menu-prefs) .menu-gatilho").get_attribute("aria-expanded") != "false": falhas.append(f"{pagina}: menu não fechou após escolher item")
        b.close()
    return falhas

def testar_menus_dinamicos(p):
    """Menus 4: fichas montadas por JS (Ambientes e Inimigos) — um 'Mais' por ficha, também depois de reconstruir."""
    import json
    falhas = []
    MAIS = ".menu:not(.menu-prefs)"
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1280, "height": 900}, color_scheme="light")
    ctx.add_init_script("localStorage.setItem('portao','1')")
    ctx.add_init_script("localStorage.setItem('ambientes', %s)" % json.dumps(json.dumps([{"at": 1, "env": ENV}])))
    pg = ctx.new_page(); pg.erros = []; pg.on("pageerror", lambda e: pg.erros.append(str(e)))
    pg.goto(f"{BASE}/ambientes.html"); pg.wait_for_timeout(600)
    pg.locator(".saved-row button").first.click(); pg.wait_for_timeout(400)
    for rodada in range(4):
        if rodada:
            pg.locator("input[name=tiersw]").nth(rodada).locator("xpath=..").click(); pg.wait_for_timeout(300)
        n = pg.locator(f".actions {MAIS}").count()
        if n != 1: falhas.append(f"ambientes rodada {rodada}: esperava 1 menu Mais na ficha, veio {n}")
    soltos = pg.evaluate("[...document.querySelector('.actions:has(.menu)').children].map(c => c.textContent.trim().split('\\n')[0].slice(0, 12))")
    if not soltos or not soltos[0].startswith("Salvar") or len(soltos) != 2: falhas.append(f"ambientes: filhos diretos de .actions deveriam ser Salvar + Mais ({soltos})")
    dentro = pg.evaluate("[...document.querySelectorAll('.actions .menu-lista button')].map(b => b.textContent.trim())")
    if dentro != ["Copiar texto", "Baixar imagem"]: falhas.append(f"ambientes: itens do Mais = {dentro}")
    pg.click(f".actions {MAIS} .menu-gatilho"); pg.wait_for_timeout(120)
    try:
        with pg.expect_download(timeout=4000): pg.click(".actions .menu-lista >> text=Baixar imagem")
    except Exception: falhas.append("ambientes: Baixar imagem pelo menu não baixou")
    falhas += [f"ambientes: erro {e[:100]}" for e in pg.erros]
    b.close()
    # inimigos com Gemini simulado
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 1280, "height": 900}, color_scheme="light")
    ctx.add_init_script("localStorage.setItem('portao','1')")
    ctx.route("**/generativelanguage.googleapis.com/**", lambda r: r.fulfill(status=200, content_type="application/json",
        body=json.dumps({"candidates": [{"content": {"parts": [{"text": json.dumps(FALSO)}]}}]})))
    pg = ctx.new_page(); pg.erros = []; pg.on("pageerror", lambda e: pg.erros.append(str(e)))
    pg.goto(f"{BASE}/inimigos.html"); pg.wait_for_timeout(500)
    pg.fill("#desc", "Guardiões de uma biblioteca submersa"); pg.click("#ia summary"); pg.fill("#gkey", "falsa"); pg.click("#go"); pg.wait_for_timeout(1200)
    if pg.locator(".envcard").count() != 2: falhas.append("inimigos: esperava 2 cartas")
    for i in range(pg.locator(".envcard").count()):
        c = pg.locator(".envcard").nth(i)
        if c.locator(f".actions {MAIS}").count() != 1: falhas.append(f"inimigos carta {i}: sem menu Mais"); continue
        if not c.locator(".actions > button", has_text="Salvar em Adversários").is_visible(): falhas.append(f"inimigos carta {i}: 'Salvar em Adversários' deveria ficar solto")
        d = c.evaluate("e => [...e.querySelectorAll('.menu-lista button')].map(b => b.textContent.trim())")
        if d != ["Baixar imagem", "Remover"]: falhas.append(f"inimigos carta {i}: itens do Mais = {d}")
    c0 = pg.locator(".envcard").first
    c0.locator(f".actions {MAIS} .menu-gatilho").click(); pg.wait_for_timeout(120)
    cor = c0.locator(".menu-lista button.x").evaluate("e => getComputedStyle(e).color"); sangue = pg.evaluate("(() => { const d = document.createElement('i'); d.style.color = getComputedStyle(document.documentElement).getPropertyValue('--blood'); document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; })()")
    if cor != sangue: falhas.append(f"inimigos: Remover deveria usar --blood ({cor} vs {sangue})")
    c0.locator(".menu-lista button.x").click(); pg.wait_for_timeout(300)
    if pg.locator(".envcard").count() != 1: falhas.append("inimigos: Remover pelo menu não tirou a carta")
    falhas += [f"inimigos: erro {e[:100]}" for e in pg.erros]
    b.close()
    return falhas

def testar_mapas_menus(p):
    """Menus 5: Mapas — 'Mais opções' recolhido e menu 'Mais' nas ações; o desenho com as opções padrão não muda."""
    import hashlib
    falhas = []
    REF = "a04f042ee0a91bad6bf6c8d69f313621d72de5e9a45fd80d14acac05b58a802d"   # forja-42, opções padrão, medido antes da mudança
    REF_ROUND = "cdf2a54cac444a366a6951d60c7fc546ab78e7a3e72d27814b1402f092e1c611"
    h = lambda pg: hashlib.sha256(pg.evaluate("document.getElementById('cv').toDataURL()").encode()).hexdigest()
    b, pg = abrir(p, "mapas", "light", 1280); pg.wait_for_timeout(400)
    ids = ["#disp", "#forma", "#corr", "#becos", "#secr", "#esc", "#col"]
    if pg.locator("details.mais-opcoes").count() != 1: falhas.append("mapas: falta details.mais-opcoes"); b.close(); return falhas
    if pg.get_attribute("details.mais-opcoes", "open") is not None: falhas.append("mapas: 'Mais opções' deveria começar fechado")
    if pg.locator("details.mais-opcoes > summary").inner_text().strip() != "Mais opções": falhas.append("mapas: rótulo do summary")
    fora = [i for i in ids if pg.locator(f"details.mais-opcoes {i}").count() != 1]
    if fora: falhas.append(f"mapas: fora do bloco recolhido {fora}")
    visiveis = [i for i in ids if pg.locator(i).is_visible()]
    if visiveis: falhas.append(f"mapas: campos visíveis com o bloco fechado {visiveis}")
    for i in ["#envSel", "#tipo", "#tam", "#seed", "#gerar"]:
        if not pg.locator(i).is_visible(): falhas.append(f"mapas: {i} deveria ficar à vista")
    pg.fill("#seed", "forja-42"); pg.click("#gerar"); pg.wait_for_timeout(600)
    if h(pg) != REF: falhas.append("mapas: desenho da semente forja-42 mudou com as opções padrão")
    pg.click("details.mais-opcoes > summary"); pg.wait_for_timeout(150)
    for i in ["#disp", "#forma", "#corr", "#becos", "#secr", "#esc", "#col"]:
        if not pg.locator(i).is_visible(): falhas.append(f"mapas: {i} não apareceu ao abrir 'Mais opções'")
    pg.select_option("#forma", "round"); pg.click("#gerar"); pg.wait_for_timeout(600)
    if h(pg) != REF_ROUND: falhas.append("mapas: forma 'redondo' mudou o desenho esperado")
    pg.select_option("#tipo", "caverna"); pg.wait_for_timeout(200)
    if any(pg.locator(i).is_visible() for i in ["#corr", "#becos", "#secr", "#esc", "#col"]): falhas.append("mapas: campos de masmorra deveriam sumir na caverna")
    pg.select_option("#tipo", "masmorra"); pg.wait_for_timeout(200)
    acoes = pg.locator(".actions:has(#salvar)")
    if not acoes.locator("#salvar").is_visible() or acoes.locator(".menu-lista #salvar").count(): falhas.append("mapas: Salvar mapa deveria ficar solto")
    if not pg.locator("#copiaLeg").is_visible(): falhas.append("mapas: Copiar legenda deveria ficar solta")
    for i in ["#png", "#copiar"]:
        if acoes.locator(f".menu-lista {i}").count() != 1: falhas.append(f"mapas: {i} fora do menu Mais")
    acoes.locator(".menu-gatilho").click(); pg.wait_for_timeout(150)
    try:
        with pg.expect_download(timeout=8000):
            pg.click(".actions .menu-lista #png"); pg.mouse.move(5, 5); pg.mouse.move(300, 300)   # no headless, toBlob só conclui quando algo acorda o navegador
    except Exception: falhas.append("mapas: Baixar imagem pelo menu não baixou")
    falhas += [f"mapas: erro {e[:100]}" for e in pg.erros]
    b.close()
    return falhas

def main():
    alvo = sys.argv[sys.argv.index("--pagina") + 1] if "--pagina" in sys.argv else None
    falhas = 0
    with sync_playwright() as p:
        for pagina in ([alvo] if alvo else PAGINAS):
            for tema in ("light", "dark"):
                for largura in (1280, 390):
                    b, pg = abrir(p, pagina, tema, largura)
                    for ch in CHECAGENS:
                        for msg in ch(pg):
                            falhas += 1; print(f"FALHA: {pagina} {tema} {largura}px {msg}")
                    b.close()
        for m in testar_tema(p):
            falhas += 1; print("FALHA: tema", m)
        for m in testar_menus_estaticos(p):
            falhas += 1; print("FALHA:", m)
        for m in testar_menus_dinamicos(p):
            falhas += 1; print("FALHA:", m)
        for m in testar_mapas_menus(p):
            falhas += 1; print("FALHA:", m)
        for m in testar_menu(p):
            falhas += 1; print("FALHA:", m)
        for m in testar_nome_longo(p):
            falhas += 1; print("FALHA:", m)
        for m in testar_png(p):
            falhas += 1; print("FALHA: png", m)
        for m in testar_gravar(p):
            falhas += 1; print("FALHA: gravar", m)
        for m in testar_mapas(p):
            falhas += 1; print("FALHA: mapas", m)
        for m in testar_inimigos(p):
            falhas += 1; print("FALHA: inimigos", m)
        for m in testar_ambientes(p):
            falhas += 1; print("FALHA: ambientes", m)
        for m in testar_adversarios(p):
            falhas += 1; print("FALHA: adversários", m)
    print("OK" if not falhas else f"{falhas} falha(s)")
    sys.exit(1 if falhas else 0)

if __name__ == "__main__":
    main()
