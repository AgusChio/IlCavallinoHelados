// Uso: node envases.cjs            renderiza envases.html (three.js) en Chrome y guarda los PNG en piezas/3d
//      node envases.cjs --solo=capelina,copete   solo esas piezas
//      node envases.cjs --bebidas  guarda la animación de cada bebida en piezas/bebidas (no se sube al repo)
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), os = require('node:os')
const {spawn} = require('node:child_process')
const {createCanvas, loadImage} = require('@napi-rs/canvas')
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const solo = process.argv.find(a=>a.startsWith('--solo='))?.slice(7)
const bebidas = process.argv.includes('--bebidas'), out = path.join(__dirname,bebidas ? 'piezas/bebidas' : 'piezas/3d'), ext = bebidas ? '.webp' : '.png'
fs.mkdirSync(out,{recursive:true})

const types = {'.html':'text/html','.js':'text/javascript','.png':'image/png'}
let browser
const server = http.createServer((req,res)=>{
  const url = decodeURIComponent(req.url.split('?')[0])
  if(req.method==='POST') {
    const parts = []
    req.on('data',d=>parts.push(d)).on('end',async()=>{
      res.end()
      if(url==='/fin') { browser.kill(); server.close(); server.closeAllConnections(); await sheet() }
      else if(url==='/error') { console.error(Buffer.concat(parts).toString()); process.exit(1) }
      else fs.writeFileSync(path.join(out,path.basename(url)+ext),Buffer.concat(parts))
    })
    return
  }
  const file = path.join(__dirname,url)
  if(!file.startsWith(__dirname) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return }
  res.writeHead(200,{'content-type':types[path.extname(file)]||'application/octet-stream'})
  let body = fs.readFileSync(file)
  if(file.endsWith('.html')) body = `<script>for(const e of ['error','unhandledrejection']) addEventListener(e,v=>fetch('/error',{method:'POST',body:String(v.reason?.stack||v.message)}))</script>`+body
  res.end(body)
}).listen(0,'127.0.0.1',()=>{
  browser = spawn(chrome,['--headless=new','--hide-scrollbars','--enable-unsafe-swiftshader','--ignore-gpu-blocklist',`--user-data-dir=${path.join(os.tmpdir(),'helados-3d')}`,`http://127.0.0.1:${server.address().port}/envases.html${bebidas ? '?bebidas' : solo ? '?solo='+solo : ''}`],{stdio:'ignore'})
})

async function sheet() {
  const files = fs.readdirSync(out).filter(f=>f!=='hoja.png' && (!bebidas || /-(00|10|14|20|26|32|38|44|50|70)\./.test(f))), cols = bebidas ? 10 : 6, ancho = 1600/cols|0, alto = bebidas ? ancho*1080/760|0 : ancho
  const cv = createCanvas(1600,Math.ceil(files.length/cols)*alto), g = cv.getContext('2d')
  g.fillStyle = bebidas ? '#c3e6f3' : '#1a1009'; g.fillRect(0,0,cv.width,cv.height); g.fillStyle = '#fff'; g.font = '13px Arial'
  for(const [i,f] of files.entries()) { const x = i%cols*ancho, y = (i/cols|0)*alto; g.drawImage(await loadImage(path.join(out,f)),x,y,ancho-4,alto-4); g.fillText(f,x+5,y+alto-6) }
  fs.writeFileSync(path.join(out,'hoja.png'),cv.toBuffer('image/png'))
}
