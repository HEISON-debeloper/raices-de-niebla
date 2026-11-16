// Simulador sin pantalla del prototipo vóxel: carga voxel/index.html en Node con el DOM y WebGL simulados
// y deja correr el juego REAL (física, agua, cuevas, lesiones, baldosas por el camino de los workers).
// Sin dependencias: solo usa vendor/three.min.js del repositorio.
//   const S = require('./sim').crear();  S.ev('pl.x');  S.paso(1/60);  S.G.physics(1/60)
const fs = require('fs'), path = require('path'), vm = require('vm');
const RAIZ = path.resolve(__dirname, '..', '..');

function leerJuego(archivo) {
  const html = fs.readFileSync(archivo || path.join(RAIZ, 'voxel', 'index.html'), 'utf8');
  const a = html.indexOf('<script>', html.indexOf('three.min.js')) + 8, b = html.lastIndexOf('</script>');
  return { html, js: html.slice(a, b), linea0: html.slice(0, a).split('\n').length };
}

// ---- DOM mínimo: un elemento por cada id del HTML, con sus atributos reales ----
function hacerDOM(html, errores) {
  const porId = new Map(), todos = [];
  class El {
    constructor(tag, attrs) {
      this.tagName = (tag || 'div').toUpperCase(); this.style = {}; this.dataset = {}; this.children = []; this._h = {}; this._cls = new Set();
      this.textContent = ''; this._html = ''; this.parent = null;
      for (const [k, v] of Object.entries(attrs || {})) {
        if (k === 'class') v.split(/\s+/).filter(Boolean).forEach(c => this._cls.add(c));
        else if (k === 'style') v.split(';').forEach(p => { const i = p.indexOf(':'); if (i > 0) this.style[p.slice(0, i).trim().replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = p.slice(i + 1).trim(); });
        else if (k.startsWith('data-')) this.dataset[k.slice(5)] = v;
        else this[k] = v;
      }
      const me = this;
      this.classList = { add: c => me._cls.add(c), remove: c => me._cls.delete(c), contains: c => me._cls.has(c), toggle(c, f) { const on = f === undefined ? !me._cls.has(c) : !!f; on ? me._cls.add(c) : me._cls.delete(c); return on; } };
    }
    get className() { return [...this._cls].join(' '); } set className(v) { this._cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
    get innerHTML() { return this._html; }
    set innerHTML(v) { this._html = String(v); /* ids creados al vuelo (informes, paneles) */ for (const m of this._html.matchAll(/<(\w+)([^>]*\sid="([\w-]+)"[^>]*)>/g)) { const e = new El(m[1], atributos(m[2])); e.parent = this; porId.set(m[3], e); } }
    addEventListener(t, f) { (this._h[t] = this._h[t] || []).push(f); } removeEventListener(t, f) { this._h[t] = (this._h[t] || []).filter(g => g !== f); }
    dispatch(t, ev) { ev = Object.assign({ type: t, target: this, preventDefault() { }, stopPropagation() { } }, ev || {}); if (typeof this['on' + t] === 'function') this['on' + t](ev); for (const f of (this._h[t] || []).slice()) f(ev); }
    click() { this.dispatch('click'); }
    querySelector(sel) { return this.querySelectorAll(sel)[0] || new El('span', {}); }
    querySelectorAll(sel) { const c = sel.trim().split(/\s+/).pop(); return todos.filter(e => desciende(e, this) && coincide(e, c)); }
    closest(sel) { let e = this; while (e) { if (coincide(e, sel)) return e; e = e.parent; } return null; }
    appendChild(c) { c.parent = this; this.children.push(c); return c; } prepend(c) { c.parent = this; this.children.unshift(c); } remove() { }
    setPointerCapture() { } releasePointerCapture() { } focus() { } blur() { }
    getBoundingClientRect() { return { left: 0, top: 0, right: 100, bottom: 100, width: 100, height: 100 }; }
    getContext() { return null; }
  }
  const atributos = s => { const o = {}; for (const m of s.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) o[m[1]] = m[2] === undefined ? '' : m[2]; return o; };
  const coincide = (e, c) => c.startsWith('.') ? e._cls.has(c.slice(1)) : c.startsWith('#') ? e.id === c.slice(1) : e.tagName === c.toUpperCase();
  const desciende = (e, p) => { for (let q = e.parent; q; q = q.parent) if (q === p) return true; return false; };
  // árbol aproximado: pila de etiquetas abiertas (suficiente para «#grupo .b» y closest('button'))
  const cuerpo = html.slice(html.indexOf('<body'), html.indexOf('<script', html.indexOf('<body')));
  const body = new El('body', {}), pila = [body], VACIAS = new Set(['input', 'br', 'img', 'meta', 'link', 'hr']);
  for (const m of cuerpo.matchAll(/<(\/?)(\w+)([^>]*)>([^<]*)/g)) {
    if (m[2] === 'body') continue;
    if (m[1]) { if (pila.length > 1) pila.pop(); if (m[4].trim()) pila[pila.length - 1].textContent += m[4]; continue; }
    const e = new El(m[2], atributos(m[3])); e.parent = pila[pila.length - 1]; e.parent.children.push(e); todos.push(e); if (e.id) porId.set(e.id, e); e.textContent = m[4];
    if (!VACIAS.has(m[2])) pila.push(e);
  }
  const document = {
    body, title: (html.match(/<title>([^<]*)/) || [, ''])[1],
    getElementById(id) { const e = porId.get(id); if (!e) { errores.push('getElementById: no existe #' + id); return null; } return e; },
    querySelectorAll: sel => { const p = sel.trim().split(/\s+/); const base = p.length > 1 && p[0].startsWith('#') ? porId.get(p[0].slice(1)) : body; return base ? base.querySelectorAll(p[p.length - 1]) : []; },
    querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
    createElement: t => new El(t, {}), addEventListener() { }, removeEventListener() { },
  };
  return { document, El, porId };
}

function crear(opts) {
  opts = opts || {};
  const juego = leerJuego(opts.archivo), errores = [], avisos = [];
  const { document, El, porId } = hacerDOM(juego.html, errores);
  const oyentes = {}, temporizadores = [], cuadros = [], almacen = {};
  let reloj = 0; // reloj simulado (ms): las pruebas son deterministas y no dependen de la velocidad de la máquina
  const lienzo = new El('canvas', {});
  const THREE = require(path.join(RAIZ, 'vendor', 'three.min.js'));
  // WebGL simulado: la escena y las mallas son reales (CPU); solo no se dibuja
  const T = Object.assign({}, THREE, { WebGLRenderer: function () { this.domElement = lienzo; this.info = { render: { triangles: 0, calls: 0 }, memory: {} }; this.capabilities = { isWebGL2: true }; this.setPixelRatio = this.setSize = this.render = this.setClearColor = this.clear = this.dispose = function () { }; this.getPixelRatio = () => 1; this.getContext = () => null; } });
  const consola = { log: opts.verLog ? console.log : () => { }, warn: (...a) => avisos.push(a.map(String).join(' ')), error: (...a) => errores.push(a.map(String).join(' ')), info() { } };
  // ---- Worker simulado: ejecuta el MISMO código fuente que el juego arma para sus hilos, en un ámbito aislado
  //      (si a ese código le falta una función o una constante, aquí falla igual que en el teléfono) ----
  const colaW = []; let trabajosW = 0;
  const Worker = opts.sinWorkers ? undefined : function (blob) {
    const w = this, post = msg => { colaW.push(() => w.onmessage && w.onmessage({ data: msg })); };
    const tomar = vm.compileFunction('"use strict";let onmessage=null;' + blob.texto + '\n;return function(e){return onmessage(e)}', ['postMessage', 'console', 'performance', 'self'], { filename: 'worker-del-juego.js' })(post, consola, { now: () => reloj }, {});
    w.postMessage = msg => { colaW.push(() => { trabajosW++; try { tomar({ data: JSON.parse(JSON.stringify(msg)) }); } catch (e) { errores.push('worker: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); if (w.onerror) w.onerror({ message: String(e) }); } }); };
    w.terminate = () => { };
  };
  // El juego corre dentro de una función: sus «globales» del navegador llegan como parámetros (rápido y aislado de Node)
  const amb = {
    window: null, self: null, document, navigator: { hardwareConcurrency: opts.nucleos || 3, clipboard: null, userAgent: 'sim' },
    localStorage: { getItem: k => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: k => { delete almacen[k]; } },
    innerWidth: opts.ancho || 390, innerHeight: opts.alto || 844, devicePixelRatio: 2, performance: { now: () => reloj }, console: consola, THREE: T,
    requestAnimationFrame: f => { cuadros.push(f); return cuadros.length; }, cancelAnimationFrame() { },
    setTimeout: (f, ms) => { temporizadores.push({ f, t: reloj + (ms || 0) }); return temporizadores.length; }, clearTimeout() { }, setInterval() { return 0; }, clearInterval() { },
    addEventListener: (t, f) => { (oyentes[t] = oyentes[t] || []).push(f); }, removeEventListener() { },
    Blob: function (partes) { this.texto = partes.join(''); }, URL: { createObjectURL: b => b, revokeObjectURL() { } }, Worker, __h: { v: undefined },
  };
  amb.window = amb.self = amb;
  let ev = () => { throw new Error('el juego no cargó'); };
  try {
    const f = vm.compileFunction('"use strict";' + juego.js + '\n;return function(__c){return eval(__c)}', Object.keys(amb), { filename: 'voxel/index.html', lineOffset: juego.linea0 - 1 });
    ev = f(...Object.values(amb));
  } catch (e) { errores.push('al cargar: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); }
  const S = {
    ev, errores, avisos, document, porId, juego, lienzo,
    get reloj() { return reloj; }, avanzarReloj(ms) { reloj += ms; },
    // acceso cómodo a las variables y funciones del juego:  S.G.pl.x   S.G.hAt(1,2)   S.G.yaw = 1
    G: new Proxy({}, { get: (_, k) => typeof k === 'string' ? ev(k) : undefined, set: (_, k, v) => { amb.__h.v = v; ev(k + '=__h.v'); return true; } }),
    evento(tipo, datos) { for (const f of (oyentes[tipo] || [])) f(Object.assign({ type: tipo, preventDefault() { } }, datos || {})); },
    // corre los temporizadores vencidos (el arranque del juego es un setTimeout)
    temporizadores() { let n = 0; for (let i = 0; i < temporizadores.length; i++) { const t = temporizadores[i]; if (t && t.t <= reloj) { temporizadores[i] = null; try { t.f(); } catch (e) { errores.push('temporizador: ' + (e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e)); } n++; } } return n; },
    // entrega mensajes de los workers simulados (máx = cuántos por llamada)
    workers(max) { let n = 0; while (colaW.length && n < (max || 1e9)) { colaW.shift()(); n++; } return n; }, get trabajosW() { return trabajosW; }, get colaW() { return colaW.length; },
    // un cuadro del bucle real del juego (lo que hace requestAnimationFrame)
    cuadro(dt) { reloj += (dt || 1 / 60) * 1000; const f = cuadros.shift(); if (!f) return false; try { f(reloj); } catch (e) { errores.push('cuadro: ' + (e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : e)); } return true; },
    arrancar() { reloj += 50; S.temporizadores(); return S; },
  };
  return S;
}
module.exports = { crear, leerJuego, RAIZ };
