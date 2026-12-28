// Uso: node web.cjs [--preview]
// Genera los videos sin textos y las fotos de respaldo de web/public: 1080p y una versión 720p liviana para teles.
// El orden y los tiempos salen de web/public/catalogo.js. Cada pantalla se genera en su propio proceso.
const {createCanvas} = require('@napi-rs/canvas')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const {pantallas} = require('../web/public/catalogo.js')
const {load,frame,canvas,items,sabores,setClean} = require('./precios.cjs')

const W = 1920, H = 1080, fps = 30, pub = '../web/public', FF = 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'
const listas = [items,...sabores]
pantallas.forEach((p,i)=>{ if(p.columnas.flatMap(c=>c.items).length!==listas[i].length) throw new Error(`${p.id}: no coincide con el catálogo`) })
async function run(cmd,args) { const [code] = await once(spawn(cmd,args,{stdio:'inherit'}),'close'); if(code) throw new Error(`${args.at(-1)}: ${code}`) }

function encoder(p) {
  const keys = [...p.columnas.flatMap(c=>c.items.map(it=>it.desde)),p.caballo].map(t=>(t-p.inicio).toFixed(4)).join()
  const color = ['-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709'], comun = [...color,'-c:v','libx264','-preset','slow','-g','60','-force_key_frames',keys,'-movflags','+faststart']
  const ff = spawn(FF,['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','pipe:0',
    '-filter_complex','[0:v]split[a][b];[a]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[hd];[b]scale=1280:720:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p[tv]',
    '-map','[hd]',...comun,'-profile:v','high','-level','4.0','-crf','21','-bf','2','-refs','3','-maxrate','4.5M','-bufsize','4.5M','-y',`${pub}/video-${p.url}.mp4`,
    '-map','[tv]',...comun,'-profile:v','main','-level','3.1','-crf','19','-bf','0','-refs','1','-x264-params','weightp=0:slices=4','-maxrate','3.5M','-bufsize','3.5M','-y',`${pub}/video-${p.url}-tv.mp4`],{stdio:['pipe','inherit','inherit']})
  const done = once(ff,'close')
  return {
    write: async b => { if(!ff.stdin.write(b)) await once(ff.stdin,'drain') },
    end: async () => { ff.stdin.end(); const [code] = await done; if(code) throw new Error(`ffmpeg ${p.url}: ${code}`) },
  }
}

// Motion blur where things move fast: averages several instants of the same frame.
const suma = createCanvas(W,H), g = suma.getContext('2d'), TOMAS = 5
async function cuadro(n,i,p) {
  const t = n/fps, fin = p.caballo-p.inicio, u = t%p.paso
  if(t<fin ? u>.85 && u<p.paso-.47 : t-fin<.3) { await frame(t,listas[i],p.paso); return canvas }
  for(let k=0;k<TOMAS;k++) {
    await frame(Math.min(t+k/TOMAS*.55/fps,p.fin-p.inicio-1e-4),listas[i],p.paso)
    g.globalAlpha = 1/(k+1); g.drawImage(canvas,0,0)
  }
  return suma
}

async function pantalla(i) {
  const p = pantallas[i], one = encoder(p), its = p.columnas.flatMap(c=>c.items), total = Math.round((p.fin-p.inicio)*fps)
  const photo = id => fs.writeFileSync(`${pub}/fotos/${id}.jpg`,canvas.toBuffer('image/jpeg',86))
  for(const [k,it] of its.entries()) { await frame((k+.62)*p.paso,listas[i],p.paso); photo(it.id) }
  for(let n=0;n<total;n++) {
    await one.write(Buffer.from((await cuadro(n,i,p)).data()))
    if(n%300===0) console.log(p.url,`${n}/${total}`)
  }
  if(!i) { await frame(p.fin-p.inicio-.02,listas[i],p.paso); photo('fondo') }
  await one.end()
}
async function main() {
  const una = process.argv.find(a=>/^--pantalla=/.test(a)), preview = process.argv.includes('--preview')
  if(una || preview) { await load(); setClean(true) }
  if(una) return pantalla(Number(una.split('=')[1]))
  if(preview) {
    const times = pantallas.flatMap((p,i)=>[...listas[i].map((_,k)=>[i,(k+.62)*p.paso]),[i,p.caballo-p.inicio+2.1]])
    const s = createCanvas(480*8,270*Math.ceil(times.length/8)), q = s.getContext('2d')
    for(const [k,[i,t]] of times.entries()) { await frame(t,listas[i],pantallas[i].paso); q.drawImage(canvas,k%8*480,(k>>3)*270,480,270) }
    fs.writeFileSync('web-vista.png',s.toBuffer('image/png'))
    return
  }
  fs.mkdirSync(pub+'/fotos',{recursive:true})
  await Promise.all(pantallas.map((_,i)=>run(process.execPath,[__filename,`--pantalla=${i}`])))
  fs.writeFileSync('lista.txt',pantallas.map(p=>`file '${pub}/video-${p.url}-tv.mp4'\n`).join(''))
  await run(FF,['-loglevel','error','-f','concat','-safe','0','-i','lista.txt','-c','copy','-movflags','+faststart','-y',pub+'/video-todo-tv.mp4'])
  fs.unlinkSync('lista.txt')
  console.log('listo')
}
main().catch(err=>{console.error(err); process.exit(1)})
