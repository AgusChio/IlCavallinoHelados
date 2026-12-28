import {v} from 'convex/values'
import {internal} from './_generated/api'
import {internalAction, internalMutation, internalQuery} from './_generated/server'

const DIAS = 30, INTENTOS = 10, MINUTO = 60e3
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')
const bytes = t => new TextEncoder().encode(t)

// Used from actions, where random values are really random.
export const azar = () => hex(crypto.getRandomValues(new Uint8Array(32)))
export const sha = async t => hex(await crypto.subtle.digest('SHA-256', bytes(t)))
export async function derivar(clave, sal) {
  const key = await crypto.subtle.importKey('raw', bytes(clave), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: bytes(sal), iterations: 210000}, key, 256))
}
export const claveValida = clave => typeof clave === 'string' && clave.length >= 6 && clave.length <= 100

export async function sesionValida(ctx, hash) {
  const s = await ctx.db.query('sesiones').withIndex('por_hash', q => q.eq('hash', hash)).unique()
  return !!s && s.vence > Date.now()
}
export const sesion = internalQuery({args: {hash: v.string()}, handler: (ctx, {hash}) => sesionValida(ctx, hash)})

// Counts the attempt before checking it, so parallel requests cannot get around the limit.
export const intentar = internalMutation({
  args: {},
  handler: async ctx => {
    const ahora = Date.now(), i = await ctx.db.query('intentos').first()
    if (!i) await ctx.db.insert('intentos', {cantidad: 1, hasta: ahora + MINUTO})
    else if (i.hasta < ahora) await ctx.db.patch(i._id, {cantidad: 1, hasta: ahora + MINUTO})
    else if (i.cantidad >= INTENTOS) return null
    else await ctx.db.patch(i._id, {cantidad: i.cantidad + 1})
    const c = await ctx.db.query('claves').first()
    return c && {sal: c.sal, hash: c.hash}
  },
})
async function crear(ctx, hash) { await ctx.db.insert('sesiones', {hash, vence: Date.now() + DIAS * 864e5}) }
export const entrar = internalMutation({
  args: {hash: v.string()},
  handler: async (ctx, {hash}) => {
    const i = await ctx.db.query('intentos').first()
    if (i) await ctx.db.delete(i._id)
    for (const s of await ctx.db.query('sesiones').withIndex('por_vence', q => q.lt('vence', Date.now())).take(100)) await ctx.db.delete(s._id)
    await crear(ctx, hash)
  },
})
export const salir = internalMutation({
  args: {hash: v.string()},
  handler: async (ctx, {hash}) => {
    const s = await ctx.db.query('sesiones').withIndex('por_hash', q => q.eq('hash', hash)).unique()
    if (s) await ctx.db.delete(s._id)
  },
})
// Closes every open session. From the web it needs a valid one and opens a new one.
export const guardarClave = internalMutation({
  args: {sal: v.string(), hash: v.string(), sesion: v.optional(v.string()), nueva: v.optional(v.string())},
  handler: async (ctx, {sal, hash, sesion, nueva}) => {
    if (sesion !== undefined && !await sesionValida(ctx, sesion)) return false
    for (const c of await ctx.db.query('claves').take(10)) await ctx.db.delete(c._id)
    for (const s of await ctx.db.query('sesiones').take(1000)) await ctx.db.delete(s._id)
    await ctx.db.insert('claves', {sal, hash})
    if (nueva) await crear(ctx, nueva)
    return true
  },
})

// npx convex run --prod admin:ponerClave '{"clave":"..."}'
export const ponerClave = internalAction({
  args: {clave: v.string()},
  handler: async (ctx, {clave}) => {
    if (!claveValida(clave)) throw new Error('La clave tiene que tener entre 6 y 100 caracteres.')
    const sal = azar()
    await ctx.runMutation(internal.admin.guardarClave, {sal, hash: await derivar(clave, sal)})
    return 'Clave guardada'
  },
})
