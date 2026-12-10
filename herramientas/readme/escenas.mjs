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

// En el orden del README.
export const escenas = [
  // Despiece: con luz de estudio, cerrado; se abre, flota mientras la cámara gira y se vuelve a cerrar.
  // Todo en la vista explosión (__explotar abre y cierra sin cambiar el encuadre).
  escena('despiece', 8, `__viewer.irA('explosion', 0); __explotar(0);`,
    k => fijar(.80 + .22 * Math.sin(2 * Math.PI * k), .24 + .06 * Math.cos(2 * Math.PI * k), 1.16),
    i => i === 24 ? `__explotar(1);` : i === 150 ? `__explotar(0);` : ''),
  // La Radeon sola, desde abajo, con el logotipo encendido.
  escena('gpu', 8, `__viewer.irA('gpu', 0);` + RGB + `__rgb.penumbra = -6;`,  // penumbra negativa: el estudio no se apaga tanto
    k => fijar(.28 + .30 * Math.sin(2 * Math.PI * k), -.74 + .08 * Math.cos(2 * Math.PI * k), 1.0)),
  // Flujo de aire con el panel abierto.
  escena('aire', 8, `__viewer.irA('open', 0);` + tecla('w'),
    k => fijar(.50 + .18 * Math.sin(2 * Math.PI * k), .10 + .04 * Math.cos(2 * Math.PI * k), 1.05)),
  // Contrapicado: la toma de producto, baja, con el RGB encendido. Cierra el README.
  escena('contrapicado', 8, `__viewer.irA('contrapicado', 0);` + RGB,
    k => fijar(.50 + .26 * Math.sin(2 * Math.PI * k), -.28 + .05 * Math.cos(2 * Math.PI * k), 1.1))
];
