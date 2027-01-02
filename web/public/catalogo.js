// Productos, precios iniciales y ubicación en pantalla. Lo usan el servidor, la tele, el admin y render/.
// El orden de las columnas y de los productos sigue al de los videos (ver render/web.cjs).
(function (root) {
  var CABALLO = 3.5
  // `en` is the English name shown below; it is left out when the word is the same.
  // Each name is 'Spanish|English|nuevo'; the last two are optional.
  function sabores(titulo, en, x, w, nombres, paso, fila, y) {
    return {titulo: titulo, en: en, x: x, w: w, y: y || 140, fila: fila || 230, paso: paso, items: nombres.map(function (n) { var p = n.split('|'); return {nombre: p[0], en: p[1], nuevo: p[2] === 'nuevo'} })}
  }
  var pantallas = [
    {id: 'precios', url: 'precios', tipo: 'precios', nombre: 'Precios', paso: 2.6, columnas: [
      {titulo: ['Promos'], en: 'Special offers', x: 56, w: 490, y: 78, fila: 152, paso: 84, items: [
        {id: 'promo-kilo-cuarto', en: '1 kg + 1/4 kg tubs', nombre: 'Kilo + 1/4 Kilo', precio: 35000},
        {id: 'promo-2kg', en: '2 kg of ice cream', nombre: '2 kg de Helado', precio: 40000},
        {id: 'promo-2-cuartos', en: 'Two 1/4 kg tubs', nombre: '2 potes de 1/4 kg', precio: 20000, descuento: 20}]},
      {titulo: ['Helados por peso'], en: 'Ice cream by weight', x: 592, w: 560, y: 78, fila: 152, paso: 84, items: [
        {id: 'kilo', en: '1 kg of ice cream', nombre: 'Kilo de helado', precio: 28000},
        {id: 'medio', en: '1/2 kg tub', nombre: '1/2 Kilo', precio: 17000},
        {id: 'cuarto', en: '1/4 kg tub', nombre: '1/4 Kilo', precio: 10000}]},
      {titulo: ['Vasos y cucuruchos'], en: 'Cups and cones', x: 592, w: 560, y: 440, fila: 516, paso: 82, items: [
        {id: 'vasito-plastico', en: 'Plastic cup, 1 scoop', nombre: 'Vasito plástico', detalle: '1 bocha', precio: 5000},
        {id: 'vasito', en: 'Cup, 2 scoops', nombre: 'Vasito', detalle: '2 bochas', precio: 7000},
        {id: 'capelina', en: 'Sundae', nombre: 'Capelina', detalle: '3 bochas, crema, cereza', precio: 9000},
        {id: 'cucurucho-1', en: 'Cone, 1 scoop', nombre: 'Cucurucho', detalle: '1 bocha', precio: 6000},
        {id: 'cucurucho-2', en: 'Cone, 2 scoops', nombre: 'Cucurucho', detalle: '2 bochas', precio: 8000},
        {id: 'sin-tacc-1', en: 'Gluten-free, 1 scoop', nombre: 'Cucurucho sin TACC', detalle: '1 bocha', precio: 6500},
        {id: 'sin-tacc-2', en: 'Gluten-free, 2 scoops', nombre: 'Cucurucho sin TACC', detalle: '2 bochas', precio: 8500}]},
      {titulo: ['Bebidas y cafetería'], en: 'Drinks and coffee', x: 56, w: 490, y: 440, fila: 516, paso: 97, items: [
        {id: 'smoothie', nombre: 'Smoothie', precio: 7000},
        {id: 'milkshake', nombre: 'Milkshake', precio: 9000},
        {id: 'lagrima', en: 'Milk with a dash of coffee', nombre: 'Lágrima', precio: 5000},
        {id: 'espresso', nombre: 'Espresso', precio: 4000},
        {id: 'latte', nombre: 'Latte', precio: 5000},
        {id: 'mocca', en: 'Mocha', nombre: 'Mocca', precio: 5000}]}]},
    {id: 'cremas', url: 'sabores1', tipo: 'sabores', nombre: 'Cremas y frutales', paso: 2.3, columnas: [
      sabores(['Cremas', 'y mousses'], 'Creams and mousses', 90, 500, ['Cavallino|House special|nuevo', 'Sambayón|Zabaglione|nuevo', 'Americana|Sweet cream', 'Vainilla|Vanilla', 'Crema rusa|Russian cream', 'Cielo|Blue sky cream', 'Coco|Coconut', 'Higo a la crema|Fig and cream', 'Frutilla a la crema|Strawberry and cream', 'Mousse de durazno|Peach mousse', 'Mousse de limón|Lemon mousse'], 76),
      sabores(['Frutales'], 'Fruit flavors', 680, 440, ['Frutilla|Strawberry', 'Frutos del bosque|Mixed berries', 'Cereza|Cherry', 'Sandía|Watermelon', 'Mango', 'Naranja|Orange', 'Pomelo|Grapefruit', 'Ananá|Pineapple', 'Limón|Lemon'], 95)]},
    {id: 'chocolates', url: 'sabores2', tipo: 'sabores', nombre: 'Chocolates y dulce de leche', paso: 2.3, columnas: [
      sabores(['Chocolates', 'y granizados'], 'Chocolates and chocolate chip', 64, 430, ['Chocolate', 'Chocolate italiano|Italian chocolate', 'Chocolate suizo|Swiss chocolate', 'Chocolate blanco|White chocolate', 'Gianduia|Chocolate hazelnut', 'Tiramisú', 'Oreo|Cookies and cream', 'Granizado|Chocolate chip', 'Menta granizada|Mint chocolate chip'], 66),
      sabores(['Especiales'], 'Wine ice creams', 64, 430, ['Malbec|Malbec red wine|nuevo', 'Torrontés|Torrontés white wine|nuevo'], 66, 948, 860),
      sabores(['Dulce de leche', 'y frutos secos'], 'Milk caramel and nuts', 590, 610, ['Dulce de leche|Milk caramel', 'Dulce de leche granizado|Milk caramel chocolate chip', 'Dulce de leche con nuez|Milk caramel with walnuts', 'Dulce de leche con crocante|Milk caramel with praline|nuevo', 'Flan con dulce de leche|Custard with milk caramel', 'Banana con dulce de leche|Banana with milk caramel', 'Tramontana|Caramel swirl and chocolate crunch', 'Almendrado|Almond', 'Pistacho|Pistachio', 'Cayote con nuez|Squash jam with walnuts'], 84)]}]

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
