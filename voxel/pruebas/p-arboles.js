// Árboles y mochila: reglas de siembra, el tronco como obstáculo, coger fruta y palos, peso y comer.
const { prueba, exigir, juego, r2 } = require('./probar'), { bot } = require('./bot');

prueba('árboles: reglas de siembra (ni en el agua, ni en laderas peladas, ni sobre bocas de cueva)', () => {
  const S = juego();
  const R = S.ev(`(function(){const out={n:0,agua:0,ladera:0,boca:0,por:[0,0,0,0,0],area:0},all=[];
    for(let cx=-10;cx<10;cx++)for(let cz=-10;cz<10;cz++){out.area+=TCH*TCH;const x0=cx*TCH,z0=cz*TCH;setNear(cavesIn(x0-6,z0-6,x0+TCH+6,z0+TCH+6));
     for(const t of treeChunk(cx,cz)){out.n++;out.por[t.sp]++;all.push(t);const h=hAt(t.x,t.z);if(Math.abs(h-t.y)>1e-6||h<WL+.8)out.agua++;if(layersAt(t.x,t.z,h,.64).g<.6)out.ladera++;
      /* el suelo bajo el tronco y a su alrededor es macizo: ninguna boca de cueva lo corta */
      for(const[dx,dz]of[[0,0],[.6,0],[-.6,0],[0,.6],[0,-.6]])if(dens(t.x+dx,hAt(t.x+dx,t.z+dz)-.35,t.z+dz)<=0){out.boca++;break}}}
    const G=new Map();for(const t of all){const k=Math.floor(t.x/6)*65536+Math.floor(t.z/6);if(!G.has(k))G.set(k,[]);G.get(k).push(t)}
    let dmin=1e9;for(const t of all){const i=Math.floor(t.x/6),j=Math.floor(t.z/6);for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const o of G.get((i+a)*65536+j+b)||[])if(o!==t)dmin=Math.min(dmin,Math.hypot(o.x-t.x,o.z-t.z))}out.dmin=dmin;
    const lista=()=>treeChunk(2,3).map(t=>t.x+','+t.z+','+t.sp+','+t.s).join(';'),a0=lista();TREEC.delete(2*65536+3);out.igual=a0===lista();
    let max=0,vac=0,tot=0;for(let cx=-10;cx<10;cx++)for(let cz=-10;cz<10;cz++){const n=treeChunk(cx,cz).length;tot++;if(n>max)max=n;if(n===0)vac++}out.max=max;out.vacias=vac/tot;nearUpdate(true);return out})()`);
  const ha = R.n / R.area * 1e4, fr = (R.por[1] + R.por[2]) / R.n, res = `${R.n} árboles en ${Math.round(R.area / 1e4)} ha (${Math.round(ha)} por ha; parcela más tupida ${R.max}, ${Math.round(R.vacias * 100)} % de parcelas sin árboles) · roble ${R.por[0]}, guayabo ${R.por[1]}, aguacate ${R.por[2]}, yarumo ${R.por[3]}, palma ${R.por[4]} · troncos a ${r2(R.dmin)} m o más`;
  exigir(R.agua === 0, res + ' · EN EL AGUA O LA ORILLA: ' + R.agua);
  exigir(R.ladera === 0, res + ' · EN LADERA SIN PASTO: ' + R.ladera);
  exigir(R.boca === 0, res + ' · SOBRE UNA BOCA DE CUEVA: ' + R.boca);
  exigir(R.dmin >= 2.2, res + ' · troncos demasiado juntos');
  exigir(R.igual, res + ' · al volver a sembrar una parcela no salió igual');
  exigir(ha > 25 && ha < 200, res + ' · densidad fuera de lo esperado');
  exigir(R.por.every(n => n > R.n * .02), res + ' · falta alguna especie');
  exigir(fr > .12, res + ' · muy pocos frutales');
  exigir(R.max >= 9 && R.vacias > .04 && R.vacias < .7, res + ' · debe haber bosque tupido y también claros');
  return res;
});

prueba('árboles: el tronco frena, se puede rodear y no atrapa', () => {
  const S = juego(), B = bot(S);
  // un árbol en terreno suave, sin otro tronco a menos de 5 m ni agua cerca
  const t = S.ev(`(function(){for(let r=0;r<8;r++)for(let cx=-r;cx<=r;cx++)for(let cz=-r;cz<=r;cz++)for(const t of treeChunk(cx,cz)){let ok=hAt(t.x,t.z)>WL+2;for(const[dx,dz]of[[0,4],[0,-4],[4,0],[-4,0],[0,2],[0,-2]])if(Math.abs(hAt(t.x+dx,t.z+dz)-t.y)>.9||hAt(t.x+dx,t.z+dz)<WL+1)ok=false;
     if(ok)treesAround(t.x,t.z,6,o=>{if(o!==t&&Math.hypot(o.x-t.x,o.z-t.z)<5)ok=false});if(ok)return{x:t.x,y:t.y,z:t.z,R:t.R,n:ESP[t.sp].n}}})()`);
  exigir(t, 'no se encontró un árbol para la prueba');
  const cruzar = (dx) => { // camina de sur a norte pasando por el tronco (dx = cuánto de lado)
    B.poner(t.x + dx, S.ev(`hAt(${t.x + dx},${t.z - 3})`) + .05, t.z - 3); B.esperar(.2); B.tecla('KeyW', 1); let dmin = 1e9, e;
    for (let s = 0; s < 7; s += 1 / 60) { e = B.est(); B.mirar(t.x + dx - e[0], t.z + 3.5 - e[2]); S.cuadro(1 / 60); e = B.est(); dmin = Math.min(dmin, Math.hypot(e[0] - t.x, e[2] - t.z)); if (e[2] > t.z + 3) break; }
    B.tecla('KeyW', 0); return { dmin, paso: e[2] > t.z + 2.5 };
  };
  const a = cruzar(.14), b = cruzar(0);
  exigir(a.dmin >= t.R + .15 && b.dmin >= t.R + .15, `atravesó el tronco de ${t.n} (radio ${r2(t.R)} m): llegó a ${r2(Math.min(a.dmin, b.dmin))} m del centro`);
  exigir(a.paso, 'caminando casi de frente debería rodear el tronco y seguir');
  // si aparece dentro del tronco, puede salir
  B.poner(t.x + .03, t.y + .05, t.z); B.esperar(.2); B.tecla('KeyW', 1); S.ev('yaw=-Math.PI/2'); B.esperar(2); B.tecla('KeyW', 0); const e = B.est(), d = Math.hypot(e[0] - t.x, e[2] - t.z);
  exigir(d > t.R + .5, 'dentro del tronco quedó atrapado (a ' + r2(d) + ' m del centro tras 2 s)');
  const c = B.caja(); exigir(c.saltos === 0 && !c.errores.length, 'saltos ' + c.saltos + ', errores ' + c.errores.join(' · '));
  return `${t.n} (tronco de ${r2(t.R)} m): no se atraviesa (mínimo ${r2(Math.min(a.dmin, b.dmin))} m del centro), se rodea y no atrapa`;
});

prueba('árboles: coger fruta y palos, mochila con peso y comer', () => {
  const S = juego(), B = bot(S); B.poner(10, S.ev('hAt(10,24)') + .05, 24); S.ev('INV.n={};TST.clear()');
  S.document.getElementById('treeB').click(); B.esperar(.5);
  let q = S.ev('(function(){const q=pickInfo();return q&&{item:q.item,k:q.k,f:q.s.f,p:q.s.p,n:ESP[q.t.sp].n,id:q.t.id}})()');
  exigir(q && q.k === 'f', 'junto a un frutal debería poder coger fruta: ' + JSON.stringify(q)); const f0 = q.f, p0 = q.p, item = q.item, boton = S.document.getElementById('pickB');
  exigir(boton.style.display === 'block' && /Coger/.test(boton.textContent), 'el botón «Coger» debería verse (' + boton.style.display + ', «' + boton.textContent + '»)');
  const coger = () => { boton.dispatch('pointerdown'); B.esperar(.7); };
  coger(); exigir(S.ev(`INV.n.${item}`) === 1 && S.ev('pickInfo().s.f') === f0 - 1, 'al coger: 1 en la mochila y una fruta menos en el árbol');
  for (let i = 1; i < f0; i++) coger(); exigir(S.ev(`INV.n.${item}`) === f0, `debería tener ${f0} frutas y tiene ${S.ev(`INV.n.${item}`)}`);
  q = S.ev('(function(){const q=pickInfo();return q&&q.item})()'); exigir(q === 'palo', 'sin fruta, el árbol ofrece palos (' + q + ')');
  for (let i = 0; i < p0; i++) coger(); exigir(S.ev('INV.n.palo') === p0 && S.ev('pickInfo()') === null, 'tras recoger los palos no queda nada que coger'); B.esperar(.1);
  exigir(boton.style.display === 'none', 'el botón debería ocultarse cuando no hay nada que coger');
  const kg = S.ev('INV.kg()'), esperado = S.ev(`ITEMS.${item}.kg`) * f0 + .5 * p0; exigir(Math.abs(kg - esperado) < 1e-6, `peso ${kg} kg, se esperaba ${esperado}`);
  // comer
  S.ev('HP.food=40;HP.water=40'); exigir(S.ev(`INV.eat('${item}')`), 'no dejó comer'); const d = S.ev('[HP.food,HP.water]'), I = S.ev(`ITEMS.${item}`);
  exigir(Math.abs(d[0] - 40 - I.food) < 1e-6 && Math.abs(d[1] - 40 - I.water) < 1e-6 && S.ev(`INV.n.${item}`) === f0 - 1, 'comer debería subir la comida ' + I.food + ' y el agua ' + I.water + ' (quedó ' + d + ')');
  exigir(!S.ev(`INV.eat('palo')`), 'un palo no se come');
  // la mochila en pantalla
  S.document.getElementById('invB').click(); const h = S.document.getElementById('inv').innerHTML; exigir(/Mochila/.test(h) && h.includes(I.n) && /Palo/.test(h) && /Comer/.test(h) && /Soltar/.test(h), 'el panel de la mochila no muestra lo que hay'); S.document.getElementById('invB').click();
  // la fruta vuelve a salir con el tiempo
  S.ev('HP.t+=250'); exigir(S.ev(`treeState(treeReach()).f`) === 1, 'tras 4 min debería haber salido una fruta');
  // peso máximo según la Fuerza, y la carga quita agilidad
  S.ev('INV.n={};statsCalc()'); const agi0 = S.ev('STAT.agi'), cap = S.ev('INV.cap()'); S.ev(`INV.n={palo:${Math.floor(cap / .5)}};statsCalc()`);
  exigir(!S.ev(`INV.add('palo')`) && !S.ev('pickNow()'), 'con la mochila llena no debería dejar coger más'); const agi1 = S.ev('STAT.agi'); exigir(agi1 < agi0 * .72, `con carga completa la agilidad debería bajar (${r2(agi0)} → ${r2(agi1)})`);
  S.ev(`HP.legL=.3;statsCalc()`); const cap2 = S.ev('INV.cap()'); S.ev('healAll();INV.n={};TST.clear();statsCalc()'); exigir(cap2 < cap - 2, `con una pierna rota (menos Fuerza) debería cargar menos (${r2(cap)} → ${r2(cap2)} kg)`);
  const c = B.caja(); exigir(!c.errores.length, 'errores ' + c.errores.join(' · '));
  return `${q ? '' : ''}${f0} ${I.n.toLowerCase()}s y ${p0} palos = ${r2(kg)} kg · comer +${I.food} comida · carga máx ${r2(cap)} kg (${r2(cap2)} lesionado) · agilidad ${r2(agi0)} → ${r2(agi1)} con la mochila llena`;
});
