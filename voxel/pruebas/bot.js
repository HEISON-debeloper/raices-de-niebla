// Bot de pruebas: maneja al personaje con la física real (teclas y cámara), cuadro a cuadro, y mide lo que pasa.
function bot(S) {
  const B = S.ev(`({
    poner(x,y,z){tp(x,y,z,'prueba');healAll();clearInput();CAJA.saltos=0;CAJA.e.length=0;CAJA.n.length=0;document.getElementById('aviso').style.display='none'},
    est(){return[pl.x,pl.y,pl.z,pl.vy,pl.g?1:0,pl.sw?1:0,RAG.on?1:0,HP.inj.length,pl.sp,pl.under?1:0,pl.crawl?1:0]},
    mirar(dx,dz){yaw=Math.atan2(-dx,-dz)},
    tecla(k,v){if(v)K[k]=1;else delete K[k]},
    piso(x,z,y){let t=y+.9;if(dens(x,t,z)>0)return null;while(t>y-30&&dens(x,t-.05,z)<=0)t-=.05;return t},
    caja(){return{saltos:CAJA.saltos,errores:CAJA.e.slice(),notas:CAJA.n.map(a=>a[1])}}
  })`);
  // camina siguiendo puntos [x,z]; devuelve medidas. opts: tmax (s), radio (m de llegada), correr
  B.andar = (puntos, opts) => {
    opts = opts || {}; let i = 0, t = 0; const dt = 1 / 60, R = { llego: false, t: 0, sube: 0, mueve: 0, nado: 0, trapo: 0, heridas: 0, aire: 0, caida: 0, dist: 0, quieto: 0 };
    B.tecla('KeyW', 1); if (opts.correr) S.ev('runOn=true'); let a = B.est(), aireT = 0, parado = 0;
    while (i < puntos.length && t < (opts.tmax || 60)) {
      const dx = puntos[i][0] - a[0], dz = puntos[i][1] - a[2];
      if (Math.hypot(dx, dz) < (opts.radio || .7)) { i++; continue; }
      B.mirar(dx, dz); S.cuadro(dt); t += dt; const b = B.est(), d = Math.hypot(b[0] - a[0], b[2] - a[2]);
      R.dist += d; R.mueve = Math.max(R.mueve, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])); if (b[3] <= 0 && !b[6]) R.sube = Math.max(R.sube, b[1] - a[1]);
      if (b[5]) R.nado++; if (b[6]) R.trapo++; R.heridas = Math.max(R.heridas, b[7]);
      if (!b[4] && !b[5]) { aireT += dt; R.aire = Math.max(R.aire, aireT); } else aireT = 0;
      if (d < .002) { parado += dt; R.quieto = Math.max(R.quieto, parado); } else parado = 0;
      a = b;
    }
    B.tecla('KeyW', 0); S.ev('runOn=false'); R.llego = i >= puntos.length; R.t = t; R.fin = a; R.punto = i; return R;
  };
  // deja pasar tiempo sin tocar nada
  B.esperar = (seg) => { for (let t = 0; t < seg; t += 1 / 60) S.cuadro(1 / 60); return B.est(); };
  return B;
}
module.exports = { bot };
