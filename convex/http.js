import {httpRouter} from 'convex/server'
import {internal} from './_generated/api'
import {httpAction} from './_generated/server'
import {azar, claveValida, derivar, sha} from './admin'

// The session travels in a header, never in a cookie, so any origin may call.
const cors = {'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-max-age': '86400'}
const json = (status, body) => new Response(JSON.stringify(body), {status, headers: {...cors, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store'}})
const VOLVER = 'Volvé a ingresar con la clave.'

const http = httpRouter()
function ruta(method, path, handler) {
  http.route({method, path, handler: httpAction(async (ctx, req) => {
    let datos = {}
    if (method === 'POST') {
      const texto = await req.text()
      try { datos = texto.length < 2e4 && JSON.parse(texto) } catch { datos = null }
      if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return json(400, {error: 'No se entendió el pedido.'})
    }
    const token = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('authorization') || '')?.[1]
    return handler(ctx, datos, token ? await sha(token) : '')
  })})
}
const registro = (o, tipo) => o === undefined ? {} : o && typeof o === 'object' && !Array.isArray(o) && Object.entries(o).every(([k, x]) => /^[a-z0-9-]{1,80}$/.test(k) && typeof x === tipo) ? o : null

ruta('GET', '/estado', async ctx => json(200, await ctx.runQuery(internal.carta.estado, {})))
ruta('GET', '/sesion', async (ctx, _, hash) => json(200, {ok: !!hash && await ctx.runQuery(internal.admin.sesion, {hash})}))
ruta('POST', '/entrar', async (ctx, {clave}) => {
  if (!claveValida(clave)) return json(401, {error: 'La clave no es correcta.'})
  const guardada = await ctx.runMutation(internal.admin.intentar, {})
  if (!guardada) return json(429, {error: 'Demasiados intentos. Esperá un minuto.'})
  if (await derivar(clave, guardada.sal) !== guardada.hash) return json(401, {error: 'La clave no es correcta.'})
  const token = azar()
  await ctx.runMutation(internal.admin.entrar, {hash: await sha(token)})
  return json(200, {token})
})
ruta('POST', '/salir', async (ctx, _, hash) => {
  if (hash) await ctx.runMutation(internal.admin.salir, {hash})
  return json(200, {ok: true})
})
ruta('POST', '/clave', async (ctx, {clave}, sesion) => {
  if (!sesion || !await ctx.runQuery(internal.admin.sesion, {hash: sesion})) return json(401, {error: VOLVER})
  if (!claveValida(clave)) return json(400, {error: 'La clave tiene que tener al menos 6 caracteres.'})
  const sal = azar(), token = azar()
  const ok = await ctx.runMutation(internal.admin.guardarClave, {sal, hash: await derivar(clave, sal), sesion, nueva: await sha(token)})
  return ok ? json(200, {token}) : json(401, {error: VOLVER})
})
ruta('POST', '/estado', async (ctx, datos, sesion) => {
  if (!sesion) return json(401, {error: VOLVER})
  const precios = registro(datos.precios, 'number'), descuentos = registro(datos.descuentos, 'number'), agotados = registro(datos.agotados, 'boolean')
  if (!precios || !descuentos || !agotados) return json(400, {error: 'No se entendió el pedido.'})
  const r = await ctx.runMutation(internal.carta.cambiar, {sesion, precios, descuentos, agotados})
  return json(r.status, r.estado || {error: r.error})
})
for (const path of ['/estado', '/sesion', '/entrar', '/salir', '/clave'])
  http.route({method: 'OPTIONS', path, handler: httpAction(async () => new Response(null, {status: 204, headers: cors}))})

export default http
