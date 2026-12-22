// Arma el visor en un solo HTML autónomo, sin dependencias: index.html en la raíz del repositorio.
// Uso, desde la raíz:  node visor/build.mjs
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const src = dirname(fileURLToPath(import.meta.url));
const out = join(src, '..', 'index.html');
const read = name => readFileSync(join(src, name), 'utf8').replace(/\r\n/g, '\n');

const html =
  read('head.html') +
  read('fragment.html') +
  '<script>\n' + read('three.js').trim() + '\n\n</script>\n' +
  '<script>\n' + ['model.js', 'imagen.js', 'rgb.js', 'pelicula.js', 'aire.js', 'view.js', 'ui.js'].map(read).join('') + '</script>\n' +
  '</main></html>';
writeFileSync(out, html);
console.log('index.html: ' + Buffer.byteLength(html).toLocaleString('es-CL') + ' bytes');
