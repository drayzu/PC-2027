# PC-2027

## Visor web

[El visor de PC-2027](index.html) muestra el equipo montado en el Xigmatek Alphard. Es un solo HTML autónomo (unos 1,1 MB) que se abre sin servidor y conserva todo lo del visor del EBOX: la película del armado, el flujo de aire con temperaturas, la comparación de configuraciones de ventiladores, el modo RGB, el cableado, las diez vistas, el buscador, el aislamiento de piezas y las capturas PNG.

El modelo se construye por código en three.js, en milímetros. El hardware conserva la geometría que tenía en el EBOX y se desplaza en bloque a su lugar en el Alphard (`PC_OFFSET` en `visor/model.js`). La fuente va acostada en el sótano, con el ventilador hacia el piso. En la jaula de discos, el WD Blue va al centro, el MX100 debajo y el BX500 de 960 GB colgado bajo la cubierta.

Las fuentes están en `visor/`. Después de cambiarlas, regenera `index.html` con:

```
node visor/build.mjs
```

Con `?depurar` al final de la URL, el visor expone la escena (`window.__escena`) y la simulación de aire (`window.__aire`) en la consola.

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
