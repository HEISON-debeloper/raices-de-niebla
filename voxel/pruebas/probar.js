#!/usr/bin/env node
// Pruebas automáticas del prototipo vóxel. Corren el juego REAL sin pantalla (sim.js) y comprueban reglas que no se deben romper.
//   node voxel/pruebas/probar.js            → todas (≈1–2 min)
//   node voxel/pruebas/probar.js cuevas agua → solo las que contengan esas palabras
//   node voxel/pruebas/probar.js --archivo=/ruta/otro.html   --lento (incluye las pruebas largas)
// Sale con código 1 si alguna falla. Cada prueba imprime «ok» o «FALLA» con la medida que la justifica.
const path = require('path'), { crear } = require('./sim');
const args = process.argv.slice(2), filtros = args.filter(a => !a.startsWith('--')), op = n => (args.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1];
const ARCHIVO = op('archivo') || path.join(__dirname, '..', 'index.html'), LENTO = args.includes('--lento');
const pruebas = []; const prueba = (nombre, f, o) => pruebas.push({ nombre, f, o: o || {} });
let fallas = 0;
class Falla extends Error { }
const exigir = (cond, msg) => { if (!cond) throw new Falla(msg); };
const r2 = v => Math.round(v * 100) / 100;

// Un simulador compartido (arranque rápido: sin construir la piel del personaje, que tarda ~18 s y no influye en la física)
let _S = null;
function juego() {
  if (_S) return _S;
  _S = crear({ archivo: ARCHIVO });
  exigir(!_S.errores.length, 'errores al cargar: ' + _S.errores.join(' · '));
  _S.ev(`partGeo=function(){const g=new THREE.BufferGeometry(),z3=new Float32Array(9);g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,0,0,.01,0,0,0,.01,0]),3));
    for(const n of['normal','color','gt'])g.setAttribute(n,new THREE.BufferAttribute(z3.slice(),3));g.setIndex([0,1,2]);return g}`);
  _S.arrancar();
  exigir(!_S.errores.length, 'errores al arrancar: ' + _S.errores.join(' · '));
  return _S;
}
module.exports = { prueba, exigir, juego, r2, LENTO, ARCHIVO, Falla };
for (const f of ['p-carga', 'p-cuevas', 'p-fisica', 'p-agua', 'p-terreno', 'p-arboles', 'p-peces', 'p-ia']) { try { require('./' + f); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND' || !String(e.message).includes(f)) throw e; } }

(async () => {
  const t00 = Date.now();
  for (const p of pruebas) {
    if (filtros.length && !filtros.some(f => p.nombre.includes(f))) continue;
    if (p.o.lento && !LENTO && !filtros.length) continue;
    const t0 = Date.now(); let res;
    try { res = await p.f(); if (_S && _S.errores.length) throw new Falla('errores del juego: ' + _S.errores.splice(0).slice(0, 3).join(' · ')); console.log('ok     ' + p.nombre + (res ? ' — ' + res : '') + '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)'); }
    catch (e) { fallas++; if (_S) _S.errores.length = 0; console.log('FALLA  ' + p.nombre + ' — ' + (e instanceof Falla ? e.message : (e && e.stack || e))); }
  }
  console.log((fallas ? fallas + ' PRUEBA(S) FALLARON' : 'TODO BIEN') + ' · ' + ((Date.now() - t00) / 1000).toFixed(0) + ' s');
  process.exit(fallas ? 1 : 0);
})();
