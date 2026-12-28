// Uso: node server.js   muestra la web en esta PC (PORT es opcional).
// Los datos están en Convex (ver convex/). API=<url> usa otro servidor, por ejemplo el de desarrollo.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const {pantallas} = require('./public/catalogo.js')

const PORT = Number(process.env.PORT) || 8080
const PUBLIC = path.join(__dirname, 'public')
const types = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff': 'font/woff', '.woff2': 'font/woff2', '.mp4': 'video/mp4'}
function file(req, res, url) {
  const name = url === '/' || pantallas.some(p => url === '/' + p.url) ? '/tv.html' : url === '/admin' || url === '/admin/' ? '/admin.html' : url === '/video' ? '/video.html' : url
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

http.createServer((req, res) => {
  try {
    const url = decodeURIComponent(req.url.split('?')[0])
    if (url === '/config.js' && process.env.API) { res.writeHead(200, {'content-type': types['.js'], 'cache-control': 'no-store'}); res.end(`window.API = ${JSON.stringify(process.env.API)}\n`) }
    else if (req.method === 'GET' || req.method === 'HEAD') file(req, res, url)
    else { res.writeHead(405); res.end() }
  } catch (err) {
    console.error(err)
    if (res.headersSent) return res.destroy()
    res.writeHead(err instanceof URIError ? 400 : 500); res.end()
  }
}).on('error', err => {
  console.error(err.code === 'EADDRINUSE' ? `El puerto ${PORT} ya está en uso: la web ya está abierta en otra ventana.` : err)
  process.exit(1)
}).listen(PORT, () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address)
  console.log('\n  Il Cavallino está funcionando. No cierres esta ventana.\n')
  for (const ip of ips.length ? ips : ['localhost']) console.log([...pantallas.map(p => [p.nombre, p.url]), ['Admin', 'admin']].map(([n, u]) => `  ${n.padEnd(28)} http://${ip}:${PORT}/${u}`).join('\n') + '\n')
})
