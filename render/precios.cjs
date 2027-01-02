// Uso: node precios.cjs [--preview]
// Helados, ingredientes, logo y caballo salen de pantallas-animadas (PR #1). Si la carpeta no está:
//   git fetch origin pantallas-animadas && git archive FETCH_HEAD pantallas-animadas | tar -x -C render
// Lista de precios animada, con el estilo de los videos de sabores. Los precios se editan en `lista`.
const {createCanvas, loadImage, GlobalFonts, Path2D} = require('@napi-rs/canvas')
const {spawn} = require('node:child_process')
const {once} = require('node:events')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

process.chdir(__dirname)
const W = 1920, H = 1080, fps = 60, P = 2.6, RUN = 3.5
const gold = [178,74,12], white = [42,18,7] // Accent and text.
const crema = '#fff4de', reposo = '#ffdf9e', oscuro = '#2f1408'
const bebidas = require('./bebidas.json')
if(!fs.existsSync('piezas/bebidas/mocca-77.webp')) throw new Error('Faltan las bebidas: node envases.cjs --bebidas')
const PA = ['pantallas-animadas','../pantallas-animadas'].find(d=>fs.existsSync(d+'/turn'))
if(!PA) throw new Error('Falta la carpeta pantallas-animadas (ver el comentario del principio)')
const {DATA,OFI,exact,gallop} = vm.runInNewContext(['data','logo','rig','horse'].map(n=>fs.readFileSync(`${PA}/${n}.js`,'utf8')).join('\n')+';({DATA,OFI,exact,gallop})',{Path2D,Math})
const turno = {} // Scoop number of each flavour used in the price list.
for(const [k,n] of Object.entries({chocolate:0,suizo:2,oreo:6,granizado:7,menta:8,ddl:9,pistacho:16,cayote:17,americana:18,vainilla:19,cielo:21,frutilla:24,durazno:25,roja:27})) turno[k] = n
const {pantallas} = require('../web/public/catalogo.js')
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
    ['Kilo + 1/4 Kilo','','35.000',{partes:[{key:'kilo',x:1590,w:400,scoops:kilo},{key:'cuarto',x:1318,w:245,scoops:cuarto}],sueltos:helado}],
    ['2 kg de Helado','','40.000',{partes:[{key:'kilo',x:1625,w:335,scoops:kilo2,y:-25},{key:'kilo',x:1355,w:335,scoops:kilo}],sueltos:helado}],
    ['2 potes de 1/4 kg','20% OFF','16.000',{partes:[{key:'cuarto',x:1625,w:310,scoops:[['frutilla*',-82,-6,.62],['chocolate',84,14,.62]],y:-25},{key:'cuarto',x:1330,w:325,scoops:[['ddl*',-82,-6,.62],['americana',84,14,.62]]}],sueltos:['choco','crema','frutilla','frutilla2','choco2','crema2']}]]},
  {x:592, w:560, y:0, titulo:'HELADOS POR PESO', items:[
    ['Kilo de helado','','28.000',{partes:[{key:'kilo',w:490,scoops:kilo}],sueltos:helado}],
    ['1/2 Kilo','','17.000',{partes:[{key:'medio',w:450,scoops:[['cayote*',0,-96,.56],['chocolate',-108,4,.56],['frutilla',108,12,.56]]}],sueltos:['choco2','frutilla2','oblea','crema','frutilla','choco']}],
    ['1/4 Kilo','','10.000',{partes:[{key:'cuarto',w:400,scoops:[['ddl*',-82,-6,.62],['granizado',84,14,.62]]}],sueltos:['choco','crema','oblea','choco2','crema2','choco']}]]},
  {x:592, w:560, y:1, titulo:'VASOS Y CUCURUCHOS', items:[
    ['Vasito plástico','1 bocha','5.000',{partes:[{key:'plastico',w:430,scoops:[['frutilla*',0,40,1]]}],sueltos:['frutilla','crema','frutilla2','frutilla2','crema2','frutilla']}],
    ['Vasito','2 bochas','7.000',{partes:[{key:'vasito',w:440,scoops:[['chocolate*',-88,-30,.74],['americana',84,28,.76]]}],sueltos:['choco','crema','choco2','choco2','crema2','choco']}],
    ['Capelina','3 bochas, crema y cereza','9.000',{partes:[{key:'capelina',w:580,abanico:[128,-60,.36,.32],scoops:[['vainilla',-14,-64,.46],['chocolate',-92,14,.46],['frutilla',88,18,.45]],salsa:[1,2],copete:[-20,-166,.35],
      confites:[[-168,26,1],[-4,-2,3],[16,30,0],[-26,36,2],[166,26,0],[62,42,1],[-112,42,0],[122,42,2],[-70,46,3]]}],sueltos:['frutilla','crema','cereza','frutilla2','choco2','cereza']}],
    ['Cucurucho','1 bocha','6.000',{partes:[cono(2.4,'vainilla*')],sueltos:['crema','oblea','crema2','crema2','choco2','crema']}],
    ['Cucurucho','2 bochas','8.000',{partes:[cono(1.7,'ddl','frutilla*')],sueltos:['frutilla','oblea','choco2','frutilla2','choco','frutilla']}],
    ['Cucurucho sin TACC','1 bocha','6.500',{partes:[cono(2.4,'pistacho*')],sueltos:['crema','crema2','choco2','crema2','choco','crema'],tacc:1}],
    ['Cucurucho sin TACC','2 bochas','8.500',{partes:[cono(1.7,'cielo','granizado*')],sueltos:['crema','choco','choco2','crema2','choco2','crema'],tacc:1}]]},
  {x:56, w:490, y:1, titulo:'BEBIDAS Y CAFETERÍA', items:[
    ['Smoothie','','7.000',{partes:[{key:'smoothie'}],sueltos:['naranja','naranja2','naranja','naranja2','naranja','naranja2']}],
    ['Milkshake','','9.000',{partes:[{key:'milkshake'}],sueltos:['frutilla','cereza','frutilla2','frutilla2','cereza','frutilla']}],
    ['Lágrima','','5.000',{partes:[{key:'lagrima'}],sueltos:cafe,vapor:1}],
    ['Espresso','','4.000',{partes:[{key:'espresso'}],sueltos:cafe,vapor:1}],
    ['Latte','','5.000',{partes:[{key:'latte'}],sueltos:cafe,vapor:1}],
    ['Mocca','','5.000',{partes:[{key:'mocca'}],sueltos:['choco','grano','choco2','grano2','choco2','choco']}]]}]
const pastel = {'promo-kilo-cuarto':'#ffd0da','promo-2kg':'#c9ecdf','promo-2-cuartos':'#ffdcb0',kilo:'#fde3a8',medio:'#cfdcf8',cuarto:'#f9cadb','vasito-plastico':'#c4e8ee',vasito:'#ffd6bd',capelina:'#c6e3f7','cucurucho-1':'#dccff5','cucurucho-2':'#c9ecd8','sin-tacc-1':'#fbd0e0','sin-tacc-2':'#ffe3ad',
  smoothie:'#c3e6f3',milkshake:'#cdeccf',lagrima:'#fbd0d8',espresso:'#fde0b0',latte:'#cfdcf8',mocca:'#c9ecdf'}
const items = lista.flatMap((s,si)=>s.items.map((it,j)=>({color:pastel[pantallas[0].columnas.flatMap(c=>c.items)[lista.slice(0,si).reduce((n,q)=>n+q.items.length,0)+j].id],name:it[0],sub:it[1],price:'$ '+it[2],...it[3],s,j,si})))
const colores = [
  ['#ffc6d3','#bfe6dc','#cfd8f7','#ffdcb0','#a9dfe8','#d8e8b8','#c9ecdf','#c7dcf8','#f8c8dc','#ffe6a8','#cdeccf','#bfe4f2','#d3efbc','#d9cdf5','#bfe6f0','#fff0b3','#ffc8c2','#d3cdf7'],
  ['#ffd3c2','#f7c9d9','#cfe8d5','#f9bccb','#fbe0a6','#cfdcf6','#c6e3f7','#ffd0b8','#ffd3e2','#cdeae6','#fde3b0','#d9d2f4','#c5e8dc','#dccff5','#bfe3ee','#f8c9cf','#fbd5e5','#c9def7']]
const color = Object.fromEntries(DATA.flatMap(g=>g.flavors).map(q=>[q.i,q.c]))
const liquido = {smoothie:'#ff9a2e',milkshake:'#f6a3b0',lagrima:'#c48a4e',espresso:'#6b3516',latte:'#d9a566',mocca:'#6b3516'} // Splash of each drink.
// New flavours have no photos: they are another scoop, dyed. `acc` are the pieces around it.
const nuevos = {
  'Cavallino':{i:36,base:18,tinte:'#fff0d2',c:'#fbe9c6',acc:['wafer','cream'],color:'#c9e4f5'},
  'Sambayón':{i:37,base:18,tinte:'#ffdc86',c:'#f7d27a',acc:['cream'],color:'#d9cdf5'},
  'Dulce de leche con crocante':{i:38,base:15,tinte:'#dd9a55',c:'#c98645',acc:['nuevo-crocante','dulce'],color:'#ffd3c2'},
  'Malbec':{i:39,base:18,tinte:'#96264e',c:'#7d1c40',acc:['nuevo-uva'],color:'#cfe8d5'},
  'Torrontés':{i:40,base:18,tinte:'#f8f4d0',c:'#f3eec4',acc:['nuevo-uvablanca'],color:'#e3d3f3'},
}
const tenidos = Object.fromEntries(Object.values(nuevos).map(q=>[q.i,q]))
const conocidos = Object.fromEntries([[2,3],[0,1]].flatMap((g,p)=>g.flatMap(k=>DATA[k].flavors).map((q,i)=>[q.name,{...q,color:colores[p][i]}])))
const sabores = [1,2].map(p=>pantallas[p].columnas.flatMap(c=>c.items).map(it=>{
  const q = conocidos[it.nombre] || nuevos[it.nombre]
  if(!q) throw new Error(`${it.nombre}: falta su helado`)
  return {...q,name:it.nombre}
}))
// Edge of the coloured side and centre of the product on each screen.
const escena = l => l===items ? {borde:1240,x:CENTRO,y:430,izq:.72,der:.76} : l===sabores[0] ? {borde:1205,x:1560,y:430,izq:.93} : {borde:1276,x:1590,y:430,izq:.8}
const CENTRO = 1580, MEDIO = 480 // Middle of the coloured side, and height at which products are centred, above the logo.
const LEN = items.length*P+RUN

let clean = false // Without texts, for the web version.
const canvas = createCanvas(W,H), c = canvas.getContext('2d')
const tau = Math.PI*2, clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x)), mix = (a,b,t) => a+(b-a)*t
const ease = t => { t = clamp(t); return t*t*(3-2*t) }, out3 = t => 1-(1-clamp(t))**3
const back = t => { t = clamp(t)-1; return 1+2.4*t*t*t+1.4*t*t }
const rgb = (v,a=1) => `rgba(${v.map(Math.round).join()},${a})`

const img = {}, turnos = new Map(), marca = {horse:new Path2D(OFI.horse),name:new Path2D(OFI.name),by:new Path2D(OFI.by)}
const lienzo = (w,h,f) => { const o = createCanvas(w,h); f(o.getContext('2d')); return o }
async function toma(i,k) { // Scoop i, turned to frame k of 49.
  const id = [i,k].map(v=>String(v).padStart(2,'0')).join('_')
  if(turnos.has(id)) return turnos.get(id)
  if(turnos.size>60) turnos.delete(turnos.keys().next().value)
  const q = tenidos[i], foto = await loadImage(`${PA}/turn/${q ? [q.base,k].map(v=>String(v).padStart(2,'0')).join('_') : id}.webp`)
  const im = !q ? foto : lienzo(720,720,g=>{ g.drawImage(foto,0,0); g.globalCompositeOperation = 'multiply'; g.fillStyle = q.tinte; g.fillRect(0,0,720,720); g.globalCompositeOperation = 'destination-in'; g.drawImage(foto,0,0) })
  turnos.set(id,im)
  return im
}
const mezclas = [...Array(16)].map(()=>createCanvas(720,720))
let turnoMezcla = 0
async function giro(i,k) { // Blends neighbouring frames: rounding made the slow end of the turn jump.
  const a = Math.floor(k), f = k-a, im = await toma(i,a)
  if(f<.02) return im
  const sig = await toma(i,Math.min(48,a+1)), o = mezclas[turnoMezcla++%mezclas.length], g = o.getContext('2d')
  g.globalAlpha = 1; g.clearRect(0,0,720,720); g.drawImage(im,0,0)
  g.globalAlpha = f; g.drawImage(sig,0,0)
  return o
}
const vuelta = (t,len) => 48*(1-(1-clamp((t-.1)/len))**1.9)
const sale = (t,step) => clamp((t-step+.45)/.45) // Everything leaves within its own time, so sold-out items can be skipped.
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
const ingredientes = {frutilla:'strawberry',frutilla2:'strawberry',choco:'chmilk',choco2:'chdark',oblea:'wafer',crema:'cream',crema2:'cream',grano:'coffee',grano2:'coffee',naranja:'orange',naranja2:'orange',cereza:'cherry'}
async function load() {
  for(const f of fs.readdirSync(PA).filter(f=>/^i_/.test(f))) {
    const n = f.slice(2,-4), im = img[n] = await loadImage(`${PA}/${f}`)
    img[n+'~'] = lienzo(520,520,g=>{ g.filter = 'blur(9px)'; g.drawImage(im,40,40) })
  }
  for(const n of ['nuevo-uva','nuevo-uvablanca','nuevo-crocante']) {
    const im = await loadImage(`piezas/3d/${n}.png`), o = img[n] = lienzo(440,440,g=>{ g.imageSmoothingQuality = 'high'; g.drawImage(im,0,0,440,440) })
    img[n+'~'] = lienzo(520,520,g=>{ g.filter = 'blur(9px)'; g.drawImage(o,40,40) })
  }
  for(const it of items) it.acc = it.sueltos.map(n=>ingredientes[n])
  const cono = await loadImage(PA+'/cone.png')
  img.conoCaja = lienzo(900,900,g=>{ // Brighter, with the inside and the shadow under the scoop.
    g.filter = 'brightness(1.14) contrast(1.06)'; g.drawImage(cono,0,0); g.filter = 'none'
    g.globalCompositeOperation = 'source-atop'
    const q = g.createLinearGradient(0,60,0,520)
    q.addColorStop(0,'rgba(45,16,3,.3)'); q.addColorStop(.5,'rgba(45,16,3,.45)'); q.addColorStop(1,'rgba(45,16,3,0)')
    g.fillStyle = q; g.fillRect(0,0,900,900)
  })
  img.cono = trim(img.conoCaja)
  for(const f of fs.readdirSync('piezas/3d').filter(f=>f!=='hoja.png' && !/^i-|-frente/.test(f) && !bebidas[f.slice(0,-4)] && !/^(salsa|nuevo)-/.test(f))) img[f.slice(0,-4)] = trim(await loadImage('piezas/3d/'+f))
  for(const n of ['kilo','medio','cuarto','vasito','plastico','capelina']) { // The front layer shares the crop of the whole piece.
    const [x0,y0,x1,y1] = img[n].box, o = createCanvas(x1-x0,y1-y0)
    o.getContext('2d').drawImage(await loadImage(`piezas/3d/${n}-frente.png`),-x0,-y0)
    img[n+'-frente'] = o
  }
  for(let i=0;i<10;i++) { const im = await loadImage(`piezas/3d/salsa-${i}.png`); img['salsa-'+i] = lienzo(600,600,g=>{ g.imageSmoothingQuality = 'high'; g.drawImage(im,0,0,600,600) }) }
  for(const it of items) acomodar(it)
}

// Cream on the left, pastel with slow sun rays behind the product. Each colour grows from the centre.
function background(from,to,k,time,len,e) {
  c.fillStyle = crema; c.fillRect(0,0,W,H)
  const X = e.x, Y = e.y+150, side = off => {
    c.beginPath(); c.moveTo(W,0)
    for(let y=0;y<=H;y+=12) c.lineTo(e.borde+off+22*Math.sin(y/170+tau*6*time/len)+10*Math.sin(y/83-tau*9*time/len),y)
    c.lineTo(W,H); c.closePath()
  }
  c.save()
  side(-20); c.fillStyle = 'rgba(255,185,46,.38)'; c.fill()
  side(0); c.clip()
  c.fillStyle = from; c.fillRect(1100,0,W,H)
  if(k>0) {
    const R = 1100*k
    if(k<1) { c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(X,Y,R+46*(1-k)+6,0,tau); c.fill() }
    c.fillStyle = to; c.beginPath(); c.arc(X,Y,R,0,tau); c.fill()
  }
  c.fillStyle = 'rgba(255,255,255,.3)'
  for(let i=0;i<16;i++) { const a = tau*time/len+i*Math.PI/8; c.beginPath(); c.moveTo(X,Y); c.arc(X,Y,1200,a,a+Math.PI/16); c.fill() }
  const g = c.createRadialGradient(X,Y,60,X,Y,620)
  g.addColorStop(0,'rgba(255,252,240,.8)'); g.addColorStop(.5,'rgba(255,252,240,.35)'); g.addColorStop(1,'rgba(255,252,240,0)')
  c.fillStyle = g; c.fillRect(900,0,W,H)
  c.restore()
}

// The scoop fills 83% of the width of its square image and rests at 87% of its height.
function bola(im,x,base,w,wafer) {
  const s = w/.83, X = x-s/2, Y = base-.87*s
  if(wafer) { c.save(); c.translate(x+.19*s,Y+.197*s); c.rotate(.22); c.drawImage(img.wafer,-.197*s,-.197*s,.393*s,.393*s); c.restore() }
  c.drawImage(im,X,Y,s,s)
}
// The one motion of every product, scoops and drinks alike: falls turning, squashes, and flies off to the right.
const HIT = .46, azar = n => { const v = Math.sin(n*127.1)*43758.5453; return v-Math.floor(v) }
const resorte = t => t<0 ? 0 : Math.exp(-5.5*t)*Math.sin(t*2.6*tau)
function vuelo(x,y,t,out) { // Moves the canvas; (x,y) is where the product rests.
  const q = clamp(t/HIT), sq = .13*resorte(t-HIT), st = t<HIT ? .07*q : 0, k = 1-.25*out
  c.translate(x+760*out**1.5,y-1050*(1-q*q)-330*Math.sin(out*2.3)+520*out**3)
  c.rotate(-.35*(1-q)+out*2.1); c.scale((1+sq-st)*k,(1-sq+st)*k)
}
function salpica(x0,y0,v,n,col,min,count=26,size=1) {
  if(v<=0 || v>=.9) return
  for(let k=0;k<count;k++) {
    const a = -Math.PI*(.02+.96*azar(k+n*40)), sp = 520+760*azar(k+n*40+7), fy = Math.sin(a)*sp
    const x = x0+Math.cos(a)*(240*size+sp*v), y = y0+fy*v*1.05+1035*v*v, R = (5+15*azar(k+n*40+3))*(1-ease((v-.5)/.4))*Math.min(1,v/.1)
    if(x<min || R<=0) continue
    c.fillStyle = col; c.beginPath(); c.ellipse(x,y,R*1.25,R*.85,Math.atan2(fy+2300*v,Math.cos(a)*sp),0,tau); c.fill()
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(x-R*.3,y-R*.3,R*.25,0,tau); c.fill()
  }
}
const balanceo = (e,time) => { c.translate(e.x,e.y+640); c.rotate(.012*Math.sin(time*tau*20/45)); c.translate(-e.x,-e.y-640) }

// Position of the vessel: `y` is the ground, `rim` the centre of the opening.
function geometry(p) {
  const b = bebidas[p.key]
  if(b) return {x:CENTRO,w:2*b.ancho*b.k,y:b.B-(b.base||0)*b.k,rim:b.B-b.alto*b.k*Math.cos(b.a*Math.PI/180),r:b.r*b.k}
  if(p.key==='cono') return {x:CENTRO,w:168*p.k,rim:p.k>2 ? 470 : 660,k:p.k}
  const im = img[p.key], h = p.w*im.height/im.width
  return {x:p.x,w:p.w,h,y:p.y,rim:p.y-h+p.w*.5*Math.sin(9*Math.PI/180)}
}
// Centres the whole group, scoops included. `y` in the list only sets one vessel back from the other.
function acomodar(it) {
  const v = it.partes.filter(p=>p.scoops && p.key!=='cono')
  if(!v.length) return
  for(const p of v) { p.x ??= 0; p.y ??= 0 }
  const caja = v.map(p=>{ const g = geometry(p), k = g.w/490, alto = Math.min(...p.scoops.map(([,,y,w])=>g.rim+(y+44)*k-w*g.w*.94*.87/.83*.93)); return [g.x-g.w/2,g.x+g.w/2,p.copete ? alto-g.w*.27 : alto,g.y] })
  const [x0,x1,y0,y1] = [Math.min,Math.max,Math.min,Math.max].map((f,i)=>f(...caja.map(q=>q[i])))
  const dx = CENTRO-(x0+x1)/2, dy = Math.min(MEDIO-(y0+y1)/2,795-y1)
  for(const p of v) { p.x += dx; p.y += dy }
}
const cuadros = new Map()
async function servir(key,t) {
  const id = `${key}-${String(Math.min(77,Math.round(t*30))).padStart(2,'0')}`
  if(!cuadros.has(id)) { if(cuadros.size>5) cuadros.delete(cuadros.keys().next().value); cuadros.set(id,await loadImage(`piezas/bebidas/${id}.webp`)) }
  return cuadros.get(id)
}
function part(p,n,t,step,prev,next) {
  let g = geometry(p)
  const out = sale(t,step), same = q => q?.key==='cono' && p.key==='cono', im = img[p.key]
  if(!p.scoops) { // The empty vessel comes up, is filled while it turns, and leaves whole.
    sombra(g,ease(t/.36)*(1-out))
    if(out>=1) return
    c.save()
    if(out>0) vuelo(g.x,g.y,9,out); else c.translate(g.x,g.y+(1-back(t/.36))*1000)
    c.drawImage(p.cuadro,-380,-g.y); c.restore()
    return
  }
  if(same(prev) && t<.35) { const o = geometry(prev), k = ease(t/.35); g = {x:g.x,w:mix(o.w,g.w,k),rim:mix(o.rim,g.rim,k),k:mix(o.k,g.k,k)} }
  // The vessel comes up in time to receive the scoops and gives way a little with each one.
  let dy = p.scoops.reduce((a,_,j)=>a+16*resorte(t-HIT-j*.07),0)/Math.sqrt(p.scoops.length)
  if(!same(prev)) dy += (1-back(t/.36))*700
  if(!same(next)) dy += ease(out)*820
  const bochas = f => p.scoops.forEach((q,j)=>{
    const u = t-j*.07, o = clamp(out*1.2-(p.scoops.length-1-j)*.2/p.scoops.length)
    if(u<0 || o>=1) return
    const [name,x,y,w] = f(q,j)
    c.save(); vuelo(x,y+(out>0 ? 0 : dy),u,o); bola(p.vistas[j],0,0,w,name.endsWith('*'))
    if(p.salsa?.includes(j) && t>.92) { const z = 1400/1080*w*.97; c.drawImage(img['salsa-'+Math.min(9,Math.floor((t-.92)/.5*10))],-z/2,-.47*w-z/2,z,z) }
    c.restore()
  })
  if(p.key==='cono') {
    const w = 248*g.k
    c.drawImage(im,g.x-g.w/2,g.rim+dy,g.w,g.w*im.height/im.width*1.05)
    bochas((q,j)=>[q,g.x,g.rim+.38*w-j*.665*w,w])
    return
  }
  const k = g.w/490
  sombra(g,ease(t/.36)*(1-out))
  c.drawImage(im,g.x-g.w/2,g.y-g.h+dy,g.w,g.h)
  const cae = (im,x,y,ancho,u,ang=0) => { if(u<=0 || out>=1) return; c.save(); vuelo(g.x+x*k,g.rim+y*k+(out>0 ? 0 : dy),u,out); c.rotate(ang); c.drawImage(im,-ancho/2,-ancho*im.height/im.width,ancho,ancho*im.height/im.width); c.restore() }
  if(p.abanico) { const [x,y,w,ang] = p.abanico; cae(img.abanico,x,y,w*g.w,t-.02,ang) }
  c.save() // Below the rim the scoops stay inside the vessel.
  if(out<=0) { c.beginPath(); c.rect(0,-1200,W,g.rim+dy+1200); c.rect(g.x-g.w*.468,g.rim+dy-1,g.w*.936,400); c.clip() }
  bochas(([name,x,y,w])=>[name,g.x+x*k,g.rim+(y+44)*k,w*g.w*.94])
  if(p.copete) { // Whipped cream and then the cherry, on top of the scoops.
    const [x,y,w] = p.copete, wa = w*g.w, a = img.copete
    cae(a,x,y,wa,t-.34)
    cae(img.guinda,x,y-wa*a.height/a.width*.86/k,wa*.36,t-.62)
    p.confites?.forEach(([X,Y,i],j)=>cae(img['confite-'+i],X,Y,.072*g.w,t-.7-j*.035))
  }
  c.restore()
  c.drawImage(img[p.key+'-frente'],g.x-g.w/2,g.y-g.h+dy,g.w,g.h)
}
function sombra(g,a) {
  const r = g.w*.62, q = c.createRadialGradient(0,0,0,0,0,r)
  q.addColorStop(0,`rgba(105,55,30,${.5*a})`); q.addColorStop(.6,`rgba(105,55,30,${.26*a})`); q.addColorStop(1,'rgba(105,55,30,0)')
  c.save(); c.translate(g.x,g.y-4); c.scale(1,.1); c.fillStyle = q; c.fillRect(-r,-r,2*r,2*r); c.restore()
}
function salpicaduras(p,n,t,e) {
  const g = geometry(p)
  if(!p.scoops) return salpica(g.x,g.rim,t-.98,n,liquido[p.key],e.x-330,22,g.r/260)
  p.scoops.forEach((q,j)=>salpica(g.x,g.rim+(p.key==='cono' ? 130-j*200 : 0),t-HIT-j*.07,n+j*3,color[numero(q)],e.x-330,p.scoops.length>1 ? 12 : 26,g.w/(p.key==='cono' ? 403 : 490)))
}
const numero = q => turno[(Array.isArray(q) ? q[0] : q).replace('*','')]

function steam(it,t,left) {
  const p = it.partes[0], g = geometry(p), a = ease((t-.95)/.5)*ease((left-.45)/.3), top = g.rim
  if(a<=0) return
  c.save(); c.filter = 'blur(13px)'; c.lineCap = 'round'
  for(let k=0;k<3;k++) for(let s=0;s<9;s++) {
    const v = s/9, y = q => top-q*230, x = q => g.x+(k-1)*62+Math.sin(q*5+t*2.1+k*2)*26*q
    c.strokeStyle = `rgba(255,255,255,${a*.6*Math.sin(Math.PI*(v+.05))})`; c.lineWidth = 15+16*v
    c.beginPath(); c.moveTo(x(v),y(v)); c.lineTo(x(v+.12),y(v+.12)); c.stroke()
  }
  c.restore()
}
function badge(t,left) {
  const k = back((t-.65)/.4)*ease((left-.1)/.35)
  if(t<.65 || k<=0) return
  c.save(); c.translate(1300,905); c.scale(k,k)
  c.fillStyle = '#fffaf0'; c.strokeStyle = rgb(gold); c.lineWidth = 5
  c.beginPath(); c.arc(0,0,88,0,tau); c.fill(); c.stroke()
  c.save(); c.translate(0,-20); c.fillStyle = rgb(white); c.strokeStyle = rgb(white); c.lineWidth = 3.5
  c.beginPath(); c.moveTo(0,42); c.lineTo(0,-20); c.stroke()
  for(let i=0;i<4;i++) for(const s of [-1,1]) { c.beginPath(); c.ellipse(s*9.5,16-i*14,5,10,s*.65,0,tau); c.fill() }
  c.beginPath(); c.ellipse(0,-37,5,10,0,0,tau); c.fill()
  c.strokeStyle = '#fffaf0'; c.lineWidth = 13; c.beginPath(); c.moveTo(-34,30); c.lineTo(34,-38); c.stroke()
  c.strokeStyle = rgb(gold); c.lineWidth = 5; c.beginPath(); c.moveTo(-34,30); c.lineTo(34,-38); c.stroke()
  c.restore()
  c.fillStyle = rgb(gold); c.font = '23px Pop'; c.textAlign = 'center'; c.fillText('SIN TACC',0,56)
  c.restore()
}

const head = s => s.y ? 440 : 78, rowY = it => it.s.y ? 516+it.j*(it.s.items.length>6 ? 82 : 97) : 152+it.j*84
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
  const k = .082, X = 1745, Y = 800, q = .074
  c.fillStyle = oscuro
  c.save(); c.translate(X,Y); c.scale(k,k); c.fill(marca.horse,'evenodd'); c.fill(marca.name,'evenodd'); c.restore()
  c.save(); c.translate(X+OFI.w/2*k-1500*q,Y+197-2580*q); c.scale(q,q); c.fill(marca.by,'evenodd'); c.restore()
}

// One flavour: the scoop turns on the cone with its ingredients around. Based on index.html of pantallas-animadas.
const U = 272
function alrededor(it,n,t,step,e,front) {
  const Z = U/300, out = sale(t,step)**2.4
  for(let k=0;k<7;k++) {
    const u = out3((t-HIT+.04-k*.018)/.7), m = n*7+k
    if((k===5 && it.partes?.[0].key in {lagrima:1,espresso:1}) || (k%3===2)!==front || t<HIT-.04 || u<=0) continue
    const a = [-2.62,-.46,-3.25,0,-1.98,.46,2.75][k]+(azar(n*9+k)-.5)*.22, R = [455,440,470,452,440,430,440][k]*Z, left = Math.cos(a)<0
    const x = Math.cos(a)*R*(left ? e.izq<.9 && (k===2||k===6) ? .66 : e.izq : e.der||1)*u+14*Math.sin(t*1.7+m)
    const y = Math.sin(a)*R*.86*u-90*Math.sin(Math.PI*u)*(1-u)+13*Math.cos(t*1.5+m*2)+out*1000
    const z = (front ? 1 : .78)*(.9+.25*azar(m+3))*mix(.25,1,back((t-HIT)/.6))*.5*Z, S = (front ? 520 : 440)*z
    c.save(); c.translate(e.x+x,e.y+40+y); c.rotate((azar(m)-.5)*.7+(1-u)*(k%2 ? 5 : -5)+t*.16*(k%2 ? 1 : -1)+out*1.5)
    c.drawImage(img[it.acc[k%it.acc.length]+(front ? '~' : '')],-S/2,-S/2,S,S); c.restore()
  }
}
async function cucurucho(it,n,t,step,time,e) {
  const v = t-HIT, out = sale(t,step), y = e.y+16*resorte(v)+(v<0 ? -14*Math.sin(Math.PI*clamp(t/HIT)) : 0), S = U*2.636, cs = 900*U/373.4
  alrededor(it,n,t,step,e,false)
  c.save(); balanceo(e,time)
  c.drawImage(img.conoCaja,e.x-cs/2,y+1.28*U-cs/2,cs,cs)
  if(out<1) {
    vuelo(e.x,y+.72*U,t,out)
    c.save(); c.translate(136,-1.52*U); c.rotate(.22); c.drawImage(img.wafer,-141,-141,282,282); c.restore()
    c.drawImage(await giro(it.i,vuelta(t,step)),-S/2,-S/2-.72*U,S,S)
  }
  c.restore()
  salpica(e.x,y+170,v,n,it.c,e.x-330)
  alrededor(it,n,t,step,e,true)
}

// The horse of the logo grows out of the corner, rears and gallops off to the left.
const caballo = createCanvas(1300,1200), corre = q => q<=0 ? 0 : q<.5 ? q*q : q-.25, FIN = 2010/1250+.25
function galope(t) {
  const q = t-1.5, at = s => 1390-1250*corre(s)
  if(t<.3 || q>FIN+1.3) return
  const crumbs = front => {
    for(let k=0;k<200;k++) {
      const te = .12+k/200*(FIN-.12), a = q-te
      if(a<0 || a>1.15 || (k%2===0)!==front) continue
      const x = at(te)+(azar(k+500)-.35)*420+(760*azar(k+510)-260)*a, y = 1039-(180+760*azar(k+520))*a+1150*a*a
      const R = (4+13*azar(k+530)**2)*(1-ease((a-.75)/.4))
      if(y>H+30 || R<=0) continue
      c.save(); c.translate(x,y); c.rotate(a*9*(azar(k)-.5)+k); c.fillStyle = ['#ff7d5e','#ff97a8','#ffb92e','#4cc5b4','#7a3f1c'][k%5]
      c.beginPath()
      for(let j=0;j<7;j++) { const A = j/7*tau, z = R*(.6+.5*azar(k*7+j)); c.lineTo(z*Math.cos(A),z*.75*Math.sin(A)) }
      c.fill(); c.restore()
    }
  }
  crumbs(true)
  if(q<=FIN) {
    const g = caballo.getContext('2d'), k = ease((t-.3)/.7), S = .4
    g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,1300,1200)
    let x = at(q), y
    if(q<0) {
      x = mix(1745+OFI.w/2*.082,1390,k); y = mix(800+OFI.h/2*.082,560,k)-90*Math.sin(Math.PI*k)
      exact(g,650,600,mix(.082/1.0479,S,back((t-.3)/.7)*.5+k*.5),0,oscuro)
    } else {
      const z = 1-ease(q/.42), e = 1-ease((q-.02)/.12)
      y = mix(682,560,z)
      if(e<1) gallop(g,650,600,S,.8+1.8*corre(q)+.25*q*z,z,oscuro)
      if(e>0) { g.globalAlpha = e; exact(g,650,600,S,40*(z-1),oscuro); g.globalAlpha = 1 }
    }
    c.drawImage(caballo,x-650,y-600)
  }
  crumbs(false)
}
async function frame(time,list=items,step=P) {
  c.resetTransform(); c.globalAlpha = 1; c.imageSmoothingQuality = 'high'
  const n = Math.floor(time/step+1e-6), end = list.length*step, len = end+RUN, e = escena(list), prices = list===items
  if(n<list.length) {
    const it = list[n], t = time-n*step, left = step-t, prev = list[n-1], next = list[n+1]
    background(prev ? prev.color : reposo,it.color,out3((t-.2)/.75),time,len,e)
    if(prices) {
      for(const p of it.partes) if(p.scoops) p.vistas = await Promise.all(p.scoops.map(q=>giro(numero(q),vuelta(t,p.salsa ? 1.05 : step))))
      for(const p of it.partes) if(!p.scoops) p.cuadro = await servir(p.key,t)
      alrededor(it,n,t,step,e,false)
      c.save(); balanceo(e,time)
      it.partes.forEach((p,i)=>part(p,n,t,step,prev?.partes[i],next?.partes[i]))
      c.restore()
      if(it.vapor) steam(it,t,left)
      it.partes.forEach((p,i)=>salpicaduras(p,n+i*5,t,e))
      alrededor(it,n,t,step,e,true)
      if(it.tacc) badge(t,left)
      texts(i=>i===n ? ease(t/.28) : i===n-1 ? 1-ease(t/.28) : 0,time,()=>1); bar(n,t)
    } else await cucurucho(it,n,t,step,time,e)
    brand()
    if(time<1.2) galope(time+RUN) // Last crumbs of the previous round.
  } else {
    const t = time-end
    background(list.at(-1).color,reposo,out3((t-.1)/.9),time,len,e)
    if(!prices) { const cs = 900*U/373.4; c.drawImage(img.conoCaja,e.x-cs/2,e.y+1.28*U-cs/2,cs,cs) }
    brand()
    if(prices) texts(i=>i===list.length-1 ? 1-ease(t/.28) : 0,time,x=>1-ease((t-(x>500 ? 1.35 : 1.95))/.45)*(1-ease((t-(x>500 ? 2.55 : 3))/.45)))
    galope(t)
  }
}

async function main() {
  await load()
  if(process.argv.includes('--preview')) {
    const times = process.argv.filter(a=>/^[\d.]+$/.test(a)).map(Number), list = times.length ? times : items.map((_,i)=>i*P+1.6)
    const cols = list.length>4 ? 3 : 2, w = list.length>4 ? 640 : 960, h = w*9/16, sheet = createCanvas(w*cols,h*Math.ceil(list.length/cols)), g = sheet.getContext('2d')
    g.imageSmoothingQuality = 'high'
    for(const [i,t] of list.entries()) { await frame(t); g.drawImage(canvas,i%cols*w,Math.floor(i/cols)*h,w,h); if(list.length===1) fs.writeFileSync('precio-1.png',canvas.toBuffer('image/png')) }
    fs.writeFileSync('precios-vista.png',sheet.toBuffer('image/png'))
    return
  }
  await frame(1.6)
  fs.writeFileSync('../Il-Cavallino-Precios.png',canvas.toBuffer('image/png'))
  const ff = spawn('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe',
    ['-loglevel','error','-f','rawvideo','-pix_fmt','rgba','-s',`${W}x${H}`,'-r',String(fps),'-i','pipe:0',
     '-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
     '-c:v','libx264','-crf','16','-preset','medium','-profile:v','high','-level','4.2','-maxrate','25M','-bufsize','25M','-movflags','+faststart','-y',path.resolve('../Il-Cavallino-Precios.mp4')],
    {stdio:['pipe','inherit','inherit']})
  const done = once(ff,'close'), total = Math.round(LEN*fps)
  for(let n=0;n<total;n++) {
    await frame(n/fps)
    if(!ff.stdin.write(Buffer.from(canvas.data()))) await once(ff.stdin,'drain')
    if(n%300===0) console.log(`${n}/${total}`)
  }
  ff.stdin.end()
  process.exitCode = (await done)[0]
}
module.exports = {load,frame,canvas,items,sabores,P,RUN,setClean:v=>{ clean = v }}
if(require.main===module) main().catch(err=>{console.error(err); process.exitCode = 1})
