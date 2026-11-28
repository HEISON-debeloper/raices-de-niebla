// Entrenador: estrategias evolutivas (OpenAI-ES con muestreo antitético, rangos y Adam) sobre la física de cuerpo.js.
// Uso: node voxel/ia/entrenar.js [generaciones] [--desde=perro.json] [--fase=1|2] [--salida=perro.json]
// Fase 1: caminar derecho a 0,8–1,6 m/s en llano. Fase 2: además girar hacia un rumbo, pendientes suaves y empujones.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const path = require('path'), fs = require('fs'), C = require('./cuerpo');
const NOUT = 12, NP = C.tam(C.NOBS, NOUT);

// azar con semilla (mulberry32) y gaussiano
function azar(s) { return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { const u = Math.max(1e-12, r()), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

/* un episodio: devuelve la recompensa total y medidas */
function episodio(W, sem, fase, largo) {
  // fase 3: cerros como los del juego (pendientes de hasta ~25 % y lomas de hasta 50 cm)
  const ip = fase > 2 ? .5 : .16, r = azar(sem), inc = fase > 1 ? (r() - .5) * ip : 0, inc2 = fase > 1 ? (r() - .5) * ip : 0;
  const A = fase > 1 ? r() * (fase > 2 ? .5 : .3) : 0, f1 = .6 + r() * .9, f2 = .6 + r() * .9, p1 = r() * 6.3, p2 = r() * 6.3, A2 = fase > 1 ? r() * .06 : 0;
  // fase 2: lomas (hasta 30 cm de alto cada 4–10 m) y rugosidad fina, como el relieve del juego
  const suelo = (x, z) => x * inc + z * inc2 + A * Math.sin(x * f1 + p1) * Math.sin(z * f2 + p2) + A2 * Math.sin(x * 4.1 + p2) * Math.sin(z * 3.7 + p1);
  const c = C.crear('cuadrupedo', 0, 0, suelo, 0);
  let dir = fase > 1 ? (r() - .5) * 2 * Math.PI : 0; const vel = fase > 1 ? .6 + r() * 1.6 : .8 + r() * .8;
  let prevA = null, R = 0, dist = 0, pasos = 0, cayo = 0, x0 = 0, z0 = 0, M0 = C.marco(c); x0 = M0.c[0]; z0 = M0.c[2];
  const N = Math.round(largo / C.DT), empT = fase > 1 ? Math.floor(r() * N) : -1;
  for (let t = 0; t < N; t++) {
    if (fase > 1 && t === Math.floor(N / 2)) dir += (r() - .5) * Math.PI * 1.6;
    if (t === empT) { const a = r() * 6.28; c.empuje[0] = Math.cos(a) * 60; c.empuje[2] = Math.sin(a) * 60; }
    const { o, M, v } = C.observar(c, dir, vel), a = C.red(W, o, NOUT);
    C.paso(c, a);
    if (t < 3) continue;
    const dx = Math.sin(dir), dz = Math.cos(dir), vd = v[0] * dx + v[2] * dz, vl = -v[0] * dz + v[2] * dx;
    let e = 0; for (let m = 0; m < NOUT; m++) e += a[m] * a[m];
    const hd = Math.atan2(M.f[0], M.f[2]); let da = dir - hd; da = Math.atan2(Math.sin(da), Math.cos(da));
    R += (.6 * Math.cos(da) + Math.min(vd, vel) - .5 * Math.max(0, vd - vel) - .3 * Math.abs(vl) + 1 * M.u[1] - .02 * e - .3 * Math.abs(M.f[1])) * C.DT;
    // estilo (fase 3): apoyar las patas (al menos 2 en el suelo la mayor parte del tiempo), sin saltar en una pata, sin moverse a tirones, tronco a su altura
    if (fase > 2) {
      let pies = 0; for (let f = 0; f < 4; f++) pies += c.contacto[f];
      let tir = 0; if (prevA) for (let m = 0; m < NOUT; m++) tir += (a[m] - prevA[m]) ** 2;
      const alt = M.c[1] - suelo(M.c[0], M.c[2]);
      let sat = 0; for (let m = 0; m < NOUT; m++) sat += Math.max(0, Math.abs(a[m]) - .85);
      R += (.8 * Math.min(vd, vel) + .6 * (pies >= 2 ? 1 : 0) - .3 * (pies === 0 ? 1 : 0) - .1 * tir - 1.5 * Math.abs(alt - .55) - .03 * e - .3 * sat) * C.DT;
    }
    prevA = a;
    pasos++;
    if (C.caido(c, M)) { cayo = 1; R -= 5; break; }
  }
  const M = C.marco(c); dist = Math.hypot(M.c[0] - x0, M.c[2] - z0);
  return { R, dist, t: pasos * C.DT, cayo };
}

if (!isMainThread) {
  parentPort.on('message', ({ th, sig, semRuido, ids, semEp, fase, nEp, largo }) => {
    const out = [];
    for (const i of ids) {
      const r = azar(semRuido + i * 7919), eps = new Float32Array(NP); for (let k = 0; k < NP; k++) eps[k] = gauss(r);
      const res = [];
      for (const s of [1, -1]) {
        const W = new Float32Array(NP); for (let k = 0; k < NP; k++) W[k] = th[k] + s * sig * eps[k];
        let R = 0; for (let e = 0; e < nEp; e++) R += episodio(W, semEp + e * 131, fase, largo).R;
        res.push(R / nEp);
      }
      out.push([i, res[0], res[1]]);
    }
    parentPort.postMessage(out);
  });
  return;
}

// ---------- hilo principal ----------
const args = process.argv.slice(2), opt = k => (args.find(a => a.startsWith('--' + k + '=')) || '').split('=')[1];
const GEN = +(args.find(a => /^\d+$/.test(a)) || 200), FASE = +(opt('fase') || 1), SAL = path.resolve(__dirname, opt('salida') || 'perro.json');
const PARES = 24, SIG = .04, LR = .015, NEP = 3, LARGO = FASE > 1 ? 10 : 8;
let th = new Float32Array(NP);
if (opt('desde')) th = Float32Array.from(JSON.parse(fs.readFileSync(path.resolve(__dirname, opt('desde')))).w);
else { const r = azar(1); let k = 0; const capa = (ni, no, esc) => { for (let i = 0; i < ni * no; i++) th[k++] = gauss(r) * esc / Math.sqrt(ni); k += no; };
  capa(C.NOBS, C.H, 1); capa(C.H, C.H, 1); capa(C.H, NOUT, .1); }
const mA = new Float32Array(NP), vA = new Float32Array(NP); let paso = 0;
const NW = 2, ws = Array.from({ length: NW }, () => new Worker(__filename));
const correr = msg => Promise.all(ws.map((w, j) => new Promise(res => { w.once('message', res); w.postMessage({ ...msg, ids: msg.ids.filter((_, i) => i % NW === j) }); }))).then(a => a.flat());
function evaluar(W, n, fase) { let R = 0, d = 0, t = 0, c = 0; for (let e = 0; e < n; e++) { const q = episodio(W, 99991 + e * 17, fase, LARGO); R += q.R; d += q.dist / q.t; t += q.t; c += q.cayo; } return { R: R / n, vel: d / n, caidas: c / n }; }
(async () => {
  const t0 = Date.now(); let mejor = -1e9;
  for (let g = 1; g <= GEN; g++) {
    const semRuido = g * 100003, semEp = g * 7777;
    const res = await correr({ th, sig: SIG, semRuido, ids: [...Array(PARES).keys()], semEp, fase: FASE, nEp: NEP, largo: LARGO });
    // rangos centrados en [-0.5, 0.5]
    const all = []; res.forEach(([i, a, b]) => { all.push([a, i, 1], [b, i, -1]); }); all.sort((x, y) => x[0] - y[0]);
    const grad = new Float32Array(NP);
    all.forEach(([R, i, s], rank) => { const u = rank / (all.length - 1) - .5, r = azar(semRuido + i * 7919); for (let k = 0; k < NP; k++) grad[k] += s * u * gauss(r); });
    paso++; const b1 = .9, b2 = .999;
    for (let k = 0; k < NP; k++) { const gk = grad[k] / (all.length * SIG) - .005 * th[k]; mA[k] = b1 * mA[k] + (1 - b1) * gk; vA[k] = b2 * vA[k] + (1 - b2) * gk * gk; th[k] += LR * (mA[k] / (1 - b1 ** paso)) / (Math.sqrt(vA[k] / (1 - b2 ** paso)) + 1e-8); }
    if (g % 10 === 0 || g === GEN) {
      const ev = evaluar(th, 8, FASE), medio = all.reduce((s, x) => s + x[0], 0) / all.length;
      console.log(`gen ${g} · recompensa media ${medio.toFixed(2)} · prueba: recompensa ${ev.R.toFixed(2)}, ${ev.vel.toFixed(2)} m/s, caídas ${(ev.caidas * 100).toFixed(0)} % · ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      if (ev.R > mejor) { mejor = ev.R; fs.writeFileSync(SAL, JSON.stringify({ especie: 'cuadrupedo', fase: FASE, gen: g, R: ev.R, vel: ev.vel, caidas: ev.caidas, nobs: C.NOBS, h: C.H, nout: NOUT, w: Array.from(th, v => +v.toFixed(4)) })); }
    }
  }
  ws.forEach(w => w.terminate());
})();
