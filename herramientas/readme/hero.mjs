// La portada: la misma órbita capturada tres veces (radiografía, encendido RGB) para mezclarlas después.
export const W = 1840, H = 920;
export const FPS = 30, T = 12, N = FPS * T;
const PROBAR = process.env.PROBAR ? +process.env.PROBAR : 0; // cada cuántos cuadros (0: todos)
const MARGEN = `__viewer.setMargenes({l: ${Math.round(W * .36)}, r: 0, t: 70, b: 60}, true);`;
// Órbita periódica: el último cuadro empalma con el primero.
const cam = i => {
  const k = 2 * Math.PI * i / N;
  return {a: .62 + .34 * Math.sin(k), b: .02 + .07 * Math.cos(k), z: 1.12};
};
const fijar = (i, kz = 1) => { const c = cam(i); return `__viewer.fijarCamara({a: ${c.a}, b: ${c.b}, z: ${c.z * kz}});`; };
// Momento del encendido (s) y orden de los ventiladores.
export const IGNICION = 4.9;
const TIEMPOS = [0, .55, .95, 1.25, 1.5, 1.7, 1.88, 2.04, 2.18];  // el GameMax y los ocho ventiladores

const pasada = (nombre, prep, extra = () => '', kz = 1) => ({
  nombre, n: PROBAR ? Math.ceil(N / PROBAR) : N, calentar: 40,
  preparar: prep + MARGEN + fijar(0, kz),
  cuadro: j => { const i = PROBAR ? j * PROBAR : j; return fijar(i, kz) + extra(i); },
  ms: PROBAR ? 1000 / FPS * PROBAR : 1000 / FPS
});

export const escenas = [
  // La vista rayos encuadra 640 mm de alto y la cerrada 600: se compensa para que calcen.
  pasada('rayos', `__viewer.irA('rayos', 0);`, () => '', 640 / 600),
  // Encendido escalonado como en la película; antes del encendido, el estudio normal.
  pasada('rgb', `__viewer.irA('closed', 0);`,
    i => i === Math.round(IGNICION * FPS) || (PROBAR && i >= IGNICION * FPS && i - PROBAR < IGNICION * FPS)
      ? `__rgb.set(true, {tiempos: ${JSON.stringify(TIEMPOS)}, rampa: .3, subida: .35});` : '')
];
