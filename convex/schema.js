import {defineSchema, defineTable} from 'convex/server'
import {v} from 'convex/values'

export default defineSchema({
  // Only what was changed from the admin; everything else comes from web/public/catalogo.js.
  productos: defineTable({
    codigo: v.string(),
    precio: v.optional(v.number()),
    descuento: v.optional(v.number()),
    agotado: v.optional(v.boolean()),
  }).index('por_codigo', ['codigo']),
  claves: defineTable({sal: v.string(), hash: v.string()}),
  sesiones: defineTable({hash: v.string(), vence: v.number()}).index('por_hash', ['hash']).index('por_vence', ['vence']),
  intentos: defineTable({cantidad: v.number(), hasta: v.number()}),
})
