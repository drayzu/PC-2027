<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" type="image/avif" srcset="media/cover-dark.avif"><source media="(prefers-color-scheme: dark)" srcset="media/cover-dark.webp"><source type="image/avif" srcset="media/cover-light.avif"><img src="media/cover-light.webp" width="100%" alt="PC-2027. Una línea de luz revela la radiografía del equipo, luego el equipo real; se encienden la corona del disipador y los ventiladores, uno por uno, y todo vuelve a la oscuridad."></picture>
</p>

<p align="center">
  <a href="https://drayzu.github.io/PC-2027/"><picture><source media="(prefers-color-scheme: dark)" srcset="media/visor-dark.svg"><img src="media/visor-light.svg" width="520" alt="Abrir el visor en drayzu.github.io/PC-2027"></picture></a>
</p>

<br>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" type="image/avif" srcset="media/despiece-dark.avif"><source media="(prefers-color-scheme: dark)" srcset="media/despiece-dark.webp"><source type="image/avif" srcset="media/despiece-light.avif"><img src="media/despiece-light.webp" width="100%" alt="01 · Despiece. Cada pieza sale por donde saldría al desarmarlo."></picture>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" type="image/avif" srcset="media/gpu-dark.avif"><source media="(prefers-color-scheme: dark)" srcset="media/gpu-dark.webp"><source type="image/avif" srcset="media/gpu-light.avif"><img src="media/gpu-light.webp" width="100%" alt="02 · RX 9070 GRE. Gigabyte Gaming OC, 12 GB, horizontal en la PCIe x16."></picture>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" type="image/avif" srcset="media/aire-dark.avif"><source media="(prefers-color-scheme: dark)" srcset="media/aire-dark.webp"><source type="image/avif" srcset="media/aire-light.avif"><img src="media/aire-light.webp" width="100%" alt="03 · Flujo de aire. El aire del gabinete en celdas de 7 mm, con su temperatura."></picture>
</p>

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" type="image/avif" srcset="media/contrapicado-dark.avif"><source media="(prefers-color-scheme: dark)" srcset="media/contrapicado-dark.webp"><source type="image/avif" srcset="media/contrapicado-light.avif"><img src="media/contrapicado-light.webp" width="100%" alt="04 · ARGB. Seis Xigmatek G20A, dos ventiladores de acrílico y la corona del GameMax, en fase."></picture>
</p>

<br>

<details>
<summary><sub>Cómo está hecho</sub></summary>
<br>

## Visor web

[El visor de PC-2027](index.html) muestra el equipo montado en el Xigmatek Alphard. Es un solo HTML autónomo (unos 1,1 MB) que se abre sin servidor y conserva todo lo del visor del EBOX: la película del armado, el flujo de aire con temperaturas, la comparación de configuraciones de ventiladores, el modo RGB, el cableado, las diez vistas, el buscador, el aislamiento de piezas y las capturas PNG.

El modelo se construye por código en three.js, en milímetros. El hardware conserva la geometría que tenía en el EBOX y se desplaza en bloque a su lugar en el Alphard (`PC_OFFSET` en `visor/model.js`). La fuente va acostada en el sótano, con el ventilador hacia el piso. En la jaula de discos, el WD Blue va al centro, el MX100 debajo y el BX500 de 960 GB colgado bajo la cubierta.

La imagen pasa por `visor/imagen.js`: escena en HDR, oclusión ambiental, halo y revelado ACES, con un piso que refleja el equipo y recibe el color de cada ventilador. Con la cámara quieta y luz de estudio acumula 48 muestras para suavizar sombras y bordes, y si el equipo no sostiene la animación baja la calidad solo. Al abrir, los ventiladores se encienden uno por uno; con `?depurar` se omite esa entrada.

Las fuentes están en `visor/`. Después de cambiarlas, regenera `index.html` con:

```
node visor/build.mjs
```

Con `?depurar` al final de la URL, el visor expone la escena (`window.__escena`) y la simulación de aire (`window.__aire`) en la consola. Con `?sinworker`, la simulación corre en la página en vez de en un Web Worker.

### Flujo de aire

La simulación (`visor/aire.js`) resuelve el aire del gabinete sobre una rejilla de celdas de 7 mm, en cuatro capas:

- **Ventiladores del gabinete**. Cada uno tiene su curva de presión y caudal, y su filtro o rejilla le resta. La presión interior se ajusta hasta que entra tanto aire como sale. Con presión positiva, los que meten aire rinden menos, los que extraen rinden más y el resto escapa por las rendijas. Un ventilador apagado cuenta como una abertura más.
- **Flujo**. Ecuaciones del aire incompresible con inercia: advección semilagrangiana, proyección de presión y flotación del aire caliente. Avanzan en el tiempo hasta que el flujo se estabiliza. Con pocos ventiladores, el tiraje natural saca el aire tibio por las rendijas altas.
- **Calor**. Sobre el flujo promedio se resuelve el transporte de temperatura. Las aletas del disipador y de la Radeon le entregan al aire la potencia de su pieza.
- **Piezas**. Los ventiladores del CPU y de la GPU siguen curvas como las de la placa y del driver, con cero RPM en la Radeon. Si la pieza pasa su límite aun al máximo, baja su potencia.

El panel tiene además un corte de temperatura: un plano de color, de lado, de frente o en planta, que se desliza por el gabinete.

El cálculo corre en Web Workers. La comparación de configuraciones se reparte entre hasta tres, según los núcleos del equipo.

### Animaciones de este README

Salen del mismo visor. `herramientas/readme/captura.mjs` abre `index.html` en Edge sin ventana, con un reloj virtual, y guarda el canvas cuadro a cuadro: la portada en dos pasadas con la misma órbita (radiografía y encendido RGB) y cada escena por separado. `portada.py` y `escenas.py` las mezclan sobre el fondo de GitHub de cada tema, les ponen el texto y las codifican en AVIF y WebP. `boton.mjs` arma el botón del visor. Con la variable `VISOR` se captura otro HTML del visor en vez de `index.html`.

```
cd herramientas/readme
npm install
node captura.mjs hero.mjs cuadros
node captura.mjs escenas.mjs esc
uv run --with pillow --with numpy python portada.py cuadros ../../media
uv run --with pillow --with numpy python escenas.py esc ../../media
node boton.mjs ../../media https://drayzu.github.io/PC-2027/
```

## Montaje actual

El montaje reutiliza el hardware del ESGaming en el Alphard. La ASUS PRIME B550M-A AC se apoya en separadores, la Radeon RX 9070 GRE va horizontal en la PCIe x16 y la fuente queda abajo, junto a la trasera.

- **Discos inferiores**. El WD Blue de 1 TB va en el centro, el Crucial de 256 GB debajo y el Crucial de 960 GB sujeto bajo la cubierta.
- **Entrada inferior**. El ventilador del piso, junto a los discos, toma aire desde abajo. Los cables de la gráfica atraviesan la abertura de la cubierta del lado del vidrio.
- **Referencias**. La distribución y la iluminación se basan en las fotos y las indicaciones del montaje. Los soportes interiores y el recorrido de cables se reconstruyeron de forma aproximada.

Exportación anterior del montaje. [Modelo montado GLB](xigmatek-alphard-e-atx/PC-2027%20-%20Alphard%20montado.glb) · [Blender editable](xigmatek-alphard-e-atx/PC-2027%20-%20Alphard%20montado.blend) · [Vista de la base](xigmatek-alphard-e-atx/vistas/alphard-base.png)

El generador `xigmatek-alphard-e-atx/generar_montaje.py` reutiliza el archivo Blender del gabinete y el GLB archivado. Sus argumentos `--case`, `--old` y `--output` apuntan a esos archivos y a la carpeta de exportación.

## Xigmatek Alphard E-ATX

Modelo del gabinete negro **EN43802** a escala real de **425 × 212 × 490 mm** (largo × ancho × alto). Incluye ambos paneles de vidrio, rejillas perforadas, puertos superiores, bandeja de placa madre, compartimento de fuente, siete tapas PCI y seis ventiladores G20A ARGB.

- [Modelo GLB](xigmatek-alphard-e-atx/Xigmatek%20Alphard%20E-ATX.glb) con materiales y textura integrados.
- [Proyecto editable de Blender](xigmatek-alphard-e-atx/Xigmatek%20Alphard%20E-ATX.blend) con paneles, filtros y ventiladores agrupados por pieza.
- [Vista panorámica](xigmatek-alphard-e-atx/vistas/alphard-frente.png) y [vista trasera](xigmatek-alphard-e-atx/vistas/alphard-trasera.png).

Las cotas exteriores corresponden a la ficha oficial. Los espesores, recortes y posiciones internas se estimaron a partir de las fotos y los dibujos del fabricante. En Blender, el frente apunta hacia −Y, el ancho corre en X y el piso está en Z = 0.

Para regenerar los archivos, ejecuta `blender -b --python generar_modelo.py -- --model-dir .` con Blender 4.5 o posterior desde la carpeta `xigmatek-alphard-e-atx`. Añade `--render-dir vistas` para volver a renderizar las vistas.

Referencias del fabricante · [Ficha y galería del Alphard](https://www.xigmatek.com/product/alphard/) · [Manual de usuario](https://www.xigmatek.com/wp-content/uploads/Alphard-Userguide.pdf)

## Versión anterior

La [versión archivada del ESGaming EBOX270-D1](archivo/esgaming-ebox270-d1/) conserva el visor, el modelo 3D, los renders y los archivos de desarrollo del montaje anterior.

</details>
