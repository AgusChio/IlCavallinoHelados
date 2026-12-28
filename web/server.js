// Uso: node server.js            inicia la web (PORT, DATOS y ADMIN_CLAVE son opcionales)
//      node server.js --clave X  cambia la clave del admin
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const crypto = require('node:crypto')
const {items, pantallas} = require('./public/catalogo.js')

const PORT = Number(process.env.PORT) || 8080
const FILE = process.env.DATOS || path.join(__dirname, 'datos.json')
const PUBLIC = path.join(__dirname, 'public')
const DAYS = 30, boot = Date.now().toString(36)
const byId = new Map(items.map(it => [it.id, it]))

const data = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {precios: {}, agotados: {}}
data.descuentos ??= {}
function save() {
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(data, null, 2))
  fs.renameSync(FILE + '.tmp', FILE)
}
const hash = (key, salt) => crypto.scryptSync(key, salt, 32).toString('hex')
function setKey(key) {
  data.sal = crypto.randomBytes(16).toString('hex')
  data.clave = hash(key, data.sal)
  data.secreto = crypto.randomBytes(32).toString('hex') // Closes every open session.
  save()
}
const equal = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b))
const validKey = key => typeof key === 'string' && key.length >= 6 && key.length <= 100

const arg = process.argv.indexOf('--clave')
if (arg > 0) {
  if (!validKey(process.argv[arg + 1])) { console.error('La clave tiene que tener al menos 6 caracteres.'); process.exit(1) }
  setKey(process.argv[arg + 1])
  console.log('Clave cambiada. Si la web estaba abierta, reiniciala.')
  process.exit()
}
if (!data.clave) {
  const key = process.env.ADMIN_CLAVE || String(crypto.randomInt(1e7, 1e8))
  setKey(key)
  if (!process.env.ADMIN_CLAVE) console.log(`\n  Clave del admin: ${key}   (se muestra solo esta vez; se cambia desde el admin)`)
}

const sign = exp => crypto.createHmac('sha256', data.secreto).update(String(exp)).digest('hex')
function logged(req) {
  const m = /(?:^|;\s*)sesion=(\d+)\.([0-9a-f]{64})/.exec(req.headers.cookie || '')
  return !!m && Number(m[1]) > Date.now() && equal(m[2], sign(m[1]))
}
function cookie(req, value, age) {
  const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''
  return `sesion=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure}`
}
const session = req => { const exp = Date.now() + DAYS * 864e5; return cookie(req, `${exp}.${sign(exp)}`, DAYS * 86400) }

const fails = new Map() // ip -> {n, until}
function blocked(ip) { const f = fails.get(ip); return !!f && f.n >= 5 && f.until > Date.now() }
function failed(ip) {
  if (fails.size > 5000) fails.clear()
  const f = fails.get(ip)
  fails.set(ip, {n: f && f.until > Date.now() ? f.n + 1 : 1, until: Date.now() + 60e3})
}

const state = () => ({
  version: boot,
  precios: Object.fromEntries(items.filter(it => it.precio).map(it => [it.id, data.precios[it.id] ?? it.precio])),
  descuentos: Object.fromEntries(items.filter(it => it.precio).map(it => [it.id, data.descuentos[it.id] ?? it.descuento ?? 0])),
  agotados: items.filter(it => data.agotados[it.id]).map(it => it.id),
})
function json(res, code, body, headers = {}) {
  res.writeHead(code, {'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers})
  res.end(JSON.stringify(body))
}
async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) return null
  let text = ''
  for await (const d of req) if ((text += d).length > 2e4) return null
  try { return JSON.parse(text) } catch { return null }
}

async function api(req, res, url) {
  const route = `${req.method} ${url}`
  if (route === 'GET /api/estado') return json(res, 200, state())
  if (route === 'GET /api/sesion') return json(res, 200, {ok: logged(req)})
  if (route === 'POST /api/salir') return json(res, 200, {ok: true}, {'set-cookie': cookie(req, '', 0)})
  if (route === 'POST /api/entrar') {
    const ip = req.socket.remoteAddress
    if (blocked(ip)) return json(res, 429, {error: 'Demasiados intentos. Esperá un minuto.'})
    const b = await body(req)
    if (!validKey(b?.clave) || !equal(hash(b.clave, data.sal), data.clave)) { failed(ip); return json(res, 401, {error: 'La clave no es correcta.'}) }
    fails.delete(ip)
    return json(res, 200, {ok: true}, {'set-cookie': session(req)})
  }
  if (!logged(req)) return json(res, 401, {error: 'Volvé a ingresar con la clave.'})
  const b = await body(req)
  if (!b || typeof b !== 'object') return json(res, 400, {error: 'No se entendió el pedido.'})
  if (route === 'POST /api/clave') {
    if (!validKey(b.clave)) return json(res, 400, {error: 'La clave tiene que tener al menos 6 caracteres.'})
    setKey(b.clave)
    return json(res, 200, {ok: true}, {'set-cookie': session(req)})
  }
  if (route === 'POST /api/estado') { // {precios:{id:numero}, descuentos:{id:porcentaje}, agotados:{id:bool}}: only what changes.
    const prices = Object.entries(b.precios || {}), offers = Object.entries(b.descuentos || {}), out = Object.entries(b.agotados || {})
    for (const [id, v] of prices) if (!byId.get(id)?.precio || !Number.isInteger(v) || v < 1 || v > 9999999) return json(res, 400, {error: `Revisá el precio de ${byId.get(id)?.nombre || id}.`})
    for (const [id, v] of offers) if (!byId.get(id)?.precio || !Number.isInteger(v) || v < 0 || v > 90) return json(res, 400, {error: `El descuento de ${byId.get(id)?.nombre || id} tiene que ser entre 0 y 90%.`})
    for (const [id, v] of out) if (!byId.has(id) || typeof v !== 'boolean') return json(res, 400, {error: 'Producto desconocido.'})
    for (const [id, v] of prices) data.precios[id] = v
    for (const [id, v] of offers) data.descuentos[id] = v
    for (const [id, v] of out) if (v) data.agotados[id] = true; else delete data.agotados[id]
    save()
    return json(res, 200, state())
  }
  json(res, 404, {error: 'No existe.'})
}

const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4'}
function file(req, res, url) {
  const name = url === '/' || pantallas.some(p => url === '/' + p.url) ? '/tv.html' : url === '/admin' || url === '/admin/' ? '/admin.html' : url
  const full = path.join(PUBLIC, name), st = full.startsWith(PUBLIC + path.sep) && fs.statSync(full, {throwIfNoEntry: false})
  if (!st || !st.isFile()) { res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'}); return res.end('No existe.') }
  const ext = path.extname(full), etag = `"${st.size}-${Math.round(st.mtimeMs)}"`
  const headers = {'content-type': types[ext] || 'application/octet-stream', etag, 'accept-ranges': 'bytes', 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN',
    'cache-control': ['.mp4', '.woff2'].includes(ext) ? 'public, max-age=86400' : 'no-cache'}
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end() }
  let start = 0, end = st.size - 1, code = 200
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '')
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(end, Number(m[2])) } else start = Math.max(0, st.size - Number(m[2]))
    if (start > end) { res.writeHead(416, {'content-range': `bytes */${st.size}`}); return res.end() }
    code = 206
    headers['content-range'] = `bytes ${start}-${end}/${st.size}`
  }
  headers['content-length'] = end - start + 1
  res.writeHead(code, headers)
  if (req.method === 'HEAD') return res.end()
  const stream = fs.createReadStream(full, {start, end})
  stream.on('error', () => res.destroy())
  res.on('close', () => stream.destroy())
  stream.pipe(res)
}

http.createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(req.url.split('?')[0])
    if (url.startsWith('/api/')) await api(req, res, url)
    else if (req.method === 'GET' || req.method === 'HEAD') file(req, res, url)
    else json(res, 405, {error: 'Método no permitido.'})
  } catch (err) {
    console.error(err)
    if (!res.headersSent) json(res, err instanceof URIError ? 400 : 500, {error: 'Algo falló. Probá de nuevo.'})
    else res.destroy()
  }
}).on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? `El puerto ${PORT} ya está en uso: la web ya está abierta en otra ventana.` : err)
  process.exit(1)
}).listen(PORT, () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address)
  console.log('\n  Il Cavallino está funcionando. No cierres esta ventana.\n')
  for (const ip of ips.length ? ips : ['localhost']) console.log([...pantallas.map(p => [p.nombre, p.url]), ['Admin', 'admin']].map(([n, u]) => `  ${n.padEnd(28)} http://${ip}:${PORT}/${u}`).join('\n') + '\n')
})
