// Cuevas: reglas de estructura (sin pozos, pendientes caminables, techo alto, nunca bajo el agua) medidas sobre la densidad real.
const { prueba, exigir, juego, r2 } = require('./probar'), { bot } = require('./bot');

function recorrerRegiones(S, radio, f) { for (let rx = -radio; rx <= radio; rx++) for (let rz = -radio; rz <= radio; rz++) f(rx, rz); }

function estructura(S, radio, semilla) {
  if (semilla) S.ev(`SEED=${semilla};LCACHE.clear();CAVEC.clear();CNODE.clear();CLINK.clear();CMOUTH.clear()`);
  const R = S.ev(`(function(radio){
    const out={piezas:0,tuneles:0,bocas:0,regiones:0,caracoles:0,pendMax:0,pozos:[],bajos:[],saltos:[],agua:[],hondo:1e9,somero:-1e9,sinEnlace:0,enlaces:0,salidaMala:[]};
    const piso=(x,y0,z)=>{let y=y0+.9;if(dens(x,y,z)>0)return null;while(y>y0-12&&dens(x,y-.05,z)<=0)y-=.05;return y};
    /* índice espacial de todas las piezas (celdas de 16 m) para que cada consulta de densidad mire solo las cercanas */
    const HG=new Map(),hk=(i,j)=>i*100003+j;for(let rx=-radio-1;rx<=radio+1;rx++)for(let rz=-radio-1;rz<=radio+1;rz++)for(const e of caveRegion(rx,rz)){const k=hk(Math.floor(e.x/16),Math.floor(e.z/16));if(!HG.has(k))HG.set(k,[]);HG.get(k).push(e)}
    const cerca=(x,z)=>{const o=[],i=Math.floor(x/16),j=Math.floor(z/16);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const L=HG.get(hk(i+a,j+b));if(L)for(const e of L)o.push(e)}return o};
    for(let rx=-radio;rx<=radio;rx++)for(let rz=-radio;rz<=radio;rz++){out.regiones++;const L=caveRegion(rx,rz),n=caveNode(rx,rz);out.hondo=Math.min(out.hondo,n.y);out.somero=Math.max(out.somero,n.y);
      for(const d of[0,1]){const K=caveLink(rx,rz,d);if(chh(rx,rz,9+d,9+d)<.8){out.enlaces++;if(!K.length)out.sinEnlace++;else{out.tuneles++;if(K.hel)out.caracoles++}}}
      const M=caveMouth(rx,rz);if(M.length)out.bocas++;
      const porTunel=new Map();for(const e of L){out.piezas++;if(!porTunel.has(e.tu))porTunel.set(e.tu,[]);porTunel.get(e.tu).push(e)}
      for(const [tu,E] of porTunel){const lateral=tu.endsWith('+');
        for(let i=0;i<E.length;i++){const e=E[i],hs=hAt(e.x,e.z);setNear(cerca(e.x,e.z));
          /* pendiente entre piezas seguidas del mismo túnel */
          if(i&&!lateral&&tu[0]!=='R'){const a=E[i-1],dd=Math.hypot(e.x-a.x,e.z-a.z);if(dd>1.3)out.saltos.push([tu,i,r(dd)]);const sl=Math.abs(e.fl-a.fl)/Math.max(.3,dd);if(sl>out.pendMax&&!(e.fl+.6>hs)){out.pendMax=sl;out.pendDonde=[tu,i]}}
          const abierta=e.fl+.6>hs;/* pieza de la boca que ya asoma */
          /* piso real bajo el centro: ni pozo ni escalón */
          if(!abierta){const f=piso(e.x,e.fl,e.z);if(f===null||f<e.fl-.45||f>e.fl+.4)out.pozos.push([tu,i,r(e.x),r(e.fl),r(e.z),f===null?'tapada':r(f-e.fl)]);
            else if(!lateral){/* techo: altura libre sobre el piso */let c=f+.1;while(c<f+6&&dens(e.x,c,e.z)<=0)c+=.05;if(c-f<1.75&&c<hs-.3)out.bajos.push([tu,i,r(c-f)])}}
          /* agua: nada de cueva a menos de 2 m bajo un fondo de lago o río */
          if(hs<WL+1){let top=e.y;while(top<hs&&dens(e.x,top,e.z)<=0)top+=.1;if(top>hs-2)out.agua.push([tu,i,r(hs-top)])}}}
      /* la salida de la boca queda a ras del suelo y en seco */
      if(M.length){const x=M.exit.x,z=M.exit.z,hs=hAt(x,z);if(hs<WL+1.5||Math.abs(M.exit.y-hs)>.4)out.salidaMala.push([rx,rz,r(M.exit.y-hs),r(hs)])}}
    function r(v){return Math.round(v*100)/100}
    return out})(${radio})`);
  if (semilla) S.ev(`SEED=1;LCACHE.clear();CAVEC.clear();CNODE.clear();CLINK.clear();CMOUTH.clear();nearUpdate(true)`);
  const res = `${R.regiones} regiones, ${R.piezas} piezas, ${R.tuneles} túneles (${R.caracoles} con caracol, ${R.sinEnlace} descartados de ${R.enlaces}), ${R.bocas} bocas · pendiente máx ${r2(R.pendMax)} ${JSON.stringify(R.pendDonde||'')} · salas de y=${r2(R.somero)} a ${r2(R.hondo)}`;
  exigir(R.pozos.length === 0, res + ' · POZOS/ESCALONES ' + R.pozos.length + ': ' + JSON.stringify(R.pozos.slice(0, 6)));
  exigir(R.bajos.length === 0, res + ' · TECHO BAJO (<1,75 m) ' + R.bajos.length + ': ' + JSON.stringify(R.bajos.slice(0, 6)));
  exigir(R.saltos.length === 0, res + ' · túnel cortado ' + JSON.stringify(R.saltos.slice(0, 6)));
  exigir(R.agua.length === 0, res + ' · CUEVA BAJO EL AGUA ' + R.agua.length + ': ' + JSON.stringify(R.agua.slice(0, 6)));
  exigir(R.salidaMala.length === 0, res + ' · salida de boca mala ' + JSON.stringify(R.salidaMala.slice(0, 6)));
  exigir(R.pendMax <= .56, res + ' · pendiente demasiado fuerte');
  if (radio >= 3) exigir(R.bocas >= R.regiones * .12, res + ' · muy pocas bocas');
  if (radio >= 3) exigir(R.sinEnlace <= R.enlaces * .1, res + ' · demasiados túneles descartados');
  estructura.ultimo = R;
  if (radio >= 5) exigir(R.hondo < -45, res + ' · no hay zonas hondas');
  return res;
}
prueba('cuevas: estructura de la red (pisos, pendientes, techos, agua)', () => estructura(juego(), +(process.env.RADIO || 5)));
prueba('cuevas: estructura con otras semillas de terreno', () => [2, 3, 7].map(sd => 'semilla ' + sd + ': ' + estructura(juego(), 3, sd).replace(/ · pendiente.*/, '')).join(' | '));


// Recorrido con la física real: de la boca a la sala bajando el caracol, y luego por un túnel hasta la sala vecina.
prueba('cuevas: bajar caminando de la boca a la sala (física real)', () => {
  const S = juego(), B = bot(S); let n = 0, largo = 0; const res = [];
  for (let rx = -3; rx <= 3 && n < 4; rx++) for (let rz = -3; rz <= 3 && n < 4; rz++) {
    const M = S.ev(`(function(){const M=caveMouth(${rx},${rz});if(!M.length)return null;return{ex:M.exit,P:M.filter(e=>!e.tu.endsWith('+')).map(e=>[e.x,e.z,e.fl]),n:caveNode(${rx},${rz})}})()`);
    if (!M) continue; n++;
    const l = Math.hypot(M.ex.dx, M.ex.dz) || 1, x0 = M.ex.x + M.ex.dx / l * 2.5, z0 = M.ex.z + M.ex.dz / l * 2.5;
    B.poner(x0, S.ev(`hAt(${x0},${z0})`) + .05, z0); B.esperar(.3);
    const camino = M.P.slice().reverse().map(p => [p[0], p[1]]); let L = 0; for (let i = 1; i < camino.length; i++) L += Math.hypot(camino[i][0] - camino[i - 1][0], camino[i][1] - camino[i - 1][1]); largo += L;
    const r = B.andar(camino, { tmax: L / 1.2 + 20 }), c = B.caja(), tag = `boca ${rx},${rz} (${Math.round(L)} m)`;
    exigir(r.llego, `${tag}: no llegó a la sala; se quedó en el punto ${r.punto}/${camino.length} en ${r.fin.slice(0, 3).map(r2)} · quieto ${r2(r.quieto)} s · notas ${c.notas.slice(-2).join(' | ')}`);
    exigir(r.nado === 0, `${tag}: se puso a nadar dentro de la cueva`);
    exigir(r.trapo === 0 && r.heridas === 0, `${tag}: se cayó o se hirió (trapo ${r.trapo}, heridas ${r.heridas})`);
    exigir(r.sube < .45 && r.mueve < 1, `${tag}: movimiento brusco (sube ${r2(r.sube)} m, mueve ${r2(r.mueve)} m en un cuadro)`);
    exigir(r.aire < .6, `${tag}: estuvo ${r2(r.aire)} s en el aire (escalón o pozo)`);
    exigir(c.saltos === 0 && !c.errores.length, `${tag}: la caja negra anotó ${c.saltos} saltos, errores ${c.errores.join(' · ')}`);
    exigir(Math.abs(r.fin[1] - M.n.y) < .6, `${tag}: terminó a ${r2(r.fin[1] - M.n.y)} m del piso de la sala`);
    exigir(r.dist / r.t > 1.4, `${tag}: avanzó muy lento (${r2(r.dist / r.t)} m/s)`);
    res.push(Math.round(L) + ' m en ' + Math.round(r.t) + ' s');
    // y de vuelta hacia arriba hasta salir
    const r3 = B.andar(M.P.map(p => [p[0], p[1]]).concat([[x0, z0]]), { tmax: L / 1.0 + 25 }), c3 = B.caja();
    exigir(r3.llego && r3.nado === 0 && r3.trapo === 0 && c3.saltos === 0 && r3.sube < .45, `${tag}: no pudo volver a salir (llegó ${r3.llego}, punto ${r3.punto}, sube ${r2(r3.sube)}, quieto ${r2(r3.quieto)} s, saltos ${c3.saltos}, fin ${r3.fin.slice(0, 3).map(r2)})`);
    exigir(Math.abs(r3.fin[1] - S.ev(`hAt(${r3.fin[0]},${r3.fin[2]})`)) < .3, `${tag}: al salir no quedó sobre el suelo`);
  }
  exigir(n >= 3, 'se encontraron muy pocas bocas para probar (' + n + ')');
  return n + ' bocas, ida y vuelta: ' + res.join(', ');
});

prueba('cuevas: caminar por túneles de sala a sala (física real)', () => {
  const S = juego(), B = bot(S); let n = 0; const res = [];
  for (let rx = -2; rx <= 2 && n < 6; rx++) for (let rz = -2; rz <= 2 && n < 6; rz++) for (const d of [0, 1]) {
    if (n >= 6) break;
    const T = S.ev(`(function(){const L=caveLink(${rx},${rz},${d});if(!L.length)return null;return{P:L.filter(e=>!e.tu.endsWith('+')).map(e=>[e.x,e.z]),a:caveNode(${rx},${rz}),b:caveNode(${rx + (d ? 0 : 1)},${rz + (d ? 1 : 0)}),hel:L.hel,s:L.slope}})()`);
    if (!T) continue; n++; let L = 0; for (let i = 1; i < T.P.length; i++) L += Math.hypot(T.P[i][0] - T.P[i - 1][0], T.P[i][1] - T.P[i - 1][1]);
    const ida = n % 2 === 0, cam = ida ? T.P : T.P.slice().reverse(), ini = ida ? T.a : T.b, fin = ida ? T.b : T.a, tag = `túnel ${d ? 'S' : 'E'} ${rx},${rz} (${Math.round(L)} m, pendiente ${r2(T.s)})`;
    B.poner(ini.x, ini.y + .3, ini.z); B.esperar(.3);
    const r = B.andar(cam, { tmax: L / 1.2 + 20 }), c = B.caja();
    exigir(r.llego, `${tag}: no llegó; punto ${r.punto}/${cam.length} en ${r.fin.slice(0, 3).map(r2)} quieto ${r2(r.quieto)} s`);
    exigir(r.nado === 0 && r.trapo === 0 && r.heridas === 0, `${tag}: nado ${r.nado}, trapo ${r.trapo}, heridas ${r.heridas}`);
    exigir(r.sube < .45 && r.mueve < 1 && r.aire < .6 && c.saltos === 0, `${tag}: sube ${r2(r.sube)}, mueve ${r2(r.mueve)}, aire ${r2(r.aire)} s, saltos ${c.saltos}`);
    exigir(Math.abs(r.fin[1] - fin.y) < .6, `${tag}: terminó a ${r2(r.fin[1] - fin.y)} m del piso de la sala`);
    res.push(Math.round(L) + ' m');
  }
  exigir(n >= 4, 'muy pocos túneles para probar');
  return n + ' túneles: ' + res.join(', ');
});

// Los túneles normales no necesitan caracol (el campo de profundidad es suave). Para que ese código no quede sin probar,
// se hunde una sala 40 m: sus cuatro túneles tienen que resolver el desnivel con caracoles, y se recorren caminando.
prueba('cuevas: túneles con caracol (desnivel forzado de 40 m)', () => {
  const S = juego(), B = bot(S), limpiar = `CLINK.clear();CAVEC.clear();CMOUTH.clear();for(const n of CNODE.values()){delete n.fan;delete n.mouth}`;
  S.ev(`caveNode(0,0).y-=40;${limpiar}`);
  try {
    const res = estructura(S, 1), R = estructura.ultimo;
    exigir(R.caracoles >= 1, 'se esperaban túneles con caracol y hay ' + R.caracoles + ' (descartados ' + R.sinEnlace + ' de ' + R.enlaces + ')');
    let n = 0; const largos = [];
    for (const [rx, rz, d] of [[0, 0, 0], [0, 0, 1], [-1, 0, 0], [0, -1, 1]]) {
      const T = S.ev(`(function(){const L=caveLink(${rx},${rz},${d});if(!L.length||!L.hel)return null;return{P:L.filter(e=>!e.tu.endsWith('+')).map(e=>[e.x,e.z]),a:caveNode(${rx},${rz}),b:caveNode(${rx + (d ? 0 : 1)},${rz + (d ? 1 : 0)}),hel:L.hel,s:L.slope}})()`);
      if (!T) continue; n++; let L = 0; for (let i = 1; i < T.P.length; i++) L += Math.hypot(T.P[i][0] - T.P[i - 1][0], T.P[i][1] - T.P[i - 1][1]);
      for (const ida of [true, false]) {
        const cam = ida ? T.P : T.P.slice().reverse(), ini = ida ? T.a : T.b, fin = ida ? T.b : T.a, tag = `túnel ${rx},${rz},${d} con ${T.hel} vuelta(s), ${ida ? 'ida' : 'vuelta'}`;
        B.poner(ini.x, ini.y + .3, ini.z); B.esperar(.3); const r = B.andar(cam, { tmax: L / 1.0 + 25 }), c = B.caja();
        exigir(r.llego, `${tag}: no llegó; punto ${r.punto}/${cam.length} en ${r.fin.slice(0, 3).map(r2)}, quieto ${r2(r.quieto)} s`);
        exigir(r.nado === 0 && r.trapo === 0 && r.heridas === 0 && c.saltos === 0 && r.sube < .45 && r.aire < .6, `${tag}: nado ${r.nado}, trapo ${r.trapo}, heridas ${r.heridas}, saltos ${c.saltos}, sube ${r2(r.sube)}, aire ${r2(r.aire)} s`);
        exigir(Math.abs(r.fin[1] - fin.y) < .6, `${tag}: terminó a ${r2(r.fin[1] - fin.y)} m del piso de la sala`);
      }
      largos.push(T.hel + ' vuelta(s), ' + Math.round(L) + ' m, pendiente ' + r2(T.s));
    }
    exigir(n >= 1, 'ningún túnel con caracol para recorrer');
    return res.replace(/ · salas.*/, '') + ' · recorridos ida y vuelta: ' + largos.join(' | ');
  } finally { S.ev(`caveNode(0,0).y+=40;${limpiar};nearUpdate(true)`); }
});
