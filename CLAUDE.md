# Cómo trabajar en este repositorio (rápido y sin vueltas)

Usuarios: Santiago y Heison (hablan por voz, en español). Quieren avance rápido: entregas pequeñas y frecuentes.

## Ciclo de trabajo (cada entrega)
1. Cambio mínimo que resuelve lo pedido. Nada de refactors no pedidos.
2. Prueba en UNA pasada: `node tools/probar.js vistas.json --paridad --fisica` (~2 min).
   - Capturas a 480×270 y calidad baja, todas juntas en `/tmp/probar/hoja.png` (mirar solo esa imagen).
   - Si se tocó `mundo.js`, se toca también `mundo-glsl.js`: `--paridad` debe dar ok (< 5 cm).
3. Commit (autor Claude) + push a `main`, y publicar en el artefacto de la prueba solo los archivos cambiados.
4. Respuesta corta: qué cambió, qué medir en el iPhone.

## Reglas para no perder tiempo
- Medidas numéricas en Node antes que capturas (las capturas en SwiftShader tardan segundos por cuadro).
- Nunca esperar con `sleep`: lanzar pruebas largas en segundo plano y seguir trabajando.
- Si algo falla 2 veces con el mismo enfoque: parar y preguntar.
- Las capturas no miden FPS reales: el rendimiento lo miden los usuarios en el iPhone (Alta/Media).
- El enlace del artefacto no sirve `.glb`: tras cambiar modelos, `node tools/glb-a-json.mjs --lista`.

## Mapa del código (prueba/js/tubo/)
mundo.js + mundo-glsl.js (relieve, ríos, lagos, volcanes, biomas) · terreno.js (anillos + texturas por nivel) ·
agua.js · curva.js (enrollar el tubo, luz del sol) · cielo.js · flora.js + especies.js (vegetación) ·
controles.js (caminar, saltar, nadar, volar, gravedad del cilindro) · main.js.

## Prototipo vóxel (`voxel/index.html`, un solo archivo) — reglas propias
Versiones solo en GitHub + el artefacto de prueba. Cada versión funciona en Alto/Medio/Bajo, trae sus pruebas en el Menú y su entrada «Novedades vX».

**Antes de cada commit** (sin excepción):
1. `node voxel/pruebas/probar.js` (≈2 min, sin dependencias: corre el juego REAL sin pantalla) → debe terminar en «TODO BIEN».
   - `node voxel/pruebas/probar.js cuevas agua` corre solo las que contengan esas palabras; `--lento` incluye las largas.
2. Si se tocaron sombreadores (GLSL), materiales o cualquier cosa visual: `node voxel/pruebas/navegador.js` (Chromium con WebGL por software, ≈3 min;
   mirar solo `/tmp/voxel-prueba/hoja.png`). El simulador no ve errores de GLSL: solo esta prueba los detecta.
3. Un error que llegó al usuario = una prueba nueva en `voxel/pruebas/p-*.js` que lo habría detectado. Cada cambio de comportamiento actualiza o agrega su prueba.

**Reglas del código** (las pruebas las hacen cumplir):
- Mover al jugador de golpe: solo `tp()`. Agua que moja al jugador: solo `waterFor()`. Lista de piezas cercanas: solo `setNear()` / `nearUpdate()`.
- Lo que corre en los workers (`hAt`, `dens`, `tileCore`…) se copia como texto: toda función o constante nueva que usen va en `fns`/`src` de `makeWorkers`.
- `hAt(x,z)` es el relieve que pisa el jugador; `hAt(x,z,c)` el que dibuja un anillo de celda `c`. Materiales y pasto salen de `layersAt` (pendiente de cerro).
- Cuevas: cada pieza se define por su piso (`fl`, con inclinación `gx,gz`). Garantías de `p-cuevas.js`: sin pozos ni escalones, pendiente ≤ 0,56,
  techo ≥ 1,75 m, nunca a menos de 2 m del fondo de un lago, bocas en seco y a ras del suelo. `dens` no puede «saltar»: lejos de una pieza devuelve una cota de la distancia.
- Árboles: `treeChunk(cx,cz)` siembra cada parcela de 24 m solo con la semilla (siempre igual); garantías de `p-arboles.js`: nunca en agua, ladera sin pasto ni boca de cueva,
  troncos a ≥ 2,2 m. Todo lo que se coge va a `INV` (peso máximo según `STAT.fue`); cosas nuevas se declaran en `ITEMS`.
- Peces: `fishSchool(cx,cz)` decide cada celda de 16 m solo con la semilla; se simulan los bancos a < 48 m. Garantías de `p-peces.js`: bancos en agua ≥ 0,8 m, ningún pez fuera del agua
  (ni en seco, ni bajo el fondo, ni sobre la superficie), huyen del que se mueve y se acercan al que se queda quieto. Pescar pasa por `fishInfo()` / `fishNow()`; el daño por zonas por `fishStrike(f,zona)` (`ZPEZ`).
- Azar del juego (lo que afecta la partida): `rnd()` con semilla `RS`, no `Math.random()`; así las pruebas salen siempre igual. Lo que se fabrica se declara en `RECETAS` (`INV.make`).
- Animales que aprenden (`voxel/ia/`): `cuerpo.js` es el motor físico + red; se copia tal cual entre `/* CUERPO-INICIO */` y `/* CUERPO-FIN */` del juego, y los pesos de `perro.json` en `PESOS`
  (`p-ia.js` exige que sean idénticos). Entrenar: `node voxel/ia/entrenar.js 500 --fase=3 --desde=perro.json` (fase 1 llano, 2 lomas/giros/empujones, 3 estilo). Lanzarlo en segundo plano.
- El número de versión va en 3 sitios (título, `#ver`, «Novedades vX»); la prueba de carga exige que coincidan.

**Cuando el usuario reporta algo raro:** pedir el texto de Menú → «Diagnóstico» (caja negra: posición, estado, sucesos, errores) antes de adivinar.

Mapa de `voxel/pruebas/`: `sim.js` (DOM, WebGL y workers simulados) · `bot.js` (maneja al personaje con la física real) · `probar.js` (corredor) ·
`p-carga.js` `p-cuevas.js` `p-fisica.js` `p-agua.js` `p-terreno.js` `p-arboles.js` `p-peces.js` `p-ia.js` (pruebas) · `navegador.js` (navegador real + capturas).
