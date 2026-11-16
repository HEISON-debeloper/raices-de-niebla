// Agua: se nada donde hay agua de verdad, nunca dentro de una cueva; la lluvia no deja charcos colgando en las bocas; nada inválido en la simulación.
const { prueba, exigir, juego, r2 } = require('./probar'), { bot } = require('./bot');

prueba('agua: en una cueva bajo un lago no se nada ni se moja', () => {
  const S = juego(), B = bot(S);
  // tramo de cueva con un lago encima (la superficie de arriba queda bajo el nivel del agua)
  const P = S.ev(`(function(){for(let r=0;r<=7;r++)for(let rx=-r;rx<=r;rx++)for(let rz=-r;rz<=r;rz++){if(Math.max(Math.abs(rx),Math.abs(rz))!==r)continue;for(const e of caveRegion(rx,rz))if(!e.tu.endsWith('+')&&hAt(e.x,e.z)<WL-1.2)return{x:e.x,z:e.z,fl:e.fl,hs:hAt(e.x,e.z)}}return null})()`);
  exigir(P, 'no se encontró ninguna cueva bajo un lago en 15×15 regiones');
  B.poner(P.x, P.fl + .3, P.z); B.esperar(1.5); const e = B.est(), q = S.ev('[pl.Lw,waterAt(pl.x,pl.z),canDrink()?1:0,UG?1:0]');
  exigir(e[5] === 0, 'se puso a nadar dentro de la cueva (lago encima a ' + r2(P.hs - P.fl) + ' m)');
  exigir(q[0] < -1e8 && q[2] === 0, 'el juego cree que hay agua donde está el jugador (nivel ' + q[0] + ', beber ' + q[2] + ')');
  exigir(Math.abs(e[1] - P.fl) < .5, 'no quedó parado en el piso de la cueva (y=' + r2(e[1]) + ', piso ' + r2(P.fl) + ')');
  // y arriba, en el lago, sí
  const top = S.ev(`waterAt(${P.x},${P.z})`); exigir(top > -1e8, 'arriba debería haber agua');
  B.poner(P.x, 5.1 - 1.5, P.z); B.esperar(1.5); exigir(B.est()[5] === 1, 'en el lago de arriba debería nadar');
  return `cueva a ${r2(P.hs - P.fl)} m bajo el fondo del lago: seco abajo, nada arriba`;
});

prueba('agua: lluvia sin charcos en la boca de la cueva y simulación sana', () => {
  const S = juego(), B = bot(S), m = S.ev('(function(){const m=nearestMouth(10,24);return m&&m.e})()'); exigir(m, 'no hay boca cerca');
  const l = Math.hypot(m.dx, m.dz) || 1; B.poner(m.x + m.dx / l * 3, S.ev(`hAt(${m.x + m.dx / l * 3},${m.z + m.dz / l * 3})`) + .05, m.z + m.dz / l * 3); B.esperar(.5);
  const antes = S.ev('RAIN'); if (!antes) S.document.getElementById('rainB').click();
  B.esperar(25);
  const r = S.ev(`(function(){let malo=0,sum=0,enSum=0,maxBoca=0,mojado=0;for(let k=0;k<WN*WN;k++){const d=WD[k];if(!isFinite(d)||d<0)malo++;if(WB[k]<-50){sum++;if(d>1e-6)enSum++}if(d>.0005)mojado++}
     /* agua sobre la abertura: celdas cuyo suelo natural está cortado por la cueva */
     for(const e of WSINK){const k=wIdx(e.x,e.z);if(k>=0&&dens(e.x,hAt(e.x,e.z)-.08,e.z)<=0)maxBoca=Math.max(maxBoca,WD[k])}
     return{malo,sum,enSum,maxBoca,mojado,vol:waterVolume(),sinks:WSINK.length}})()`);
  if (!antes) S.document.getElementById('rainB').click();
  exigir(r.malo === 0 && isFinite(r.vol), 'celdas de agua inválidas: ' + r.malo);
  exigir(r.mojado > 1000, 'la lluvia no mojó el suelo (' + r.mojado + ' celdas)');
  exigir(r.sinks > 0 && r.sum > 0, 'la boca no quedó como sumidero (piezas ' + r.sinks + ', celdas ' + r.sum + ')');
  exigir(r.enSum === 0 && r.maxBoca < .001, 'quedó agua sobre la boca (celdas ' + r.enSum + ', máx ' + r2(r.maxBoca * 100) + ' cm)');
  const c = B.caja(); exigir(!c.errores.length, 'errores ' + c.errores.join(' · '));
  return `25 s de lluvia: ${r.mojado} celdas mojadas, ${r.sum} celdas de sumidero en la boca, 0 con agua`;
});
