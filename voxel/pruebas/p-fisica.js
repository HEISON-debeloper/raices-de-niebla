// Física del personaje: caminar, caídas, lesiones, supervivencia, nado y excavar — todo con el bucle real del juego.
const { prueba, exigir, juego, r2 } = require('./probar'), { bot } = require('./bot');
const INI = [10, 24];
const suelo = (S, x, z) => S.ev(`hAt(${x},${z})`);

prueba('física: caminar y correr en la superficie', () => {
  const S = juego(), B = bot(S), res = [];
  for (const [nom, ang, correr] of [['norte', 0, 0], ['este', 1.57, 0], ['sur', 3.14, 1], ['oeste', 4.71, 1]]) {
    B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]); B.esperar(.2);
    const pts = []; for (let d = 2; d <= 24; d += 2) pts.push([INI[0] + Math.sin(ang) * d, INI[1] + Math.cos(ang) * d]);
    const r = B.andar(pts, { tmax: 30, correr }), c = B.caja();
    exigir(c.saltos === 0 && !c.errores.length, `${nom}: saltos ${c.saltos}, errores ${c.errores.join(' · ')}, notas ${c.notas.slice(-2).join(' | ')}`);
    exigir(r.trapo === 0 && r.heridas === 0, `${nom}: se cayó o se hirió caminando`);
    exigir(r.sube < .45 && r.mueve < 1, `${nom}: movimiento brusco (sube ${r2(r.sube)}, mueve ${r2(r.mueve)})`);
    const v = r.dist / r.t; exigir(v > (correr ? 1.6 : .9) && v < (correr ? 5.2 : 2.5), `${nom}: velocidad rara ${r2(v)} m/s`);
    if (!r.nado) exigir(Math.abs(r.fin[1] - suelo(S, r.fin[0], r.fin[2])) < .3, `${nom}: quedó a ${r2(r.fin[1] - suelo(S, r.fin[0], r.fin[2]))} m del suelo`);
    res.push(nom + ' ' + r2(v) + ' m/s');
  }
  return res.join(', ');
});

prueba('física: caídas (sin daño hasta ~5 m, heridas desde ~6 m)', () => {
  const S = juego(), B = bot(S), res = [];
  for (const [h, heridas, trapo] of [[2, 0, 0], [4, 0, 0], [4.8, 0, 0], [6.5, 1, 0], [9, 1, 1], [20, 1, 1]]) {
    B.poner(INI[0], suelo(S, ...INI) + h, INI[1]); let rag = 0, e;
    for (let t = 0; t < 5; t += 1 / 60) { S.cuadro(1 / 60); e = B.est(); if (e[6]) rag = 1; }
    const inj = S.ev('HP.inj.length');
    exigir((inj > 0) === !!heridas, `caída de ${h} m: heridas ${inj} (se esperaba ${heridas ? 'alguna' : 'ninguna'})`);
    exigir(rag === trapo, `caída de ${h} m: muñeco de trapo ${rag} (se esperaba ${trapo})`);
    exigir(isFinite(e[0] + e[1] + e[2]), `caída de ${h} m: posición inválida`);
    exigir(B.caja().errores.length === 0, `caída de ${h} m: errores ${B.caja().errores.join(' · ')}`);
    res.push(h + ' m → ' + inj + ' heridas');
  }
  return res.join(', ');
});

prueba('física: lesionado se sigue moviendo (cojea, se arrastra) y solo queda tirado si está inconsciente', () => {
  const S = juego(), B = bot(S);
  const mover = (seg) => { const a = B.est(); B.tecla('KeyW', 1); S.ev('yaw=0'); let rag = 0, e; for (let t = 0; t < seg; t += 1 / 60) { S.cuadro(1 / 60); e = B.est(); if (e[6]) rag++; } B.tecla('KeyW', 0); return { v: Math.hypot(e[0] - a[0], e[2] - a[2]) / seg, rag, e }; };
  B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]); B.esperar(.3);
  const sano = mover(3);
  B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]); S.ev(`HP.flags.add('paraplejia')`); B.esperar(.3);
  const arr = mover(4); exigir(arr.e[10] === 1 && arr.rag === 0, 'con paraplejia debería arrastrarse, no quedar tirado (arrastra ' + arr.e[10] + ', trapo ' + arr.rag + ')');
  exigir(arr.v > .12 && arr.v < 1, 'velocidad arrastrándose ' + r2(arr.v) + ' m/s (se esperaba entre 0,12 y 1)');
  B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]); S.ev('HP.vol=1800'); const inc = mover(4);
  exigir(inc.rag > 60 && inc.v < .8, 'sin sangre debería quedar inconsciente en el suelo (trapo ' + inc.rag + ', v ' + r2(inc.v) + ')');
  S.ev('healAll()'); const rec = mover(5); exigir(rec.v > 1 && rec.e[6] === 0, 'al curarse debería levantarse y caminar (v ' + r2(rec.v) + ', trapo ' + rec.e[6] + ')');
  return `sano ${r2(sano.v)} m/s · arrastrándose ${r2(arr.v)} m/s · inconsciente quieto · curado ${r2(rec.v)} m/s`;
});

prueba('física: sed, hambre y energía', () => {
  const S = juego(), B = bot(S); B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]);
  B.esperar(60); const q = S.ev('[HP.water,HP.food,HP.sta,STAT.fue,STAT.agi,STAT.vig]');
  exigir(q[0] < 99.5 && q[0] > 92 && q[1] < 99.8 && q[1] > 95, `tras 60 s quieto: agua ${r2(q[0])}, comida ${r2(q[1])}`);
  exigir(q.every(isFinite) && q[3] > 50 && q[4] > 50 && q[5] > 50, 'físico inválido ' + q.map(r2));
  // correr vacía la energía y entonces ya no puede correr
  B.tecla('KeyW', 1); S.ev('runOn=true;yaw=1'); let vmax = 0, vfin = 0, smin = 100, lento = 0; for (let t = 0; t < 40; t += 1 / 60) { S.cuadro(1 / 60); const e = B.est(), st = S.ev('HP.sta'); if (st < smin) smin = st; if (S.ev('HP.tired') && e[8] < 2.6) lento++; if (e[5]) { B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]); S.ev('runOn=true;HP.sta=3'); B.tecla('KeyW', 1); } vmax = Math.max(vmax, e[8]); vfin = e[8]; }
  const sta = smin; exigir(smin < 6, 'correr 40 s debería agotar la energía (mínimo ' + r2(smin) + ')');
  exigir(vmax > 3.2 && lento > 30, `agotado debería caminar un rato antes de volver a correr (máx ${r2(vmax)} m/s, ${lento} cuadros caminando cansado)`);
  B.tecla('KeyW', 0); S.ev('runOn=false'); B.esperar(12); exigir(S.ev('HP.sta') > 60, 'la energía debería recuperarse en reposo (' + r2(S.ev('HP.sta')) + ')');
  // sin agua: muere de deshidratación, no antes
  S.ev('HP.water=0.01;HP.tspeed=1'); B.esperar(5); exigir(!S.ev('HP.dead'), 'no debería morir a los 5 s de quedarse sin agua');
  S.ev('healAll()'); return `60 s: agua ${r2(q[0])} %, comida ${r2(q[1])} % · correr agota (mínimo ${r2(sta)}) y obliga a caminar`;
});

prueba('física: nadar, bucear y respirar', () => {
  const S = juego(), B = bot(S); S.document.getElementById('lakeB').click(); S.ev('healAll();clearInput()'); B.esperar(1.5);
  let e = B.est(); exigir(e[5] === 1, 'en el lago debería estar nadando'); const y0 = e[1];
  exigir(Math.abs(y0 - (5.1 - 1.5)) < .5, 'flotando debería quedar con la cabeza fuera (y=' + r2(y0) + ')');
  B.tecla('KeyW', 1); S.ev('yaw=2;pitch=.35'); const a = B.est(); B.esperar(4); e = B.est(); const d = Math.hypot(e[0] - a[0], e[2] - a[2]); exigir(d > 2.5, 'nadando 4 s avanzó solo ' + r2(d) + ' m');
  S.ev('pitch=1.25'); B.esperar(4); e = B.est(); exigir(e[9] === 1 && e[1] < y0 - 1, 'mirando abajo debería bucear (y=' + r2(e[1]) + ', bajo agua ' + e[9] + ')');
  const aire = S.ev('HP.air'); exigir(aire < 74, 'bajo el agua debería gastar aire (' + r2(aire) + ')');
  B.tecla('KeyW', 0); S.ev('upHeld=true;pitch=.35'); B.esperar(6); S.ev('upHeld=false'); B.esperar(3); e = B.est();
  exigir(e[9] === 0 && S.ev('HP.air') > aire, 'debería salir a respirar (bajo agua ' + e[9] + ', aire ' + r2(S.ev('HP.air')) + ')');
  const c = B.caja(); exigir(c.saltos === 0 && !c.errores.length, 'saltos ' + c.saltos + ' errores ' + c.errores.join(' · '));
  return `flota a y=${r2(y0)}, avanza ${r2(d)} m en 4 s, bucea y vuelve a respirar`;
});

prueba('física: excavar rehace el terreno y el piso baja', () => {
  const S = juego(), B = bot(S);
  // un sitio casi plano y seco (en una ladera, un hueco deja un escalón y es normal no poder salir caminando)
  const P = S.ev(`(function(){for(let r=3;r<60;r+=1.5)for(let a=0;a<6.28;a+=.25){const x=10+Math.cos(a)*r,z=24+Math.sin(a)*r;let mx=0;for(const[dx,dz]of[[2,0],[-2,0],[0,2],[0,-2],[4,0],[-1.5,0]])mx=Math.max(mx,Math.abs(hAt(x+dx,z+dz)-hAt(x,z)));if(mx<.25&&hAt(x,z)>WL+1)return[x,z]}})()`);
  exigir(P, 'no se encontró un sitio plano para la prueba'); const x0 = P[0] - 1.5, z = P[1];
  B.poner(x0, suelo(S, x0, z) + .05, z); B.esperar(.2);
  for (let i = 0; i < 600 && S.ev('TPEND') > 0; i++) { S.cuadro(1 / 60); S.workers(8); }
  const x = P[0], h = suelo(S, x, z);
  S.ev(`brush(new THREE.Vector3(${x},${h},${z}),.5,false,0)`); const pend = S.ev('TPEND'); S.cuadro(1 / 60);
  const g = S.ev(`groundAt(${x},${z},${h - .4})`); exigir(g !== null && g < h - .3, 'tras excavar el piso debería bajar (' + r2(g - h) + ' m)');
  let n = 0; while (n < 2000) { S.cuadro(1 / 60); S.workers(8); n++; if (S.ev('TPEND') === 0 && n > 5) break; }
  const st = S.ev(`(function(){let o=0;for(const t of TILES.values())if(t.dirty||t.busy)o++;return o})()`);
  exigir(S.ev('TPEND') === 0 && st === 0, `quedaron baldosas sin rehacer (${S.ev('TPEND')} pendientes, ${st} sucias)`);
  const r = B.andar([[x, z], [x + 2, z]], { tmax: 10 }), c = B.caja(); exigir(r.llego && c.saltos === 0 && r.trapo === 0, 'no pudo cruzar el hueco caminando (llegó ' + r.llego + ', saltos ' + c.saltos + ')');
  S.ev('EDITS.length=0;nearUpdate(true);dirtyAll();WINIT=false'); return 'hueco de 0,5 m: piso ' + r2(g - h) + ' m, se cruza caminando';
});

// La partida completa de los bots del Menú (la que el usuario corre en el teléfono), con la piel real del personaje.
prueba('bots: la partida de los bots del Menú termina sin errores ni saltos bruscos', async () => {
  const { crear } = require('./sim'), { ARCHIVO } = require('./probar');
  const S = crear({ archivo: ARCHIVO }); S.arrancar(); exigir(!S.errores.length, 'errores al arrancar: ' + S.errores.join(' · '));
  for (let i = 0; i < 3000 && (S.ev('TPEND') > 0 || i < 10); i++) { S.cuadro(1 / 60); S.workers(8); }
  S.document.getElementById('botB').click();
  let n = 0; while (S.ev('BOT.on') && n < 20000) { S.cuadro(1 / 60); S.workers(4); S.temporizadores(); if (n % 50 === 0) await new Promise(r => setImmediate(r)); n++; }
  for (let i = 0; i < 4000 && !S.ev('BOT.report'); i++) { S.avanzarReloj(300); S.temporizadores(); await new Promise(r => setImmediate(r)); }
  const rep = S.ev('BOT.report'); exigir(rep, 'los bots no terminaron (cuadros ' + n + ', escena ' + S.ev('BOT.i') + ', errores ' + S.errores.slice(0, 2).join(' · ') + ')');
  const c = S.ev('({s:CAJA.saltos,e:CAJA.e.slice(),n:CAJA.n.filter(a=>/SALTO|ERROR/.test(a[1])).map(a=>a[1])})');
  exigir(c.s === 0 && !c.e.length, 'caja negra: ' + c.s + ' saltos, errores ' + c.e.join(' · ') + ' · ' + c.n.slice(0, 3).join(' | '));
  exigir(/Bajar a una cueva/.test(rep) && /Caminar por un túnel/.test(rep) && /Caminar por el bosque/.test(rep), 'faltan escenas (cueva, túnel o bosque) en el informe');
  exigir(/Errores durante la partida: 0/.test(rep), 'el informe de los bots anotó errores: ' + (rep.match(/Errores durante la partida: \d+/) || [''])[0]);
  const nan = (rep.match(/\| (\d+)$/gm) || []).filter(x => !/\| 0$/.test(x)).length; exigir(nan === 0, 'la revisión de anatomía encontró NaN');
  return n + ' cuadros · ' + rep.split('\n').filter(l => /^(Bajar|Caminar por un túnel|PIEL)/.test(l)).join(' · ').slice(0, 260);
}, { lento: true });

prueba('caja negra: detecta saltos bruscos y números inválidos, y arma el diagnóstico', () => {
  const S = juego(), B = bot(S); B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]); B.esperar(1);
  exigir(B.caja().saltos === 0, 'no debería haber saltos en reposo');
  // el diagnóstico en estado sano
  S.document.getElementById('diagB').click(); let d = S.document.getElementById('diag').innerHTML;
  exigir(/DIAGNÓSTICO/.test(d) && /REVISIÓN: todo bien/.test(d) && /ÚLTIMOS 12 s/.test(d), 'el diagnóstico en estado sano debería decir «todo bien»: ' + d.replace(/<[^>]+>/g, ' ').slice(0, 300));
  // un salto que nadie pidió (sin pasar por tp)
  S.ev('pl.x+=6'); S.cuadro(1 / 60); let c = B.caja(); exigir(c.saltos === 1 && c.errores.length === 1 && S.document.getElementById('aviso').style.display === 'block', 'un salto de 6 m sin tp() debería anotarse y avisar (saltos ' + c.saltos + ')');
  // un salto pedido (tp) no cuenta
  S.ev(`tp(pl.x+9,hAt(pl.x+9,pl.z)+.05,pl.z,'prueba')`); B.esperar(.3); exigir(B.caja().saltos === 1, 'mover con tp() no es un error');
  // posición inválida: vuelve al último punto bueno
  S.ev('pl.y=NaN'); S.cuadro(1 / 60); const e = B.est(); c = B.caja(); exigir(isFinite(e[0] + e[1] + e[2]) && c.errores.some(x => /posición inválida/.test(x)), 'una posición NaN debería corregirse y anotarse');
  S.ev('HP.water=NaN'); S.cuadro(1 / 60); exigir(isFinite(S.ev('HP.water')), 'salud NaN debería corregirse');
  S.document.getElementById('diagB').click(); d = S.document.getElementById('diag').innerHTML; exigir(/problema\(s\)/.test(d) && /ERRORES:/.test(d) && /SALTO BRUSCO/.test(d), 'el diagnóstico debería listar los problemas');
  // un error de programa dentro del bucle no detiene el juego
  S.ev('const _p=physics;physics=function(dt){physics=_p;throw new Error("fallo de prueba")}'); S.cuadro(1 / 60); const antes = B.est(); B.tecla('KeyW', 1); B.esperar(1); B.tecla('KeyW', 0);
  exigir(B.caja().errores.some(x => /en juego: fallo de prueba/.test(x)), 'el error del bucle debería quedar anotado con su etapa'); exigir(Math.hypot(B.est()[0] - antes[0], B.est()[2] - antes[2]) > .5, 'tras un error el juego debería seguir andando');
  S.errores.length = 0; B.poner(INI[0], suelo(S, ...INI) + .05, INI[1]);
  return 'salto sin tp() avisado, tp() aceptado, NaN corregido, error de bucle anotado y el juego siguió';
});
