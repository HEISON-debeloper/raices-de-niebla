// Carga: el juego arranca sin errores, la interfaz está completa y las baldosas se arman por el camino real de los workers en los 3 perfiles.
const fs = require('fs'), { prueba, exigir, juego, r2, ARCHIVO } = require('./probar'), { crear, leerJuego } = require('./sim');

prueba('carga: arranca sin errores y la interfaz está completa', () => {
  const S = juego(), { html, js } = leerJuego(ARCHIVO);
  // todo $('id') del código existe en el HTML (o lo crea el propio código en un innerHTML)
  const usados = new Set([...js.matchAll(/\$\('([\w-]+)'\)/g)].map(m => m[1])), enHtml = new Set([...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
  const faltan = [...usados].filter(id => !enHtml.has(id));
  exigir(!faltan.length, 'ids usados que no existen: ' + faltan.join(', '));
  // la versión es la misma en el título, en la pantalla y en la primera entrada de Novedades
  const v = (html.match(/<title>[^<]*v([\d.]+)/) || [])[1], v2 = (html.match(/id="ver">[^<]*v([\d.]+)/) || [])[1], v3 = (html.match(/Novedades v([\d.]+)/) || [])[1];
  exigir(v && v === v2 && v === v3, `versión distinta: título ${v}, pantalla ${v2}, novedades ${v3}`);
  exigir(S.ev('typeof pl.x==="number"&&isFinite(pl.x+pl.y+pl.z)'), 'posición inicial inválida');
  return 'v' + v + ', ' + usados.size + ' elementos de interfaz';
});

for (const det of ['bajo', 'medio', 'alto']) prueba('carga: baldosas por los workers, detalle ' + det, () => {
  // un simulador nuevo por perfil: así se prueba el arranque completo en cada uno
  const S = crear({ archivo: ARCHIVO });
  S.ev(`partGeo=function(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,.01,0,0,0,.01,0]),3));for(const n of['normal','color','gt'])g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(9),3));g.setIndex([0,1,2]);return g}`);
  S.arrancar(); S.ev(`setDetail('${det}')`);
  let cuadros = 0, t0 = Date.now();
  while (cuadros < 4000) { S.cuadro(1 / 60); S.workers(6); cuadros++; if (S.ev('TPEND') === 0 && cuadros > 5) break; }
  exigir(!S.errores.length, 'errores: ' + S.errores.slice(0, 3).join(' · '));
  exigir(!S.avisos.length, 'avisos: ' + S.avisos.slice(0, 3).join(' · '));
  const r = S.ev(`(function(){let n=0,sin=0,tri=0,malas=0;for(const t of TILES.values()){n++;if(!t.mesh){if(t.dirty||t.busy)sin++;continue}const g=t.mesh.geometry,p=g.attributes.position.array,ix=g.index.array;tri+=ix.length/3;
     for(let i=0;i<p.length;i++)if(!isFinite(p[i])){malas++;break}let mx=0;for(let i=0;i<ix.length;i++)if(ix[i]>mx)mx=ix[i];if(mx>=p.length/3)malas++;
     for(const a of['normal','color','gt','my','mc','mn'])if(!g.attributes[a]||g.attributes[a].count!==p.length/3)malas++}
    return{n,sin,tri,malas,pend:TPEND,carga:document.getElementById('load').style.display}})()`);
  exigir(r.pend === 0, `quedaron ${r.pend} baldosas sin armar tras ${cuadros} cuadros`);
  exigir(r.sin === 0 && r.malas === 0, `baldosas sin malla ${r.sin}, mallas defectuosas ${r.malas}`);
  exigir(r.carga === 'none', 'la pantalla de carga no se quitó');
  // costuras: en la franja de fundido, cada anillo coincide con el siguiente (cm)
  // (muestreo fijo, no al azar: cada anillo contra la malla del anillo siguiente; «lisa» = las dos baldosas son superficie sin cuevas ni huecos)
  const cost = S.ev(`(function(){const rc=new THREE.Raycaster(),o={lisa:0,otra:0,n:0},lisaN=(TN+2)*(TN+2);for(let k=0;k<RINGS.length-1;k++){const T1=TN*RINGS[k+1].c;let q=0;
     for(const t of TILES.values()){if(t.k!==k||!t.mesh||(q++%5))continue;const g=t.mesh.geometry,P=g.attributes.position,M=g.attributes.my,st=Math.max(1,Math.floor(P.count/14));
      for(let v=7;v<P.count;v+=st){const x=P.getX(v),z=P.getZ(v),my=M.getX(v),ct=TILES.get((k+1)+'|'+Math.floor(x/T1)+'|'+Math.floor(z/T1));if(!ct||!ct.mesh||Math.abs(P.getY(v)-hAt(x,z))>.3)continue;
       rc.set(new THREE.Vector3(x,my+3,z),new THREE.Vector3(0,-1,0));const h=rc.intersectObject(ct.mesh,false)[0];if(!h||Math.abs(h.point.y-hAt(x,z))>.6*DET[DETAIL])continue;/* solo donde los dos anillos están en la superficie natural (en el borde de una boca cada anillo la recorta a su manera) */const d=Math.abs(h.point.y-my)*100,li=P.count===lisaN&&ct.mesh.geometry.attributes.position.count===lisaN;o.n++;if(li)o.lisa=Math.max(o.lisa,d);else o.otra=Math.max(o.otra,d)}}}return o})()`);
  const peor = r2(cost.lisa) + ' / ' + r2(cost.otra);
  exigir(cost.n > 40, 'costuras: muy pocas muestras (' + cost.n + ')');
  exigir(cost.lisa < .6, 'costura entre anillos en terreno liso de ' + r2(cost.lisa) + ' cm (debe ser 0)');
  exigir(cost.otra < 20 * S.ev('DET[DETAIL]'), 'costura junto a bocas o huecos de ' + r2(cost.otra) + ' cm');
  // árboles: todos los que están a la vista tienen su instancia, con un tope de triángulos, y dejan sombra en el mapa
  const ar = S.ev(`(function(){let n=0,tri=0,l0=0;for(const a of TM)for(const b of a)b.forEach((m,L)=>{n+=m.count;tri+=m.count*m.userData.tri;if(L===0)l0+=m.count});let sh=0;for(let i=0;i<SHM.d.length;i+=4)if(SHM.d[i]>40)sh++;
     let malos=0;for(const a of TM)for(const b of a)for(const m of b){const A=m.instanceMatrix.array;for(let i=0;i<m.count*16;i++)if(!isFinite(A[i])){malos++;break}}return{n,tri,l0,q:TQ.n,sh,malos}})()`);
  exigir(ar.n === ar.q && ar.n > 30 && ar.malos === 0, `árboles: ${ar.n} instancias para ${ar.q} árboles a la vista, ${ar.malos} con datos inválidos`);
  exigir(ar.tri < 200000, 'árboles: demasiados triángulos (' + Math.round(ar.tri / 1000) + ' mil)');
  exigir(ar.sh > 150, 'árboles: el mapa de sombras salió vacío (' + ar.sh + ' puntos)');
  // el anillo grueso siempre queda completo debajo del fino (tapa las uniones entre baldosas); la v0.65 lo recortaba y aparecieron rayas por donde se veía el cielo
  exigir(!/discard/.test(S.ev('SH.fragmentShader')), 'el sombreador del terreno no debe descartar fragmentos (abriría rayas en las uniones)');
  // peces: los bancos cercanos están despiertos, con una instancia por pez y todos dentro del agua
  const pz = S.ev(`(function(){let inst=0,tri=0,malos=0;for(const m of PM){inst+=m.count;tri+=m.count*m.geometry.index.count/3;const A=m.instanceMatrix.array;for(let i=0;i<m.count*16;i++)if(!isFinite(A[i])){malos++;break}}
     let seco=0;for(const f of FISH)if(f.y>WL||hAt(f.x,f.z)>f.y)seco++;return{n:FISH.length,b:FACT.length,inst,tri,malos,seco}})()`);
  exigir(pz.n > 0 && pz.inst === pz.n && pz.malos === 0 && pz.seco === 0, `peces: ${pz.n} en ${pz.b} bancos, ${pz.inst} instancias, ${pz.malos} inválidas, ${pz.seco} fuera del agua`);
  exigir(pz.tri < 40000, 'peces: demasiados triángulos (' + Math.round(pz.tri / 1000) + ' mil)');
  exigir(S.trabajosW >= r.n, 'los workers no trabajaron (' + S.trabajosW + ')');
  return `${r.n} baldosas, ${Math.round(r.tri / 1000)} mil triángulos, ${ar.n} árboles (${Math.round(ar.tri / 1000)} mil tri), ${pz.n} peces (${Math.round(pz.tri / 1000)} mil tri), ${S.trabajosW} trabajos de worker, costuras ${peor} cm (liso / junto a bocas), ${((Date.now() - t0) / 1000).toFixed(1)} s de cálculo`;
});
