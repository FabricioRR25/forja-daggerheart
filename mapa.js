/* Mapas aleatórios: masmorras e cavernas em traço de caneta, com hachura nas rochas.
   Tudo nasce de uma semente; sem semente digitada, cada clique sorteia um desenho novo. */
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const { AMB, plain } = Forja;
let MON = [];
Forja.load().then(l => { MON = l; }).catch(() => {});

/* ---------- sorteio com semente ---------- */
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const novaSemente = () => { const a = new Uint32Array(1); (self.crypto || window.crypto).getRandomValues(a); return a[0]; };
const hh = (a, b, s) => { let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(s, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/* ---------- fila de prioridade (para o A*) ---------- */
class Heap {
  constructor() { this.a = []; }
  push(p, v) { const a = this.a; a.push([p, v]); let i = a.length - 1; while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } } return top; }
  get size() { return this.a.length; }
}

const TAM = { p: { n: 44, salas: [6, 8] }, m: { n: 56, salas: [10, 13] }, g: { n: 72, salas: [16, 21] } };
const PAD = 5;
const dentro = (o, x, y) => {
  const { W, H } = o; if (x < PAD || y < PAD || x >= W - PAD || y >= H - PAD) return false;
  if (o.forma === "round") { const rx = (W - 2 * PAD) / 2, ry = (H - 2 * PAD) / 2, dx = (x + .5 - W / 2) / rx, dy = (y + .5 - H / 2) / ry; return dx * dx + dy * dy <= 1; }
  if (o.forma === "cross") return (x >= W / 3 && x < 2 * W / 3) || (y >= H / 3 && y < 2 * H / 3);
  return true;
};
const D4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];

/* ---------- masmorra: salas, corredores, portas ---------- */
function masmorra(o, rand) {
  const { W, H } = o, idx = (x, y) => y * W + x, ri = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const g = new Uint8Array(W * H), own = new Int16Array(W * H).fill(-1);
  const [smin, smax] = TAM[o.tam].salas, alvo = Math.round(ri(smin, smax) * (o.disp === "densa" ? 1.25 : o.disp === "esparsa" ? .75 : 1));
  const [mn, mx] = o.disp === "esparsa" ? [4, 8] : o.disp === "densa" ? [3, 6] : [3, 7];
  const rooms = [];
  for (let t = 0; t < 1500 && rooms.length < alvo; t++) {
    const big = rand() < .12; let w = big ? ri(8, 12) : ri(mn, mx), h = big ? ri(7, 10) : ri(mn, mx);
    if (rand() < .5) [w, h] = [h, w];
    if (W - 2 * PAD - w < 0 || H - 2 * PAD - h < 0) continue;
    const x = ri(PAD, W - PAD - w), y = ri(PAD, H - PAD - h);
    if (![[x, y], [x + w - 1, y], [x, y + h - 1], [x + w - 1, y + h - 1]].every(([a, b]) => dentro(o, a, b))) continue;
    if (rooms.some(r => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, pilares: [] });
  }
  if (rooms.length < 3) return null;
  rooms.forEach((r, i) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { g[idx(x, y)] = 1; own[idx(x, y)] = i; } });
  const cen = r => [r.x + (r.w - 1) / 2, r.y + (r.h - 1) / 2];

  /* entrada: a sala mais ao sul abre um corredor até a borda de baixo */
  let ent = 0; rooms.forEach((r, i) => { if (r.y + r.h > rooms[ent].y + rooms[ent].h) ent = i; });
  const er = rooms[ent], ex = ri(er.x, er.x + er.w - 1), doors = [];
  for (let y = er.y + er.h; y < H; y++) g[idx(ex, y)] = 2;
  doors.push({ cx: ex, cy: er.y + er.h, rx: ex, ry: er.y + er.h - 1, secret: false, a: ent });
  const entrada = { x: ex, y: H - 1 };

  /* quais salas se ligam: árvore geradora mínima + alguns laços */
  const conex = [], dist = (a, b) => { const p = cen(rooms[a]), q = cen(rooms[b]); return Math.hypot(p[0] - q[0], p[1] - q[1]); };
  const inTree = new Set([ent]);
  while (inTree.size < rooms.length) {
    let best = null;
    for (const a of inTree) for (let b = 0; b < rooms.length; b++) if (!inTree.has(b)) { const d = dist(a, b) * (.85 + rand() * .3); if (!best || d < best[0]) best = [d, a, b]; }
    conex.push([best[1], best[2]]); inTree.add(best[2]);
  }
  const lacos = o.disp === "densa" ? .35 : .22;
  for (let a = 0; a < rooms.length; a++) if (rand() < lacos) {
    const b = rooms.map((_, i) => i).filter(i => i !== a && !conex.some(c => (c[0] === i && c[1] === a) || (c[0] === a && c[1] === i))).sort((p, q) => dist(a, p) - dist(a, q))[ri(0, 1)];
    if (b != null && dist(a, b) < 26) conex.push([a, b]);
  }

  function saida(r, tx, ty) {
    const [cx, cy] = cen(r), dx = tx - cx, dy = ty - cy;
    if (Math.abs(dx) * r.h > Math.abs(dy) * r.w) { const s = dx > 0, rx = s ? r.x + r.w - 1 : r.x, ry = ri(r.y, r.y + r.h - 1); return { rx, ry, cx: rx + (s ? 1 : -1), cy: ry }; }
    const s = dy > 0, ry = s ? r.y + r.h - 1 : r.y, rx = ri(r.x, r.x + r.w - 1); return { rx, ry, cx: rx, cy: ry + (s ? 1 : -1) };
  }
  const tocaSala = (x, y) => D4.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < W && ny < H && g[idx(nx, ny)] === 1; });
  const tocaCorr = (x, y) => D4.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < W && ny < H && g[idx(nx, ny)] === 2; });
  function caminho(s, e) {
    const key = (x, y, d) => (y * W + x) * 4 + d, best = new Float64Array(W * H * 4).fill(1e9), from = new Int32Array(W * H * 4).fill(-1), h = new Heap();
    for (let d = 0; d < 4; d++) { best[key(s.cx, s.cy, d)] = 0; h.push(0, [s.cx, s.cy, d]); }
    const turn = o.corr === "reto" ? 3 : .15, noise = o.corr === "reto" ? .15 : 1.4;
    while (h.size) {
      const [c, [x, y, d]] = h.pop(); if (c > best[key(x, y, d)]) continue;
      if (x === e.cx && y === e.cy) { const out = []; let k = key(x, y, d); while (k >= 0) { const c2 = (k / 4) | 0; out.push([c2 % W, (c2 / W) | 0]); k = from[k]; } return out; }
      for (let nd = 0; nd < 4; nd++) {
        if ((nd + 2) % 4 === d) continue;
        const nx = x + D4[nd][0], ny = y + D4[nd][1];
        if (nx < 2 || ny < 2 || nx >= W - 2 || ny >= H - 2 || !dentro(o, nx, ny)) continue;
        const fim = nx === e.cx && ny === e.cy;
        if (g[idx(nx, ny)] === 1) continue;
        if (!fim && tocaSala(nx, ny)) continue;
        let w = 1 + (nd !== d ? turn : 0) + hh(nx, ny, o.seedN) * noise;
        if (g[idx(nx, ny)] === 2) w = .35; else if (tocaCorr(nx, ny)) w += 2.4;
        const nc = c + w, k2 = key(nx, ny, nd);
        if (nc < best[k2]) { best[k2] = nc; from[k2] = key(x, y, d); h.push(nc, [nx, ny, nd]); }
      }
    }
    return null;
  }
  const feitas = [];
  for (const [a, b] of conex) {
    const [tx, ty] = cen(rooms[b]), [ux, uy] = cen(rooms[a]);
    const s = saida(rooms[a], tx, ty), e = saida(rooms[b], ux, uy);
    if (g[idx(s.cx, s.cy)] === 1 || g[idx(e.cx, e.cy)] === 1) continue;
    const p = caminho(s, e); if (!p) continue;
    for (const [x, y] of p) if (g[idx(x, y)] === 0) g[idx(x, y)] = 2;
    doors.push({ ...s, secret: false, a }, { ...e, secret: false, a: b }); feitas.push([a, b]);
  }

  /* só ficam as salas alcançáveis a partir da entrada; numeração pela distância */
  const adj = rooms.map(() => []); feitas.forEach(([a, b]) => { adj[a].push(b); adj[b].push(a); });
  const ordem = [ent], vis = new Set([ent]);
  for (let i = 0; i < ordem.length; i++) for (const b of adj[ordem[i]]) if (!vis.has(b)) { vis.add(b); ordem.push(b); }
  rooms.forEach((r, i) => { if (!vis.has(i)) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[idx(x, y)] = 0; });
  const num = new Map(); ordem.forEach((i, n) => num.set(i, n + 1));
  const salas = ordem.map(i => ({ ...rooms[i], n: num.get(i), lx: rooms[i].x + Math.floor(rooms[i].w / 2), ly: rooms[i].y + Math.floor(rooms[i].h / 2), portas: 0, secretas: 0, lig: [] }));
  const porN = new Map(salas.map(s => [s.n, s]));
  feitas.forEach(([a, b]) => { if (num.has(a) && num.has(b)) { porN.get(num.get(a)).lig.push(num.get(b)); porN.get(num.get(b)).lig.push(num.get(a)); } });
  const portas = doors.filter(d => d.a == null || num.has(d.a));
  const pS = o.secr === "muitas" ? .3 : o.secr === "algumas" ? .12 : 0;
  portas.forEach((d, i) => { if (i > 0 && rand() < pS) d.secret = true; const s = porN.get(num.get(d.a)); if (s) { s.portas++; if (d.secret) s.secretas++; } });

  /* becos sem saída (alguns terminam em porta secreta) */
  const becos = [];
  const nB = o.becos === "varios" ? Math.ceil(salas.length / 2) : o.becos === "alguns" ? Math.ceil(salas.length / 4) : 0;
  for (let t = 0, f = 0; f < nB && t < 200; t++) {
    const cs = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[idx(x, y)] === 2 && x !== ex) cs.push([x, y]);
    if (!cs.length) break;
    let [x, y] = cs[ri(0, cs.length - 1)]; const d = D4[ri(0, 3)], len = ri(3, 8), cells = [];
    for (let k = 0; k < len; k++) {
      const nx = x + d[0], ny = y + d[1];
      if (nx < 3 || ny < 3 || nx >= W - 3 || ny >= H - 3 || !dentro(o, nx, ny) || g[idx(nx, ny)] !== 0) break;
      if (D4.some(([dx, dy]) => { const px = nx + dx, py = ny + dy; return !(px === x && py === y) && g[idx(px, py)] > 0; })) break;
      cells.push([nx, ny]); x = nx; y = ny;
    }
    if (cells.length >= 3) { cells.forEach(([a, b]) => g[idx(a, b)] = 2); const fim = cells[cells.length - 1]; becos.push({ x: fim[0], y: fim[1], secret: pS > 0 && rand() < .5, dx: d[0], dy: d[1] }); f++; }
  }

  /* detalhes: colunas e escadas */
  const escadas = [];
  if (o.col) for (const s of salas) if (s.w >= 7 && s.h >= 7 && s.n > 1 && rand() < .6) {
    const ps = [[s.x + 2, s.y + 2], [s.x + s.w - 3, s.y + 2], [s.x + 2, s.y + s.h - 3], [s.x + s.w - 3, s.y + s.h - 3]];
    ps.forEach(([a, b]) => g[idx(a, b)] = 3); s.colunas = true;
  }
  if (o.esc) {
    const cand = salas.filter(s => s.n > 1 && s.w >= 3); const k = Math.min(cand.length, o.tam === "p" ? 1 : 2);
    for (let i = 0; i < k; i++) { const s = cand.splice(ri(0, cand.length - 1), 1)[0]; escadas.push({ x: s.x, y: s.y, w: Math.min(3, s.w) }); s.escada = true; }
  }
  return { W, H, g, salas, portas, becos, escadas, entrada, tipo: "masmorra" };
}

/* ---------- caverna: autômato celular ---------- */
function caverna(o, rand) {
  const { W, H } = o, idx = (x, y) => y * W + x;
  for (let tent = 0; tent < 12; tent++) {
    let g = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g[idx(x, y)] = dentro(o, x, y) && rand() < .47 ? 1 : 0;
    for (let it = 0; it < 5; it++) {
      const n = new Uint8Array(W * H);
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
        let c = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[idx(x + dx, y + dy)] === 0) c++;
        n[idx(x, y)] = dentro(o, x, y) && c < 5 ? 1 : 0;
      }
      g = n;
    }
    /* maior região conectada */
    const comp = new Int16Array(W * H).fill(-1), tam = []; let k = 0;
    for (let i = 0; i < W * H; i++) if (g[i] && comp[i] < 0) { const st = [i]; comp[i] = k; let c = 0; while (st.length) { const j = st.pop(); c++; const x = j % W, y = (j / W) | 0; for (const [dx, dy] of D4) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && g[idx(nx, ny)] && comp[idx(nx, ny)] < 0) { comp[idx(nx, ny)] = k; st.push(idx(nx, ny)); } } } tam.push(c); k++; }
    if (!tam.length) continue;
    const big = tam.indexOf(Math.max(...tam)); if (tam[big] < W * H * (o.forma === "cross" ? .07 : .13)) continue;
    for (let i = 0; i < W * H; i++) g[i] = comp[i] === big ? 1 : 0;
    const cells = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[idx(x, y)]) cells.push([x, y]);
    /* áreas numeradas: pontos bem espalhados (o mais distante de todos os anteriores) */
    let sul = cells[0]; for (const c of cells) if (c[1] > sul[1]) sul = c;
    const pts = [sul], alvo = { p: 6, m: 10, g: 15 }[o.tam];
    while (pts.length < alvo) {
      let best = null; for (const c of cells) { const d = Math.min(...pts.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))); if (!best || d > best[0]) best = [d, c]; }
      if (best[0] < 7) break; pts.push(best[1]);
    }
    /* entrada: corredor reto do ponto mais ao sul até a borda */
    for (let y = sul[1]; y < H; y++) g[idx(sul[0], y)] = 2;
    const area = pts.map(() => 0); for (const [x, y] of cells) { let b = 0, bd = 1e9; pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < bd) { bd = d; b = i; } }); area[b]++; }
    const ordem = pts.map((p, i) => i).sort((a, b) => Math.hypot(pts[a][0] - sul[0], pts[a][1] - sul[1]) - Math.hypot(pts[b][0] - sul[0], pts[b][1] - sul[1]));
    const salas = ordem.map((i, n) => ({ n: n + 1, lx: pts[i][0], ly: pts[i][1], area: area[i], portas: 0, secretas: 0, lig: [] }));
    return { W, H, g, salas, portas: [], becos: [], escadas: [], entrada: { x: sul[0], y: H - 1 }, tipo: "caverna" };
  }
  return null;
}

/* ---------- desenho ---------- */
/* tinta e papel do desenho: fixos, iguais nos dois temas do site, para o mapa ser sempre imprimível */
const TINTA = { papel: "#dcdcd2", tinta: "#15130f", suave: "#b4b4a8", sombra: "#c4c4b9", rascunho: "#4a4840" };
const CEL = 32; // pixels por quadrado (a imagem sai nítida mesmo reduzida na tela)
function desenhar(cv, m, o, titulo) {
  const { W, H, g } = m, idx = (x, y) => y * W + x, rand = rng(o.seedN ^ 0x9e3779b9), RODAPE = CEL * 1.6;
  cv.width = W * CEL; cv.height = H * CEL + RODAPE;
  const c = cv.getContext("2d"); c.fillStyle = TINTA.papel; c.fillRect(0, 0, cv.width, cv.height);
  const piso = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (g[idx(x, y)] === 1 || g[idx(x, y)] === 2);
  /* distância até o piso, para espalhar a hachura só perto das paredes */
  const dist = new Int8Array(W * H).fill(99), fila = [];
  for (let i = 0; i < W * H; i++) if (g[i] === 1 || g[i] === 2) { dist[i] = 0; fila.push(i); }
  for (let q = 0; q < fila.length; q++) { const i = fila[q], x = i % W, y = (i / W) | 0; if (dist[i] >= 6) continue; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && dist[idx(nx, ny)] === 99) { dist[idx(nx, ny)] = dist[i] + 1; fila.push(idx(nx, ny)); } } }
  c.strokeStyle = TINTA.tinta; c.lineCap = "round";
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = dist[idx(x, y)]; if (d === 0 || d > 5 || g[idx(x, y)] === 3) continue;
    const p = d <= 2 ? 1 : d === 3 ? .92 : d === 4 ? .62 : .3; if (rand() > p * (.85 + hh(x, y, 7) * .3)) continue;
    const n = d <= 2 ? 10 : d === 3 ? 7 : d === 4 ? 4 : 2; c.lineWidth = CEL * .06;
    for (let k = 0; k < n; k++) {
      const px = (x + rand()) * CEL, py = (y + rand()) * CEL, a = (rand() < .5 ? .75 : -.65) + (rand() - .5) * .9, l = CEL * (.22 + rand() * .32);
      c.beginPath(); c.moveTo(px - Math.cos(a) * l / 2, py - Math.sin(a) * l / 2); c.lineTo(px + Math.cos(a) * l / 2, py + Math.sin(a) * l / 2); c.stroke();
    }
  }
  /* piso com quadriculado */
  c.fillStyle = TINTA.papel; c.strokeStyle = TINTA.suave; c.lineWidth = CEL * .035;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (piso(x, y)) { c.fillRect(x * CEL - .5, y * CEL - .5, CEL + 1, CEL + 1); }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (piso(x, y)) c.strokeRect(x * CEL, y * CEL, CEL, CEL);
  /* colunas */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[idx(x, y)] === 3) { c.fillStyle = TINTA.sombra; c.fillRect(x * CEL, y * CEL, CEL, CEL); c.strokeStyle = TINTA.tinta; c.lineWidth = CEL * .08; c.strokeRect(x * CEL + CEL * .08, y * CEL + CEL * .08, CEL * .84, CEL * .84); }
  /* escadas */
  c.strokeStyle = TINTA.tinta; c.lineWidth = CEL * .06;
  for (const e of m.escadas) for (let i = 0; i < e.w; i++) for (let k = 1; k < 5; k++) { const yy = e.y * CEL + k * CEL / 5; c.beginPath(); c.moveTo((e.x + i) * CEL + CEL * .1, yy); c.lineTo((e.x + i + 1) * CEL - CEL * .1, yy); c.stroke(); }
  /* paredes: traço de caneta com vértices levemente tortos */
  const vx = (x, y) => [x * CEL + (hh(x, y, 1) - .5) * CEL * .1, y * CEL + (hh(x, y, 2) - .5) * CEL * .1];
  const seg = (x1, y1, x2, y2) => { const a = vx(x1, y1), b = vx(x2, y2), mx = (a[0] + b[0]) / 2 + (hh(x1 + x2, y1 + y2, 3) - .5) * CEL * .07, my = (a[1] + b[1]) / 2 + (hh(x1 + x2, y1 + y2, 4) - .5) * CEL * .07; c.moveTo(a[0], a[1]); c.quadraticCurveTo(mx, my, b[0], b[1]); };
  c.strokeStyle = TINTA.tinta; c.lineWidth = CEL * .1; c.lineJoin = "round"; c.beginPath();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!piso(x, y) && g[idx(x, y)] !== 3) continue;
    const solido = g[idx(x, y)] === 3;
    if (solido) continue;
    if (!piso(x, y - 1)) seg(x, y, x + 1, y);
    if (!piso(x, y + 1) && !(x === m.entrada.x && y === H - 1)) seg(x, y + 1, x + 1, y + 1);
    if (!piso(x - 1, y)) seg(x, y, x, y + 1);
    if (!piso(x + 1, y)) seg(x + 1, y, x + 1, y + 1);
  }
  c.stroke();
  /* portas */
  for (const d of m.portas) {
    const horiz = d.cy !== d.ry, mx = (d.cx + d.rx + 1) / 2 * CEL, my = (d.cy + d.ry + 1) / 2 * CEL, long = CEL * .62, thick = CEL * .26;
    c.save(); c.translate(mx, my);
    if (d.secret) {
      c.strokeStyle = TINTA.tinta; c.lineWidth = CEL * .1; c.beginPath(); if (horiz) { c.moveTo(-CEL / 2, 0); c.lineTo(CEL / 2, 0); } else { c.moveTo(0, -CEL / 2); c.lineTo(0, CEL / 2); } c.stroke();
      c.fillStyle = TINTA.tinta; c.font = `700 ${CEL * .62}px "Barlow Semi Condensed", Inter, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
      const sx = (d.cx - d.rx) * CEL * .62, sy = (d.cy - d.ry) * CEL * .62; c.fillText("S", sx, sy);
    } else {
      c.fillStyle = TINTA.papel; c.strokeStyle = TINTA.tinta; c.lineWidth = CEL * .07;
      const w = horiz ? long : thick, h = horiz ? thick : long; c.fillRect(-w / 2, -h / 2, w, h); c.strokeRect(-w / 2, -h / 2, w, h);
    }
    c.restore();
  }
  for (const b of m.becos) if (b.secret) { c.fillStyle = TINTA.tinta; c.font = `700 ${CEL * .62}px "Barlow Semi Condensed", Inter, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("S", (b.x + .5 + b.dx * .72) * CEL, (b.y + .5 + b.dy * .72) * CEL); c.strokeStyle = TINTA.tinta; c.lineWidth = CEL * .1; c.beginPath(); const ex = (b.x + .5 + b.dx * .5) * CEL, ey = (b.y + .5 + b.dy * .5) * CEL; if (b.dx) { c.moveTo(ex, ey - CEL / 2); c.lineTo(ex, ey + CEL / 2); } else { c.moveTo(ex - CEL / 2, ey); c.lineTo(ex + CEL / 2, ey); } c.stroke(); }
  /* números das salas */
  for (const s of m.salas) {
    const x = (s.lx + .5) * CEL, y = (s.ly + .5) * CEL; c.fillStyle = TINTA.tinta; c.beginPath(); c.arc(x, y, CEL * .52, 0, 7); c.fill();
    c.fillStyle = TINTA.papel; c.font = `700 ${CEL * (s.n > 9 ? .55 : .7)}px "Barlow Semi Condensed", Inter, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(s.n), x, y + CEL * .03);
  }
  /* entrada */
  c.fillStyle = TINTA.tinta; c.font = `700 ${CEL * .5}px "Barlow Semi Condensed", Inter, sans-serif`; c.textAlign = "center"; c.textBaseline = "bottom";
  c.fillText("ENTRADA", (m.entrada.x + .5) * CEL, (H - 1) * CEL - 4);
  /* rodapé */
  c.fillStyle = TINTA.rascunho; c.font = `600 ${CEL * .5}px "Barlow Semi Condensed", Inter, sans-serif`; c.textAlign = "left"; c.textBaseline = "middle";
  c.fillText(`${titulo} · semente ${o.semente} · 1 quadrado ≈ 3 m`, CEL * .6, H * CEL + RODAPE / 2);
}

/* ---------- página ---------- */
let atual = null, desc = null, envs = [], ctl = null;
const opts = () => {
  const n = TAM[$("tam").value].n, s = $("seed").value.trim(), seedN = s ? parseInt(s, 36) >>> 0 || [...s].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7) : novaSemente();
  return { tipo: $("tipo").value, tam: $("tam").value, W: n, H: n, disp: $("disp").value, forma: $("forma").value, corr: $("corr").value, becos: $("becos").value, secr: $("secr").value, esc: $("esc").checked, col: $("col").checked, seedN, semente: seedN.toString(36) };
};
function gerar() {
  const o = opts(); let m = null;
  const minimo = o.tipo === "caverna" ? 2 : Math.max(3, Math.floor(TAM[o.tam].salas[0] * .5));
  for (let t = 0; t < 12 && !m; t++) { const rand = rng(o.seedN + t * 7919), x = o.tipo === "caverna" ? caverna({ ...o, seedN: o.seedN + t * 7919 }, rand) : masmorra({ ...o, seedN: o.seedN + t * 7919 }, rand); if (x && x.salas.length >= minimo) m = x; }
  if (!m) { $("status").textContent = "Não consegui montar esse mapa. Tente de novo, ou mude o formato ou o tamanho."; return; }
  const env = envAtual(), titulo = env ? env.nome : (o.tipo === "caverna" ? "Caverna" : "Masmorra");
  atual = { m, o, titulo }; desc = null;
  $("titulo").textContent = titulo; $("info").textContent = `${m.salas.length} ${m.tipo === "caverna" ? "áreas" : "salas"} · semente ${o.semente}`;
  desenhar($("cv"), m, o, titulo); { const cv = $("cv"); cv.classList.remove("novo"); void cv.offsetWidth; cv.classList.add("novo"); }
  if (env) { desc = descLocal(env); $("status").textContent = temChave() ? "" : "Legenda montada com o ambiente. Para textos mais ricos, salve a chave do Gemini (página Ambientes) ou use o botão abaixo."; }
  else $("status").textContent = "";
  legenda(); if (env && temChave()) descrever(true);
}
const tamanho = s => s.area != null ? (s.area < 40 ? "área pequena" : s.area < 110 ? "área média" : "área grande") : (s.w * s.h <= 16 ? "sala pequena" : s.w * s.h <= 36 ? "sala média" : s.w * s.h <= 64 ? "sala grande" : "salão");
function resumo(s) { const p = [tamanho(s)]; if (s.n === 1) p.push("entrada"); if (s.portas) p.push(`${s.portas} porta${s.portas > 1 ? "s" : ""}${s.secretas ? ` (${s.secretas} secreta${s.secretas > 1 ? "s" : ""})` : ""}`); if (s.colunas) p.push("colunas"); if (s.escada) p.push("escada"); return p.join(" · "); }
function legenda() {
  const L = $("legenda"); L.textContent = "";
  for (const s of atual.m.salas) {
    const d = desc && desc.get(s.n), li = el("div", null, "leg");
    const h = el("div", null, "leg-h"); h.append(el("b", `${s.n}. ${d && d.nome ? d.nome : s.n === 1 ? "Entrada" : (atual.m.tipo === "caverna" ? "Área " : "Sala ") + s.n}`), el("small", resumo(s)));
    li.append(h);
    if (d) {
      if (d.descricao) li.append(Cond.enfeitar(el("p", d.descricao)));
      if (d.inimigos && d.inimigos.length) { const p = el("p", "Inimigos: "); d.inimigos.forEach((nm, i) => { const mon = MON.find(x => plain(x.n) === plain(nm) || plain(x.en) === plain(nm) || plain(x.den || "") === plain(nm)); if (i) p.append(", "); if (mon) { const a = el("a", mon.n); a.href = "#"; a.onclick = ev => { ev.preventDefault(); Ficha.abrir(mon); }; p.append(a); } else p.append(nm); }); li.append(p); }
      if (d.pergunta) li.append(Cond.enfeitar(el("p", d.pergunta, "note")));
      if (d.segredo) li.append(Cond.enfeitar(el("p", "Segredo: " + d.segredo, "note")));
    }
    L.append(li);
  }
  if (desc && desc.titulo) L.prepend(el("p", desc.titulo, "desc"));
}

/* ambientes salvos */
function envAtual() { const v = $("envSel").value; return v === "" || !envs[+v] ? null : envs[+v].data; }
function loadEnvs(items, status) {
  const sel = $("envSel"), cur = sel.value; envs = items.filter(it => it.data && it.data.nome);
  sel.textContent = ""; sel.append(Object.assign(el("option", "Nenhum: só gerar o desenho"), { value: "" }));
  envs.forEach((it, i) => { const o = el("option", `${it.data.nome} · Tier ${it.data.tier}`); o.value = i; sel.append(o); });
  sel.value = cur && envs[+cur] ? cur : "";
  $("envHint").textContent = envs.length ? "Com um ambiente escolhido, o Gemini descreve cada sala usando o clima, os perigos e os adversários dele." : "Nenhum ambiente salvo ainda. Gere e salve um em Ambientes. " + status;
}
try { Conta.store("ambientes", "env", loadEnvs); } catch {}
$("envSel").addEventListener("change", () => {
  const e = envAtual();
  if (e) { $("tipo").value = ["subterraneo", "ruinas", "cidade"].includes(e.terreno) ? "masmorra" : "caverna"; mudouTipo(); }
  if (atual) { atual.titulo = e ? e.nome : (atual.m.tipo === "caverna" ? "Caverna" : "Masmorra"); $("titulo").textContent = atual.titulo; desenhar($("cv"), atual.m, atual.o, atual.titulo); desc = e ? descLocal(e) : null; legenda(); if (e) { $("status").textContent = temChave() ? "" : "Legenda montada com o ambiente."; if (temChave()) descrever(true); } }
});
function mudouTipo() { for (const e of document.querySelectorAll(".so-masmorra")) e.hidden = $("tipo").value === "caverna"; }
$("tipo").addEventListener("change", mudouTipo); mudouTipo();

/* legenda montada só com o ambiente escolhido (sem IA): descrição na entrada, perigos e adversários pelas salas */
function descLocal(env) {
  const { m } = atual, salas = m.salas, mapa = new Map();
  let fix = x => x; try { fix = Forja.fixer(env); } catch {}
  const frase = t => String(t || "").split(/(?<=[.!?])\s+/).slice(0, 2).join(" ");
  mapa.set(1, { nome: "Entrada", descricao: frase(env.descricao) || env.nome, inimigos: [], segredo: "" });
  const resto = salas.filter(s => s.n > 1), hab = env.habilidades || [];
  hab.forEach((h, i) => { const s = resto[Math.min(resto.length - 1, Math.floor((i + .5) * resto.length / Math.max(1, hab.length)))]; if (!s || mapa.has(s.n)) return;
    mapa.set(s.n, { nome: h.nome, descricao: String(fix(h.texto || "")), pergunta: h.perguntas ? String(fix(h.perguntas)) : "", inimigos: [], segredo: "" }); });
  const advs = (env.adversarios || []).map(k => Forja.byEn(MON, k)).filter(Boolean);
  const cand = resto.filter(s => s.n > 1).sort((a, b) => a.n - b.n);
  if (advs.length && cand.length) {
    const forte = advs.slice().sort((a, b) => (Forja.POINTS[b.r] || 0) - (Forja.POINTS[a.r] || 0))[0], ultimo = cand[cand.length - 1];
    const un = advs.filter(x => x !== forte);
    cand.forEach((s, i) => {
      const d = mapa.get(s.n) || { nome: "", descricao: "", inimigos: [], segredo: "" }; mapa.set(s.n, d);
      if (s === ultimo) d.inimigos = [forte.n, ...(un[0] ? [un[0].n] : [])];
      else if (i % 2 === 0 && un.length) d.inimigos = [un[(i / 2) % un.length | 0].n];
    });
  }
  for (const s of salas) if (s.secretas || (m.becos.length && s.n === salas.length - 1)) { const d = mapa.get(s.n); if (d && !d.segredo && s.secretas) d.segredo = "há uma porta secreta aqui; quem procurar com cuidado a encontra."; }
  const out = new Map(salas.map(s => [s.n, mapa.get(s.n) || { nome: "", descricao: "", inimigos: [], segredo: "" }]));
  out.titulo = frase(env.descricao) || env.nome; out.local = true; return out;
}

/* descrições com o Gemini */
function pedido() {
  const env = envAtual(), { m, o } = atual, e = env || { nome: o.tipo === "caverna" ? "Caverna" : "Masmorra", descricao: "", terreno: "subterraneo", tier: 1 };
  let fix = x => x; try { fix = Forja.fixer(e); } catch {}
  const hab = (e.habilidades || []).map(h => `- ${h.nome} (${h.tipo}): ${String(fix(h.texto || "")).slice(0, 220)}`).join("\n");
  let nomes = (e.adversarios || []).map(k => { const mo = Forja.byEn(MON, k); return mo ? mo.n : k; });
  if (MON.length) { const pool = Forja.pool(MON, e.terreno, +e.tier || 1).list.map(x => x.n); for (const n of pool.sort(() => Math.random() - .5)) { if (nomes.length >= 24) break; if (!nomes.includes(n)) nomes.push(n); } }
  const salas = m.salas.map(s => `${s.n}. ${resumo(s)}${s.lig.length ? `; liga com ${[...new Set(s.lig)].join(", ")}` : ""}`).join("\n");
  return `Você é um mestre de Daggerheart preparando uma aventura. Descreva as ${m.salas.length} ${m.tipo === "caverna" ? "áreas de uma caverna" : "salas de uma masmorra"} do mapa abaixo, em português do Brasil.

Ambiente: ${e.nome}. ${e.descricao || ""}
Terreno: ${AMB[e.terreno] || "subterrâneo"}. Tier ${e.tier || 1}.
${(e.impulsos || []).length ? `Impulsos do ambiente: ${e.impulsos.join(", ")}.` : ""}
${hab ? `Perigos e habilidades do ambiente (distribua pelas salas, sem repetir tudo em todas):\n${hab}` : ""}

Áreas do mapa (a 1 é a entrada; os números maiores ficam mais fundo):
${salas}

Regras:
- Cada área ganha um nome curto e uma descrição de 2 frases: o que se vê, ouve ou sente, e o que há para fazer.
- A área 1 deve ser tranquila. A de maior número deve ser o clímax.
- Portas secretas e becos sem saída merecem um segredo ou recompensa; use o campo "segredo" nessas áreas.
- Em "inimigos" use SOMENTE nomes desta lista, copiados exatamente (ou deixe vazio): ${nomes.join("; ")}
- Nem toda área tem inimigos: deixe algumas com perigos, enigmas ou descanso.

Responda apenas com JSON:
{"titulo":"uma frase de gancho para o mapa","salas":[{"n":1,"nome":"","descricao":"","inimigos":[""],"segredo":""}]}`;
}
function aplicar(texto) {
  let j = null; try { j = JSON.parse(texto.slice(texto.indexOf("{"), texto.lastIndexOf("}") + 1)); } catch {}
  if (!j || !Array.isArray(j.salas) || !j.salas.length) return false;
  const s = x => typeof x === "string" ? x.trim() : "";
  const antes = desc;
  desc = new Map(j.salas.map(r => [+r.n, { nome: s(r.nome), descricao: s(r.descricao), inimigos: (Array.isArray(r.inimigos) ? r.inimigos : []).map(s).filter(Boolean), segredo: s(r.segredo) }])); desc.titulo = s(j.titulo);
  if (antes && antes.local) for (const [n, d] of antes) if (!desc.has(n)) desc.set(n, d);
  legenda(); return true;
}
const temChave = () => { try { return !!localStorage.getItem("gkey"); } catch { return false; } };
async function descrever(auto) {
  if (!atual) return;
  const t = pedido(), alvo = atual;
  if (!temChave()) {
    if (auto) return;
    try { await navigator.clipboard.writeText(t); $("status").textContent = "Sem chave do Gemini salva. Copiei o pedido: cole num chat de IA e traga a resposta abaixo. (A chave se salva na página Ambientes.)"; }
    catch { $("resp").value = t; $("resp").select(); $("status").textContent = "Copie o pedido selecionado, use numa IA e troque o texto pela resposta."; }
    $("manual").hidden = false; return;
  }
  if (ctl) ctl.abort();
  const mine = ctl = new AbortController(); $("desc").disabled = true; $("stop").hidden = false; $("status").textContent = "Escrevendo as descrições com o Gemini…";
  try { const r = await Forja.ask(t, mine.signal); if (alvo !== atual) return; if (aplicar(r)) $("status").textContent = "Pronto. Os números do mapa batem com a legenda."; else $("status").textContent = "A resposta veio incompleta. A legenda do ambiente continua valendo; clique de novo para tentar outra vez."; }
  catch (e) { $("status").textContent = e.name === "AbortError" ? "" : e instanceof TypeError ? "Sem conexão com o Gemini. A legenda do ambiente continua valendo." : e.message + " A legenda do ambiente continua valendo."; }
  finally { if (ctl === mine) { $("desc").disabled = false; $("stop").hidden = true; } }
}
$("desc").onclick = () => descrever(false);
$("stop").onclick = () => ctl && ctl.abort();
$("mount").onclick = () => { $("status").textContent = aplicar($("resp").value) ? "Pronto." : "Não entendi a resposta. Cole o JSON completo."; };

$("gerar").onclick = gerar;
$("png").onclick = () => { if (!atual) return; $("cv").toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `mapa-${plain(atual.titulo).replace(/[^a-z0-9]+/g, "-")}-${atual.o.semente}.png`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }); };
$("copiar").onclick = async () => { if (!atual) return; try { await navigator.clipboard.writeText(atual.o.semente); $("copiar").textContent = "Copiada"; Toast.sucesso("Semente copiada.", "copy"); } catch { $("seed").value = atual.o.semente; $("seed").select(); } };
$("copiaLeg").onclick = async () => {
  if (!atual) return; const t = [atual.titulo, desc && desc.titulo || "", ...atual.m.salas.map(s => { const d = desc && desc.get(s.n); return `${s.n}. ${d && d.nome || "Área " + s.n} (${resumo(s)})${d ? `\n   ${d.descricao}${d.inimigos.length ? `\n   Inimigos: ${d.inimigos.join(", ")}` : ""}${d.segredo ? `\n   Segredo: ${d.segredo}` : ""}` : ""}`; })].filter(Boolean).join("\n");
  try { await navigator.clipboard.writeText(t); $("copiaLeg").textContent = "Copiada"; Toast.sucesso("Legenda copiada.", "copy"); } catch { $("resp").value = t; $("manual").hidden = false; $("resp").select(); }
};

/* ---------- salvar e reabrir mapas ---------- */
const rle = g => { const out = []; let v = g[0], n = 0; for (const x of g) { if (x === v) n++; else { out.push(v + ":" + n); v = x; n = 1; } } out.push(v + ":" + n); return out.join(","); };
const unrle = (s, len) => { const g = new Uint8Array(len); let i = 0; for (const p of s.split(",")) { const [v, n] = p.split(":").map(Number); g.fill(v, i, i + n); i += n; } return g; };
const guardar = () => { const { m, o, titulo } = atual; return JSON.parse(JSON.stringify({ v: 1, titulo, o, m: { ...m, g: rle(m.g) }, desc: desc ? [...desc] : null, descTitulo: desc ? desc.titulo || "" : "", local: !!(desc && desc.local), em: Date.now() })); };
function abrirSalvo(d) {
  const m = { ...d.m, g: unrle(d.m.g, d.m.W * d.m.H) }, o = d.o;
  atual = { m, o, titulo: d.titulo };
  desc = d.desc ? new Map(d.desc) : null; if (desc) { desc.titulo = d.descTitulo || ""; desc.local = !!d.local; }
  for (const [id, k] of [["tipo", "tipo"], ["tam", "tam"], ["disp", "disp"], ["forma", "forma"], ["corr", "corr"], ["becos", "becos"], ["secr", "secr"]]) if (o[k]) $(id).value = o[k];
  $("esc").checked = !!o.esc; $("col").checked = !!o.col; mudouTipo();
  $("titulo").textContent = d.titulo; $("info").textContent = `${m.salas.length} ${m.tipo === "caverna" ? "áreas" : "salas"} · semente ${o.semente}`;
  desenhar($("cv"), m, o, d.titulo); { const cv = $("cv"); cv.classList.remove("novo"); void cv.offsetWidth; cv.classList.add("novo"); }
  legenda(); $("status").textContent = `Mapa aberto: ${d.titulo}.`;
  $("cv").scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function listarSalvos(items, status) {
  $("savedNote").textContent = status; const L = $("salvos"); L.textContent = "";
  const ok = items.filter(it => it.data && it.data.m && it.data.o);
  if (!ok.length) { L.append(el("p", "Os mapas que você salvar aparecem aqui.", "hint")); return; }
  for (const it of ok) {
    const d = it.data, r = el("div", null, "saved-row"), o = el("button", `${d.titulo} · ${d.m.salas.length} ${d.m.tipo === "caverna" ? "áreas" : "salas"} · ${d.m.tipo === "caverna" ? "caverna" : "masmorra"}`), x = el("button", "Excluir", "x");
    o.type = x.type = "button"; o.title = d.em ? "Salvo em " + new Date(d.em).toLocaleString("pt-BR") : "";
    o.onclick = () => abrirSalvo(d);
    x.onclick = async () => { if (x.textContent === "Excluir") { x.textContent = "Confirmar"; setTimeout(() => { if (x.isConnected) x.textContent = "Excluir"; }, 3500); return; } try { await it.remove(); Toast.info("Mapa excluído.", "del"); } catch { Toast.erro("Não foi possível excluir. Tente de novo.", "del"); } };
    r.append(o, x); L.append(r);
  }
}
let guardados = null; try { guardados = Conta.store("mapas", "dados", listarSalvos); } catch {}
$("salvar").onclick = async () => {
  if (!atual || !guardados) return; const b = $("salvar"); b.disabled = true;
  try { await guardados.add(guardar()); Toast.sucesso(`Mapa “${atual.titulo}” salvo.`, "save"); }
  catch { Toast.erro("Não foi possível salvar o mapa. Se você usa conta, rode o banco.sql novo no Supabase (ele cria a tabela de mapas).", "save"); }
  b.disabled = false;
};
gerar();
