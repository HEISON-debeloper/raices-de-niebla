// Peces: dónde hay bancos, que nunca se salgan del agua, que huyan y se confíen, pescar con mano y lanza, zonas de daño y comer.
const { prueba, exigir, juego, r2 } = require('./probar'), { bot } = require('./bot');

prueba('peces: bancos solo en agua honda y siempre iguales con la misma semilla', () => {
  const S = juego();
  const R = S.ev(`(function(){const scan=()=>{const o={n:0,seco:0,mal:0,por:[0,0,0],peces:0,capBajo:0,cerca:1e9,L:[]};for(let cx=-12;cx<=12;cx++)for(let cz=-12;cz<=12;cz++){const s=fishSchool(cx,cz);if(!s)continue;o.n++;o.por[s.sp]++;o.peces+=s.n;
      const d=WL-hAt(s.x,s.z);if(d<.8||Math.abs(d-s.d)>1e-9)o.seco++;if(!(s.n>=3&&s.n<=8)||!PEZ[s.sp]||Math.floor(s.x/FCELL)!==cx||Math.floor(s.z/FCELL)!==cz)o.mal++;if(s.sp===2&&d<3)o.capBajo++;
      o.cerca=Math.min(o.cerca,Math.hypot(s.x-10,s.z-24));o.L.push(s.id+':'+s.sp+':'+s.n+':'+s.x.toFixed(3)+':'+s.z.toFixed(3))}return o};
    const a=scan(),la=a.L.join(';');fishReset();const b=scan();a.igual=la===b.L.join(';');delete a.L;
    /* otras semillas: las mismas reglas */const s0=SEED;a.otras=[];for(const sd of[2,5,9]){SEED=sd;fishReset();const c=scan();a.otras.push([sd,c.n,c.seco+c.mal+c.capBajo])}SEED=s0;fishReset();FQ.t=9;return a})()`);
  const res = `${R.n} bancos (${R.peces} peces) en 16 ha · sabaleta ${R.por[0]}, trucha ${R.por[1]}, capitán ${R.por[2]} · el más cercano al inicio a ${Math.round(R.cerca)} m · otras semillas: ${R.otras.map(o => o[1]).join(', ')} bancos`;
  exigir(R.seco === 0, res + ' · BANCOS EN AGUA DE MENOS DE 80 cm: ' + R.seco);
  exigir(R.mal === 0, res + ' · bancos con datos inválidos: ' + R.mal);
  exigir(R.capBajo === 0, res + ' · capitanes (peces de fondo) en agua de menos de 3 m: ' + R.capBajo);
  exigir(R.igual, res + ' · al recalcular los bancos no salieron iguales');
  exigir(R.n >= 3 && R.por.every(n => n > 0), res + ' · faltan bancos o alguna especie');
  exigir(R.cerca < 80, res + ' · no hay peces cerca del inicio');
  exigir(R.otras.every(o => o[1] > 0 && o[2] === 0), res + ' · en otra semilla hay bancos mal puestos: ' + JSON.stringify(R.otras));
  return res;
});

// medidas de todos los peces vivos: fuera del agua, pegados al fondo, datos inválidos
const MEDIR = `(function(){const o={n:FISH.length,nan:0,seco:0,alto:0,fondo:0,lejos:0,vmax:0,dmin:1e9,inst:0,instMal:0};for(const f of FISH){if(!isFinite(f.x+f.y+f.z+f.a+f.v+f.pit+f.ph)){o.nan++;continue}const b=hAt(f.x,f.z);
   if(WL-b<.25)o.seco++;if(f.y>WL-.04)o.alto++;if(f.y<b+.03)o.fondo++;if(Math.hypot(f.x-f.s.x,f.z-f.s.z)>20)o.lejos++;o.vmax=Math.max(o.vmax,f.v/PEZ[f.sp].sp);o.dmin=Math.min(o.dmin,Math.hypot(f.x-pl.x,f.z-pl.z))}
  for(const m of PM){o.inst+=m.count;const A=m.instanceMatrix.array;for(let i=0;i<m.count*16;i++)if(!isFinite(A[i])){o.instMal++;break}}
  /* anillos de la superficie */o.anillos=RING.length;if(RM.count!==RING.length||RING.length>RCAP)o.instMal++;for(let i=0;i<RM.count*16;i++)if(!isFinite(RM.instanceMatrix.array[i])){o.instMal++;break}return o})()`;

prueba('peces: nadan en grupo dentro del agua, huyen del que se mueve y se confían con el que se queda quieto', () => {
  const S = juego(), B = bot(S); B.poner(10, S.ev('hAt(10,24)') + .05, 24); S.ev('RS=4242;INV.n={};fishReset()');
  S.document.getElementById('fishB').click(); B.esperar(.6);
  let m = S.ev(MEDIR); exigir(m.n >= 3, '«Ir a los peces» no dejó peces cerca (' + m.n + ')'); exigir(B.est()[5] === 1 || S.ev('pl.Lw>pl.y'), 'debería quedar dentro del agua');
  // 25 s quieto: nadie se sale del agua, todos se mueven, y el banco se acerca
  S.ev(`window.__p=new Map();for(const f of FISH)window.__p.set(f,{x:f.x,z:f.z,d:0});FQ.r=0`);
  const mal = { nan: 0, seco: 0, alto: 0, fondo: 0, lejos: 0, instMal: 0 }; let alcance = -1, giro = 0;
  for (let i = 0; i < 1500; i++) {
    S.cuadro(1 / 60); giro = Math.max(giro, S.ev(`(function(){let g=0;for(const f of FISH){const p=window.__p.get(f);if(!p)continue;p.d+=Math.hypot(f.x-p.x,f.z-p.z);if(p.a!==undefined){let d=f.a-p.a;d=Math.atan2(Math.sin(d),Math.cos(d));g=Math.max(g,Math.abs(d))}p.x=f.x;p.z=f.z;p.a=f.a}return g})()`));
    if (i % 6 === 0) { m = S.ev(MEDIR); for (const k in mal) mal[k] += m[k]; exigir(m.inst === m.n, `instancias dibujadas ${m.inst} ≠ peces ${m.n}`); if (alcance < 0 && S.ev('(function(){const q=fishInfo();return q&&q.k==="m"})()')) alcance = i / 60; }
  }
  const quietos = S.ev(`(function(){let q=0;for(const p of window.__p.values())if(p.d<3)q++;return q})()`), anillos = S.ev('FQ.r');
  exigir(Object.values(mal).every(v => v === 0), 'peces fuera de sitio en 25 s: ' + JSON.stringify(mal));
  exigir(quietos === 0, quietos + ' peces casi no se movieron en 25 s');
  exigir(anillos >= 2, 'en 25 s debería subir algún pez a la superficie y dejar anillos (la pista para encontrarlos): ' + anillos);
  exigir(giro < .3, 'un pez giró ' + r2(giro) + ' rad en un cuadro (se vería a saltos)');
  exigir(alcance >= 0, 'tras 25 s quieto en el agua ningún pez se acercó a la mano (no se podría pescar sin lanza)');
  exigir(S.document.getElementById('pickB').textContent === 'Atrapar pez' || S.ev('fishInfo()') === null, 'con un pez al alcance el botón debe decir «Atrapar pez» (dice «' + S.document.getElementById('pickB').textContent + '»)');
  // nadar hacia ellos: huyen rápido y siguen dentro del agua
  const obj = S.ev(`(function(){let b=null,bd=1e9;for(const f of FISH){const d=Math.hypot(f.x-pl.x,f.z-pl.z);if(d<bd){bd=d;b=f}}return{x:b.s.tx,z:b.s.tz}})()`); let vmax = 0, cerca = 1e9; B.tecla('KeyW', 1);
  for (let i = 0; i < 300; i++) { const e = B.est(); B.mirar(obj.x - e[0], obj.z - e[2]); S.cuadro(1 / 60); if (i > 60) { m = S.ev(MEDIR); vmax = Math.max(vmax, m.vmax); cerca = Math.min(cerca, m.dmin); for (const k in mal) mal[k] += m[k]; } }
  B.tecla('KeyW', 0);
  exigir(Object.values(mal).every(v => v === 0), 'al huir, peces fuera de sitio: ' + JSON.stringify(mal));
  exigir(vmax > 1.8, 'al nadar hacia el banco deberían huir rápido (velocidad máxima ' + r2(vmax) + '× la de paseo)');
  exigir(cerca > .5, 'un pez se dejó alcanzar nadando de frente (llegó a ' + r2(cerca) + ' m)');
  const rev = S.ev(`CAJA.revisar().R.find(l=>/peces/.test(l))`), inf = S.ev('CAJA.informe()'); exigir(/^bien/.test(rev) && /peces \d+ en \d+ banco/.test(inf), 'el Diagnóstico debería contar los peces y darlos por buenos: ' + rev);
  // lejos del agua los bancos se duermen; al volver, están otra vez
  const n0 = m.n; B.poner(400, S.ev('hAt(400,400)') + .05, 400); B.esperar(1.2); const lejos = S.ev('[FISH.filter(f=>Math.hypot(f.s.x-pl.x,f.s.z-pl.z)>63).length,FACT.filter(s=>Math.hypot(s.x-pl.x,s.z-pl.z)>63).length]');
  exigir(lejos[0] === 0 && lejos[1] === 0, 'los bancos lejanos deberían dormirse: quedaron ' + lejos[0] + ' peces de ' + lejos[1] + ' bancos');
  B.poner(10, S.ev('hAt(10,24)') + .05, 24); S.document.getElementById('fishB').click(); B.esperar(1); m = S.ev(MEDIR); exigir(m.n === n0, `al volver deberían estar los mismos peces (${n0} → ${m.n})`);
  const c = B.caja(); exigir(c.saltos === 0 && !c.errores.length, 'saltos ' + c.saltos + ', errores ' + c.errores.join(' · '));
  return `${m.n} peces: siempre en el agua (25 s quieto + 5 s persiguiéndolos), giro máx ${r2(giro)} rad/cuadro, ${anillos} anillos en la superficie, se acercan a la mano a los ${Math.round(alcance)} s de estar quieto, huyen a ${r2(vmax)}× su paseo y no se dejan alcanzar (mínimo ${r2(cerca)} m)`;
});

prueba('peces: atrapar con la mano, lanza, daño por zonas, recoger y comer', () => {
  const S = juego(), B = bot(S); B.poner(10, S.ev('hAt(10,24)') + .05, 24); S.ev('RS=777;INV.n={};fishReset();healAll();statsCalc()');
  S.document.getElementById('fishB').click(); B.esperar(.6); exigir(B.est()[5] === 1, 'la prueba necesita quedar nadando junto al banco');
  const boton = S.document.getElementById('pickB'), n0 = S.ev('FISH.length');
  // poner un pez vivo a «d» metros de la mano, nadando a su paso normal
  // (solo=1 aparta un momento a los demás peces, para que el más cercano a la mano sea ese; __todos() los devuelve a su sitio antes de seguir el juego)
  S.ev(`window.__todos=function(){for(const o of FISH)if(o.__x!==undefined){o.x=o.__x;delete o.__x}};
    window.__pez=function(d,solo){window.__todos();const f=FISH.find(f=>!f.dead&&!f.hurt);if(!f)return null;f.x=pl.x+Math.sin(pl.face)*(.4+d);f.z=pl.z+Math.cos(pl.face)*(.4+d);f.y=pl.y+(pl.sw?1.1:.8);f.b=hAt(f.x,f.z);f.v=PEZ[f.sp].sp;
     if(solo)for(const o of FISH)if(o!==f){o.__x=o.x;o.x+=5000}return f}`);
  // con la mano: a veces sale y a veces no (depende de la Agilidad); al fallar, el banco huye
  let r = S.ev(`(function(){const o={ok:0,no:0,huye:0,mal:0,agi:STAT.agi};for(let i=0;i<400;i++){const f=window.__pez(.5,1),s=f.s,n=FISH.length,id=PEZ[f.sp].id;PICK=0;INV.n={};s.fl=0;s.calm=1;const q=fishInfo();if(!q||q.k!=='m'||q.f!==f){o.mal++;continue}
     if(fishNow()){o.ok++;if(FISH.length!==n-1||INV.n[id]!==1||FISH.includes(f)||schoolLeft(s)!==s.n-1)o.mal++;FTAKEN.clear();fishSpawn(s)}else{o.no++;if(s.fl>0&&s.calm===0)o.huye++;if(FISH.length!==n||INV.n[id])o.mal++}}window.__todos();return o})()`);
  const pm = r.ok / (r.ok + r.no); exigir(r.mal === 0, 'pesca con la mano: ' + r.mal + ' resultados incoherentes'); exigir(pm > .22 && pm < .5, `con la mano y Agilidad ${Math.round(r.agi)} debería salir ~1 de cada 3 (${Math.round(pm * 100)} %)`); exigir(r.huye === r.no, 'al fallar, el banco debe huir y perder la confianza');
  // herido (menos Agilidad): más difícil
  S.ev('HP.legL=.3;statsCalc()'); const r2_ = S.ev(`(function(){let ok=0;for(let i=0;i<400;i++){const f=window.__pez(.5,1),s=f.s;PICK=0;INV.n={};if(fishNow()){ok++;FTAKEN.clear();fishSpawn(s)}}window.__todos();return[ok/400,STAT.agi]})()`); S.ev('healAll();statsCalc()');
  exigir(r2_[1] < r.agi - 10 && r2_[0] < pm - .04, `con una pierna rota (Agilidad ${Math.round(r2_[1])}) debería ser más difícil: ${Math.round(r2_[0] * 100)} % frente a ${Math.round(pm * 100)} %`);
  // el botón: «Atrapar pez» y, al pulsarlo, se gasta un intento
  S.ev('PICK=0;INV.n={};window.__pez(.4)'); S.cuadro(1 / 60); exigir(boton.style.display === 'block' && boton.textContent === 'Atrapar pez', 'el botón debería decir «Atrapar pez» (' + boton.style.display + ', «' + boton.textContent + '»)');
  boton.dispatch('pointerdown'); exigir(S.ev('PICK') > 0, 'pulsar el botón debería intentar atrapar el pez'); B.esperar(.7);
  // lanza: se hace con un palo, llega a 3 m y acierta más; el golpe cae por zonas
  S.ev(`INV.n={palo:2}`); exigir(S.ev(`INV.make('lanza')`) && S.ev('INV.n.lanza') === 1 && S.ev('INV.n.palo') === 1, 'con un palo se debería hacer una lanza');
  S.document.getElementById('invB').click(); const h = S.document.getElementById('inv').innerHTML; exigir(/Lanza/.test(h) && /data-make="lanza"/.test(h) && /Hacer lanza/.test(h), 'la mochila debería mostrar la lanza y el botón «Hacer lanza»'); S.document.getElementById('invB').click();
  exigir(!S.ev(`(INV.n={},INV.make('lanza'))`), 'sin palos no se puede hacer una lanza');
  r = S.ev(`(function(){const o={ok:0,no:0,mata:0,hiere:0,mal:0,lejos:0};INV.n={lanza:1};
     {window.__pez(3.1,1);if(fishInfo())o.lejos++;window.__pez(2.8,1);if(!fishInfo())o.lejos++}
     for(let i=0;i<600;i++){const f=window.__pez(1.6,1),s=f.s,n=FISH.length,id=PEZ[f.sp].id;PICK=0;INV.n={lanza:1};const q=fishInfo();if(!q||q.k!=='l'||q.f!==f){o.mal++;continue}
      if(fishNow()){o.ok++;if(f.hurt&&!f.dead){o.hiere++;if(FISH.length!==n||INV.n[id])o.mal++;f.hurt=0;f.td=0}else{o.mata++;if(FISH.length!==n-1||INV.n[id]!==1)o.mal++;FTAKEN.clear();fishSpawn(s)}}else{o.no++;if(FISH.length!==n)o.mal++}}window.__todos();return o})()`);
  const pl_ = r.ok / (r.ok + r.no), ph = r.hiere / r.ok; exigir(r.mal === 0 && r.lejos === 0, `lanza: ${r.mal} resultados incoherentes; el alcance debería ser de 3 m (fallos ${r.lejos})`);
  exigir(pl_ > pm + .15 && pl_ < .8, `la lanza debería acertar bastante más que la mano (${Math.round(pl_ * 100)} % frente a ${Math.round(pm * 100)} %)`);
  exigir(ph > .2 && ph < .4, `3 de cada 10 lanzazos deberían caer en la cola y solo herir (${Math.round(ph * 100)} %)`);
  S.ev('PICK=0;INV.n={lanza:1};window.__pez(1.6)'); S.cuadro(1 / 60); exigir(boton.textContent === 'Pescar con lanza', 'con lanza el botón debería decir «Pescar con lanza» («' + boton.textContent + '»)');
  // zonas: en la cabeza muere y sale ensartado; en la cola queda herido, nada lento, muere al rato y flota; entonces se recoge
  S.ev('INV.n={lanza:1};FTAKEN.clear()'); const z = S.ev(`(function(){const a=window.__pez(1),ida=PEZ[a.sp].id;fishStrike(a,0);const b=window.__pez(1);fishStrike(b,2);window.__h=b;return{cab:!FISH.includes(a)&&INV.n[ida]===1,cola:b.hurt===1&&!b.dead&&FISH.includes(b),td:b.td}})()`);
  exigir(z.cab, 'golpe en la cabeza: debería morir y quedar en la mochila'); exigir(z.cola && z.td >= 14 && z.td <= 24, 'golpe en la cola: debería quedar herido y vivo un rato');
  let vh = 0, muere = -1; for (let i = 0; i < 26 * 60; i++) { S.cuadro(1 / 60); const e = S.ev('[window.__h.dead,window.__h.v/PEZ[window.__h.sp].sp]'); if (!e[0]) vh = Math.max(vh, i > 90 ? e[1] : 0); else if (muere < 0) muere = i / 60; }
  exigir(muere >= 13 && muere <= 25, 'el pez herido en la cola debería morir entre los 14 y 24 s (' + r2(muere) + ')'); exigir(vh < .7, 'herido debería nadar despacio (llegó a ' + r2(vh) + '× su paso)');
  B.esperar(5); const fl = S.ev('(function(){const f=window.__h;return{y:WL-f.y,roll:f.roll,ok:FISH.includes(f),x:f.x,z:f.z,hondo:WL-hAt(f.x,f.z)}})()'); exigir(fl.ok && fl.y < .15 && fl.roll > 2.6, 'muerto debería flotar panza arriba en la superficie (a ' + r2(fl.y) + ' m, giro ' + r2(fl.roll) + ')');
  const id = S.ev('PEZ[window.__h.sp].id'), antes = S.ev(`INV.n.${id}||0`); B.poner(fl.x + .4, fl.hondo > 1.7 ? S.ev('WL') - 1.5 : S.ev(`hAt(${fl.x + .4},${fl.z})`) + .05, fl.z); if (fl.hondo > 1.7) S.ev('pl.sw=true'); S.ev('INV.n.lanza=1'); B.esperar(.3);
  exigir(S.ev('(function(){const q=fishInfo();return q&&q.k==="r"&&q.f===window.__h})()') && boton.textContent === 'Recoger pez', 'junto a un pez que flota el botón debería decir «Recoger pez» («' + boton.textContent + '»)');
  boton.dispatch('pointerdown'); exigir(S.ev(`INV.n.${id}`) === antes + 1 && !S.ev('FISH.includes(window.__h)'), 'al recoger debería pasar a la mochila');
  // mochila llena: el pez queda flotando
  const lleno = S.ev(`(function(){INV.n={palo:Math.floor(INV.cap()/.5)};const f=window.__pez(1),n=FISH.length;fishStrike(f,1);const r=f.dead===1&&FISH.includes(f)&&FISH.length===n&&!INV.n[PEZ[f.sp].id];fishGone(f);INV.n={};return r})()`); exigir(lleno, 'con la mochila llena el pez muerto debería quedar flotando, no perderse ni entrar');
  // comer pescado crudo
  S.ev(`INV.n={trucha:1};HP.food=40;HP.water=40;RS=1`); exigir(S.ev(`INV.eat('trucha')`), 'no dejó comer el pescado'); const d = S.ev('[HP.food,HP.water,INV.n.trucha||0]'); exigir(d[0] === 60 && d[1] === 42 && d[2] === 0, 'trucha: +20 de comida y +2 de agua (quedó ' + d + ')');
  exigir(!S.ev(`(INV.n={lanza:1},INV.eat('lanza'))`), 'una lanza no se come');
  // los pescados vuelven a salir: uno cada 5 min (y no antes)
  S.ev('INV.n={};fishReset()'); B.esperar(.7); const sal = S.ev(`(function(){const f=FISH.find(f=>!f.dead&&!f.hurt),s=f.s;window.__s=s;const n=FISH.filter(o=>o.s===s).length;fishGone(f);return[n,s.n,schoolLeft(s)]})()`); B.esperar(1.2);
  const antesT = S.ev('FISH.filter(f=>f.s===window.__s).length'); S.ev('HP.t+=310'); B.esperar(1.2); const vuelve = S.ev('[schoolLeft(window.__s),FISH.filter(f=>f.s===window.__s).length]');
  exigir(sal[0] === sal[1] && sal[2] === sal[1] - 1 && antesT === sal[1] - 1 && vuelve[0] === sal[1] && vuelve[1] === sal[1], `el pez pescado debería volver a salir a los 5 min y no antes (banco de ${sal[1]}: ${sal[0]} → ${antesT} → ${vuelve[1]})`);
  // desde la orilla: sin lanza no se alcanza; con lanza sí
  const or = S.ev(`(function(){for(const s of FACT)for(let a=0;a<6.28;a+=.1)for(let r=1;r<30;r+=.2){const ca=Math.cos(a),sa=Math.sin(a),x=s.x+ca*r,z=s.z+sa*r,h=hAt(x,z);if(h<=WL+.05)continue;
      /* orilla suave (para quedarse de pie sin resbalar) con agua de 30 cm o más a 2,2 m */const wx=x-ca*2.2,wz=z-sa*2.2;if(h<WL+.4&&Math.abs(hAt(x+ca*.7,z+sa*.7)-hAt(x-ca*.7,z-sa*.7))/1.4<.6&&WL-hAt(wx,wz)>=.3)return{x,z,wx,wz};break}})()`);
  exigir(or, 'no se encontró una orilla para probar la lanza'); B.poner(or.x, S.ev(`hAt(${or.x},${or.z})`) + .05, or.z); B.esperar(.3);
  const ori = S.ev(`(function(){pl.face=Math.atan2(${or.wx}-pl.x,${or.wz}-pl.z);const f=window.__pez(1,1);f.x=${or.wx};f.z=${or.wz};f.b=hAt(f.x,f.z);f.y=WL-.2;INV.n={};const a=fishInfo();INV.n={lanza:1};const b=fishInfo();window.__todos();return[a===null,!!b&&b.k==='l'&&b.f===f,pl.sw?1:0,Math.hypot(pl.x-(${or.x}),pl.z-(${or.z}))<.3?1:0]})()`);
  exigir(ori[3] === 1 && ori[2] === 0, 'la prueba necesita quedar de pie en la orilla (' + ori + ')'); exigir(ori[0] && ori[1], 'desde la orilla: sin lanza no debería alcanzar y con lanza sí (' + ori + ')');
  S.ev('INV.n={};FTAKEN.clear();fishReset();healAll();statsCalc()'); const c = B.caja(); exigir(!c.errores.length, 'errores ' + c.errores.join(' · '));
  return `con la mano ${Math.round(pm * 100)} % (herido ${Math.round(r2_[0] * 100)} %), con lanza ${Math.round(pl_ * 100)} % · la cola solo hiere (${Math.round(ph * 100)} % de los lanzazos): muere a los ${Math.round(muere)} s y flota · mochila, comer y repoblación bien`;
});
