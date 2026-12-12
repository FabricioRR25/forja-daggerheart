// Mapa: masmorras e cavernas em traço de caneta, com hachura nas rochas.
// Tudo nasce de uma semente; sem semente digitada, cada clique sorteia um
// desenho novo. A ordem e o número de chamadas ao sorteador definem o desenho
// de cada semente, inclusive os traços decorativos: nada aqui muda de lugar
// sem conferir as linhas "desenho ..." de tests/referencia.js.
(() => {
  const PREFIXO = "map-";
  const $ = (id) => document.getElementById(PREFIXO + id);
  const criar = Mesa.criar;
  const { AMB, plain } = Forja;

  let monstros = [];
  Forja.load()
    .then((lista) => {
      monstros = lista;
    })
    .catch(() => {});

  /* ===== sorteio com semente ===== */

  function sorteador(semente) {
    let a = semente >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function novaSemente() {
    const a = new Uint32Array(1);
    (self.crypto || window.crypto).getRandomValues(a);
    return a[0];
  }

  // Ruído fixo por posição: o mesmo (a, b, semente) dá sempre o mesmo valor.
  function ruido(a, b, semente) {
    const soma =
      Math.imul(a, 374761393) +
      Math.imul(b, 668265263) +
      Math.imul(semente, 1274126177);
    let h = soma | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* ===== fila de prioridade (para o A*) ===== */

  class Fila {
    constructor() {
      this.itens = [];
    }

    get tamanho() {
      return this.itens.length;
    }

    push(prioridade, valor) {
      const a = this.itens;
      a.push([prioridade, valor]);
      let i = a.length - 1;
      while (i > 0) {
        const pai = (i - 1) >> 1;
        if (a[pai][0] <= a[i][0]) {
          break;
        }
        [a[i], a[pai]] = [a[pai], a[i]];
        i = pai;
      }
    }

    pop() {
      const a = this.itens;
      const topo = a[0];
      const ultimo = a.pop();
      if (a.length) {
        a[0] = ultimo;
        this.descer(0);
      }
      return topo;
    }

    descer(inicio) {
      const a = this.itens;
      let i = inicio;
      for (;;) {
        const esquerda = 2 * i + 1;
        const direita = esquerda + 1;
        let menor = i;
        if (esquerda < a.length && a[esquerda][0] < a[menor][0]) {
          menor = esquerda;
        }
        if (direita < a.length && a[direita][0] < a[menor][0]) {
          menor = direita;
        }
        if (menor === i) {
          return;
        }
        [a[i], a[menor]] = [a[menor], a[i]];
        i = menor;
      }
    }
  }

  /* ===== tamanhos e formas ===== */

  const TAM = {
    p: { n: 44, salas: [6, 8] },
    m: { n: 56, salas: [10, 13] },
    g: { n: 72, salas: [16, 21] },
  };
  const PAD = 5;
  const D4 = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ];

  /* O quadrado (x, y) cabe no formato escolhido? */
  function dentro(o, x, y) {
    const { W, H } = o;
    if (x < PAD || y < PAD || x >= W - PAD || y >= H - PAD) {
      return false;
    }
    if (o.forma === "round") {
      const rx = (W - 2 * PAD) / 2;
      const ry = (H - 2 * PAD) / 2;
      const dx = (x + 0.5 - W / 2) / rx;
      const dy = (y + 0.5 - H / 2) / ry;
      return dx * dx + dy * dy <= 1;
    }
    if (o.forma === "cross") {
      return (
        (x >= W / 3 && x < (2 * W) / 3) || (y >= H / 3 && y < (2 * H) / 3)
      );
    }
    return true;
  }

  /* ===== masmorra: salas, corredores, portas ===== */

  // Ferramentas comuns a todas as etapas da masmorra.
  function contexto(o, rand) {
    const { W, H } = o;
    return {
      o,
      rand,
      W,
      H,
      g: new Uint8Array(W * H),
      idx: (x, y) => y * W + x,
      ri: (a, b) => a + Math.floor(rand() * (b - a + 1)),
    };
  }

  const centro = (sala) => {
    return [sala.x + (sala.w - 1) / 2, sala.y + (sala.h - 1) / 2];
  };

  function distancia(salas, a, b) {
    const p = centro(salas[a]);
    const q = centro(salas[b]);
    return Math.hypot(p[0] - q[0], p[1] - q[1]);
  }

  function fatorDeSalas(disp) {
    if (disp === "densa") {
      return 1.25;
    }
    return disp === "esparsa" ? 0.75 : 1;
  }

  function larguraDasSalas(disp) {
    if (disp === "esparsa") {
      return [4, 8];
    }
    return disp === "densa" ? [3, 6] : [3, 7];
  }

  // Sorteia o tamanho e o lugar de uma sala; null se não cabe no mapa.
  function sortearSala(k, mn, mx) {
    const { rand, ri, W, H } = k;
    const grande = rand() < 0.12;
    let w = grande ? ri(8, 12) : ri(mn, mx);
    let h = grande ? ri(7, 10) : ri(mn, mx);
    if (rand() < 0.5) {
      [w, h] = [h, w];
    }
    if (W - 2 * PAD - w < 0 || H - 2 * PAD - h < 0) {
      return null;
    }
    const x = ri(PAD, W - PAD - w);
    const y = ri(PAD, H - PAD - h);
    return { x, y, w, h, pilares: [] };
  }

  function salaServe(o, sala, salas) {
    const { x, y, w, h } = sala;
    const cantos = [
      [x, y],
      [x + w - 1, y],
      [x, y + h - 1],
      [x + w - 1, y + h - 1],
    ];
    if (!cantos.every(([a, b]) => dentro(o, a, b))) {
      return false;
    }
    return !salas.some((r) => {
      return (
        x < r.x + r.w + 2 &&
        x + w + 2 > r.x &&
        y < r.y + r.h + 2 &&
        y + h + 2 > r.y
      );
    });
  }

  function sortearSalas(k) {
    const { o, ri } = k;
    const [smin, smax] = TAM[o.tam].salas;
    const alvo = Math.round(ri(smin, smax) * fatorDeSalas(o.disp));
    const [mn, mx] = larguraDasSalas(o.disp);
    const salas = [];
    for (let t = 0; t < 1500 && salas.length < alvo; t++) {
      const sala = sortearSala(k, mn, mx);
      if (sala && salaServe(o, sala, salas)) {
        salas.push(sala);
      }
    }
    return salas;
  }

  function marcarSalas(k, salas) {
    const { g, idx } = k;
    for (const r of salas) {
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          g[idx(x, y)] = 1;
        }
      }
    }
  }

  /* A sala mais ao sul abre um corredor até a borda de baixo. */
  function abrirEntrada(k, salas) {
    const { g, idx, ri, H } = k;
    let ent = 0;
    salas.forEach((r, i) => {
      if (r.y + r.h > salas[ent].y + salas[ent].h) {
        ent = i;
      }
    });
    const sala = salas[ent];
    const ex = ri(sala.x, sala.x + sala.w - 1);
    for (let y = sala.y + sala.h; y < H; y++) {
      g[idx(ex, y)] = 2;
    }
    const porta = {
      cx: ex,
      cy: sala.y + sala.h,
      rx: ex,
      ry: sala.y + sala.h - 1,
      secret: false,
      a: ent,
    };
    return { ent, ex, portas: [porta], entrada: { x: ex, y: H - 1 } };
  }

  /* Árvore geradora mínima: toda sala fica ligada à entrada. */
  function arvoreGeradora(k, salas, ent) {
    const { rand } = k;
    const ligacoes = [];
    const naArvore = new Set([ent]);
    while (naArvore.size < salas.length) {
      let melhor = null;
      for (const a of naArvore) {
        for (let b = 0; b < salas.length; b++) {
          if (naArvore.has(b)) {
            continue;
          }
          const d = distancia(salas, a, b) * (0.85 + rand() * 0.3);
          if (!melhor || d < melhor[0]) {
            melhor = [d, a, b];
          }
        }
      }
      ligacoes.push([melhor[1], melhor[2]]);
      naArvore.add(melhor[2]);
    }
    return ligacoes;
  }

  function jaLigadas(ligacoes, a, i) {
    return ligacoes.some((c) => {
      return (c[0] === i && c[1] === a) || (c[0] === a && c[1] === i);
    });
  }

  /* Alguns laços: a sala `a` se liga a uma das duas vizinhas mais perto. */
  function acrescentarLacos(k, salas, ligacoes) {
    const { o, rand, ri } = k;
    const chance = o.disp === "densa" ? 0.35 : 0.22;
    for (let a = 0; a < salas.length; a++) {
      if (!(rand() < chance)) {
        continue;
      }
      const outras = salas
        .map((_, i) => i)
        .filter((i) => i !== a && !jaLigadas(ligacoes, a, i))
        .sort((p, q) => distancia(salas, a, p) - distancia(salas, a, q));
      const b = outras[ri(0, 1)];
      if (b != null && distancia(salas, a, b) < 26) {
        ligacoes.push([a, b]);
      }
    }
  }

  /* Lado da sala `sala` que olha para (tx, ty) e o quadrado fora dela. */
  function saida(k, sala, tx, ty) {
    const { ri } = k;
    const [cx, cy] = centro(sala);
    const dx = tx - cx;
    const dy = ty - cy;
    if (Math.abs(dx) * sala.h > Math.abs(dy) * sala.w) {
      const leste = dx > 0;
      const rx = leste ? sala.x + sala.w - 1 : sala.x;
      const ry = ri(sala.y, sala.y + sala.h - 1);
      return { rx, ry, cx: rx + (leste ? 1 : -1), cy: ry };
    }
    const sul = dy > 0;
    const ry = sul ? sala.y + sala.h - 1 : sala.y;
    const rx = ri(sala.x, sala.x + sala.w - 1);
    return { rx, ry, cx: rx, cy: ry + (sul ? 1 : -1) };
  }

  function temVizinho(k, x, y, tipo) {
    const { W, H, g, idx } = k;
    return D4.some(([dx, dy]) => {
      const nx = x + dx;
      const ny = y + dy;
      return nx >= 0 && ny >= 0 && nx < W && ny < H && g[idx(nx, ny)] === tipo;
    });
  }

  /* Custo de pisar em (nx, ny) vindo na direção `nd`; null se não pode. */
  function custoDoPasso(k, e, d, nd, nx, ny) {
    const { o, W, H, g, idx } = k;
    if (nx < 2 || ny < 2 || nx >= W - 2 || ny >= H - 2) {
      return null;
    }
    if (!dentro(o, nx, ny) || g[idx(nx, ny)] === 1) {
      return null;
    }
    const fim = nx === e.cx && ny === e.cy;
    if (!fim && temVizinho(k, nx, ny, 1)) {
      return null;
    }
    const reto = o.corr === "reto";
    const curva = reto ? 3 : 0.15;
    const tremor = reto ? 0.15 : 1.4;
    let peso = 1 + (nd !== d ? curva : 0) + ruido(nx, ny, o.seedN) * tremor;
    if (g[idx(nx, ny)] === 2) {
      peso = 0.35;
    } else if (temVizinho(k, nx, ny, 2)) {
      peso += 2.4;
    }
    return peso;
  }

  function refazerCaminho(veio, W, ultimo) {
    const caminho = [];
    let chave = ultimo;
    while (chave >= 0) {
      const c = (chave / 4) | 0;
      caminho.push([c % W, (c / W) | 0]);
      chave = veio[chave];
    }
    return caminho;
  }

  /* A* de uma saída a outra, preferindo corredores que já existem. */
  function caminho(k, s, e) {
    const { W, H } = k;
    const chave = (x, y, d) => (y * W + x) * 4 + d;
    const melhor = new Float64Array(W * H * 4).fill(1e9);
    const veio = new Int32Array(W * H * 4).fill(-1);
    const fila = new Fila();
    for (let d = 0; d < 4; d++) {
      melhor[chave(s.cx, s.cy, d)] = 0;
      fila.push(0, [s.cx, s.cy, d]);
    }
    const andar = (custo, x, y, d, nd) => {
      const nx = x + D4[nd][0];
      const ny = y + D4[nd][1];
      const peso = custoDoPasso(k, e, d, nd, nx, ny);
      if (peso === null) {
        return;
      }
      const novo = custo + peso;
      const destino = chave(nx, ny, nd);
      if (novo < melhor[destino]) {
        melhor[destino] = novo;
        veio[destino] = chave(x, y, d);
        fila.push(novo, [nx, ny, nd]);
      }
    };
    while (fila.tamanho) {
      const [custo, [x, y, d]] = fila.pop();
      if (custo > melhor[chave(x, y, d)]) {
        continue;
      }
      if (x === e.cx && y === e.cy) {
        return refazerCaminho(veio, W, chave(x, y, d));
      }
      for (let nd = 0; nd < 4; nd++) {
        // Não vira de volta para trás.
        if ((nd + 2) % 4 !== d) {
          andar(custo, x, y, d, nd);
        }
      }
    }
    return null;
  }

  /* Abre os corredores; devolve os pares de salas que ficaram ligados. */
  function abrirCorredores(k, salas, ligacoes, portas) {
    const { g, idx } = k;
    const feitas = [];
    for (const [a, b] of ligacoes) {
      const [tx, ty] = centro(salas[b]);
      const [ux, uy] = centro(salas[a]);
      const s = saida(k, salas[a], tx, ty);
      const e = saida(k, salas[b], ux, uy);
      if (g[idx(s.cx, s.cy)] === 1 || g[idx(e.cx, e.cy)] === 1) {
        continue;
      }
      const trilha = caminho(k, s, e);
      if (!trilha) {
        continue;
      }
      for (const [x, y] of trilha) {
        if (g[idx(x, y)] === 0) {
          g[idx(x, y)] = 2;
        }
      }
      portas.push({ ...s, secret: false, a }, { ...e, secret: false, a: b });
      feitas.push([a, b]);
    }
    return feitas;
  }

  /* Salas na ordem em que a entrada as alcança (a 1ª é a entrada). */
  function ordemDeAlcance(salas, feitas, ent) {
    const vizinhas = salas.map(() => []);
    for (const [a, b] of feitas) {
      vizinhas[a].push(b);
      vizinhas[b].push(a);
    }
    const ordem = [ent];
    const vistas = new Set([ent]);
    for (let i = 0; i < ordem.length; i++) {
      for (const b of vizinhas[ordem[i]]) {
        if (!vistas.has(b)) {
          vistas.add(b);
          ordem.push(b);
        }
      }
    }
    return ordem;
  }

  function apagarSala(k, sala) {
    const { g, idx } = k;
    for (let y = sala.y; y < sala.y + sala.h; y++) {
      for (let x = sala.x; x < sala.x + sala.w; x++) {
        g[idx(x, y)] = 0;
      }
    }
  }

  /* Só ficam as salas alcançáveis, numeradas pela distância. */
  function numerarSalas(k, salas, ordem, feitas) {
    const ficam = new Set(ordem);
    salas.forEach((r, i) => {
      if (!ficam.has(i)) {
        apagarSala(k, r);
      }
    });
    const num = new Map();
    ordem.forEach((i, n) => num.set(i, n + 1));
    const numeradas = ordem.map((i) => {
      const r = salas[i];
      return {
        ...r,
        n: num.get(i),
        lx: r.x + Math.floor(r.w / 2),
        ly: r.y + Math.floor(r.h / 2),
        portas: 0,
        secretas: 0,
        lig: [],
      };
    });
    const porN = new Map(numeradas.map((s) => [s.n, s]));
    for (const [a, b] of feitas) {
      if (num.has(a) && num.has(b)) {
        porN.get(num.get(a)).lig.push(num.get(b));
        porN.get(num.get(b)).lig.push(num.get(a));
      }
    }
    return { numeradas, num, porN };
  }

  function sortearSecretas(k, portas, num, porN) {
    const { o, rand } = k;
    const chance = chanceDeSecreta(o);
    const visiveis = portas.filter((d) => d.a == null || num.has(d.a));
    visiveis.forEach((d, i) => {
      if (i > 0 && rand() < chance) {
        d.secret = true;
      }
      const sala = porN.get(num.get(d.a));
      if (sala) {
        sala.portas++;
        if (d.secret) {
          sala.secretas++;
        }
      }
    });
    return visiveis;
  }

  function chanceDeSecreta(o) {
    if (o.secr === "muitas") {
      return 0.3;
    }
    return o.secr === "algumas" ? 0.12 : 0;
  }

  function quantosBecos(o, salas) {
    if (o.becos === "varios") {
      return Math.ceil(salas.length / 2);
    }
    return o.becos === "alguns" ? Math.ceil(salas.length / 4) : 0;
  }

  function celulasDeCorredor(k, ex) {
    const { W, H, g, idx } = k;
    const celulas = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (g[idx(x, y)] === 2 && x !== ex) {
          celulas.push([x, y]);
        }
      }
    }
    return celulas;
  }

  /* Anda até `comprimento` quadrados em linha reta pela rocha. */
  function cavarBeco(k, inicio, d, comprimento) {
    const { W, H, g, idx, o } = k;
    let [x, y] = inicio;
    const celulas = [];
    const encosta = (nx, ny) => {
      return D4.some(([dx, dy]) => {
        const px = nx + dx;
        const py = ny + dy;
        return !(px === x && py === y) && g[idx(px, py)] > 0;
      });
    };
    for (let i = 0; i < comprimento; i++) {
      const nx = x + d[0];
      const ny = y + d[1];
      const fora = nx < 3 || ny < 3 || nx >= W - 3 || ny >= H - 3;
      if (fora || !dentro(o, nx, ny) || g[idx(nx, ny)] !== 0) {
        break;
      }
      if (encosta(nx, ny)) {
        break;
      }
      celulas.push([nx, ny]);
      x = nx;
      y = ny;
    }
    return celulas;
  }

  /* Becos sem saída; alguns terminam em porta secreta. */
  function abrirBecos(k, salas, ex) {
    const { o, rand, ri, g, idx } = k;
    const chance = chanceDeSecreta(o);
    const quantos = quantosBecos(o, salas);
    const becos = [];
    for (let t = 0; becos.length < quantos && t < 200; t++) {
      const candidatas = celulasDeCorredor(k, ex);
      if (!candidatas.length) {
        break;
      }
      const inicio = candidatas[ri(0, candidatas.length - 1)];
      const d = D4[ri(0, 3)];
      const comprimento = ri(3, 8);
      const celulas = cavarBeco(k, inicio, d, comprimento);
      if (celulas.length < 3) {
        continue;
      }
      celulas.forEach(([a, b]) => {
        g[idx(a, b)] = 2;
      });
      const fim = celulas[celulas.length - 1];
      const secreto = chance > 0 && rand() < 0.5;
      becos.push({ x: fim[0], y: fim[1], secret: secreto, dx: d[0], dy: d[1] });
    }
    return becos;
  }

  /* Colunas nas salas grandes. */
  function colocarColunas(k, salas) {
    const { rand, g, idx } = k;
    for (const s of salas) {
      if (!(s.w >= 7 && s.h >= 7 && s.n > 1 && rand() < 0.6)) {
        continue;
      }
      const lugares = [
        [s.x + 2, s.y + 2],
        [s.x + s.w - 3, s.y + 2],
        [s.x + 2, s.y + s.h - 3],
        [s.x + s.w - 3, s.y + s.h - 3],
      ];
      lugares.forEach(([a, b]) => {
        g[idx(a, b)] = 3;
      });
      s.colunas = true;
    }
  }

  /* Uma escada (duas, em mapas maiores) em salas depois da entrada. */
  function colocarEscadas(k, salas) {
    const { o, ri } = k;
    const escadas = [];
    const candidatas = salas.filter((s) => s.n > 1 && s.w >= 3);
    const quantas = Math.min(candidatas.length, o.tam === "p" ? 1 : 2);
    for (let i = 0; i < quantas; i++) {
      const s = candidatas.splice(ri(0, candidatas.length - 1), 1)[0];
      escadas.push({ x: s.x, y: s.y, w: Math.min(3, s.w) });
      s.escada = true;
    }
    return escadas;
  }

  function masmorra(o, rand) {
    const k = contexto(o, rand);
    const salas = sortearSalas(k);
    if (salas.length < 3) {
      return null;
    }
    marcarSalas(k, salas);
    const { ent, ex, portas, entrada } = abrirEntrada(k, salas);
    const ligacoes = arvoreGeradora(k, salas, ent);
    acrescentarLacos(k, salas, ligacoes);
    const feitas = abrirCorredores(k, salas, ligacoes, portas);
    const ordem = ordemDeAlcance(salas, feitas, ent);
    const { numeradas, num, porN } = numerarSalas(k, salas, ordem, feitas);
    const portasFinais = sortearSecretas(k, portas, num, porN);
    const becos = abrirBecos(k, numeradas, ex);
    if (o.col) {
      colocarColunas(k, numeradas);
    }
    const escadas = o.esc ? colocarEscadas(k, numeradas) : [];
    return {
      W: k.W,
      H: k.H,
      g: k.g,
      salas: numeradas,
      portas: portasFinais,
      becos,
      escadas,
      entrada,
      tipo: "masmorra",
    };
  }

  /* ===== caverna: autômato celular ===== */

  function semearCaverna(o, rand) {
    const { W, H } = o;
    const g = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        g[y * W + x] = dentro(o, x, y) && rand() < 0.47 ? 1 : 0;
      }
    }
    return g;
  }

  function contarRocha(g, W, x, y) {
    let rocha = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (g[(y + dy) * W + x + dx] === 0) {
          rocha++;
        }
      }
    }
    return rocha;
  }

  /* Uma rodada do autômato: poucas rochas em volta viram piso. */
  function suavizar(o, g) {
    const { W, H } = o;
    const novo = new Uint8Array(W * H);
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const piso = dentro(o, x, y) && contarRocha(g, W, x, y) < 5;
        novo[y * W + x] = piso ? 1 : 0;
      }
    }
    return novo;
  }

  /* Pinta cada região de piso com um número; devolve também os tamanhos. */
  function regioes(o, g) {
    const { W, H } = o;
    const comp = new Int16Array(W * H).fill(-1);
    const tamanhos = [];
    for (let i = 0; i < W * H; i++) {
      if (g[i] && comp[i] < 0) {
        tamanhos.push(inundar(o, g, comp, i, tamanhos.length));
      }
    }
    return { comp, tamanhos };
  }

  function inundar(o, g, comp, inicio, numero) {
    const { W, H } = o;
    const pilha = [inicio];
    comp[inicio] = numero;
    let total = 0;
    while (pilha.length) {
      const j = pilha.pop();
      total++;
      const x = j % W;
      const y = (j / W) | 0;
      for (const [dx, dy] of D4) {
        const nx = x + dx;
        const ny = y + dy;
        const vai = nx >= 0 && ny >= 0 && nx < W && ny < H;
        if (vai && g[ny * W + nx] && comp[ny * W + nx] < 0) {
          comp[ny * W + nx] = numero;
          pilha.push(ny * W + nx);
        }
      }
    }
    return total;
  }

  /* Pontos bem espalhados: sempre o mais distante de todos os anteriores. */
  function pontosDasAreas(o, celulas, sul) {
    const pontos = [sul];
    const alvo = { p: 6, m: 10, g: 15 }[o.tam];
    while (pontos.length < alvo) {
      let melhor = null;
      for (const c of celulas) {
        const dists = pontos.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1]));
        const d = Math.min(...dists);
        if (!melhor || d > melhor[0]) {
          melhor = [d, c];
        }
      }
      if (melhor[0] < 7) {
        break;
      }
      pontos.push(melhor[1]);
    }
    return pontos;
  }

  function tamanhoDasAreas(celulas, pontos) {
    const area = pontos.map(() => 0);
    for (const [x, y] of celulas) {
      let melhor = 0;
      let menor = 1e9;
      pontos.forEach((p, i) => {
        const d = Math.hypot(p[0] - x, p[1] - y);
        if (d < menor) {
          menor = d;
          melhor = i;
        }
      });
      area[melhor]++;
    }
    return area;
  }

  function montarCaverna(o, g, comp, grande) {
    const { W, H } = o;
    for (let i = 0; i < W * H; i++) {
      g[i] = comp[i] === grande ? 1 : 0;
    }
    const celulas = [];
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (g[y * W + x]) {
          celulas.push([x, y]);
        }
      }
    }
    let sul = celulas[0];
    for (const c of celulas) {
      if (c[1] > sul[1]) {
        sul = c;
      }
    }
    const pontos = pontosDasAreas(o, celulas, sul);
    // Entrada: corredor reto do ponto mais ao sul até a borda.
    for (let y = sul[1]; y < H; y++) {
      g[y * W + sul[0]] = 2;
    }
    const area = tamanhoDasAreas(celulas, pontos);
    const longe = (i) => {
      return Math.hypot(pontos[i][0] - sul[0], pontos[i][1] - sul[1]);
    };
    const ordem = pontos.map((p, i) => i).sort((a, b) => longe(a) - longe(b));
    const salas = ordem.map((i, n) => ({
      n: n + 1,
      lx: pontos[i][0],
      ly: pontos[i][1],
      area: area[i],
      portas: 0,
      secretas: 0,
      lig: [],
    }));
    const entrada = { x: sul[0], y: H - 1 };
    return {
      W,
      H,
      g,
      salas,
      portas: [],
      becos: [],
      escadas: [],
      entrada,
      tipo: "caverna",
    };
  }

  function tentarCaverna(o, rand) {
    const { W, H } = o;
    let g = semearCaverna(o, rand);
    for (let rodada = 0; rodada < 5; rodada++) {
      g = suavizar(o, g);
    }
    const { comp, tamanhos } = regioes(o, g);
    if (!tamanhos.length) {
      return null;
    }
    const grande = tamanhos.indexOf(Math.max(...tamanhos));
    const minimo = W * H * (o.forma === "cross" ? 0.07 : 0.13);
    if (tamanhos[grande] < minimo) {
      return null;
    }
    return montarCaverna(o, g, comp, grande);
  }

  function caverna(o, rand) {
    for (let tentativa = 0; tentativa < 12; tentativa++) {
      const mapa = tentarCaverna(o, rand);
      if (mapa) {
        return mapa;
      }
    }
    return null;
  }

  /* ===== desenho ===== */

  // Tinta e papel fixos, iguais nos dois temas: o mapa sai sempre imprimível.
  const TINTA = {
    papel: "#efe6d8",
    tinta: "#18162e",
    suave: "#cfc3b2",
    sombra: "#d9ccb8",
    rascunho: "#4e345b",
  };
  // Pixels por quadrado: a imagem sai nítida mesmo reduzida na tela.
  const CEL = 32;
  const FAMILIA = '"Barlow Semi Condensed", Inter, sans-serif';

  const fonte = (peso, tamanho) => `${peso} ${tamanho}px ${FAMILIA}`;

  // Distância (em quadrados) até o piso, para a hachura ficar perto das
  // paredes.
  function distanciaAoPiso(m) {
    const { W, H, g } = m;
    const dist = new Int8Array(W * H).fill(99);
    const fila = [];
    for (let i = 0; i < W * H; i++) {
      if (g[i] === 1 || g[i] === 2) {
        dist[i] = 0;
        fila.push(i);
      }
    }
    for (let q = 0; q < fila.length; q++) {
      const i = fila[q];
      if (dist[i] >= 6) {
        continue;
      }
      const x = i % W;
      const y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          const dentroDoMapa = nx >= 0 && ny >= 0 && nx < W && ny < H;
          if (dentroDoMapa && dist[ny * W + nx] === 99) {
            dist[ny * W + nx] = dist[i] + 1;
            fila.push(ny * W + nx);
          }
        }
      }
    }
    return dist;
  }

  // Chance de um quadrado ter hachura e quantos traços recebe, pela distância.
  const CHANCE_DA_HACHURA = (d) => {
    if (d <= 2) {
      return 1;
    }
    return d === 3 ? 0.92 : d === 4 ? 0.62 : 0.3;
  };
  const TRACOS_DA_HACHURA = (d) => {
    if (d <= 2) {
      return 10;
    }
    return d === 3 ? 7 : d === 4 ? 4 : 2;
  };

  function traco(c, x, y, rand) {
    const px = (x + rand()) * CEL;
    const py = (y + rand()) * CEL;
    const a = (rand() < 0.5 ? 0.75 : -0.65) + (rand() - 0.5) * 0.9;
    const l = CEL * (0.22 + rand() * 0.32);
    c.beginPath();
    c.moveTo(px - (Math.cos(a) * l) / 2, py - (Math.sin(a) * l) / 2);
    c.lineTo(px + (Math.cos(a) * l) / 2, py + (Math.sin(a) * l) / 2);
    c.stroke();
  }

  /* Hachura nas rochas perto do piso. */
  function hachurar(c, m, rand) {
    const { W, H, g } = m;
    const dist = distanciaAoPiso(m);
    c.strokeStyle = TINTA.tinta;
    c.lineCap = "round";
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const d = dist[y * W + x];
        if (d === 0 || d > 5 || g[y * W + x] === 3) {
          continue;
        }
        const chance = CHANCE_DA_HACHURA(d) * (0.85 + ruido(x, y, 7) * 0.3);
        if (rand() > chance) {
          continue;
        }
        c.lineWidth = CEL * 0.06;
        for (let k = 0; k < TRACOS_DA_HACHURA(d); k++) {
          traco(c, x, y, rand);
        }
      }
    }
  }

  /* Piso com quadriculado. */
  function pisar(c, m, piso) {
    const { W, H } = m;
    c.fillStyle = TINTA.papel;
    c.strokeStyle = TINTA.suave;
    c.lineWidth = CEL * 0.035;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (piso(x, y)) {
          c.fillRect(x * CEL - 0.5, y * CEL - 0.5, CEL + 1, CEL + 1);
        }
      }
    }
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (piso(x, y)) {
          c.strokeRect(x * CEL, y * CEL, CEL, CEL);
        }
      }
    }
  }

  function desenharColunas(c, m) {
    const { W, H, g } = m;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (g[y * W + x] !== 3) {
          continue;
        }
        c.fillStyle = TINTA.sombra;
        c.fillRect(x * CEL, y * CEL, CEL, CEL);
        c.strokeStyle = TINTA.tinta;
        c.lineWidth = CEL * 0.08;
        const margem = CEL * 0.08;
        const lado = CEL * 0.84;
        c.strokeRect(x * CEL + margem, y * CEL + margem, lado, lado);
      }
    }
  }

  function desenharEscadas(c, m) {
    c.strokeStyle = TINTA.tinta;
    c.lineWidth = CEL * 0.06;
    for (const e of m.escadas) {
      for (let i = 0; i < e.w; i++) {
        for (let k = 1; k < 5; k++) {
          const yy = e.y * CEL + (k * CEL) / 5;
          c.beginPath();
          c.moveTo((e.x + i) * CEL + CEL * 0.1, yy);
          c.lineTo((e.x + i + 1) * CEL - CEL * 0.1, yy);
          c.stroke();
        }
      }
    }
  }

  /* Um trecho de parede, com vértices e meio levemente tortos. */
  function trecho(c, x1, y1, x2, y2) {
    const vertice = (x, y) => [
      x * CEL + (ruido(x, y, 1) - 0.5) * CEL * 0.1,
      y * CEL + (ruido(x, y, 2) - 0.5) * CEL * 0.1,
    ];
    const a = vertice(x1, y1);
    const b = vertice(x2, y2);
    const tremor = (n) => (ruido(x1 + x2, y1 + y2, n) - 0.5) * CEL * 0.07;
    const mx = (a[0] + b[0]) / 2 + tremor(3);
    const my = (a[1] + b[1]) / 2 + tremor(4);
    c.moveTo(a[0], a[1]);
    c.quadraticCurveTo(mx, my, b[0], b[1]);
  }

  /* Paredes: traço de caneta em cada lado do piso que dá para a rocha. */
  function desenharParedes(c, m, piso) {
    const { W, H } = m;
    c.strokeStyle = TINTA.tinta;
    c.lineWidth = CEL * 0.1;
    c.lineJoin = "round";
    c.beginPath();
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        if (!piso(x, y)) {
          continue;
        }
        const naEntrada = x === m.entrada.x && y === H - 1;
        if (!piso(x, y - 1)) {
          trecho(c, x, y, x + 1, y);
        }
        if (!piso(x, y + 1) && !naEntrada) {
          trecho(c, x, y + 1, x + 1, y + 1);
        }
        if (!piso(x - 1, y)) {
          trecho(c, x, y, x, y + 1);
        }
        if (!piso(x + 1, y)) {
          trecho(c, x + 1, y, x + 1, y + 1);
        }
      }
    }
    c.stroke();
  }

  function escreverS(c, x, y) {
    c.fillStyle = TINTA.tinta;
    c.font = fonte(700, CEL * 0.62);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText("S", x, y);
  }

  function desenharPorta(c, d) {
    const horiz = d.cy !== d.ry;
    const mx = ((d.cx + d.rx + 1) / 2) * CEL;
    const my = ((d.cy + d.ry + 1) / 2) * CEL;
    const comprida = CEL * 0.62;
    const grossa = CEL * 0.26;
    c.save();
    c.translate(mx, my);
    if (d.secret) {
      c.strokeStyle = TINTA.tinta;
      c.lineWidth = CEL * 0.1;
      c.beginPath();
      c.moveTo(horiz ? -CEL / 2 : 0, horiz ? 0 : -CEL / 2);
      c.lineTo(horiz ? CEL / 2 : 0, horiz ? 0 : CEL / 2);
      c.stroke();
      escreverS(c, (d.cx - d.rx) * CEL * 0.62, (d.cy - d.ry) * CEL * 0.62);
    } else {
      c.fillStyle = TINTA.papel;
      c.strokeStyle = TINTA.tinta;
      c.lineWidth = CEL * 0.07;
      const w = horiz ? comprida : grossa;
      const h = horiz ? grossa : comprida;
      c.fillRect(-w / 2, -h / 2, w, h);
      c.strokeRect(-w / 2, -h / 2, w, h);
    }
    c.restore();
  }

  function desenharBecoSecreto(c, b) {
    const sx = (b.x + 0.5 + b.dx * 0.72) * CEL;
    const sy = (b.y + 0.5 + b.dy * 0.72) * CEL;
    escreverS(c, sx, sy);
    c.strokeStyle = TINTA.tinta;
    c.lineWidth = CEL * 0.1;
    c.beginPath();
    const ex = (b.x + 0.5 + b.dx * 0.5) * CEL;
    const ey = (b.y + 0.5 + b.dy * 0.5) * CEL;
    if (b.dx) {
      c.moveTo(ex, ey - CEL / 2);
      c.lineTo(ex, ey + CEL / 2);
    } else {
      c.moveTo(ex - CEL / 2, ey);
      c.lineTo(ex + CEL / 2, ey);
    }
    c.stroke();
  }

  function desenharNumero(c, s) {
    const x = (s.lx + 0.5) * CEL;
    const y = (s.ly + 0.5) * CEL;
    c.fillStyle = TINTA.tinta;
    c.beginPath();
    c.arc(x, y, CEL * 0.52, 0, 7);
    c.fill();
    c.fillStyle = TINTA.papel;
    c.font = fonte(700, CEL * (s.n > 9 ? 0.55 : 0.7));
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(String(s.n), x, y + CEL * 0.03);
  }

  function desenharEntrada(c, m) {
    c.fillStyle = TINTA.tinta;
    c.font = fonte(700, CEL * 0.5);
    c.textAlign = "center";
    c.textBaseline = "bottom";
    c.fillText("ENTRADA", (m.entrada.x + 0.5) * CEL, (m.H - 1) * CEL - 4);
  }

  function desenharRodape(c, m, o, titulo, altura) {
    c.fillStyle = TINTA.rascunho;
    c.font = fonte(600, CEL * 0.5);
    c.textAlign = "left";
    c.textBaseline = "middle";
    const texto = `${titulo} · semente ${o.semente} · 1 quadrado ≈ 3 m`;
    c.fillText(texto, CEL * 0.6, m.H * CEL + altura / 2);
  }

  function desenhar(cv, m, o, titulo) {
    const { W, H, g } = m;
    const rand = sorteador(o.seedN ^ 0x9e3779b9);
    const rodape = CEL * 1.6;
    cv.width = W * CEL;
    cv.height = H * CEL + rodape;
    const c = cv.getContext("2d");
    c.fillStyle = TINTA.papel;
    c.fillRect(0, 0, cv.width, cv.height);
    const piso = (x, y) => {
      if (x < 0 || y < 0 || x >= W || y >= H) {
        return false;
      }
      return g[y * W + x] === 1 || g[y * W + x] === 2;
    };
    hachurar(c, m, rand);
    pisar(c, m, piso);
    desenharColunas(c, m);
    desenharEscadas(c, m);
    desenharParedes(c, m, piso);
    m.portas.forEach((d) => desenharPorta(c, d));
    m.becos.filter((b) => b.secret).forEach((b) => desenharBecoSecreto(c, b));
    m.salas.forEach((s) => desenharNumero(c, s));
    desenharEntrada(c, m);
    desenharRodape(c, m, o, titulo, rodape);
  }

  /* ===== a página: opções e geração ===== */

  let atual = null;
  let desc = null;
  let ambientes = [];
  let cancelar = null;

  const dizer = (texto) => {
    $("status").textContent = texto;
  };

  // Sem semente digitada, sorteia uma. Texto que não é número em base 36
  // vira número pelos seus caracteres.
  function sementeDe(texto) {
    if (!texto) {
      return novaSemente();
    }
    const numero = parseInt(texto, 36) >>> 0;
    if (numero) {
      return numero;
    }
    return [...texto].reduce((a, ch) => {
      return (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0;
    }, 7);
  }

  function opcoes() {
    const n = TAM[$("tam").value].n;
    const seedN = sementeDe($("seed").value.trim());
    return {
      tipo: $("tipo").value,
      tam: $("tam").value,
      W: n,
      H: n,
      disp: $("disp").value,
      forma: $("forma").value,
      corr: $("corr").value,
      becos: $("becos").value,
      secr: $("secr").value,
      esc: $("esc").checked,
      col: $("col").checked,
      seedN,
      semente: seedN.toString(36),
    };
  }

  const palavraDeSalas = (m) => (m.tipo === "caverna" ? "áreas" : "salas");

  function tituloPadrao(tipo) {
    return tipo === "caverna" ? "Caverna" : "Masmorra";
  }

  const infoDoMapa = (m, o) => {
    return `${m.salas.length} ${palavraDeSalas(m)} · semente ${o.semente}`;
  };

  /* Até 12 tentativas, cada uma com a sua própria sequência de sorteios. */
  function montarMapa(o) {
    const ehCaverna = o.tipo === "caverna";
    const minimo = ehCaverna
      ? 2
      : Math.max(3, Math.floor(TAM[o.tam].salas[0] * 0.5));
    for (let t = 0; t < 12; t++) {
      const semente = o.seedN + t * 7919;
      const rand = sorteador(semente);
      const tentativa = { ...o, seedN: semente };
      const fazer = ehCaverna ? caverna : masmorra;
      const mapa = fazer(tentativa, rand);
      if (mapa && mapa.salas.length >= minimo) {
        return mapa;
      }
    }
    return null;
  }

  function mostrarDesenho(m, o, titulo) {
    $("titulo").textContent = titulo;
    $("info").textContent = infoDoMapa(m, o);
    desenhar($("cv"), m, o, titulo);
    Gravar.entrar($("cv"));
  }

  function gerar() {
    const o = opcoes();
    const m = montarMapa(o);
    if (!m) {
      dizer(
        "Não consegui montar esse mapa. Tente de novo, ou mude o formato ou " +
          "o tamanho.",
      );
      return;
    }
    const env = ambienteAtual();
    const titulo = env ? env.nome : tituloPadrao(o.tipo);
    atual = { m, o, titulo };
    desc = null;
    mostrarDesenho(m, o, titulo);
    dizer("");
    if (env) {
      desc = descricaoDoLocal(env);
      if (!temChave()) {
        dizer(
          "Legenda montada com o ambiente. Para textos mais ricos, salve a " +
            "chave do Gemini (parte Local) ou use o botão abaixo.",
        );
      }
    }
    legenda();
    if (env && $("envSel").value !== "" && temChave()) {
      descrever(true);
    }
  }

  /* ===== legenda ===== */

  function porte(s) {
    if (s.area != null) {
      if (s.area < 40) {
        return "área pequena";
      }
      return s.area < 110 ? "área média" : "área grande";
    }
    const metros = s.w * s.h;
    if (metros <= 16) {
      return "sala pequena";
    }
    if (metros <= 36) {
      return "sala média";
    }
    return metros <= 64 ? "sala grande" : "salão";
  }

  function resumo(s) {
    const partes = [porte(s)];
    if (s.n === 1) {
      partes.push("entrada");
    }
    if (s.portas) {
      const plural = s.portas > 1 ? "s" : "";
      const secretas = s.secretas
        ? ` (${s.secretas} secreta${s.secretas > 1 ? "s" : ""})`
        : "";
      partes.push(`${s.portas} porta${plural}${secretas}`);
    }
    if (s.colunas) {
      partes.push("colunas");
    }
    if (s.escada) {
      partes.push("escada");
    }
    return partes.join(" · ");
  }

  function acharMonstro(nome) {
    const alvo = plain(nome);
    return monstros.find((x) => {
      return (
        plain(x.n) === alvo ||
        plain(x.en) === alvo ||
        plain(x.den || "") === alvo
      );
    });
  }

  function linhaDeInimigos(nomes) {
    const p = criar("p", "Inimigos: ");
    nomes.forEach((nome, i) => {
      const monstro = acharMonstro(nome);
      if (i) {
        p.append(", ");
      }
      if (!monstro) {
        p.append(nome);
        return;
      }
      const link = criar("a", monstro.n);
      link.href = "#";
      link.onclick = (ev) => {
        ev.preventDefault();
        Ficha.abrir(monstro);
      };
      p.append(link);
    });
    return p;
  }

  function nomeDaSala(s, d) {
    if (d && d.nome) {
      return d.nome;
    }
    if (s.n === 1) {
      return "Entrada";
    }
    return (atual.m.tipo === "caverna" ? "Área " : "Sala ") + s.n;
  }

  function itemDaLegenda(s) {
    const d = desc && desc.get(s.n);
    const item = criar("div", null, "leg");
    const cabeca = criar("div", null, "leg-h");
    cabeca.append(criar("b", `${s.n}. ${nomeDaSala(s, d)}`));
    cabeca.append(criar("small", resumo(s)));
    item.append(cabeca);
    if (!d) {
      return item;
    }
    if (d.descricao) {
      item.append(Cond.enfeitar(criar("p", d.descricao)));
    }
    if (d.inimigos && d.inimigos.length) {
      item.append(linhaDeInimigos(d.inimigos));
    }
    if (d.pergunta) {
      item.append(Cond.enfeitar(criar("p", d.pergunta, "note")));
    }
    if (d.segredo) {
      item.append(Cond.enfeitar(criar("p", "Segredo: " + d.segredo, "note")));
    }
    return item;
  }

  function legenda() {
    const lista = $("legenda");
    lista.textContent = "";
    for (const s of atual.m.salas) {
      lista.append(itemDaLegenda(s));
    }
    if (desc && desc.titulo) {
      lista.prepend(criar("p", desc.titulo, "desc"));
    }
  }

  /* ===== ambientes salvos ===== */

  function ambienteAtual() {
    const v = $("envSel").value;
    return v === "" || !ambientes[+v] ? Mesa.env : ambientes[+v].data;
  }

  function carregarAmbientes(itens, estado) {
    const seletor = $("envSel");
    const escolhido = seletor.value;
    ambientes = itens.filter((it) => it.data && it.data.nome);
    seletor.textContent = "";
    const atualOpcao = criar("option", "O local atual");
    atualOpcao.value = "";
    seletor.append(atualOpcao);
    ambientes.forEach((it, i) => {
      const op = criar("option", `${it.data.nome} · Tier ${it.data.tier}`);
      op.value = i;
      seletor.append(op);
    });
    seletor.value = escolhido && ambientes[+escolhido] ? escolhido : "";
    $("envHint").textContent = ambientes.length
      ? "Com um ambiente escolhido, o Gemini descreve cada sala usando o " +
        "clima, os perigos e os adversários dele."
      : "Os ambientes que você salvar aparecem aqui. " + estado;
  }

  function mudouTipo() {
    for (const e of document.querySelectorAll(".so-masmorra")) {
      e.hidden = $("tipo").value === "caverna";
    }
  }

  const TERRENOS_DE_MASMORRA = ["subterraneo", "ruinas", "cidade"];

  function aoEscolherAmbiente() {
    const env = ambienteAtual();
    if (env) {
      const subterraneo = TERRENOS_DE_MASMORRA.includes(env.terreno);
      $("tipo").value = subterraneo ? "masmorra" : "caverna";
      mudouTipo();
    }
    if (!atual) {
      return;
    }
    const titulo = env ? env.nome : tituloPadrao(atual.m.tipo);
    atual.titulo = titulo;
    $("titulo").textContent = titulo;
    desenhar($("cv"), atual.m, atual.o, titulo);
    desc = env ? descricaoDoLocal(env) : null;
    legenda();
    if (!env) {
      return;
    }
    dizer(temChave() ? "" : "Legenda montada com o ambiente.");
    if ($("envSel").value !== "" && temChave()) {
      descrever(true);
    }
  }

  /* ===== legenda sem IA, só com o ambiente escolhido ===== */

  const SALA_VAZIA = () => ({
    nome: "",
    descricao: "",
    inimigos: [],
    segredo: "",
  });

  const duasFrases = (t) => {
    return String(t || "")
      .split(/(?<=[.!?])\s+/)
      .slice(0, 2)
      .join(" ");
  };

  function corretor(env) {
    try {
      return Forja.fixer(env);
    } catch {
      return (x) => x;
    }
  }

  /* Cada habilidade do ambiente vai para uma sala, espalhadas pelo mapa. */
  function espalharHabilidades(env, resto, mapa) {
    const fix = corretor(env);
    const habilidades = env.habilidades || [];
    habilidades.forEach((h, i) => {
      const total = Math.max(1, habilidades.length);
      const posicao = ((i + 0.5) * resto.length) / total;
      const s = resto[Math.min(resto.length - 1, Math.floor(posicao))];
      if (!s || mapa.has(s.n)) {
        return;
      }
      mapa.set(s.n, {
        nome: h.nome,
        descricao: String(fix(h.texto || "")),
        pergunta: h.perguntas ? String(fix(h.perguntas)) : "",
        inimigos: [],
        segredo: "",
      });
    });
  }

  /* O adversário mais forte fica na última sala; os outros, de duas em duas. */
  function espalharAdversarios(env, resto, mapa) {
    const todos = (env.adversarios || [])
      .map((k) => Forja.byEn(monstros, k))
      .filter(Boolean);
    if (!todos.length || !resto.length) {
      return;
    }
    const pontos = (x) => Forja.POINTS[x.r] || 0;
    const forte = todos.slice().sort((a, b) => pontos(b) - pontos(a))[0];
    const ultimo = resto[resto.length - 1];
    const outros = todos.filter((x) => x !== forte);
    resto.forEach((s, i) => {
      const d = mapa.get(s.n) || SALA_VAZIA();
      mapa.set(s.n, d);
      if (s === ultimo) {
        d.inimigos = [forte.n, ...(outros[0] ? [outros[0].n] : [])];
      } else if (i % 2 === 0 && outros.length) {
        d.inimigos = [outros[((i / 2) % outros.length) | 0].n];
      }
    });
  }

  function descricaoDoLocal(env) {
    const { salas } = atual.m;
    const mapa = new Map();
    mapa.set(1, {
      nome: "Entrada",
      descricao: duasFrases(env.descricao) || env.nome,
      inimigos: [],
      segredo: "",
    });
    const resto = salas.filter((s) => s.n > 1).sort((a, b) => a.n - b.n);
    espalharHabilidades(env, resto, mapa);
    espalharAdversarios(env, resto, mapa);
    for (const s of salas) {
      const d = mapa.get(s.n);
      if (s.secretas && d && !d.segredo) {
        d.segredo =
          "há uma porta secreta aqui; quem procurar com cuidado a encontra.";
      }
    }
    const saida = new Map(
      salas.map((s) => [s.n, mapa.get(s.n) || SALA_VAZIA()]),
    );
    saida.titulo = duasFrases(env.descricao) || env.nome;
    saida.local = true;
    return saida;
  }

  /* ===== descrições com o Gemini ===== */

  function linhasDoPedido(m, e) {
    const fix = corretor(e);
    const habilidades = (e.habilidades || [])
      .map((h) => {
        const texto = String(fix(h.texto || "")).slice(0, 220);
        return `- ${h.nome} (${h.tipo}): ${texto}`;
      })
      .join("\n");
    const nomes = nomesPermitidos(e);
    const salas = m.salas
      .map((s) => {
        const lig = s.lig.length
          ? `; liga com ${[...new Set(s.lig)].join(", ")}`
          : "";
        return `${s.n}. ${resumo(s)}${lig}`;
      })
      .join("\n");
    const lugar =
      m.tipo === "caverna" ? "áreas de uma caverna" : "salas de uma masmorra";
    const impulsos = (e.impulsos || []).length
      ? `Impulsos do ambiente: ${e.impulsos.join(", ")}.`
      : "";
    const perigos = habilidades
      ? "Perigos e habilidades do ambiente (distribua pelas salas, sem " +
        `repetir tudo em todas):\n${habilidades}`
      : "";
    return [
      "Você é um mestre de Daggerheart preparando uma aventura. Descreva " +
        `as ${m.salas.length} ${lugar} do mapa abaixo, em português do Brasil.`,
      "",
      `Ambiente: ${e.nome}. ${e.descricao || ""}`,
      `Terreno: ${AMB[e.terreno] || "subterrâneo"}. Tier ${e.tier || 1}.`,
      impulsos,
      perigos,
      "",
      "Áreas do mapa (a 1 é a entrada; os números maiores ficam mais fundo):",
      salas,
      "",
      "Regras:",
      "- Cada área ganha um nome curto e uma descrição de 2 frases: o que se " +
        "vê, ouve ou sente, e o que há para fazer.",
      "- A área 1 deve ser tranquila. A de maior número deve ser o clímax.",
      "- Portas secretas e becos sem saída merecem um segredo ou recompensa; " +
        'use o campo "segredo" nessas áreas.',
      '- Em "inimigos" use SOMENTE nomes desta lista, copiados exatamente ' +
        `(ou deixe vazio): ${nomes.join("; ")}`,
      "- Nem toda área tem inimigos: deixe algumas com perigos, enigmas ou " +
        "descanso.",
      "",
      "Responda apenas com JSON:",
      '{"titulo":"uma frase de gancho para o mapa","salas":[{"n":1,' +
        '"nome":"","descricao":"","inimigos":[""],"segredo":""}]}',
    ];
  }

  /* Adversários do ambiente e, para completar, outros do terreno e tier. */
  function nomesPermitidos(e) {
    const nomes = (e.adversarios || []).map((k) => {
      const monstro = Forja.byEn(monstros, k);
      return monstro ? monstro.n : k;
    });
    if (!monstros.length) {
      return nomes;
    }
    const grupo = Forja.pool(monstros, e.terreno, +e.tier || 1);
    const sorteados = grupo.list.map((x) => x.n);
    for (const n of sorteados.sort(() => Math.random() - 0.5)) {
      if (nomes.length >= 24) {
        break;
      }
      if (!nomes.includes(n)) {
        nomes.push(n);
      }
    }
    return nomes;
  }

  function pedido() {
    const { m, o } = atual;
    const env = ambienteAtual();
    const padrao = {
      nome: tituloPadrao(o.tipo),
      descricao: "",
      terreno: "subterraneo",
      tier: 1,
    };
    return linhasDoPedido(m, env || padrao).join("\n");
  }

  const limpar = (x) => (typeof x === "string" ? x.trim() : "");

  function salaDaResposta(r) {
    const inimigos = Array.isArray(r.inimigos) ? r.inimigos : [];
    return [
      +r.n,
      {
        nome: limpar(r.nome),
        descricao: limpar(r.descricao),
        inimigos: inimigos.map(limpar).filter(Boolean),
        segredo: limpar(r.segredo),
      },
    ];
  }

  function lerResposta(resposta) {
    try {
      const inicio = resposta.indexOf("{");
      const fim = resposta.lastIndexOf("}") + 1;
      return JSON.parse(resposta.slice(inicio, fim));
    } catch {
      return null;
    }
  }

  /* Aplica a resposta da IA; false se ela não traz salas aproveitáveis. */
  function aplicar(resposta) {
    const j = lerResposta(resposta);
    if (!j || !Array.isArray(j.salas)) {
      return false;
    }
    // JSON válido com campos estranhos: o que não é sala é ignorado.
    const linhas = j.salas.filter((r) => {
      return r && typeof r === "object" && Number.isInteger(+r.n);
    });
    if (!linhas.length) {
      return false;
    }
    const antes = desc;
    desc = new Map(linhas.map(salaDaResposta));
    desc.titulo = limpar(j.titulo);
    if (antes && antes.local) {
      for (const [n, d] of antes) {
        if (!desc.has(n)) {
          desc.set(n, d);
        }
      }
    }
    legenda();
    return true;
  }

  function temChave() {
    try {
      return !!localStorage.getItem("gkey");
    } catch {
      return false;
    }
  }

  async function pedirNaMao(pedidoTexto) {
    try {
      await navigator.clipboard.writeText(pedidoTexto);
      dizer(
        "Sem chave do Gemini salva. Copiei o pedido: cole num chat de IA e " +
          "traga a resposta abaixo. (A chave se salva na parte Local.)",
      );
    } catch {
      $("resp").value = pedidoTexto;
      $("resp").select();
      dizer(
        "Copie o pedido selecionado, use numa IA e troque o texto pela " +
          "resposta.",
      );
    }
    $("manual").hidden = false;
  }

  function mensagemDeFalha(erro) {
    if (erro.name === "AbortError") {
      return "";
    }
    if (erro instanceof TypeError) {
      return (
        "Sem conexão com o Gemini. A legenda do ambiente continua valendo."
      );
    }
    return erro.message + " A legenda do ambiente continua valendo.";
  }

  async function descrever(automatico) {
    if (!atual) {
      return;
    }
    const pedidoTexto = pedido();
    const alvo = atual;
    if (!temChave()) {
      if (!automatico) {
        await pedirNaMao(pedidoTexto);
      }
      return;
    }
    if (cancelar) {
      cancelar.abort();
    }
    const meu = new AbortController();
    cancelar = meu;
    $("desc").disabled = true;
    $("stop").hidden = false;
    dizer("Escrevendo as descrições com o Gemini…");
    try {
      const resposta = await Forja.ask(pedidoTexto, meu.signal);
      if (alvo !== atual) {
        return;
      }
      if (aplicar(resposta)) {
        dizer("Pronto. Os números do mapa batem com a legenda.");
      } else {
        dizer(
          "A resposta veio incompleta. A legenda do ambiente continua " +
            "valendo; clique de novo para tentar outra vez.",
        );
      }
    } catch (erro) {
      dizer(mensagemDeFalha(erro));
    } finally {
      if (cancelar === meu) {
        $("desc").disabled = false;
        $("stop").hidden = true;
      }
    }
  }

  /* ===== baixar e copiar ===== */

  function baixarImagem() {
    if (!atual) {
      return;
    }
    $("cv").toBlob((blob) => {
      const nome = plain(atual.titulo).replace(/[^a-z0-9]+/g, "-");
      const link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = `mapa-${nome}-${atual.o.semente}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(link.href), 2000);
    });
  }

  async function copiarSemente() {
    if (!atual) {
      return;
    }
    try {
      await navigator.clipboard.writeText(atual.o.semente);
      $("copiar").textContent = "Copiada";
      Toast.sucesso("Semente copiada.", "copy");
    } catch {
      $("seed").value = atual.o.semente;
      $("seed").select();
    }
  }

  function textoDaLegenda() {
    const linhas = atual.m.salas.map((s) => {
      const d = desc && desc.get(s.n);
      const nome = (d && d.nome) || "Área " + s.n;
      let linha = `${s.n}. ${nome} (${resumo(s)})`;
      if (d) {
        linha += `\n   ${d.descricao}`;
        if (d.inimigos.length) {
          linha += `\n   Inimigos: ${d.inimigos.join(", ")}`;
        }
        if (d.segredo) {
          linha += `\n   Segredo: ${d.segredo}`;
        }
      }
      return linha;
    });
    const titulo = (desc && desc.titulo) || "";
    return [atual.titulo, titulo, ...linhas].filter(Boolean).join("\n");
  }

  async function copiarLegenda() {
    if (!atual) {
      return;
    }
    const conteudo = textoDaLegenda();
    try {
      await navigator.clipboard.writeText(conteudo);
      $("copiaLeg").textContent = "Copiada";
      Toast.sucesso("Legenda copiada.", "copy");
    } catch {
      $("resp").value = conteudo;
      $("manual").hidden = false;
      $("resp").select();
    }
  }

  /* ===== salvar e reabrir mapas ===== */

  // O piso vai gravado em "tipo:quantidade", seguido, para caber no banco.
  function comprimir(g) {
    const saida = [];
    let valor = g[0];
    let n = 0;
    for (const x of g) {
      if (x === valor) {
        n++;
      } else {
        saida.push(valor + ":" + n);
        valor = x;
        n = 1;
      }
    }
    saida.push(valor + ":" + n);
    return saida.join(",");
  }

  function descomprimir(texto, tamanho) {
    const g = new Uint8Array(tamanho);
    let i = 0;
    for (const par of texto.split(",")) {
      const [valor, n] = par.split(":").map(Number);
      g.fill(valor, i, i + n);
      i += n;
    }
    return g;
  }

  function paraGuardar() {
    const { m, o, titulo } = atual;
    const dados = {
      v: 1,
      titulo,
      o,
      m: { ...m, g: comprimir(m.g) },
      desc: desc ? [...desc] : null,
      descTitulo: desc ? desc.titulo || "" : "",
      local: !!(desc && desc.local),
      em: Date.now(),
    };
    return JSON.parse(JSON.stringify(dados));
  }

  const CAMPOS_DAS_OPCOES = [
    "tipo",
    "tam",
    "disp",
    "forma",
    "corr",
    "becos",
    "secr",
  ];

  function abrirSalvo(d) {
    const m = { ...d.m, g: descomprimir(d.m.g, d.m.W * d.m.H) };
    const o = d.o;
    atual = { m, o, titulo: d.titulo };
    desc = d.desc ? new Map(d.desc) : null;
    if (desc) {
      desc.titulo = d.descTitulo || "";
      desc.local = !!d.local;
    }
    for (const campo of CAMPOS_DAS_OPCOES) {
      if (o[campo]) {
        $(campo).value = o[campo];
      }
    }
    $("esc").checked = !!o.esc;
    $("col").checked = !!o.col;
    mudouTipo();
    mostrarDesenho(m, o, d.titulo);
    legenda();
    dizer(`Mapa aberto: ${d.titulo}.`);
    Mesa.ver($("cv"));
  }

  async function excluirSalvo(item, botao) {
    if (botao.textContent === "Excluir") {
      botao.textContent = "Confirmar";
      setTimeout(() => {
        if (botao.isConnected) {
          botao.textContent = "Excluir";
        }
      }, 3500);
      return;
    }
    try {
      await item.remove();
      Toast.info("Mapa excluído.", "del");
    } catch {
      Toast.erro("Não foi possível excluir. Tente de novo.", "del");
    }
  }

  function linhaDoSalvo(item) {
    const d = item.data;
    const palavra = palavraDeSalas(d.m);
    const tipo = d.m.tipo === "caverna" ? "caverna" : "masmorra";
    const linha = criar("div", null, "saved-row");
    const rotulo = `${d.titulo} · ${d.m.salas.length} ${palavra} · ${tipo}`;
    const abrir = criar("button", rotulo);
    const excluir = criar("button", "Excluir", "x");
    abrir.type = excluir.type = "button";
    abrir.title = d.em
      ? "Salvo em " + new Date(d.em).toLocaleString("pt-BR")
      : "";
    abrir.onclick = () => abrirSalvo(d);
    excluir.onclick = () => excluirSalvo(item, excluir);
    linha.append(abrir, excluir);
    return linha;
  }

  // Um mapa só entra na lista se tem o que é preciso para reabrir.
  function mapaValido(item) {
    const d = item.data;
    return !!(
      d &&
      d.o &&
      d.m &&
      typeof d.m.g === "string" &&
      Array.isArray(d.m.salas)
    );
  }

  function desenharSalvos(itens, estado) {
    $("savedNote").textContent = estado;
    const lista = $("salvos");
    lista.textContent = "";
    const validos = itens.filter(mapaValido);
    if (!validos.length) {
      const vazio = "Os mapas que você salvar aparecem aqui.";
      lista.append(criar("p", vazio, "hint"));
      return;
    }
    for (const item of validos) {
      lista.append(linhaDoSalvo(item));
    }
  }

  async function salvar(guardados) {
    if (!atual) {
      return;
    }
    const botao = $("salvar");
    botao.disabled = true;
    try {
      await guardados.add(paraGuardar());
      Toast.sucesso(`Mapa “${atual.titulo}” salvo.`, "save");
    } catch {
      Toast.erro(
        "Não foi possível salvar o mapa. Se você usa conta, rode o " +
          "banco.sql novo no Supabase (ele cria a tabela de mapas).",
        "save",
      );
    }
    botao.disabled = false;
  }

  /* ===== o local ativo ===== */

  /* Sem ambiente escolhido, o mapa segue o local: título e legenda. */
  function aoMudarLocal(env) {
    if ($("envSel").value !== "" || !atual) {
      return;
    }
    atual.titulo = env.nome;
    $("titulo").textContent = env.nome;
    desenhar($("cv"), atual.m, atual.o, env.nome);
    if (!desc || desc.local) {
      desc = descricaoDoLocal(env);
    }
    legenda();
  }

  // O bestiário carrega depois: refaz a legenda do local, que usa os
  // adversários dele.
  function refazerQuandoCarregar() {
    Forja.load().then(() => {
      setTimeout(() => {
        const env = Mesa.env;
        if (env && atual && (!desc || desc.local)) {
          desc = descricaoDoLocal(env);
          legenda();
        }
      });
    });
  }

  /* ===== início ===== */

  function ligar(guardados) {
    $("envSel").addEventListener("change", aoEscolherAmbiente);
    $("tipo").addEventListener("change", mudouTipo);
    mudouTipo();
    $("desc").onclick = () => descrever(false);
    $("stop").onclick = () => cancelar && cancelar.abort();
    $("mount").onclick = () => {
      dizer(
        aplicar($("resp").value)
          ? "Pronto."
          : "Não entendi a resposta. Cole o JSON completo.",
      );
    };
    $("gerar").onclick = gerar;
    $("png").onclick = baixarImagem;
    $("copiar").onclick = copiarSemente;
    $("copiaLeg").onclick = copiarLegenda;
    $("salvar").onclick = () => salvar(guardados);
    Menu.mais($("salvar").parentElement, [$("png"), $("copiar")]);
  }

  Conta.store("ambientes", "env", carregarAmbientes);
  const guardados = Conta.store("mapas", "dados", desenharSalvos);
  ligar(guardados);
  gerar();
  Mesa.ouvir(aoMudarLocal);
  refazerQuandoCarregar();
})();
