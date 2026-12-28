// Productos, precios iniciales y ubicación en pantalla. Lo usan el servidor, la tele, el admin y render/.
// El orden de las columnas y de los productos sigue al de los videos (ver render/web.cjs).
(function (root) {
  var CABALLO = 3.5
  function sabores(titulo, x, w, nombres) {
    return {titulo: titulo, x: x, w: w, y: 140, fila: 251, paso: 95, items: nombres.map(function (n) { return {nombre: n} })}
  }
  var pantallas = [
    {id: 'precios', url: 'precios', tipo: 'precios', nombre: 'Precios', paso: 2.6, columnas: [
      {titulo: ['Promos'], x: 56, w: 490, y: 78, fila: 152, paso: 84, items: [
        {id: 'promo-kilo-cuarto', nombre: 'Kilo + 1/4 Kilo', precio: 35000},
        {id: 'promo-2kg', nombre: '2 kg de Helado', precio: 40000},
        {id: 'promo-2-cuartos', nombre: '2 potes de 1/4 kg', precio: 20000, descuento: 20}]},
      {titulo: ['Helados por peso'], x: 592, w: 560, y: 78, fila: 152, paso: 84, items: [
        {id: 'kilo', nombre: 'Kilo de helado', precio: 28000},
        {id: 'medio', nombre: '1/2 Kilo', precio: 17000},
        {id: 'cuarto', nombre: '1/4 Kilo', precio: 10000}]},
      {titulo: ['Vasos y cucuruchos'], x: 592, w: 560, y: 440, fila: 516, paso: 97, items: [
        {id: 'vasito-plastico', nombre: 'Vasito plástico', detalle: '1 bocha', precio: 5000},
        {id: 'vasito', nombre: 'Vasito', detalle: '2 bochas', precio: 7000},
        {id: 'cucurucho-1', nombre: 'Cucurucho', detalle: '1 bocha', precio: 6000},
        {id: 'cucurucho-2', nombre: 'Cucurucho', detalle: '2 bochas', precio: 8000},
        {id: 'sin-tacc-1', nombre: 'Cucurucho sin TACC', detalle: '1 bocha', precio: 6500},
        {id: 'sin-tacc-2', nombre: 'Cucurucho sin TACC', detalle: '2 bochas', precio: 8500}]},
      {titulo: ['Bebidas y cafetería'], x: 56, w: 490, y: 440, fila: 516, paso: 97, items: [
        {id: 'smoothie', nombre: 'Smoothie', precio: 7000},
        {id: 'milkshake', nombre: 'Milkshake', precio: 9000},
        {id: 'lagrima', nombre: 'Lágrima', precio: 5000},
        {id: 'espresso', nombre: 'Espresso', precio: 4000},
        {id: 'latte', nombre: 'Latte', precio: 5000},
        {id: 'mocca', nombre: 'Mocca', precio: 5000}]}]},
    {id: 'cremas', url: 'sabores1', tipo: 'sabores', nombre: 'Cremas y frutales', paso: 2.3, columnas: [
      sabores(['Cremas', 'y mousses'], 90, 500, ['Americana', 'Vainilla', 'Crema rusa', 'Cielo', 'Coco', 'Higo a la crema', 'Frutilla a la crema', 'Mousse de durazno', 'Mousse de limón']),
      sabores(['Frutales'], 680, 440, ['Frutilla', 'Frutos del bosque', 'Cereza', 'Sandía', 'Mango', 'Naranja', 'Pomelo', 'Ananá', 'Limón'])]},
    {id: 'chocolates', url: 'sabores2', tipo: 'sabores', nombre: 'Chocolates y dulce de leche', paso: 2.3, columnas: [
      sabores(['Chocolates', 'y granizados'], 64, 430, ['Chocolate', 'Chocolate italiano', 'Chocolate suizo', 'Chocolate blanco', 'Gianduia', 'Tiramisú', 'Oreo', 'Granizado', 'Menta granizada']),
      sabores(['Dulce de leche', 'y frutos secos'], 590, 610, ['Dulce de leche', 'Dulce de leche granizado', 'Dulce de leche con nuez', 'Flan con dulce de leche', 'Banana con dulce de leche', 'Tramontana', 'Almendrado', 'Pistacho', 'Cayote con nuez'])]}]

  var items = [], t = 0
  pantallas.forEach(function (p, pi) {
    p.inicio = t
    p.columnas.forEach(function (c) {
      c.items.forEach(function (it, i) {
        if (!it.id) it.id = 'sabor-' + it.nombre.toLowerCase().replace(/[áéíóúñ]/g, function (l) { return 'aeioun'.charAt('áéíóúñ'.indexOf(l)) }).replace(/[^a-z0-9]+/g, '-')
        it.tipo = p.tipo; it.pantalla = pi; it.y = c.fila + i * c.paso
        it.desde = t; t += p.paso; it.hasta = t
        items.push(it)
      })
    })
    p.caballo = t
    t += CABALLO
    p.fin = t
  })
  // `precio` is the price before the discount, which is a percentage.
  function conDescuento(precio, descuento) { return Math.round(precio * (100 - (descuento || 0)) / 100) }
  var api = {conDescuento: conDescuento, pantallas: pantallas, items: items, duracion: t}
  if (typeof module === 'object') module.exports = api
  else root.CATALOGO = api
})(this)
