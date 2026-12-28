import {v} from 'convex/values'
import {internalMutation, internalQuery} from './_generated/server'
import {sesionValida} from './admin'
import catalogo from '../web/public/catalogo.js'

const porCodigo = new Map(catalogo.items.map(it => [it.id, it]))

async function leer(ctx) {
  const cambios = new Map((await ctx.db.query('productos').take(500)).map(p => [p.codigo, p]))
  const conPrecio = catalogo.items.filter(it => it.precio)
  return {
    precios: Object.fromEntries(conPrecio.map(it => [it.id, cambios.get(it.id)?.precio ?? it.precio])),
    descuentos: Object.fromEntries(conPrecio.map(it => [it.id, cambios.get(it.id)?.descuento ?? it.descuento ?? 0])),
    agotados: catalogo.items.filter(it => cambios.get(it.id)?.agotado).map(it => it.id),
  }
}
export const estado = internalQuery({args: {}, handler: leer})

function revisar({precios, descuentos, agotados}) {
  const nombre = id => porCodigo.get(id)?.nombre || id
  for (const [id, n] of Object.entries(precios)) if (!porCodigo.get(id)?.precio || !Number.isInteger(n) || n < 1 || n > 9999999) return `Revisá el precio de ${nombre(id)}.`
  for (const [id, n] of Object.entries(descuentos)) if (!porCodigo.get(id)?.precio || !Number.isInteger(n) || n < 0 || n > 90) return `El descuento de ${nombre(id)} tiene que ser entre 0 y 90%.`
  for (const id of Object.keys(agotados)) if (!porCodigo.has(id)) return 'Producto desconocido.'
}

export const cambiar = internalMutation({
  args: {
    sesion: v.string(),
    precios: v.record(v.string(), v.number()),
    descuentos: v.record(v.string(), v.number()),
    agotados: v.record(v.string(), v.boolean()),
  },
  handler: async (ctx, {sesion, ...pedido}) => {
    if (!await sesionValida(ctx, sesion)) return {status: 401, error: 'Volvé a ingresar con la clave.'}
    const error = revisar(pedido)
    if (error) return {status: 400, error}
    const nuevos = new Map()
    for (const [campo, valores] of [['precio', pedido.precios], ['descuento', pedido.descuentos], ['agotado', pedido.agotados]])
      for (const [id, n] of Object.entries(valores)) nuevos.set(id, {...nuevos.get(id), [campo]: n})
    for (const [codigo, campos] of nuevos) {
      const actual = await ctx.db.query('productos').withIndex('por_codigo', q => q.eq('codigo', codigo)).unique()
      if (actual) await ctx.db.patch(actual._id, campos)
      else await ctx.db.insert('productos', {codigo, ...campos})
    }
    return {status: 200, estado: await leer(ctx)}
  },
})
