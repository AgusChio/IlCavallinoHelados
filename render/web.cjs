// Uso: node web.cjs <video cremas> <video chocolates> [--preview]
// Une precios + los dos videos de sabores, sin textos, en web/public/fondo.mp4.
// Los tiempos tienen que coincidir con web/public/catalogo.js.
const {createCanvas} = require('@napi-rs/canvas')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const videos = process.argv.slice(2).filter(a=>!a.startsWith('--')).map(p=>path.resolve(p))
const {load,frame,canvas,items,P,RUN,setClean} = require('./precios.cjs')

const W = 1920, H = 1080, fps = 60, w = 832, h = 464, FIRST = 16, SEG = 138, COUNT = 18, dark = '#0c0502'
const FF = 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', preview = process.argv.includes('--preview')
const c = canvas.getContext('2d'), runFrames = RUN*fps, priceFrames = Math.round(items.length*P*fps)
const small = createCanvas(w,h), sg = small.getContext('2d'), im = sg.createImageData(w,h)
const right = createCanvas(W,H), rg = right.getContext('2d'), column = createCanvas(1,8), cg = column.getContext('2d')
const copy = () => { const o = createCanvas(W,H); o.getContext('2d').drawImage(canvas,0,0); return o }

// Keep what is to the right of the burnt-in texts and extend its light to the left.
// The light is a low percentile, so pieces crossing the edge do not tint it.
let light
function flavour(raw,cut) {
  im.data.set(raw); sg.putImageData(im,0,0)
  const bands = [...Array(8)].map((_,b)=>{
    const s = []
    for(let y=b*58;y<b*58+58;y+=2) for(let x=cut+2;x<cut+26;x+=2) { const i = (y*w+x)*4; s.push([raw[i],raw[i+1],raw[i+2]]) }
    s.sort((p,q)=>p[0]+p[1]+p[2]-q[0]-q[1]-q[2])
    const low = s.slice(s.length*.15,s.length*.35)
    return [0,1,2].map(j=>low.reduce((a,v)=>a+v[j],0)/low.length)
  })
  const at = b => bands[Math.max(0,Math.min(7,b))]
  const now = bands.map((_,b)=>[0,1,2].map(j=>(at(b-2)[j]+2*at(b-1)[j]+3*at(b)[j]+2*at(b+1)[j]+at(b+2)[j])/9))
  light = light ? light.map((v,b)=>v.map((q,j)=>q+(now[b][j]-q)*.06)) : now
  light.forEach((v,b)=>{ cg.fillStyle = `rgb(${v.map(Math.round).join()})`; cg.fillRect(0,b,1,1) })
  c.resetTransform(); c.globalAlpha = 1; c.imageSmoothingQuality = 'high'
  c.drawImage(column,0,0,1,8,0,0,1320,H)
  let g = c.createLinearGradient(620,0,1300,0)
  g.addColorStop(0,dark); g.addColorStop(1,'rgba(12,5,2,0)')
  c.fillStyle = g; c.fillRect(0,0,1320,H)
  rg.globalCompositeOperation = 'source-over'; rg.clearRect(0,0,W,H); rg.imageSmoothingQuality = 'high'
  rg.drawImage(small,-16,0,W+16,H)
  g = rg.createLinearGradient(cut*H/h-16,0,cut*H/h+56,0)
  g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'#000')
  rg.globalCompositeOperation = 'destination-in'; rg.fillStyle = g; rg.fillRect(0,0,W,H)
  c.drawImage(right,0,0)
}
async function* read(file) {
  const ff = spawn(FF,['-loglevel','error','-i',file,'-vf',`trim=start_frame=${FIRST}:end_frame=${FIRST+SEG*COUNT}`,'-vsync','0','-f','rawvideo','-pix_fmt','rgba','-'],{stdio:['ignore','pipe','inherit']})
  const size = w*h*4, end = once(ff,'close')
  let buf = Buffer.alloc(size), n = 0
  for await(let d of ff.stdout) while(d.length) {
    const k = Math.min(size-n,d.length)
    d.copy(buf,n,0,k); n += k; d = d.subarray(k)
    if(n===size) { yield buf; n = 0 }
  }
  const [code,signal] = await end
  if(code) throw new Error(`ffmpeg: ${code} ${signal||''}`)
}

async function main() {
  await load()
  setClean(true)
  const keys = [], shots = []
  let n = 0, ff, done
  const secs = k => (k/fps).toFixed(4)
  for(let i=0;i<items.length;i++) keys.push(i*P*fps)
  keys.push(priceFrames)
  for(let v=0,o=priceFrames+runFrames;v<2;v++,o+=SEG*COUNT+runFrames) for(let i=0;i<=COUNT;i++) keys.push(o+i*SEG)
  if(!preview) {
    ff = spawn(FF,['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','pipe:0',
      '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
      '-c:v','libx264','-crf','20','-preset','medium','-profile:v','high','-level','4.2','-maxrate','12M','-bufsize','12M',
      '-force_key_frames',keys.map(secs).join(),'-movflags','+faststart','-y','../web/public/fondo.mp4'],{stdio:['pipe','inherit','inherit']})
    done = once(ff,'close')
  }
  const emit = async () => {
    if(preview) { if(n%150===100) { const s = createCanvas(480,270); s.getContext('2d').drawImage(canvas,0,0,480,270); shots.push(s) } }
    else if(!ff.stdin.write(Buffer.from(canvas.data()))) await once(ff.stdin,'drain')
    if(++n%600===0) console.log(n)
  }
  frame(items.length*P+RUN-.02)
  const rest = copy()
  const run = async last => {
    for(let k=0;k<runFrames;k++) {
      frame(items.length*P+k/fps)
      if(last && k<24) { c.resetTransform(); c.globalAlpha = 1-k/24; c.drawImage(last,0,0); c.globalAlpha = 1 }
      await emit()
    }
  }
  for(let k=0;k<priceFrames;k++) { if(!preview || n%150===100) frame(k/fps); await emit() }
  await run()
  for(const file of videos) {
    let k = 0
    light = null
    for await(const raw of read(file)) {
      flavour(raw,file===videos[0] ? 505 : 537)
      if(k<14) { c.globalAlpha = 1-k/14; c.drawImage(rest,0,0); c.globalAlpha = 1 }
      k++
      await emit()
    }
    if(k!==SEG*COUNT) throw new Error(`cuadros: ${k}`)
    await run(copy())
  }
  console.log('total',n,secs(n))
  if(preview) {
    const s = createCanvas(480*8,270*Math.ceil(shots.length/8)), g = s.getContext('2d')
    shots.forEach((q,i)=>g.drawImage(q,i%8*480,(i>>3)*270))
    fs.writeFileSync('web-vista.png',s.toBuffer('image/png'))
  } else { ff.stdin.end(); process.exitCode = (await done)[0] }
}
main().catch(err=>{console.error(err); process.exit(1)})
