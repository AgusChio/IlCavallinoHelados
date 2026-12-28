# Pantallas animadas de sabores

Dos pantallas de 1920×1080 que recorren los 36 sabores (18 cada una) y repiten cada 45 segundos. Al final de la lista, el caballo del logo sale al galope.

Es una página estática, sin dependencias. No está conectada con `web/`: no lee precios ni agotados.

## Verla

```
cd pantallas-animadas
python3 -m http.server 8090
```

- `http://localhost:8090/?s=0`: Chocolates y granizados, Dulce de leche y frutos secos
- `http://localhost:8090/?s=1`: Cremas y mousses, Frutales

Necesita un Chrome o Edge actual. No se probó en teles, tampoco en el navegador VIDAA.

## Archivos

- `index.html`: la animación. `draw(t)` dibuja el cuadro del segundo `t`, así que también sirve para exportar video. Los tiempos están en `T`, `BEAT` y `LEND`, y el fondo de cada sabor en `FC`.
- `data.js`: grupos, nombres, color de salpicadura e ingredientes de cada sabor.
- `turn/NN_KK.webp`: el helado `NN` (el `i` de `data.js`) girando, en 49 cuadros.
- `i_*.png`, `cone.png`: ingredientes y cucurucho.
- `logo.js`, `rig.js`, `horse.js`: logo oficial en vectores y galope del caballo.

## Para sumar los agotados

Los `id` de `web/public/catalogo.js` no están en `data.js`; hay que relacionarlos por nombre. El texto de cada sabor se dibuja en `list()`, dentro de `D.flavors.forEach`.
