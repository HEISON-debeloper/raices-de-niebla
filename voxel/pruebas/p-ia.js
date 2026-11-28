// Animales que aprendieron a moverse: el motor del juego es el mismo que el del entrenador, la red entrenada camina sin caerse y el perro funciona dentro del juego.
const fs = require('fs'), path = require('path'), { prueba, exigir, juego, r2, ARCHIVO } = require('./probar'), { bot } = require('./bot');
const IA = path.join(__dirname, '..', 'ia'), C = require(path.join(IA, 'cuerpo.js')), PERRO = JSON.parse(fs.readFileSync(path.join(IA, 'perro.json')));

prueba('ia: el juego trae el mismo motor de cuerpos y los mismos pesos que el entrenador', () => {
  const S = juego(), html = fs.readFileSync(ARCHIVO, 'utf8');
  const a = html.indexOf('/* CUERPO-INICIO */\n'), b = html.indexOf('/* CUERPO-FIN */');
  exigir(a > 0 && b > a, 'no están las marcas CUERPO-INICIO / CUERPO-FIN');
  exigir(html.slice(a + 20, b) === fs.readFileSync(path.join(IA, 'cuerpo.js'), 'utf8'), 'el motor copiado en el juego no es igual a voxel/ia/cuerpo.js');
  const w = S.ev('PESOS.perro.w');
  exigir(w.length === C.tam(C.NOBS, 12) && w.length === PERRO.w.length && w.every((v, i) => v === PERRO.w[i]), 'los pesos del perro en el juego no son los de voxel/ia/perro.json');
  return `motor idéntico, ${w.length} pesos (entrenado ${PERRO.gen} generaciones, fase ${PERRO.fase})`;
});

// episodio sin el juego: lomas y pendientes como las del entrenamiento de fase 2 (otras semillas que las de entrenamiento)
function correr(sem, opt) {
  let s = sem; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const inc = (r() - .5) * .16, inc2 = (r() - .5) * .16, A = r() * .3, f1 = .6 + r() * .9, f2 = .6 + r() * .9, p1 = r() * 6.3, p2 = r() * 6.3;
  const suelo = (x, z) => x * inc + z * inc2 + A * Math.sin(x * f1 + p1) * Math.sin(z * f2 + p2), c = C.crear('cuadrupedo', 0, 0, suelo, 0), W = Float32Array.from(PERRO.w);
  let dir = opt.giro ? (r() - .5) * 2 : 0, cayo = 0, recorrido = 0, err = 0, n = 0; const M0 = C.marco(c), N = 600;
  for (let t = 0; t < N; t++) {
    if (opt.empuje && t === 240) { const a = r() * 6.28; c.empuje[0] = Math.cos(a) * 60; c.empuje[2] = Math.sin(a) * 60; }
    const { o, M, v } = C.observar(c, dir, 1.2); C.paso(c, C.red(W, o, 12));
    if (t > 120) { recorrido += (v[0] * Math.sin(dir) + v[2] * Math.cos(dir)) * C.DT; const h = Math.atan2(M.f[0], M.f[2]); let d = dir - h; d = Math.atan2(Math.sin(d), Math.cos(d)); err += Math.abs(d); n++; }
    for (let i = 0; i < c.X.length; i++) if (!isFinite(c.X[i])) return { mal: 1 };
    if (C.caido(c, M)) { cayo = 1; break; }
  }
  return { cayo, vel: recorrido / ((N - 120) * C.DT), err: err / Math.max(1, n), mal: 0, M0 };
}

prueba('ia: el perro camina en lomas sin caerse, va hacia donde se le pide y aguanta empujones', () => {
  const res = { recto: [], giro: [], empuje: [] };
  for (let i = 0; i < 12; i++) { res.recto.push(correr(1000 + i, {})); res.giro.push(correr(2000 + i, { giro: 1 })); res.empuje.push(correr(3000 + i, { empuje: 1 })); }
  const caidas = k => res[k].filter(q => q.cayo).length, vel = k => res[k].filter(q => !q.cayo).reduce((s, q) => s + q.vel, 0) / Math.max(1, res[k].filter(q => !q.cayo).length);
  exigir(Object.values(res).flat().every(q => !q.mal), 'la física dio números inválidos');
  const txt = `recto: ${caidas('recto')}/12 caídas, ${r2(vel('recto'))} m/s · girando: ${caidas('giro')}/12 caídas, error de rumbo ${r2(res.giro.reduce((s, q) => s + q.err, 0) / 12)} rad · empujón: ${caidas('empuje')}/12 caídas`;
  exigir(caidas('recto') <= 1 && vel('recto') > .6, txt + ' · debería caminar a más de 0,6 m/s casi sin caerse');
  exigir(caidas('giro') <= 2 && res.giro.reduce((s, q) => s + q.err, 0) / 12 < .6, txt + ' · debería girar hacia el rumbo pedido');
  exigir(caidas('empuje') <= 4, txt + ' · debería aguantar la mayoría de los empujones');
  return txt;
});

prueba('ia: el perro camina apoyando las patas (no a saltitos en una sola pata)', () => {
  // v0.68 apoyaba 2 o más patas solo el 20 % del tiempo (saltitos); desde la v0.69 se exige al menos el 45 %
  const W = Float32Array.from(PERRO.w); let dos = 0, cero = 0, n = 0;
  for (let e = 0; e < 3; e++) { const c = C.crear('cuadrupedo', 0, 0); for (let t = 0; t < 600; t++) { const { o } = C.observar(c, 0, 1.2); C.paso(c, C.red(W, o, 12)); if (t > 120) { n++; const p = c.contacto.reduce((x, y) => x + y); if (p >= 2) dos++; if (!p) cero++; } } }
  const txt = `2 o más patas en el suelo ${Math.round(100 * dos / n)} % del tiempo, ninguna ${Math.round(100 * cero / n)} %`;
  exigir(dos / n >= .45 && cero / n <= .1, txt);
  return txt;
});

prueba('ia: el perro dentro del juego sigue al jugador por el relieve real', () => {
  const S = juego(), B = bot(S); B.poner(10, S.ev('hAt(10,24)') + .05, 24); S.ev('animQuitar();RS=5');
  S.document.getElementById('perroB').click(); exigir(S.ev('ANIM.length') === 1, 'el botón «Laboratorio: perro» no puso el perro');
  const d0 = S.ev('(function(){const M=CUERPO.marco(ANIM[0].C);return Math.hypot(M.c[0]-pl.x,M.c[2]-pl.z)})()');
  // el jugador camina 4 s y se queda quieto 6 s, tres veces (a paso normal es más rápido que el perro); al detenerse, el perro debe alcanzarlo
  let mal = 0, max = 0; const alc = [];
  for (let v = 0; v < 3; v++) {
    B.mirar(Math.cos(v * 2.1), Math.sin(v * 2.1)); B.tecla('KeyW', 1);
    for (let i = 0; i < 600; i++) { if (i === 240) B.tecla('KeyW', 0); S.cuadro(1 / 60); if (i % 30 === 0) { const q = S.ev('(function(){const M=CUERPO.marco(ANIM[0].C);return[Math.hypot(M.c[0]-pl.x,M.c[2]-pl.z),isFinite(M.c[0]+M.c[1]+M.c[2])?0:1,M.c[1]-hAt(M.c[0],M.c[2])]})()'); max = Math.max(max, q[0]); mal += q[1]; if (q[2] < -.3 || q[2] > 2) mal++; } }
    alc.push(S.ev('(function(){const M=CUERPO.marco(ANIM[0].C);return Math.hypot(M.c[0]-pl.x,M.c[2]-pl.z)})()'));
  }
  const fin = S.ev('(function(){const A=ANIM[0],M=CUERPO.marco(A.C);return{d:Math.hypot(M.c[0]-pl.x,M.c[2]-pl.z),lev:A.lev||0,inf:CAJA.informe()}})()');
  exigir(mal === 0, mal + ' muestras con el perro inválido, enterrado o volando');
  exigir(alc.filter(d => d < 6).length >= 2, `cuando el jugador se detiene, el perro debería alcanzarlo (a ${alc.map(r2).join(' / ')} m; máximo ${r2(max)} m)`);
  exigir(/animales Perro/.test(fin.inf), 'el Diagnóstico debe nombrar al perro');
  S.document.getElementById('empB').click(); B.esperar(5); const tras = S.ev('(function(){const M=CUERPO.marco(ANIM[0].C);return isFinite(M.c[0])})()'); exigir(tras, 'tras el empujón el perro quedó inválido');
  S.document.getElementById('perroB').click(); exigir(S.ev('ANIM.length') === 0 && S.ev('S.children.filter(g=>g.isGroup&&g.children.length===27).length') === 0, 'al quitar el perro debe desaparecer su malla');
  const c = B.caja(); exigir(!c.errores.length, 'errores: ' + c.errores.join(' · '));
  return `arrancó a ${r2(d0)} m; tras cada parada quedó a ${alc.map(r2).join(' / ')} m (máximo ${r2(max)} m), se levantó ${fin.lev} veces`;
});
