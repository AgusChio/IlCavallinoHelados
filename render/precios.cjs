// Uso: node precios.cjs [--preview]
// Lista de precios animada, con el estilo de los videos de sabores. Los precios se editan en `lista`.
const {createCanvas, loadImage, GlobalFonts} = require('@napi-rs/canvas')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const path = require('node:path')

process.chdir(__dirname)
const W = 1920, H = 1080, fps = 60, P = 2.6, RUN = 3.5, OUT = .42
const gold = [232,180,78], white = [255,252,245]
GlobalFonts.registerFromPath('node_modules/@fontsource/poppins/files/poppins-latin-600-normal.woff2','Pop')
GlobalFonts.registerFromPath('node_modules/@fontsource/poppins/files/poppins-latin-500-normal.woff2','PopM')
GlobalFonts.registerFromPath('node_modules/@fontsource/montserrat/files/montserrat-latin-700-normal.woff2','Mont')

// Scoops: [flavour, dx, dy, width] relative to the centre of the rim. '*' keeps the wafer.
const kilo = [['vainilla*',-88,-105,.5],['chocolate',92,-100,.5],['menta',-150,8,.46],['ddl',150,10,.46],['frutilla',0,34,.52]]
const kilo2 = [['pistacho*',88,-105,.5],['americana',-92,-100,.5],['suizo',-150,8,.46],['durazno',150,10,.46],['cielo',0,34,.52]]
const cuarto = [['oreo*',-62,-4,.6],['roja',68,12,.6]]
const helado = ['frutilla','choco','oblea','crema2','choco2','frutilla2']
const cafe = ['grano','choco2','grano2','grano2','grano','choco']
const cono = (k,...s) => ({key:'cono',k,scoops:s})
const lista = [
  {x:56, w:490, y:0, titulo:'PROMOS', items:[
    ['Kilo + 1/4 Kilo','','35.000',{partes:[{key:'kilo',x:1535,w:400,scoops:kilo},{key:'cuarto',x:1292,w:235,scoops:cuarto}],sueltos:helado,tinte:[150,96,52]}],
    ['2 kg de Helado','','40.000',{partes:[{key:'kilo',x:1580,w:325,scoops:kilo2,y:-25},{key:'kilo',x:1325,w:325,scoops:kilo}],sueltos:helado,tinte:[120,104,72]}]]},
  {x:592, w:560, y:0, titulo:'HELADOS POR PESO', items:[
    ['Kilo de helado','','28.000',{partes:[{key:'kilo',w:490,scoops:kilo}],sueltos:helado,tinte:[150,90,60]}],
    ['1/2 Kilo','','17.000',{partes:[{key:'medio',w:450,scoops:[['cayote*',0,-96,.56],['chocolate',-108,4,.56],['frutilla',108,12,.56]]}],sueltos:['choco2','frutilla2','oblea','crema','frutilla','choco'],tinte:[140,60,48]}],
    ['1/4 Kilo','','10.000',{partes:[{key:'cuarto',w:400,scoops:[['ddl*',-82,-6,.62],['granizado',84,14,.62]]}],sueltos:['choco','crema','oblea','choco2','crema2','choco'],tinte:[140,88,36]}]]},
  {x:592, w:560, y:1, titulo:'VASOS Y CUCURUCHOS', items:[
    ['Vasito plástico','1 bocha','5.000',{partes:[{key:'plastico',w:430,scoops:[['frutilla*',0,40,1]]}],sueltos:['frutilla','crema','frutilla2','frutilla2','crema2','frutilla'],tinte:[150,52,56]}],
    ['Vasito','2 bochas','7.000',{partes:[{key:'vasito',w:440,scoops:[['chocolate*',-88,-30,.74],['americana',84,28,.76]]}],sueltos:['choco','crema','choco2','choco2','crema2','choco'],tinte:[128,96,66]}],
    ['Cucurucho','1 bocha','6.000',{partes:[cono(2.05,'vainilla*')],sueltos:['crema','oblea','crema2','crema2','choco2','crema'],tinte:[138,112,52]}],
    ['Cucurucho','2 bochas','8.000',{partes:[cono(1.72,'ddl','frutilla*')],sueltos:['frutilla','oblea','choco2','frutilla2','choco','frutilla'],tinte:[150,70,50]}],
    ['Cucurucho sin TACC','1 bocha','6.500',{partes:[cono(2.05,'pistacho*')],sueltos:['crema','crema2','choco2','crema2','choco','crema'],tinte:[92,108,40],tacc:1}],
    ['Cucurucho sin TACC','2 bochas','8.500',{partes:[cono(1.72,'cielo','granizado*')],sueltos:['crema','choco','choco2','crema2','choco2','crema'],tinte:[52,96,122],tacc:1}]]},
  {x:56, w:490, y:1, titulo:'BEBIDAS Y CAFETERÍA', items:[
    ['Smoothie','','7.000',{partes:[{key:'smoothie',h:860,x:1490}],sueltos:['naranja','naranja2','naranja','naranja2','naranja','naranja2'],tinte:[165,88,22]}],
    ['Milkshake','','9.000',{partes:[{key:'milkshake',h:900}],sueltos:['frutilla','cereza','frutilla2','frutilla2','cereza','frutilla'],tinte:[158,66,76]}],
    ['Lágrima','','5.000',{partes:[{key:'lagrima',w:560,x:1480,y:-130}],sueltos:cafe,tinte:[140,100,60],vapor:1}],
    ['Espresso','','4.000',{partes:[{key:'espresso',w:500,x:1480,y:-150}],sueltos:cafe,tinte:[124,68,30],vapor:1}],
    ['Latte','','5.000',{partes:[{key:'latte',h:760}],sueltos:cafe,tinte:[138,92,50],vapor:1}],
    ['Mocca','','5.000',{partes:[{key:'mocca',h:840}],sueltos:['choco','grano','choco2','grano2','choco2','choco'],tinte:[122,64,34]}]]}]
const items = lista.flatMap((s,si)=>s.items.map((it,j)=>({name:it[0],sub:it[1],price:'$ '+it[2],...it[3],s,j,si})))
const LEN = items.length*P+RUN
for(const it of items) for(const p of it.partes) p.x ??= 1500

let clean = false // Without texts, for the web version.
const canvas = createCanvas(W,H), c = canvas.getContext('2d')
const tau = Math.PI*2, clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x)), mix = (a,b,t) => a+(b-a)*t
const ease = t => { t = clamp(t); return t*t*(3-2*t) }, out3 = t => 1-(1-clamp(t))**3
const back = t => { t = clamp(t)-1; return 1+2.4*t*t*t+1.4*t*t }
const rgb = (v,a=1) => `rgba(${v.map(Math.round).join()},${a})`
const rng = seed => () => (seed = seed*16807%2147483647)/2147483647

const img = {}, caballo = []
// Crops the transparent margin so pieces can be placed by their real size.
function trim(im,scale=1,blur=0) {
  const cv = createCanvas(im.width,im.height), g = cv.getContext('2d')
  g.drawImage(im,0,0)
  const d = g.getImageData(0,0,im.width,im.height).data
  let x0 = im.width, x1 = 0, y0 = im.height, y1 = 0
  for(let y=0;y<im.height;y+=2) for(let x=0;x<im.width;x+=2) if(d[(y*im.width+x)*4+3]>40) { x0 = Math.min(x0,x); x1 = Math.max(x1,x+2); y0 = Math.min(y0,y); y1 = Math.max(y1,y+2) }
  const pad = blur*3, o = createCanvas(Math.ceil((x1-x0)*scale)+pad*2,Math.ceil((y1-y0)*scale)+pad*2), q = o.getContext('2d')
  q.imageSmoothingQuality = 'high'
  if(blur) q.filter = `blur(${blur}px)`
  q.drawImage(cv,x0,y0,x1-x0,y1-y0,pad,pad,(x1-x0)*scale,(y1-y0)*scale)
  return Object.assign(o,{box:[x0,y0,x1,y1]})
}
async function load() {
  for(const f of fs.readdirSync('piezas').filter(f=>/^[bs]-/.test(f))) img[f.slice(0,-4)] = await loadImage('piezas/'+f)
  for(const n of ['cono','marca','by','caballo']) img[n] = await loadImage(`piezas/${n}.png`)
  { // Remove the leftover cream on the rim of the empty cone.
    const o = createCanvas(img.cono.width,img.cono.height), g = o.getContext('2d')
    g.drawImage(img.cono,0,0)
    const im = g.getImageData(0,0,o.width,90), d = im.data
    for(let i=0;i<d.length;i+=4) d[i+3] *= 1-clamp((d[i+2]-95)/40)
    g.putImageData(im,0,0); img.cono = o
  }
  for(const f of fs.readdirSync('piezas/3d').filter(f=>f!=='hoja.png')) {
    const n = f.slice(0,-4), im = await loadImage('piezas/3d/'+f)
    if(n.startsWith('i-')) { img[n] = trim(im,.3); img[n+'~'] = trim(im,.3,5) }
    else if(!n.endsWith('-frente')) img[n] = trim(im)
  }
  for(const n of ['kilo','medio','cuarto','vasito','plastico']) { // The front layer shares the crop of the whole piece.
    const [x0,y0,x1,y1] = img[n].box, o = createCanvas(x1-x0,y1-y0)
    o.getContext('2d').drawImage(await loadImage(`piezas/3d/${n}-frente.png`),-x0,-y0)
    img[n+'-frente'] = o
  }
  for(let k=0;k<100;k++) {
    const im = await loadImage(`piezas/caballo/${k}.png`), cv = createCanvas(208,116), g = cv.getContext('2d')
    g.drawImage(im,0,0,208,116)
    const d = g.getImageData(0,0,208,116).data
    let x0 = 208, x1 = -1
    for(let i=0;i<208*116;i++) if(d[i*4+3]>90) { x0 = Math.min(x0,i%208); x1 = Math.max(x1,i%208) }
    caballo.push({im,x:x1<0 ? null : (x0+x1)/2*W/208,w:(x1-x0)*W/208})
  }
}

const noise = createCanvas(W,H)
{ const g = noise.getContext('2d'), im = g.createImageData(W,H), r = rng(77); for(let i=0;i<im.data.length;i+=4) { const v = r()<.5 ? 0 : 255; im.data[i] = im.data[i+1] = im.data[i+2] = v; im.data[i+3] = r()*7 } g.putImageData(im,0,0) }
const br = rng(31), bokeh = [...Array(30)].map(()=>({x:1020+br()*880,y:120+br()*900,r:16+br()*42,a:.05+br()*.13,p:br()*tau,n:1+Math.floor(br()*3),h:br()}))
const dr = rng(9), polvo = [...Array(520)].map(()=>({t:dr()*2.1+1.1,dx:(dr()-.3)*260,vx:30+dr()*170,vy:40+dr()*260,l:.4+dr()*.9,r:1+dr()*2.8,v:dr()}))
const chispas = [...Array(26)].map(()=>({a:dr()*tau,v:260+dr()*420,r:1.5+dr()*3.5,up:dr()*260}))

function background(tint,time,strength) {
  c.fillStyle = '#0c0502'; c.fillRect(0,0,W,H)
  const g = c.createRadialGradient(1520,470,0,1520,470,860)
  g.addColorStop(0,rgb(tint,.62*strength)); g.addColorStop(.35,rgb(tint,.36*strength)); g.addColorStop(.7,rgb(tint,.1*strength)); g.addColorStop(1,rgb(tint,0))
  c.fillStyle = g; c.fillRect(0,0,W,H)
  for(const b of bokeh) {
    const a = tau*b.n*time/LEN+b.p, x = b.x+34*Math.sin(a), y = b.y+26*Math.cos(a), al = b.a*(.65+.35*Math.sin(a*2))
    c.fillStyle = rgb([205,mix(120,150,b.h),mix(58,92,b.h)],al); c.beginPath(); c.arc(x,y,b.r,0,tau); c.fill()
    c.strokeStyle = rgb([235,170,100],al*.5); c.lineWidth = 1.5; c.stroke()
  }
}

function scoop(name,x,base,w,t,exit,j) {
  // Falls stretched, squashes when it lands and leaves towards the upper right.
  const fall = clamp(t/.26), land = t-.26
  if(t<0 || exit>=1) return
  const q = land>0 ? Math.exp(-land*8)*Math.cos(land*19)*.17 : -.12
  const e = exit*exit, im = img[(name.endsWith('*') ? 'b-' : 's-')+name.replace('*','')]
  const sx = w/im.width, h = im.height*sx*.92
  c.save()
  c.translate(x+e*(900+60*j),base-(1-fall*fall)*(base+80)-e*560+Math.sin(exit*Math.PI)*14)
  c.rotate(e*.75)
  c.scale(1+q*.75,1-q)
  c.drawImage(im,-w/2,-h,w,h)
  c.restore()
}

// Position of the vessel: `y` is the ground, `rim` the centre of the opening.
const ground = 1012
function geometry(p) {
  if(p.key==='cono') return {x:p.x+25,w:176*p.k,rim:p.k>2 ? 528 : 690,k:p.k}
  const im = img[p.key], w = p.w ?? p.h*im.width/im.height, h = w*im.height/im.width
  return {x:p.x,w,h,y:ground+(p.y||0),rim:ground+(p.y||0)-h+w*.5*Math.sin(9*Math.PI/180)}
}
function part(p,t,left,prev,next) {
  let g = geometry(p)
  const exit = clamp(1-left/OUT), same = q => q && q.key===p.key && q.key==='cono'
  const drink = !p.scoops
  let dy = 0
  if(!drink) {
    if(!same(prev)) dy = (1-back(t/.42))*780
    if(!same(next)) dy += ease((exit-.25)/.75)*820
    if(same(prev) && t<.35) { const o = geometry(prev), k = ease(t/.35); g = {x:g.x,w:mix(o.w,g.w,k),rim:mix(o.rim,g.rim,k),k:mix(o.k,g.k,k)} }
  }
  if(p.key==='cono') {
    const im = img.cono, w = g.w*im.width/im.width, h = w*im.height/im.width
    c.drawImage(im,g.x-w/2,g.rim+dy,w,h)
    p.scoops.forEach((s,j)=>scoop(s,g.x+6,g.rim+22*g.k-j*138*g.k,248*g.k,t-.2-j*.16,clamp(exit*1.25-(p.scoops.length-1-j)*.12),j))
    return
  }
  const im = img[p.key]
  c.save()
  if(p.key!=='lagrima' && p.key!=='espresso' || !drink) {
    const s = clamp(t/.4)*(1-exit), r = g.w*.62
    c.save(); c.translate(g.x,g.y-4); c.scale(1,.1)
    const q = c.createRadialGradient(0,0,0,0,0,r); q.addColorStop(0,`rgba(0,0,0,${.75*s})`); q.addColorStop(.6,`rgba(0,0,0,${.4*s})`); q.addColorStop(1,'rgba(0,0,0,0)')
    c.fillStyle = q; c.fillRect(-r,-r,2*r,2*r); c.restore()
  }
  if(drink) {
    const tt = t-.12, fall = clamp(tt/.3), land = tt-.3
    if(tt>=0 && exit<1) {
      const q = land>0 ? Math.exp(-land*9)*Math.cos(land*20)*.07 : -.05, e = exit*exit
      c.translate(g.x+e*900,g.y-(1-fall*fall)*(g.y+60)-e*620); c.rotate(e*.6); c.scale(1+q*.7,1-q)
      c.drawImage(im,-g.w/2,-g.h,g.w,g.h)
    }
    c.restore(); return
  }
  c.drawImage(im,g.x-g.w/2,g.y-g.h+dy,g.w,g.h)
  c.save() // Below the rim the scoops stay inside the vessel.
  if(exit<=0) { c.beginPath(); c.rect(0,-200,W,g.rim+dy+200); c.rect(g.x-g.w*.468,g.rim+dy-1,g.w*.936,400); c.clip() }
  const k = g.w/490
  p.scoops.forEach(([s,dx,ddy,w],j)=>scoop(s,g.x+dx*k,g.rim+(ddy+44)*k+dy*(exit>0 ? 0 : 1),w*g.w*.94,t-.24-j*.055,clamp(exit*1.35-(p.scoops.length-1-j)*.05),j))
  c.restore()
  c.drawImage(img[p.key+'-frente'],g.x-g.w/2,g.y-g.h+dy,g.w,g.h)
  c.restore()
}

// Loose pieces: burst from the centre, float, and drop at the end.
const spots = [[1262,250,88,-.2],[1256,520,118,.3],[1270,742,80,.1],[1806,210,92,.25],[1850,470,128,-.3],[1796,690,82,.2]]
function loose(it,t,left,front) {
  it.sueltos.forEach((n,i)=>{
    const near = i%3===1
    if(near!==front) return
    const [x,y,s,r] = spots[i], u = t-.5-i*.02, e = clamp(1-left/OUT)
    if(u<0) return
    const k = back(u/.5), im = img[`i-${n}`+(near ? '~' : '')], z = s/Math.max(im.width,im.height)*1.25*clamp(u/.25)
    const px = mix(1510,x,k), py = mix(560,y,k)+Math.sin(t*1.9+i*1.7)*11+e*e*720, rot = r+(1-k)*1.6+Math.sin(t*1.3+i)*.09+e*e*(i%2 ? 1.4 : -1.4)
    c.save(); c.translate(px,py); c.rotate(rot); c.scale(z,z); c.globalAlpha = 1-ease((e-.6)/.4)
    c.drawImage(im,-im.width/2,-im.height/2); c.restore()
  })
  if(!front) return
  const u = t-.45
  if(u>0 && u<.8) for(const q of chispas) {
    c.fillStyle = `rgba(255,232,190,${(1-u/.8)*.9})`
    c.beginPath(); c.arc(1510+Math.cos(q.a)*q.v*out3(u/.9)*.95,600+Math.sin(q.a)*q.v*.6*out3(u/.9)-q.up*u+520*u*u,q.r*(1-u*.6),0,tau); c.fill()
  }
}
function steam(it,t,left) {
  const p = it.partes[0], g = geometry(p), a = ease((t-.7)/.6)*ease(left/.45), top = g.y-g.h+(p.key==='latte' ? 40 : 70)
  if(a<=0) return
  c.save(); c.filter = 'blur(13px)'; c.lineCap = 'round'
  for(let k=0;k<3;k++) for(let s=0;s<9;s++) {
    const v = s/9, y = q => top-q*230, x = q => g.x-(p.key==='latte' ? 0 : 35)+(k-1)*62+Math.sin(q*5+t*2.1+k*2)*26*q
    c.strokeStyle = `rgba(255,244,228,${a*.24*Math.sin(Math.PI*(v+.05))})`; c.lineWidth = 15+16*v
    c.beginPath(); c.moveTo(x(v),y(v)); c.lineTo(x(v+.12),y(v+.12)); c.stroke()
  }
  c.restore()
}
function badge(t,left) {
  const k = back((t-.65)/.4)*ease(left/.3)
  if(t<.65 || k<=0) return
  c.save(); c.translate(1300,905); c.scale(k,k)
  c.fillStyle = '#140903'; c.strokeStyle = rgb(gold); c.lineWidth = 5
  c.beginPath(); c.arc(0,0,88,0,tau); c.fill(); c.stroke()
  c.save(); c.translate(0,-20); c.fillStyle = rgb(white); c.strokeStyle = rgb(white); c.lineWidth = 3.5
  c.beginPath(); c.moveTo(0,42); c.lineTo(0,-20); c.stroke()
  for(let i=0;i<4;i++) for(const s of [-1,1]) { c.beginPath(); c.ellipse(s*9.5,16-i*14,5,10,s*.65,0,tau); c.fill() }
  c.beginPath(); c.ellipse(0,-37,5,10,0,0,tau); c.fill()
  c.strokeStyle = '#140903'; c.lineWidth = 13; c.beginPath(); c.moveTo(-34,30); c.lineTo(34,-38); c.stroke()
  c.strokeStyle = rgb(gold); c.lineWidth = 5; c.beginPath(); c.moveTo(-34,30); c.lineTo(34,-38); c.stroke()
  c.restore()
  c.fillStyle = rgb(gold); c.font = '23px Pop'; c.textAlign = 'center'; c.fillText('SIN TACC',0,56)
  c.restore()
}

const head = s => s.y ? 440 : 78, rowY = it => it.s.y ? 516+it.j*97 : 152+it.j*84
function texts(active,time,fade) {
  if(clean) return
  c.textBaseline = 'alphabetic'
  for(const s of lista) {
    c.globalAlpha = fade(s.x+s.w/2)
    c.font = '35px Mont'; c.fillStyle = rgb(white); c.textAlign = 'left'
    c.fillText(s.titulo,s.x,head(s))
    c.fillStyle = rgb(gold,.85); c.fillRect(s.x,head(s)+19,s.w,2)
  }
  items.forEach((it,i)=>{
    const k = active(i), y = rowY(it), col = white.map((v,j)=>mix(v,gold[j],k)), x = it.s.x+18*k, end = it.s.x+it.s.w
    c.globalAlpha = fade(it.s.x+it.s.w/2)
    c.font = `${35+k}px Pop`; c.fillStyle = rgb(col); c.textAlign = 'left'
    const base = it.sub ? y+1 : y+13
    c.fillText(it.name,x,base)
    let tx = x+c.measureText(it.name).width
    c.textAlign = 'right'; c.fillText(it.price,end,y+13)
    const px = end-c.measureText(it.price).width
    if(it.sub) { c.textAlign = 'left'; c.font = '25px PopM'; c.fillStyle = rgb(col,.8); c.fillText(it.sub,x,y+32) }
    c.fillStyle = rgb(gold,.42)
    for(let d=Math.ceil((tx+16)/11)*11;d<px-14;d+=11) { c.beginPath(); c.arc(d,y+10,1.5,0,tau); c.fill() }
  })
  c.globalAlpha = 1
}
function bar(n,t) { // Slides to the next row; between columns it shrinks and grows again.
  if(clean) return
  const it = items[n], prev = items[n-1], k = ease(t/.32)
  let y = rowY(it), h = 1
  if(prev?.si===it.si) y = mix(rowY(prev),y,k); else h = k
  if(n===items.length-1 || items[n+1].si!==it.si) h *= ease((P-t)/.18)
  c.fillStyle = rgb(gold); c.fillRect(it.s.x,y-(it.sub ? 31 : 19)*h,5,(it.sub ? 66 : 40)*h)
}
function brand() {
  c.drawImage(img.marca,1721,797,184,184*525/495)
  c.drawImage(img.by,1754,1000,111,69)
}

function frame(time) {
  c.resetTransform(); c.globalAlpha = 1; c.imageSmoothingQuality = 'high'
  const n = Math.floor(time/P+1e-6), rest = [70,42,20]
  if(n<items.length) {
    const it = items[n], t = time-n*P, left = P-t, prev = items[n-1], next = items[n+1], k = ease(t/.5)
    background(it.tinte.map((v,j)=>mix(prev ? prev.tinte[j] : rest[j],v,k)),time,prev ? 1 : mix(.55,1,k))
    loose(it,t,left,false)
    it.partes.forEach((p,i)=>part(p,t,left,prev?.partes[i],next?.partes[i]))
    if(it.vapor) steam(it,t,left)
    loose(it,t,left,true)
    if(it.tacc) badge(t,left)
    texts(i=>i===n ? ease(t/.28) : i===n-1 ? 1-ease(t/.28) : 0,time,()=>1)
    bar(n,t); brand()
  } else {
    const t = time-items.length*P, k = clamp(t/.7), last = items.at(-1), f = t*30, h = caballo[Math.min(99,Math.floor(f+1e-6))]
    background(last.tinte.map((v,j)=>mix(v,rest[j],ease(k))),time,mix(1,.55,ease(k)))
    const gone = t>2.4, hx = t<.25 || gone || h.x===null ? null : h.x
    texts(i=>i===items.length-1 ? 1-ease(t/.28) : 0,time,x=>{
      // Each column dims while the horse goes over it.
      const at = (a,b) => ease((t-a)/(b-a)), [a,b] = x>500 ? [.75,2] : [1.5,2.45]
      return 1-.86*at(a,a+.45)*(1-at(b,b+.6))
    })
    brand()
    const g = c.createRadialGradient(0,0,0,0,0,700), glow = ease((t-1)/.5)*(1-ease((t-2.6)/.7))
    g.addColorStop(0,`rgba(190,120,50,${.4*glow})`); g.addColorStop(1,'rgba(190,120,50,0)')
    c.save(); c.translate(hx??-200,1040); c.scale(1,.16); c.fillStyle = g; c.fillRect(-700,-700,1400,1400); c.restore()
    for(const d of polvo) {
      const s = t-d.t
      if(s<0 || s>d.l) continue
      const o = caballo[Math.min(99,Math.floor(d.t*30))]
      if(!o || o.x===null || d.t>2.4) continue
      c.fillStyle = rgb(d.v<.5 ? [240,190,95] : d.v<.8 ? [255,228,170] : [176,116,52],(1-s/d.l)*.95)
      c.beginPath(); c.arc(o.x+d.dx+d.vx*s,Math.min(1062,1040-d.vy*s+330*s*s),d.r*(1-.4*s/d.l),0,tau); c.fill()
    }
    if(hx!==null) c.drawImage(h.im,0,0,W,H)
  }
  c.drawImage(noise,0,0)
}

async function main() {
  await load()
  if(process.argv.includes('--preview')) {
    const times = process.argv.filter(a=>/^[\d.]+$/.test(a)).map(Number), list = times.length ? times : items.map((_,i)=>i*P+1.6)
    const cols = list.length>4 ? 3 : 2, w = list.length>4 ? 640 : 960, h = w*9/16, sheet = createCanvas(w*cols,h*Math.ceil(list.length/cols)), g = sheet.getContext('2d')
    g.imageSmoothingQuality = 'high'
    list.forEach((t,i)=>{ frame(t); g.drawImage(canvas,i%cols*w,Math.floor(i/cols)*h,w,h); if(list.length===1) fs.writeFileSync('precio-1.png',canvas.toBuffer('image/png')) })
    fs.writeFileSync('precios-vista.png',sheet.toBuffer('image/png'))
    return
  }
  frame(1.6)
  fs.writeFileSync('../Il-Cavallino-Precios.png',canvas.toBuffer('image/png'))
  const ff = spawn('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
    ['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','pipe:0',
     '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
     '-c:v','libx264','-crf','16','-preset','medium','-profile:v','high','-level','4.2','-maxrate','25M','-bufsize','25M','-movflags','+faststart','-y',path.resolve('../Il-Cavallino-Precios.mp4')],
    {stdio:['pipe','inherit','inherit']})
  const done = once(ff,'close'), total = Math.round(LEN*fps)
  for(let n=0;n<total;n++) {
    frame(n/fps)
    if(!ff.stdin.write(Buffer.from(canvas.data()))) await once(ff.stdin,'drain')
    if(n%300===0) console.log(`${n}/${total}`)
  }
  ff.stdin.end()
  process.exitCode = (await done)[0]
}
module.exports = {load,frame,canvas,items,P,RUN,setClean:v=>{ clean = v }}
if(require.main===module) main().catch(err=>{console.error(err); process.exitCode = 1})
