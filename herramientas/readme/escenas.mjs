// Las escenas del README: franjas anchas, el equipo a la derecha, cada una en loop.
export const W = 1840, H = 640;
export const FPS = 30;
const MARGEN = `__viewer.setMargenes({l: ${Math.round(W * .40)}, r: 40, t: 30, b: 30}, true);`;
const fijar = (a, b, z) => `__viewer.fijarCamara({a: ${a}, b: ${b}, z: ${z}});`;
const suave = k => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };
const RGB =`__rgb.set(true);`;
const tecla = k => `document.dispatchEvent(new KeyboardEvent('keydown', {key: '${k}'}));`;

const M = +(process.env.MUESTRA || 1); // para probar: uno de cada M cuadros
const escena = (nombre, seg, prep, cam, extra = () => '') => ({
  nombre, n: Math.ceil(seg * FPS / M), calentar: 60, preparar: prep + MARGEN + cam(0),
  // lo que cambia de vista va antes que la cámara, para que la cámara mande
  cuadro: j => { const i = j * M; let e = ''; for (let q = i - M + 1; q <= i; q++) e += extra(q); return e + cam(i / (seg * FPS)); },
  ms: 1000 / FPS * M
});

export const escenas = [
  // Contrapicado: la toma de producto, baja, con el RGB encendido.
  escena('contrapicado', 8, `__viewer.irA('contrapicado', 0);` + RGB,
    k => fijar(.50 + .26 * Math.sin(2 * Math.PI * k), -.28 + .05 * Math.cos(2 * Math.PI * k), 1.1)),
  // Flujo de aire con el panel abierto.
  escena('aire', 8, `__viewer.irA('open', 0);` + tecla('w'),
    k => fijar(.50 + .18 * Math.sin(2 * Math.PI * k), .10 + .04 * Math.cos(2 * Math.PI * k), 1.05)),
  // Sin chasis: el hardware solo, una vuelta entera.
  escena('sinchasis', 8, `__viewer.irA('sinchasis', 0);` + RGB,
    k => fijar(.62 + .45 * Math.sin(2 * Math.PI * k), .16 + .07 * Math.cos(2 * Math.PI * k), 1.12)),
  // El disipador de cerca, encendido.
  escena('disipador', 8, `__viewer.irA('cooler', 0);` + RGB,
    k => fijar(1.06 + .35 * Math.sin(2 * Math.PI * k), .25 + .08 * Math.cos(2 * Math.PI * k), .95))
];
