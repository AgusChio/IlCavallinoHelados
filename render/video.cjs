// Uso: node video.cjs [--4k] [--preview]
const {createCanvas, loadImage, GlobalFonts} = require('@napi-rs/canvas')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const {renderCycle, box} = require('./caballo.cjs')

process.chdir(__dirname)
const uhd = process.argv.includes('--4k')
const W = uhd ? 3840 : 1920, H = W*9/16, F = W/1024, fps = uhd ? 30 : 60
const HOLD = 10, RUN = 2.6, STRIDE = 30, spriteScale = 8
const canvas = createCanvas(W,H), c = canvas.getContext('2d')
const tau = Math.PI*2, clamp = x => Math.max(0,Math.min(1,x))
const ink = '#1b1a17', gold = '#bd9a62'
for(const w of [500,700,800])
  GlobalFonts.registerFromPath(`node_modules/@fontsource/figtree/files/figtree-latin-${w}-normal.woff2`,`Fig${w}`)

const cartas = [
  {file:'chocolates.jpg', cols:[
    ['CHOCOLATES Y DULCE DE LECHE',[453,178,34,34],['Chocolate','Chocolate italiano','Chocolate suizo','Chocolate blanco','Gianduia','Dulce de leche','Dulce de leche granizado','Dulce de leche con nuez','Banana con dulce de leche']],
    ['ESPECIALIDADES',[750,177,32,35],['Pistacho','Almendrado','Crema rusa','Cayote con nuez','Oreo','Flan con dulce de leche','Tiramisú','Tramontana','Menta granizada']]]},
  {file:'frutales.jpg', cols:[
    ['FRUTALES',[218,178,34,34],['Frutos del bosque','Mango','Frutilla','Limón','Cereza','Pomelo','Naranja','Ananá','Sandía']],
    ['CREMAS',[677,178,36,33],['Americana','Cielo','Vainilla','Frutilla a la crema','Higo a la crema','Mousse de durazno','Mousse de limón','Coco','Granizado']]]}]

function enlarge(img,[x,y,w,h],k) {
  const cv = createCanvas(Math.round(w*k),Math.round(h*k)), g = cv.getContext('2d')
  g.imageSmoothingQuality = 'high'
  g.drawImage(img,x,y,w,h,0,0,cv.width,cv.height)
  return cv
}
// Upscale an icon, sharpen it and turn its paper into white for multiply blending.
function icon(img,rect) {
  const k = 8, cv = enlarge(img,rect,k), g = cv.getContext('2d'), {width:w,height:h} = cv
  const soft = createCanvas(w,h), b = soft.getContext('2d')
  b.filter = `blur(${k*.75}px)`
  b.drawImage(cv,0,0)
  const im = g.getImageData(0,0,w,h), d = im.data, s = b.getImageData(0,0,w,h).data
  const paper = [252,247,235]
  for(let i=0;i<d.length;i+=4) {
    const px = i/4%w, py = Math.floor(i/4/w), edge = clamp(Math.min(px,py,w-1-px,h-1-py)/(k*1.2))
    for(let j=0;j<3;j++) {
      const sharp = s[i+3]===255 ? d[i+j]+1.1*(d[i+j]-s[i+j]) : d[i+j]
      const v = clamp(sharp/paper[j]/.975)
      d[i+j] = 255*(1-(1-v)*edge)
    }
  }
  g.putImageData(im,0,0)
  return cv
}
function silhouette(img,rect) {
  const cv = enlarge(img,rect,16), g = cv.getContext('2d'), im = g.getImageData(0,0,cv.width,cv.height), d = im.data
  for(let i=0;i<d.length;i+=4) {
    const v = clamp((158-(d[i]+d[i+1]+d[i+2])/3)/36+.5)
    d[i] = 24; d[i+1] = 23; d[i+2] = 20; d[i+3] = 255*v
  }
  g.putImageData(im,0,0)
  return cv
}

async function carta({file,cols}) {
  const img = await loadImage(file), cv = createCanvas(W,H), g = cv.getContext('2d')
  g.fillStyle = '#fcf8ed'
  g.fillRect(0,0,W,H)
  let seed = 11
  const rnd = () => (seed = seed*16807%2147483647)/2147483647
  for(let i=0;i<2600;i++) {
    g.fillStyle = rnd()<.5 ? 'rgba(160,130,80,.018)' : 'rgba(255,255,255,.16)'
    g.fillRect((rnd()*1.1-.1)*W,rnd()*H,(40+rnd()*160)*F,(.3+rnd()*.6)*F)
  }
  g.scale(F,F)
  g.imageSmoothingQuality = 'high'
  const line = (x0,y0,x1,y1,w,color) => {
    g.strokeStyle = color; g.lineWidth = w
    g.beginPath(); g.moveTo(x0,y0); g.lineTo(x1,y1); g.stroke()
  }
  const [l,t,r,b,q] = [19,19,1005,556.5,24]
  g.strokeStyle = gold; g.lineWidth = 1.7
  g.beginPath()
  g.arc(l,t,q,Math.PI/2,0,true); g.lineTo(r-q,t)
  g.arc(r,t,q,Math.PI,Math.PI/2,true); g.lineTo(r,b-q)
  g.arc(r,b,q,-Math.PI/2,Math.PI,true); g.lineTo(l+q,b)
  g.arc(l,b,q,0,-Math.PI/2,true); g.closePath(); g.stroke()
  g.lineWidth = 1
  g.strokeRect(26.7,26.6,970.6,522.4)

  const logo = [78,42,122,97]
  g.drawImage(silhouette(img,logo),...logo)
  const text = (s,x,y,size,w,color=ink) => { g.font = `${size}px Fig${w}`; g.fillStyle = color; g.fillText(s,x,y); return g.measureText(s).width }
  g.letterSpacing = '1.45px'
  g.font = '12px Fig500'
  const cap = 'HELADERÍA ARTESANAL', size = 12*168/g.measureText(cap).width
  text(cap,54,153,size,500,'#8a6540')
  g.letterSpacing = '0px'
  g.font = '50px Fig800'
  const title = 'NUESTROS SABORES', ts = 50*564/g.measureText(title).width
  text(title,406,121.5,ts,800)
  line(512,183,512,529,1.2,'#cbb48c')
  cols.forEach(([head,rect,items],i)=>{
    const x = i ? 540 : 53, end = i ? 971 : 484
    const w = text(head,x,204.5,24,700)
    g.globalCompositeOperation = 'multiply'
    g.drawImage(icon(img,rect),x+w+4,rect[1],rect[2],rect[3])
    g.globalCompositeOperation = 'source-over'
    line(x,216.8,end,216.8,1.6,gold)
    items.forEach((s,j)=>{
      const y = 241+34.7*j, box = [x-4,y-16.2,36,32.4]
      g.globalCompositeOperation = 'multiply'
      g.drawImage(icon(img,box),...box)
      g.globalCompositeOperation = 'source-over'
      text(s,x+39,y+7.4,21.5,500)
      if(j<items.length-1) line(x+39,y+17.2,end,y+17.2,.8,'#dccbaa')
    })
  })
  return cv
}

let seed = 5
const rnd = () => (seed = seed*16807%2147483647)/2147483647
const dust = [...Array(620)].map(()=>({t:rnd()*(RUN-.35),dx:(rnd()-.45)*330,vx:60+rnd()*190,vy:30+rnd()*230,life:.35+rnd()*.6,r:.5+rnd()*1.5,puff:rnd()<.2,v:rnd()}))
const horseW = (box.x1-box.x0)*2.36, unit = 2.36, ground = 546
const seamAt = t => 1024+470-(1024+470+480)*t/RUN

function frame(pages,sprites,time) {
  const page = Math.floor(time/HOLD)%2, t = time%HOLD-(HOLD-RUN)
  c.resetTransform()
  c.globalAlpha = 1
  if(t<0) { c.drawImage(pages[page],0,0); return }
  // The old page is dragged off with the horse, uncovering the next one.
  const seam = seamAt(t), edge = Math.min(1024,Math.max(-80,seam))
  c.drawImage(pages[1-page],0,0)
  if(edge>0) c.drawImage(pages[page],Math.round((edge-1024)*F),0)
  c.scale(F,F)
  if(edge<1024) {
    const g = c.createLinearGradient(edge,0,edge+70,0)
    g.addColorStop(0,'rgba(70,48,20,.34)'); g.addColorStop(.3,'rgba(70,48,20,.12)'); g.addColorStop(1,'rgba(70,48,20,0)')
    c.fillStyle = g; c.fillRect(edge,0,70,576)
    c.fillStyle = gold; c.fillRect(edge-1.2,0,2.4,576)
  }
  c.save()
  c.translate(seam,ground); c.scale(1,.055)
  const sh = c.createRadialGradient(0,0,0,0,0,330)
  sh.addColorStop(0,'rgba(60,42,20,.5)'); sh.addColorStop(.5,'rgba(60,42,20,.24)'); sh.addColorStop(1,'rgba(60,42,20,0)')
  c.fillStyle = sh; c.fillRect(-330,-330,660,660)
  c.restore()
  const end = clamp((RUN-t)/.3)
  const particles = front => dust.forEach((d,i)=>{
    const a = (t-d.t)/d.life
    if(a<0 || a>1 || (i%3===0)!==front) return
    const s = a*d.life, x = seamAt(d.t)+d.dx+d.vx*s, y = Math.min(ground+4,ground-d.vy*s+190*s*s)
    if(d.puff) {
      const r = 14+50*a, g = c.createRadialGradient(x,y,0,x,y,r)
      g.addColorStop(0,`rgba(205,172,118,${.24*(1-a)*end})`); g.addColorStop(1,'rgba(205,172,118,0)')
      c.fillStyle = g; c.fillRect(x-r,y-r,2*r,2*r)
    } else {
      c.globalAlpha = (1-a)*end
      c.fillStyle = d.v<.5 ? '#b98d42' : d.v<.8 ? '#d9b36a' : '#5b3a22'
      c.beginPath(); c.arc(x,y,d.r*(1.2-a*.6),0,tau); c.fill()
      c.globalAlpha = 1
    }
  })
  particles(false)
  const k = Math.floor(t*60+1e-6)%STRIDE
  c.save()
  c.translate(seam,ground); c.scale(-1,1)
  c.drawImage(sprites[k],box.x0*unit,-box.y1*unit,horseW,(box.y1-box.y0)*unit)
  c.restore()
  particles(true)
}

async function main() {
  await renderCycle('galope',STRIDE,spriteScale)
  // Pre-scale so every frame draws the horse 1:1, with clean antialiasing.
  const sprites = await Promise.all([...Array(STRIDE)].map(async (_,i)=>{
    const img = await loadImage(`galope/${i}.png`)
    const cv = createCanvas(Math.round(horseW*F),Math.round((box.y1-box.y0)*unit*F)), g = cv.getContext('2d')
    g.imageSmoothingQuality = 'high'
    g.drawImage(img,0,0,cv.width,cv.height)
    return cv
  }))
  const pages = await Promise.all(cartas.map(carta))
  const save = name => fs.writeFileSync(name,canvas.toBuffer('image/png'))
  if(process.argv.includes('--preview')) {
    for(const [i,t] of [0,10,8.75].entries()) { frame(pages,sprites,t); save(`p${i}.png`) }
    return
  }
  const out = path.resolve(uhd ? '../Il-Cavallino-Final-4K.mp4' : '../Il-Cavallino-Final.mp4')
  const ff = spawn('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
    ['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','pipe:0',
     '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
     '-c:v','libx264','-crf','14','-preset','medium','-profile:v','high','-level',uhd ? '5.1' : '4.2',
     '-maxrate',uhd ? '60M' : '25M','-bufsize',uhd ? '60M' : '25M','-movflags','+faststart','-y',out],
    {stdio:['pipe','inherit','inherit']})
  const done = once(ff,'close')
  for(let n=0;n<2*HOLD*fps;n++) {
    frame(pages,sprites,n/fps)
    if(!ff.stdin.write(Buffer.from(canvas.data()))) await once(ff.stdin,'drain')
  }
  ff.stdin.end()
  process.exitCode = (await done)[0]
}
main().catch(err=>{console.error(err); process.exitCode = 1})
