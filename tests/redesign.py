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

CHECAGENS = [checar_tokens, checar_cores_antigas, checar_sem_estouro, checar_erros, checar_fonte]

def testar_tema(p):
    """Task 3: botão de tema existe, alterna, persiste e tolera localStorage ruim."""
    falhas = []
    for pagina in PAGINAS:
        if pagina == "login": continue
        b, pg = abrir(p, pagina, "light", 1280)
        if pg.locator("#tema-btn").count() != 1:
            falhas.append(f"{pagina}: #tema-btn ausente"); b.close(); continue
        pg.click("#tema-btn"); pg.wait_for_timeout(150)
        if pg.evaluate("document.documentElement.dataset.theme") != "dark": falhas.append(f"{pagina}: clique não aplicou tema escuro")
        pg.reload(); pg.wait_for_timeout(500)
        if pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--paper').trim()") != "#0e0f0c": falhas.append(f"{pagina}: tema escuro não persistiu")
        # valor inválido salvo: cai no tema do sistema, sem erro
        pg.evaluate("localStorage.setItem('tema','lixo')"); pg.reload(); pg.wait_for_timeout(500)
        if pg.evaluate("document.documentElement.dataset.theme") not in (None, ""): falhas.append(f"{pagina}: valor inválido aplicou tema")
        # gravação bloqueada: alterna na sessão sem exceção
        pg.evaluate("(()=>{const o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='tema')throw new Error('bloqueado');return o.call(this,k,v)}})()")
        pg.click("#tema-btn"); pg.wait_for_timeout(150)
        if pg.evaluate("document.documentElement.dataset.theme") != "dark": falhas.append(f"{pagina}: sem localStorage não alternou")
        falhas += [f"{pagina}: {m}" for m in checar_erros(pg)]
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
    print("OK" if not falhas else f"{falhas} falha(s)")
    sys.exit(1 if falhas else 0)

if __name__ == "__main__":
    main()
