#!/usr/bin/env node
// Prueba en un navegador real (Chromium sin pantalla, WebGL por software): lo único que el simulador no puede ver son los
// sombreadores (GLSL) y la imagen final. Carga el juego, revisa que no haya errores y saca capturas pequeñas en una sola hoja.
//   node voxel/pruebas/navegador.js                 → detalle bajo, vistas básicas  (≈2–4 min)
//   node voxel/pruebas/navegador.js --detalle=alto  → otro perfil      --todos → los tres perfiles (solo carga y errores)
//   Salida: /tmp/voxel-prueba/hoja.png (mirar solo esa imagen) y texto en consola. Sale con código 1 si hay errores.
const path = require('path'), fs = require('fs');
let chromium; for (const p of ['playwright', '/opt/npm-tools/node_modules/playwright']) { try { ({ chromium } = require(p)); break; } catch (e) { } }
if (!chromium) { console.log('SIN PLAYWRIGHT: instala con «npm i playwright» o corre solo probar.js'); process.exit(2); }
const RAIZ = path.resolve(__dirname, '..', '..'), OUT = '/tmp/voxel-prueba'; fs.mkdirSync(OUT, { recursive: true });
const op = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1], ARCH = op('archivo') || path.join(RAIZ, 'voxel', 'index.html');
const W = +(op('ancho') || 390), H = +(op('alto') || 700);
const VISTAS = [
  ['inicio', `0`],
  ['cerros lejos', `(function(){fp=true;yaw=2.2;pitch=-.05})()`],
  ['ladera', `(function(){let b=null;for(let r=20;r<160;r+=6)for(let a=0;a<6.28;a+=.2){const x=10+Math.cos(a)*r,z=24+Math.sin(a)*r,h=hAt(x,z);if(h<WL+2)continue;const s=Math.hypot(hAt(x+3,z,1.3)-hAt(x-3,z,1.3),hAt(x,z+3,1.3)-hAt(x,z-3,1.3))/6;if(!b||s>b.s)b={x,z,s,a}}
     let x=b.x,z=b.z;for(let d=30;d>4;d-=2){const X=b.x-Math.cos(b.a)*d,Z=b.z-Math.sin(b.a)*d;if(hAt(X,Z)>WL+1){x=X;z=Z;break}}tp(x,hAt(x,z)+.05,z,'prueba');fp=true;yaw=Math.atan2(-(b.x-x),-(b.z-z));pitch=-.12})()`],
  ['frutal', `(function(){fp=false;document.getElementById('treeB').click();pitch=.02})()`],
  ['frutal de cerca', `(function(){fp=true;pitch=-.45})()`],
  ['bosque', `(function(){let b=null;for(let cx=-8;cx<8;cx++)for(let cz=-8;cz<8;cz++){let n=0;for(let a=0;a<2;a++)for(let c=0;c<2;c++)n+=treeChunk(cx+a,cz+c).length;if(!b||n>b.n)b={n,cx,cz}}
     const x=b.cx*TCH-6,z=b.cz*TCH-6;tp(x,hAt(x,z)+.05,z,'prueba');fp=true;yaw=Math.atan2(-1,-1);pitch=-.08})()`],
  ['bosque por dentro', `(function(){const x=pl.x+26,z=pl.z+26;tp(x,hAt(x,z)+.05,z,'prueba');fp=false;yaw=2.4;pitch=.12})()`],
  ['palma y yarumo', `(function(){let p=null,bd=1e9;for(let cx=-10;cx<10;cx++)for(let cz=-10;cz<10;cz++)for(const t of treeChunk(cx,cz))if(t.sp===4){const d=Math.hypot(t.x-10,t.z-24);if(d<bd){bd=d;p=t}}
     if(!p)return;let x=p.x+16,z=p.z+10;tp(x,hAt(x,z)+.05,z,'prueba');fp=true;yaw=Math.atan2(-(p.x-x),-(p.z-z));pitch=-.32})()`],
  ['boca de cueva', `(function(){fp=false;document.getElementById('mouthB').click();pitch=.3})()`],
  ['entrando', `(function(){const m=nearestMouth(pl.x,pl.z).e,l=Math.hypot(m.dx,m.dz);tp(m.x-m.dx/l*4,m.y-1.2,m.z-m.dz/l*4,'prueba');fp=true;yaw=Math.atan2(m.dx,m.dz);pitch=.15})()`],
  ['sala de cueva', `(function(){fp=true;document.getElementById('caveB').click();yaw=1;pitch=.05;SH.uniforms.torch.value=1})()`],
  ['sala 3ª persona', `(function(){fp=false;yaw=2.6;pitch=.25;SH.uniforms.torch.value=1})()`],
  ['túnel', `(function(){const rx=Math.floor(pl.x/CG),rz=Math.floor(pl.z/CG);let L=[];for(const[a,b,d]of[[rx,rz,0],[rx,rz,1],[rx-1,rz,0],[rx,rz-1,1]]){L=caveLink(a,b,d);if(L.length)break}const e=L[Math.floor(L.length*.45)],f=L[Math.floor(L.length*.45)+6];tp(e.x,e.fl+.2,e.z,'prueba');fp=true;yaw=Math.atan2(-(f.x-e.x),-(f.z-e.z));pitch=.05;SH.uniforms.torch.value=1})()`],
  ['lago', `(function(){fp=false;document.getElementById('lakeB').click();yaw=.5;pitch=.3})()`],
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const perfiles = process.argv.includes('--todos') ? ['bajo', 'medio', 'alto'] : [op('detalle') || 'bajo']; let mal = 0; const fotos = [];
  for (const det of perfiles) {
    const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage(), errs = [];
    p.on('pageerror', e => errs.push('error: ' + e.message)); p.on('console', m => { const t = m.text(); if ((m.type() === 'error' || /THREE\.WebGL(Program|Shader)/.test(t)) && !/GPU stall|GL Driver Message/.test(t)) errs.push(t.slice(0, 400)); });
    await p.route('**/three.min.js', r => r.fulfill({ path: path.join(RAIZ, 'vendor', 'three.min.js'), contentType: 'application/javascript' }));
    const t0 = Date.now(); await p.goto('file://' + ARCH);
    await p.waitForFunction(() => typeof setDetail === 'function' && typeof CAJA === 'object', null, { timeout: 120000 });
    if (det !== 'alto') await p.evaluate(d => { document.querySelector(`#detG [data-d="${d}"]`).click(); }, det);
    const listo = () => p.waitForFunction(() => TPEND === 0 && document.getElementById('load').style.display === 'none', null, { timeout: 900000 }).then(() => p.waitForTimeout(2500));
    await listo(); console.log(`detalle ${det}: carga ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (perfiles.length === 1) for (const [nom, code] of VISTAS) {
      if (op('vistas') && !op('vistas').split(',').some(v => nom.includes(v))) continue;
      await p.evaluate(code); await p.waitForTimeout(1500); await listo(); const f = `${OUT}/${nom.replace(/\W+/g, '_')}.png`; await p.screenshot({ path: f }); fotos.push([nom, f]);
    } else { const f = `${OUT}/perfil_${det}.png`; await p.screenshot({ path: f }); fotos.push([det, f]); }
    const inf = await p.evaluate(() => ({ rev: CAJA.revisar(), e: CAJA.e, tris: terrainTris(), prog: R.info.programs ? R.info.programs.length : -1 }));
    console.log(`  revisión del juego: ${inf.rev.mal ? inf.rev.mal + ' PROBLEMAS · ' + inf.rev.R.filter(l => l.startsWith('MAL')).join(' · ') : 'todo bien'} · triángulos ${inf.tris.map(n => Math.round(n / 1000) + 'k').join('/')} · programas GLSL ${inf.prog}`);
    if (errs.length || inf.rev.mal) { mal++; console.log('  ERRORES:\n   ' + [...new Set(errs)].slice(0, 8).join('\n   ')); }
    await p.close();
  }
  // hoja con todas las capturas
  const pg = await b.newPage({ viewport: { width: Math.min(4, fotos.length) * (W / 2 + 6) + 6, height: Math.ceil(fotos.length / 4) * (H / 2 + 24) + 6 } });
  await pg.setContent('<body style="margin:6px;background:#222;font:12px sans-serif;color:#fff;display:flex;flex-wrap:wrap;gap:6px">' + fotos.map(([n, f]) => `<div><div style="height:16px">${n}</div><img width="${W / 2}" height="${H / 2}" src="data:image/png;base64,${fs.readFileSync(f).toString('base64')}"></div>`).join('') + '</body>');
  await pg.screenshot({ path: OUT + '/hoja.png' }); await b.close();
  console.log((mal ? 'HAY ERRORES' : 'NAVEGADOR BIEN') + ' · hoja en ' + OUT + '/hoja.png'); process.exit(mal ? 1 : 0);
})().catch(e => { console.log('FALLA del navegador: ' + (e && e.message || e)); process.exit(1); });
