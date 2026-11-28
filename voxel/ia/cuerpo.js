/* ===================== CUERPOS QUE APRENDEN A MOVERSE =====================
   Un cuerpo es un conjunto de puntos con masa unidos por huesos (distancias fijas) y músculos (distancias que la red cambia).
   Física por posiciones (Verlet + restricciones): estable y barata, la misma en el entrenador (Node) y en el juego.
   Una red neuronal (2 capas ocultas, tanh) mira el cuerpo (inclinación, velocidad, largo de cada músculo, patas que tocan el suelo, un reloj)
   y decide cuánto contraer o estirar cada músculo. Se entrena con estrategias evolutivas en voxel/ia/entrenar.js.
   Este archivo se copia tal cual dentro de voxel/index.html (entre las marcas CUERPO-INICIO / CUERPO-FIN); una prueba exige que sean iguales. */
const CUERPO = (() => {
  const G = -9.8, DT = 1 / 60, SUB = 4, ITER = 6;
  /* ---- especies: puntos, huesos y músculos ---- */
  function cuadrupedo() {
    // perro mediano: tronco 0,6 m, patas 0,48 m. +z = adelante, +x = derecha
    const P = [], B = [], M = [], idx = {};
    const pt = (n, x, y, z, m) => { idx[n] = P.length; P.push({ n, x, y, z, m }); };
    pt('cadI', -.12, .52, -.28, 3); pt('cadD', .12, .52, -.28, 3); pt('homI', -.12, .52, .28, 3); pt('homD', .12, .52, .28, 3);
    pt('lomoT', 0, .64, -.28, 2); pt('lomoD', 0, .64, .28, 2); pt('cab', 0, .72, .48, 2);
    const T = ['cadI', 'cadD', 'homI', 'homD', 'lomoT', 'lomoD', 'cab'];
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) B.push([idx[T[i]], idx[T[j]]]);
    const PATAS = [['cadI', 'homI', -1], ['cadD', 'homD', 1], ['homI', 'cadI', -1], ['homD', 'cadD', 1]];
    const nom = ['TI', 'TD', 'DI', 'DD']; // trasera/delantera, izquierda/derecha
    PATAS.forEach(([raiz, otro, lado], k) => {
      const r = P[idx[raiz]];
      pt('rod' + nom[k], r.x + lado * .02, .28, r.z + (k < 2 ? .04 : -.02), 1); pt('pie' + nom[k], r.x + lado * .02, .03, r.z, .6);
      B.push([idx[raiz], idx['rod' + nom[k]]], [idx['rod' + nom[k]], idx['pie' + nom[k]]]);
      // tres músculos por pata: adelante/atrás (desde la otra punta del tronco), afuera/adentro (desde el lomo) y doblar la rodilla (cadera a pie)
      M.push([idx[otro], idx['rod' + nom[k]]], [idx[k < 2 ? 'lomoT' : 'lomoD'], idx['rod' + nom[k]]], [idx[raiz], idx['pie' + nom[k]]]);
    });
    return { nombre: 'cuadrúpedo', P, B, M, idx, pies: nom.map(n => idx['pie' + n]), tronco: T.map(n => idx[n]), cola: idx.cadI, frente: idx.homI };
  }
  const ESPECIES = { cuadrupedo };

  /* ---- estado físico ---- */
  function crear(esp, x0, z0, suelo, rumbo) {
    const D = ESPECIES[esp](), n = D.P.length, ca = Math.cos(rumbo || 0), sa = Math.sin(rumbo || 0);
    const X = new Float64Array(n * 3), O = new Float64Array(n * 3), W = new Float64Array(n);
    /* altura: la más alta del suelo bajo el cuerpo, para que ningún punto nazca enterrado en una ladera */
    let y0 = -1e9; const sl = suelo || (() => 0);
    D.P.forEach(p => { const x = p.x * ca + p.z * sa, z = -p.x * sa + p.z * ca; y0 = Math.max(y0, sl(x0 + x, z0 + z) - p.y + .03); });
    y0 = Math.max(y0, sl(x0, z0));
    D.P.forEach((p, i) => { const x = p.x * ca + p.z * sa, z = -p.x * sa + p.z * ca; X[i * 3] = x0 + x; X[i * 3 + 1] = y0 + p.y; X[i * 3 + 2] = z0 + z; W[i] = 1 / p.m; });
    O.set(X);
    const len = (a, b) => Math.hypot(X[a * 3] - X[b * 3], X[a * 3 + 1] - X[b * 3 + 1], X[a * 3 + 2] - X[b * 3 + 2]);
    const BL = D.B.map(([a, b]) => len(a, b)), ML = D.M.map(([a, b]) => len(a, b));
    return { D, X, O, W, BL, ML, MT: ML.slice(), A: new Float64Array(D.M.length), t: 0, suelo: suelo || (() => 0), contacto: new Uint8Array(D.pies.length), mem: null, empuje: [0, 0, 0] };
  }
  function restr(X, W, a, b, L, k) {
    const ax = a * 3, bx = b * 3, dx = X[bx] - X[ax], dy = X[bx + 1] - X[ax + 1], dz = X[bx + 2] - X[ax + 2], d = Math.hypot(dx, dy, dz) || 1e-9, w = W[a] + W[b];
    const c = k * (d - L) / (d * w); X[ax] += dx * c * W[a]; X[ax + 1] += dy * c * W[a]; X[ax + 2] += dz * c * W[a]; X[bx] -= dx * c * W[b]; X[bx + 1] -= dy * c * W[b]; X[bx + 2] -= dz * c * W[b];
  }
  /* un cuadro de física (1/60 s en SUB pasos). act: un número entre -1 y 1 por músculo */
  function paso(C, act) {
    const { D, X, O, W } = C, n = W.length, h = DT / SUB;
    for (let m = 0; m < D.M.length; m++) { const a = Math.max(-1, Math.min(1, act[m])); C.A[m] = a; C.MT[m] += (C.ML[m] * (1 + .3 * a) - C.MT[m]) * .35; }
    for (let s = 0; s < SUB; s++) {
      for (let i = 0; i < n; i++) {
        const k = i * 3; for (let q = 0; q < 3; q++) { const v = (X[k + q] - O[k + q]) * .998 + (q === 1 ? G * h * h : 0) + C.empuje[q] * h * h; O[k + q] = X[k + q]; X[k + q] += v; }
      }
      for (let it = 0; it < ITER; it++) {
        for (let b = 0; b < D.B.length; b++) restr(X, W, D.B[b][0], D.B[b][1], C.BL[b], 1);
        for (let m = 0; m < D.M.length; m++) restr(X, W, D.M[m][0], D.M[m][1], C.MT[m], .5);
        for (let i = 0; i < n; i++) {
          const k = i * 3, g = C.suelo(X[k], X[k + 2]) + .02;
          if (X[k + 1] < g) { X[k + 1] = g; if (O[k + 1] < g) O[k + 1] = g; /* sin esto, un punto metido en el suelo salía disparado */ /* fricción: el punto apoyado casi no resbala */ X[k] = O[k] + (X[k] - O[k]) * .15; X[k + 2] = O[k + 2] + (X[k + 2] - O[k + 2]) * .15; }
        }
      }
    }
    C.empuje[0] = C.empuje[1] = C.empuje[2] = 0;
    for (let f = 0; f < D.pies.length; f++) { const k = D.pies[f] * 3; C.contacto[f] = X[k + 1] < C.suelo(X[k], X[k + 2]) + .05 ? 1 : 0; }
    C.t += DT;
  }
  /* centro, rumbo y ejes del tronco */
  function marco(C) {
    const { D, X } = C, T = D.tronco; let cx = 0, cy = 0, cz = 0;
    for (const i of T) { cx += X[i * 3]; cy += X[i * 3 + 1]; cz += X[i * 3 + 2]; } cx /= T.length; cy /= T.length; cz /= T.length;
    const p = n => [X[D.idx[n] * 3], X[D.idx[n] * 3 + 1], X[D.idx[n] * 3 + 2]], a = p('cadI'), b = p('cadD'), c = p('homI'), d = p('homD');
    let f = [(c[0] + d[0] - a[0] - b[0]) / 2, (c[1] + d[1] - a[1] - b[1]) / 2, (c[2] + d[2] - a[2] - b[2]) / 2], r = [(b[0] + d[0] - a[0] - c[0]) / 2, (b[1] + d[1] - a[1] - c[1]) / 2, (b[2] + d[2] - a[2] - c[2]) / 2];
    const nr = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    f = nr(f); r = nr(r); const u = nr([f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]]);
    return { c: [cx, cy, cz], f, r, u };
  }
  const NOBS = 3 + 3 + 3 + 1 + 3 + 12 + 4 + 2 + 2;
  /* lo que ve la red. dir = rumbo deseado (ángulo en el plano), vel = velocidad deseada (m/s) */
  function observar(C, dir, vel) {
    const M = marco(C), o = new Float64Array(NOBS); let i = 0;
    const prev = C.mem || { c: M.c, f: M.f, u: M.u }, vx = (M.c[0] - prev.c[0]) / DT, vy = (M.c[1] - prev.c[1]) / DT, vz = (M.c[2] - prev.c[2]) / DT;
    o[i++] = M.f[1]; o[i++] = M.r[1]; o[i++] = M.u[1];
    // velocidad en ejes del cuerpo
    o[i++] = (vx * M.f[0] + vy * M.f[1] + vz * M.f[2]) * .5; o[i++] = (vx * M.r[0] + vy * M.r[1] + vz * M.r[2]) * .5; o[i++] = vy * .5;
    // giro (cambio de los ejes)
    o[i++] = (M.f[1] - prev.f[1]) / DT * .1; o[i++] = (M.u[0] * M.f[2] - M.u[2] * M.f[0] - (prev.u[0] * prev.f[2] - prev.u[2] * prev.f[0])) / DT * .1; o[i++] = ((M.f[0] - prev.f[0]) * M.f[2] - (M.f[2] - prev.f[2]) * M.f[0]) / DT * .3;
    o[i++] = (M.c[1] - C.suelo(M.c[0], M.c[2]) - .55) * 3;
    // rumbo deseado respecto al cuerpo
    const hf = Math.atan2(M.f[0], M.f[2]); let da = dir - hf; da = Math.atan2(Math.sin(da), Math.cos(da)); o[i++] = Math.sin(da); o[i++] = Math.cos(da) - 1; o[i++] = vel;
    for (let m = 0; m < C.D.M.length; m++) o[i++] = (C.MT[m] / C.ML[m] - 1) * 4;
    for (let f = 0; f < 4; f++) o[i++] = C.contacto[f] * 2 - 1;
    o[i++] = Math.sin(C.t * 2 * Math.PI * 1.6); o[i++] = Math.cos(C.t * 2 * Math.PI * 1.6);
    o[i++] = 0; o[i++] = 0;
    C.mem = { c: M.c, f: M.f, u: M.u };
    return { o, M, v: [vx, vy, vz] };
  }
  /* red: NOBS → H → H → salidas, tanh. W es un Float32Array plano */
  const H = 48;
  function tam(nIn, nOut) { return nIn * H + H + H * H + H + H * nOut + nOut; }
  function red(W, x, nOut) {
    const nIn = x.length, h1 = new Float64Array(H), h2 = new Float64Array(H), y = new Float64Array(nOut); let k = 0;
    for (let j = 0; j < H; j++) { let s = 0; for (let i = 0; i < nIn; i++) s += W[k++] * x[i]; h1[j] = s; }
    for (let j = 0; j < H; j++) h1[j] = Math.tanh(h1[j] + W[k++]);
    for (let j = 0; j < H; j++) { let s = 0; for (let i = 0; i < H; i++) s += W[k++] * h1[i]; h2[j] = s; }
    for (let j = 0; j < H; j++) h2[j] = Math.tanh(h2[j] + W[k++]);
    for (let j = 0; j < nOut; j++) { let s = 0; for (let i = 0; i < H; i++) s += W[k++] * h2[i]; y[j] = s; }
    for (let j = 0; j < nOut; j++) y[j] = Math.tanh(y[j] + W[k++]);
    return y;
  }
  /* ¿se cayó? tronco muy bajo o volteado */
  function caido(C, M) { return M.u[1] < .45 || M.c[1] - C.suelo(M.c[0], M.c[2]) < .28; }
  return { crear, paso, observar, red, tam, caido, marco, NOBS, H, DT, ESPECIES };
})();
if (typeof module !== 'undefined') module.exports = CUERPO;
