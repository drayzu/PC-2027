"""Arma «EBOX270-D1 - Visor 3D.html» a partir de las piezas de esta carpeta.

Uso (desde la carpeta Horizontes):  python .revision-trasera/build.py
"""
from pathlib import Path

src = Path(__file__).resolve().parent
out = src.parent / 'EBOX270-D1 - Visor 3D.html'


def read(name):
    return (src / name).read_text('utf8').replace('\r\n', '\n')


html = (
    read('head.html')
    + read('fragment.html')
    + '<script>\n' + read('three.js').strip() + '\n\n</script>\n'
    + '<script>\n' + read('model.js') + read('rgb.js') + read('pelicula.js') + read('aire.js') + read('view.js') + read('ui.js') + '</script>\n'
    + '</main></html>'
)
out.write_text(html, 'utf8', newline='\n')
print(f'{out.name}: {len(html.encode()):,} bytes')
