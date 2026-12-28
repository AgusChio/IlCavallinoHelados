// Uso: node web.cjs [--preview]
// Genera los videos sin textos y las fotos de respaldo de web/public.
// El orden y los tiempos salen de web/public/catalogo.js.
const {createCanvas} = require('@napi-rs/canvas')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const {pantallas} = require('../web/public/catalogo.js')
const {load,frame,canvas,items,sabores,setClean} = require('./precios.cjs')

const W = 1920, H = 1080, fps = 30, pub = '../web/public', preview = process.argv.includes('--preview')
const listas = [items,...sabores]
pantallas.forEach((p,i)=>{ if(p.columnas.flatMap(c=>c.items).length!==listas[i].length) throw new Error(`${p.id}: no coincide con el catálogo`) })

function encoder(name,t0,t1) {
  const keys = pantallas.flatMap(p=>[...p.columnas.flatMap(c=>c.items.map(it=>it.desde)),p.caballo]).filter(t=>t>=t0-.001 && t<t1-.001).map(t=>Math.max(0,t-t0).toFixed(4)).join()
  const ff = spawn('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','pipe:0',
    '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:v','libx264','-profile:v','high','-level','4.0','-crf','22','-preset','medium','-bf','2','-refs','3','-maxrate','4M','-bufsize','4M','-g','60','-force_key_frames',keys,
    '-movflags','+faststart','-y',`${pub}/video-${name}.mp4`],{stdio:['pipe','inherit','inherit']})
  const done = once(ff,'close')
  return {
    write: async b => { if(!ff.stdin.write(b)) await once(ff.stdin,'drain') },
    end: async () => { ff.stdin.end(); const [code] = await done; if(code) throw new Error(`ffmpeg ${name}: ${code}`) },
  }
}

async function main() {
  await load()
  setClean(true)
  if(preview) {
    const times = pantallas.flatMap((p,i)=>[...listas[i].map((_,k)=>[i,(k+.62)*p.paso]),[i,p.caballo-p.inicio+2.1]])
    const s = createCanvas(480*8,270*Math.ceil(times.length/8)), g = s.getContext('2d')
    for(const [k,[i,t]] of times.entries()) { await frame(t,listas[i],pantallas[i].paso); g.drawImage(canvas,k%8*480,(k>>3)*270,480,270) }
    fs.writeFileSync('web-vista.png',s.toBuffer('image/png'))
    return
  }
  fs.mkdirSync(pub+'/fotos',{recursive:true})
  const photo = id => fs.writeFileSync(`${pub}/fotos/${id}.jpg`,canvas.toBuffer('image/jpeg',86))
  const all = encoder('todo',0,pantallas.at(-1).fin)
  for(const [i,p] of pantallas.entries()) {
    const one = encoder(p.url,p.inicio,p.fin), its = p.columnas.flatMap(c=>c.items), total = Math.round((p.fin-p.inicio)*fps)
    for(const [k,it] of its.entries()) { await frame((k+.62)*p.paso,listas[i],p.paso); photo(it.id) }
    for(let n=0;n<total;n++) {
      await frame(n/fps,listas[i],p.paso)
      const b = Buffer.from(canvas.data())
      await Promise.all([one.write(b),all.write(b)])
      if(n%300===0) console.log(p.url,`${n}/${total}`)
    }
    if(!i) photo('fondo')
    await one.end()
  }
  await all.end()
  console.log('listo')
}
main().catch(err=>{console.error(err); process.exit(1)})
