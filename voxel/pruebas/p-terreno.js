// Terreno y mallas: lo que se dibuja coincide con la densidad real (sin paredes fantasma ni huecos), cada anillo arma solo lo que le toca,
// los anillos lejanos no tienen dientes ni panales, y las cuevas quedan marcadas como «bajo techo».
const { prueba, exigir, juego, r2, LENTO } = require('./probar');

// baldosas de ejemplo: [nombre, código que devuelve {k,c,ix,iz,cd,E}]
const CASOS = `(function(){const n=caveNode(0,0),m=nearestMouth(10,24).e,t=(k,x,z)=>{const c=RINGS[k].c,T=TN*c,ix=Math.floor(x/T),iz=Math.floor(z/T);return{k,c,ix,iz,E:cavesIn(ix*T-T*.1,iz*T-T*.1,ix*T+T*1.1,iz*T+T*1.1)}};
  const L=caveLink(0,0,0).length?caveLink(0,0,0):caveLink(0,0,1),e=L[Math.floor(L.length/2)];
  return{sala2:Object.assign(t(2,n.x,n.z),{cd:1e9}),tunel2:Object.assign(t(2,e.x,e.z),{cd:1e9}),boca2:Object.assign(t(2,m.x,m.z),{cd:1e9}),boca1:Object.assign(t(1,m.x-m.dx*2,m.z-m.dz*2),{cd:3}),boca3:Object.assign(t(3,m.x,m.z),{cd:3}),
   sala0:Object.assign(t(0,n.x,n.z),{cd:3}),sala1:Object.assign(t(1,n.x,n.z),{cd:3}),sala3:Object.assign(t(3,n.x,n.z),{cd:3}),
   /* excavación del jugador dentro de la sala: el anillo fino debe armar esa franja con la cueva completa */
   hoyo1:(function(){const o=Object.assign(t(1,n.x,n.z),{cd:3});o.E=o.E.concat([{t:0,x:n.x+.4,y:n.y-.1,z:n.z+.3,r:.45,m:0}]);return o})()}})()`;
const armar = (S, o, exacto) => S.ev(`(function(o,ex){MESH_EXACT=ex;const t=Date.now(),r=tileCore(o.k,o.c,o.ix,o.iz,TN,o.k===3,o.cd,o.E);MESH_EXACT=false;if(!r)return{tri:0,nv:0,h:0,ms:Date.now()-t};let h=0;for(let i=0;i<r.P.length;i++)h+=r.P[i]*(1+(i%13));for(let i=0;i<r.I.length;i+=3)h+=r.I[i];
   let bajo=0,roof=0,cielo=0,lejos=0,hmin=1e9,ymin=1e9;const NV=r.P.length/3;setNear(o.E);for(let v=0;v<NV;v+=3){const x=r.P[v*3],y=r.P[v*3+1],z=r.P[v*3+2],hs=hAt(x,z);if(hs<hmin)hmin=hs;if(y<ymin)ymin=y;if(Math.abs(dens(x,y,z))>o.c*1.6+.02)lejos++;if(y<hs-2.2){bajo++;if(r.G[v*4+3]===0)roof++}else if(y>hs-.05&&r.G[v*4+3]===255)cielo++}
   return{tri:r.I.length/3,nv:NV,h,ms:Date.now()-t,bajo,roof,cielo,lejos,hondo:hmin-ymin,muestras:Math.ceil(NV/3)}})`)(o, !!exacto);

prueba('terreno: la malla es idéntica con y sin atajos (sin paredes fantasma ni trozos sin pared)', () => {
  const S = juego(), C = S.ev(CASOS), res = [];
  for (const nom of ['sala2', 'tunel2', 'boca2', 'boca3', 'hoyo1'].concat(LENTO ? ['boca1'] : [])) {
    const a = armar(S, C[nom], false), b = armar(S, C[nom], true);
    exigir(a.tri > 0, nom + ': no salió malla');
    exigir(a.tri === b.tri && a.nv === b.nv && Math.abs(a.h - b.h) < 1e-3 * Math.abs(b.h) + 1e-6, `${nom}: con atajos ${a.tri} triángulos / ${a.nv} vértices, exacta ${b.tri} / ${b.nv} (suma ${a.h.toFixed(1)} vs ${b.h.toFixed(1)})`);
    exigir(a.lejos === 0, `${nom}: ${a.lejos} de ${a.muestras} vértices no están sobre la superficie real`);
    res.push(`${nom} ${a.tri} tri (${a.ms} ms; exacta ${b.ms} ms)`);
  }
  return res.join(' · ');
});

prueba('terreno: cada anillo arma solo las cuevas que le tocan', () => {
  const S = juego(), C = S.ev(CASOS), N = S.ev('TN'), lisa = N * N * 2, res = [];
  // bajo una sala honda, los anillos de 1 cm, 4 cm y 64 cm son la superficie sola (camino rápido: 2 triángulos por celda)
  for (const nom of ['sala0', 'sala1']) { const a = armar(S, C[nom]); exigir(a.tri === lisa && a.bajo === 0, `${nom}: debería ser solo superficie (${lisa} triángulos) y tiene ${a.tri}, ${a.bajo} vértices bajo tierra`); }
  // el anillo lejano puede tener una boca dentro de su baldosa, pero nunca arma más de ~3 m bajo el punto más bajo de la superficie
  { const a = armar(S, C.sala3); exigir(a.hondo < 4.6, `sala3: el anillo lejano armó cueva hasta ${r2(a.hondo)} m bajo la superficie (máx. 3 m + una celda)`); }
  // el de 16 cm sí arma la sala, y sus vértices quedan marcados bajo techo
  const s2 = armar(S, C.sala2); exigir(s2.bajo > 300, 'sala2: el anillo de 16 cm no armó la sala'); exigir(s2.roof >= s2.bajo * .995, `sala2: ${s2.bajo - s2.roof} de ${s2.bajo} vértices de cueva no están marcados «bajo techo»`);
  exigir(s2.cielo > 300, 'sala2: la superficie de arriba debería estar marcada a cielo abierto');
  // con una excavación del jugador dentro de la sala, el anillo fino arma esa franja (con la cueva alrededor)
  const h1 = armar(S, C.hoyo1); exigir(h1.bajo > 50 && h1.tri > lisa, 'hoyo1: el anillo de 4 cm no armó la excavación dentro de la cueva');
  // en la boca todos arman la abertura
  for (const nom of ['boca1', 'boca3']) { const a = armar(S, C[nom]); exigir(a.tri > lisa, `${nom}: no armó la boca`); res.push(nom + ' ' + a.tri); }
  // en detalle medio y bajo el interior también lo arma el segundo anillo (si no, la roca cercana se vería a bloques)
  for (const det of ['medio', 'bajo']) {
    S.ev(`setDetail('${det}');CAVEV=true`); const D = S.ev(CASOS), q = S.ev('[0,1,2,3].map(k=>caveDepth(k)>1e8?1:0).join("")');
    exigir(q === '0110', `detalle ${det}: anillos que arman el interior ${q} (se esperaba 0110)`);
    const a1 = armar(S, Object.assign(D.sala1, { cd: 1e9 })), a2 = armar(S, D.sala2);
    exigir(a1.bajo > 100 && a2.bajo > 30 && a1.roof >= a1.bajo * .99 && a1.lejos === 0 && a2.lejos === 0, `detalle ${det}: interior mal armado (anillo 1: ${a1.bajo} vértices bajo tierra, ${a1.lejos} fuera de la superficie; anillo 2: ${a2.bajo}, ${a2.lejos})`);
    res.push(`${det}: celdas de ${D.sala1.c * 100} y ${D.sala2.c * 100} cm`);
  }
  S.ev(`setDetail('alto');CAVEV=false`);
  return `superficie sola = ${lisa} tri · sala a 16 cm ${s2.tri} tri (${s2.bajo * 3} vértices bajo techo) · ` + res.join(' · ');
});

prueba('terreno: los anillos lejanos no tienen dientes ni panales', () => {
  const S = juego();
  const r = S.ev(`(function(){const out=[];for(const [k,c] of [[3,RC0[3]],[2,RC0[2]],[3,RC0[3]*4]]){const T=TN*c;let ais=0,par=0,pares=0,nyd=0,nv=0;
    for(let ix=-3;ix<3;ix++)for(let iz=-3;iz<3;iz++){const R=tileCore(k,c,ix,iz,TN,k===3,3,[]);if(!R||R.P.length/3!==(TN+2)*(TN+2))continue;const n=TN+2;
     const col=i=>R.C[i*4]*65536+R.C[i*4+1]*256+R.C[i*4+2],ny=i=>R.N[i*4+1]/127;
     for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){const o=i+j*n,m=col(o);let d=0;for(const q of[o-1,o+1,o-n,o+n])if(col(q)!==m)d++;if(d>=3)ais++;nv++;for(const q of[o+1,o+n]){pares++;if(col(q)!==m)par++;nyd+=Math.abs(ny(q)-ny(o))}}}
    out.push({c,ais:100*ais/nv,par:100*par/pares,ny:nyd/pares})}return out})()`);
  const [a3, a2, b3] = r;
  exigir(a3.ais < .5 && a3.par < 3.5, `anillo de 64 cm: ${r2(a3.ais)} % de vértices con material suelto y ${r2(a3.par)} % de vecinos distintos (antes del arreglo: 1,8 % y 4,9 %)`);
  exigir(a3.ny < .026, `anillo de 64 cm: relieve con dientes (salto medio de la normal ${a3.ny.toFixed(4)}; antes 0,0306)`);
  exigir(b3.ais < .8 && b3.ny < .05, `detalle bajo (celda de 2,56 m): material suelto ${r2(b3.ais)} %, salto de normal ${b3.ny.toFixed(4)}`);
  // el relieve que pisa el jugador no cambió
  const h = S.ev('[hAt(10,24),hAt(-16,20),hAt(123.4,-77.1),hAt(10,24,.01)-hAt(10,24),Math.abs(hAt(10,24,.64)-hAt(10,24))]');
  exigir(Math.abs(h[3]) < 1e-9 && h[4] < .35, 'el relieve de cerca debe ser el mismo que pisa el jugador (dif ' + h[3] + ') y el lejano parecerse (' + r2(h[4]) + ' m)');
  return `64 cm: material suelto ${r2(a3.ais)} %, vecinos distintos ${r2(a3.par)} %, normal ${a3.ny.toFixed(4)} · 16 cm: ${r2(a2.ais)} %, ${a2.ny.toFixed(4)} · 2,56 m: ${r2(b3.ais)} %`;
});

prueba('terreno: el grano de los materiales no depende de una frecuencia interpolada y el modo de prueba de texturas funciona', () => {
  const S = juego(), fs = S.ev('SH.fragmentShader');
  // el error del laberinto: multiplicar la posición por la frecuencia del vértice (vG.y), que cambia dentro de cada triángulo
  exigir(!/pt\*vG\.y/.test(fs), 'el sombreador vuelve a multiplicar la posición por vG.y (laberintos donde se juntan materiales)');
  exigir(/mod\(p,512\.\)/.test(fs), 'el azar de las texturas debe reducir la celda a 0–511 (precisión en el iPhone)');
  const b = S.document.getElementById('texB'), vistos = [];
  for (let i = 0; i < 5; i++) { b.click(); vistos.push(b.textContent + '|' + S.ev('SH.uniforms.dbg.value') + '|' + S.ev('RMAT.every(m=>m.stencilWrite)')); }
  exigir(vistos[4] === 'Texturas: normal|0|true', 'tras 5 toques debería volver a «normal» con la máscara de anillos: ' + vistos.join(' · '));
  exigir(vistos[3] === 'Texturas: sin máscara|0|false', 'el modo «sin máscara» debe apagar la máscara de anillos: ' + vistos[3]);
  exigir(S.ev('RMAT.map(m=>m.uniforms.ri.value).join()') === '0,1,2,3', 'cada anillo debe saber su número (para teñirlo)');
  exigir(/texturas normal/.test(S.ev('CAJA.informe()')), 'el Diagnóstico debe decir el modo de texturas');
  return 'grano con frecuencias fijas, azar con celdas pequeñas, 5 modos de prueba';
});

prueba('terreno: los datos de cada vértice de las baldosas están alineados a 4 bytes (el iPhone lee mal los de 3 bytes)', () => {
  const S = juego();
  const r = S.ev(`(function(){const mal=[];let n=0;for(const k of[0,1,2,3]){const m=meshFrom(k,tileCore(k,RC0[k],0,0,TN,k===3,3,[]));n++;const a=m.geometry.attributes;for(const k in a){const b=a[k],bytes=b.array.BYTES_PER_ELEMENT*b.itemSize;if(bytes%4)mal.push(k+':'+b.itemSize+'×'+b.array.BYTES_PER_ELEMENT)}}return{n,mal:[...new Set(mal)]}})()`);
  exigir(r.n > 0, 'no hay baldosas cargadas');
  exigir(r.mal.length === 0, 'atributos desalineados (bytes por vértice no múltiplo de 4): ' + r.mal.join(', '));
  // los valores siguen siendo los mismos (normal hacia arriba en el llano y colores de material)
  const v = S.ev(`(function(){const R=tileCore(2,RC0[2],0,0,TN,false,3,[]),n=R.P.length/3;let ok=0;for(let i=0;i<n;i++){const ny=R.N[i*4+1]/127,l=Math.hypot(R.N[i*4],R.N[i*4+1],R.N[i*4+2])/127;if(ny>0&&l>.95&&l<1.05&&R.N[i*4+3]===0)ok++}return[ok,n,R.C.length/4===n,R.MNc.length/4===n]})()`);
  exigir(v[0] === v[1] && v[2] && v[3], 'normales o colores mal empaquetados: ' + v);
  return r.n + ' baldosas, todos los atributos alineados';
});

prueba('terreno: con cuevas visibles, la superficie natural del anillo de 16 cm tiene el mismo material y pasto que el camino rápido (sin laberintos)', () => {
  // error que llegó al iPhone (semilla 2, junto a 0, 93): con cuevas cerca, el 40-55 % de los triángulos de superficie mezclaban materiales
  const S = juego(), res = [];
  for (const sd of [1, 2, 3]) {
    const r = S.ev(`(function(){const s0=SEED;SEED=${sd};LCACHE.clear();CAVEC.clear();CNODE.clear();CLINK.clear();CMOUTH.clear();const px=pl.x,pz=pl.z;pl.x=0;pl.z=93;nearUpdate(1);const o={};for(const cd of[3,1e9]){const k=2,c=RC0[k],T=TN*c,iz0=Math.floor(93/T);let n=0,col=0,gr=0;
      for(let ix=-2;ix<=1;ix++)for(let iz=iz0-2;iz<=iz0+1;iz++){const R=tileCore(k,c,ix,iz,TN,false,cd,NEAR);if(!R)continue;const I=R.I,C=R.C,G=R.G,q=v=>C[v*4]+C[v*4+1]*256+C[v*4+2]*65536;
       for(let t=0;t<I.length;t+=3){const a=I[t],b=I[t+1],d=I[t+2];if(G[a*4+3]<128||G[b*4+3]<128||G[d*4+3]<128)continue;n++;if(q(a)!==q(b)||q(a)!==q(d))col++;const g=[G[a*4],G[b*4],G[d*4]];if(Math.max(...g)-Math.min(...g)>100)gr++}}
      o[cd>9?'cuevas':'normal']=[n,100*col/n,100*gr/n]}SEED=s0;LCACHE.clear();CAVEC.clear();CNODE.clear();CLINK.clear();CMOUTH.clear();pl.x=px;pl.z=pz;nearUpdate(1);return o})()`);
    res.push(`semilla ${sd}: mezcla ${r.normal[1].toFixed(1)} % sin cuevas, ${r.cuevas[1].toFixed(1)} % con cuevas`);
    exigir(r.cuevas[1] < 5 && r.cuevas[2] < 4, `semilla ${sd}: con cuevas visibles ${r.cuevas[1].toFixed(1)} % de triángulos mezclan material y ${r.cuevas[2].toFixed(1)} % saltan de pasto (laberinto)`);
    exigir(r.normal[1] < 5, `semilla ${sd}: sin cuevas ${r.normal[1].toFixed(1)} % de triángulos mezclan material`);
  }
  return res.join(' · ');
});
