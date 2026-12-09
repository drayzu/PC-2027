// Botón "abrir el visor": SVG con Geist Mono incrustada, una versión por tema.
import {readFileSync, writeFileSync} from 'node:fs';
const [salida, url] = process.argv.slice(2);
const b64 = readFileSync('node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2').toString('base64');
const texto = url.replace(/^https:\/\//, '').replace(/\/$/, '');
for (const [tema, fondo, tinta, borde] of [['dark', '#0d1117', '#ecf0ef', '#ecf0ef'], ['light', '#ffffff', '#1f2328', '#1f2328']]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 90" width="520" height="90" role="img" aria-label="Abrir el visor en ${texto}"><title>Abrir el visor en ${texto}</title><style>@font-face{font-family:M;src:url(data:font/woff2;base64,${b64}) format('woff2');font-weight:100 900}.p{animation:p 2.8s ease-in-out infinite}@keyframes p{0%,100%{opacity:.35}50%{opacity:1}}.s{animation:s 2.8s cubic-bezier(.6,0,.4,1) infinite}@keyframes s{0%{transform:translateX(0)}60%,100%{transform:translateX(330px)}}</style>`
    + `<rect x="10" y="15" width="500" height="60" rx="4" fill="${fondo}" stroke="${borde}" stroke-opacity=".22"/>`
    + `<clipPath id="c"><rect x="10" y="15" width="500" height="60" rx="4"/></clipPath><g clip-path="url(#c)"><rect class="s" x="40" y="15" width="1" height="60" fill="#5fe3c0" opacity=".5"/></g>`
    + `<circle class="p" cx="38" cy="45" r="3.5" fill="#5fe3c0"/>`
    + `<text x="56" y="50.5" font-family="M,monospace" font-size="15" letter-spacing="1" fill="${tinta}">${texto}</text>`
    + `<rect x="372" y="27" width="124" height="36" rx="2" fill="#5fe3c0"/>`
    + `<text x="420" y="50" text-anchor="middle" font-family="M,monospace" font-weight="600" font-size="13" letter-spacing="3" fill="#0b0d11">ABRIR</text>`
    + `<path d="M466,39 l6,6 l-6,6" fill="none" stroke="#0b0d11" stroke-width="1.7" stroke-linecap="square"/></svg>`;
  writeFileSync(`${salida}/visor-${tema}.svg`, svg);
}
