// Uso: node recortes.cjs <video cremas> <video chocolates> <logo rojo 2K> <caballo oficial 4K>
// Recorta de los videos de sabores las bochas, el cono, los ingredientes y el caballo de cierre.
const {createCanvas, loadImage} = require('@napi-rs/canvas')
const {execFileSync} = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const [va,vb,logo,oficial] = process.argv.slice(2).map(p=>path.resolve(p))
process.chdir(__dirname)
fs.mkdirSync('piezas/caballo',{recursive:true})
const W = 832, H = 464, N = W*H, K = 3
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x))
const FF = 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe'

function frames(file,list) {
  const sel = list.map(n=>`eq(n,${n})`).join('+')
  const raw = execFileSync(FF,['-loglevel','error','-i',file,'-vf',`select='${sel}'`,'-vsync','0','-f','rawvideo','-pix_fmt','rgba','-'],{maxBuffer:2**31-1})
  return list.map((_,i)=>raw.subarray(i*N*4,(i+1)*N*4))
}
const lum = (d,i) => d[i*4]+d[i*4+1]+d[i*4+2]
function darkest(list) {
  const out = Buffer.from(list[0])
  for(const f of list) for(let i=0;i<N;i++) if(lum(f,i)<lum(out,i)) f.copy(out,i*4,i*4,i*4+4)
  return out
}
function matte(f,plate,lo=16,hi=44) {
  const a = new Float32Array(N)
  for(let i=0;i<N;i++) {
    let d = 0
    for(let j=0;j<3;j++) d = Math.max(d,Math.abs(f[i*4+j]-plate[i*4+j]))
    a[i] = clamp((d-lo)/(hi-lo))
  }
  return a
}
function components(a,x0=0) {
  const id = new Int32Array(N), list = [null]
  for(let s=0;s<N;s++) if(a[s]>.5 && !id[s] && s%W>=x0) {
    const c = {n:0,x0:W,x1:0,y0:H,y1:0,id:list.length}, st = [s]
    id[s] = c.id
    while(st.length) {
      const i = st.pop(), x = i%W, y = i/W|0
      c.n++; c.x0 = Math.min(c.x0,x); c.x1 = Math.max(c.x1,x); c.y0 = Math.min(c.y0,y); c.y1 = Math.max(c.y1,y)
      for(const [q,ok] of [[i-1,x>x0],[i+1,x<W-1],[i-W,y>0],[i+W,y<H-1]]) if(ok && a[q]>.5 && !id[q]) { id[q] = c.id; st.push(q) }
    }
    list.push(c)
  }
  return {id,list:list.slice(1).sort((p,q)=>q.n-p.n)}
}
// Keep one component, with its soft edge and without holes.
function solid(a,{id},c) {
  const out = new Float32Array(N), ext = new Uint8Array(N), st = []
  for(let i=0;i<N;i++) {
    const x = i%W, y = i/W|0
    if((x===0||y===0||x===W-1||y===H-1) && id[i]!==c.id) { ext[i] = 1; st.push(i) }
  }
  while(st.length) {
    const i = st.pop(), x = i%W, y = i/W|0
    for(const [q,ok] of [[i-1,x>0],[i+1,x<W-1],[i-W,y>0],[i+W,y<H-1]]) if(ok && !ext[q] && id[q]!==c.id) { ext[q] = 1; st.push(q) }
  }
  for(let i=0;i<N;i++) {
    if(!ext[i]) { out[i] = 1; continue }
    const x = i%W
    if([i-1,i+1,i-W,i+W].some(q=>q>=0 && q<N && Math.abs(q%W-x)<2 && !ext[q])) out[i] = Math.min(a[i],.5)
  }
  return out
}
// Edge pixels carry the dark background of the video: repaint them with the colour next to them inside.
function clean(f,a,px=2,fill=px+4) {
  const out = Buffer.from(f)
  let good = new Uint8Array(N)
  for(let i=0;i<N;i++) good[i] = a[i]>.9
  for(let k=0;k<px;k++) { const g = good.slice(); for(let i=W+1;i<N-W-1;i++) if(!good[i-1]||!good[i+1]||!good[i-W]||!good[i+W]) g[i] = 0; good = g }
  for(let k=0;k<fill;k++) {
    const g = good.slice()
    for(let i=W+1;i<N-W-1;i++) if(!good[i]) {
      let n = 0; const s = [0,0,0]
      for(const q of [i-1,i+1,i-W,i+W,i-W-1,i-W+1,i+W-1,i+W+1]) if(good[q]) { n++; for(let j=0;j<3;j++) s[j] += out[q*4+j] }
      if(n) { for(let j=0;j<3;j++) out[i*4+j] = s[j]/n; g[i] = 1 }
    }
    good = g
  }
  return out
}
// Closes the bites that the dark background takes out of dark scoops.
function closing(a,rad) {
  const pass = (src,want) => {
    const o = new Float32Array(N), disk = []
    for(let y=-rad;y<=rad;y++) for(let x=-rad;x<=rad;x++) if(x*x+y*y<=rad*rad) disk.push([x,y])
    for(let i=0;i<N;i++) {
      const x = i%W, y = i/W|0
      let v = want ? 0 : 1
      if(x>505) for(const [dx,dy] of disk) { const X = x+dx, Y = y+dy; if((X>=0 && X<W && Y>=0 && Y<H && src[Y*W+X]>.5)===want) { v = want ? 1 : 0; break } }
      o[i] = v
    }
    return o
  }
  return pass(pass(a,true),false)
}
function save(name,f,a,c,sharp=.9,ready) {
  if(!ready) f = clean(f,a)
  const p = 3, x0 = Math.max(0,c.x0-p), y0 = Math.max(0,c.y0-p), w = Math.min(W,c.x1+p+1)-x0, h = Math.min(H,c.y1+p+1)-y0
  const small = fill => {
    const cv = createCanvas(w,h), g = cv.getContext('2d'), im = g.createImageData(w,h)
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) fill(im.data,(y*w+x)*4,(y+y0)*W+x+x0)
    g.putImageData(im,0,0)
    const big = createCanvas(w*K,h*K), b = big.getContext('2d')
    b.imageSmoothingQuality = 'high'
    b.drawImage(cv,0,0,w*K,h*K)
    return big
  }
  const col = small((d,o,i)=>{ d[o] = f[i*4]; d[o+1] = f[i*4+1]; d[o+2] = f[i*4+2]; d[o+3] = 255 })
  const msk = small((d,o,i)=>{ d[o] = d[o+1] = d[o+2] = 255*a[i]; d[o+3] = 255 })
  const soft = createCanvas(w*K,h*K), s = soft.getContext('2d')
  s.filter = `blur(${K*.9}px)`; s.drawImage(col,0,0)
  const g = col.getContext('2d'), im = g.getImageData(0,0,w*K,h*K), d = im.data
  const m = msk.getContext('2d').getImageData(0,0,w*K,h*K).data, b = s.getImageData(0,0,w*K,h*K).data
  for(let i=0;i<d.length;i+=4) {
    for(let j=0;j<3;j++) d[i+j] = clamp(d[i+j]+sharp*(d[i+j]-b[i+j]),0,255)
    d[i+3] = 255*clamp((m[i]/255-.5)/.4)
  }
  g.putImageData(im,0,0)
  fs.writeFileSync(`piezas/${name}.png`,col.toBuffer('image/png'))
}

const sabores = {
  a:['americana','vainilla','rusa','cielo','coco','higo','frutilla','durazno','mlimon','roja','bosque','cereza','sandia','mango','naranja','pomelo','anana','limon'],
  b:['chocolate','italiano','suizo','blanco','gianduia','tiramisu','oreo','granizado','menta','ddl','ddlg','ddln','flan','banana','tramontana','almendrado','pistacho','cayote']}
const limpios = ['americana','granizado','durazno','blanco','roja','menta','coco','mlimon','limon']
const oscuros = ['chocolate','italiano','suizo','gianduia','ddl','ddlg','ddln','flan','tramontana','pistacho','bosque','cereza']

for(const [v,file] of [['a',va],['b',vb]]) for(const [name,k] of sabores[v].map((q,i)=>[q,i])) {
  const n = 27+138*k
  const f = frames(file,[12,10,8,6,4,0,-122].map(d=>n-d)), late = f.pop(), hit = f.pop(), dark = oscuros.includes(name)
  const a = matte(hit,darkest(f),limpios.includes(name) ? 34 : 15,limpios.includes(name) ? 74 : 42)
  for(let i=0;i<N;i++) if(i/W>=(dark ? 268 : 278)) a[i] = 0
  if(dark) for(let x=0;x<W;x++) { // Shadows at the bottom match the cone behind: close them.
    let y = 267
    while(y>150 && a[y*W+x]<.5) y--
    if(x>(v==='a' ? 588 : 604) && x<718) for(let k=150;k<262;k++) a[k*W+x] = 1
  }
  const cs = components(a,512)
  const s = solid(a,cs,cs.list[0]), dx = v==='a' ? 0 : 10
  let look = clean(hit,s)
  if(dark || name==='tiramisu') {
    look = clean(hit,s,3,45)
    const full = closing(s,16)
    for(let i=0;i<N;i++) {
      const x = i%W, y = i/W|0, end = 263+3.5*Math.sin(x/9)+2.5*Math.sin(x/4.3+1)+1.3*Math.sin(x/2.1)-Math.max(0,Math.abs(x-643-dx)-62)**2*.011
      s[i] = y>150 ? Math.max(s[i],full[i])*clamp(end-y+.5) : s[i]
    }
  }
  save(`b-${name}`,look,s,cs.list[0],.9,true)
  // Same scoop without the wafer behind it.
  let y0 = H
  for(let i=0;i<N;i++) {
    const x = i%W-dx, y = i/W|0
    if(x>680 && y<125 && ((x-682)/114)**2+((y-138)/116)**2>1) s[i] = 0
    if(s[i]>.5) y0 = Math.min(y0,y)
  }
  save(`s-${name}`,look,s,{...cs.list[0],y0},.9,true)
  // Ingredients, once the scoop has left: compare with the empty scene and keep the largest ones.
  const p = matte(late,darkest(f),20,50), pc = components(p,v==='a' ? 503 : 538)
  pc.list.filter(q=>q.n>220 && q.x1<612 && q.x0>(v==='a' ? 504 : 539) && q.y1<H-2).slice(0,4).forEach((q,i)=>save(`p-${name}-${i}`,late,solid(p,pc,q),q,.6))
}

{ // Empty cone: brighter than the background, bounded by its straight sides.
  const [f] = frames(va,[27+138-9])
  const a = new Float32Array(N), c = {x0:590,x1:770,y0:190,y1:H-1}
  for(let y=199;y<H;y++) for(let x=590;x<770;x++) {
    const i = y*W+x, r = f[i*4], b = f[i*4+2]
    a[i] = clamp((Math.max(r-b-62,(r-150)*.8))/24)
  }
  const cs = components(a,590)
  const m = solid(a,cs,cs.list[0]), L = [], Rr = [], q = cs.list[0]
  for(let y=q.y0;y<H;y++) { let l = W, r = 0; for(let x=590;x<770;x++) if(m[y*W+x]>.4) { l = Math.min(l,x); r = x } L[y] = l; Rr[y] = r }
  const med = (v,y) => { const t = v.slice(Math.max(q.y0,y-9),y+10).sort((a,b)=>a-b).slice(4,-4); return t.reduce((a,b)=>a+b,0)/t.length }
  for(let y=q.y0+4;y<H;y++) { const l = med(L,y)+.6, r = med(Rr,y)-.6; for(let x=590;x<770;x++) m[y*W+x] = clamp(x-l+.5)*clamp(r-x+.5) }
  save('cono',f,m,q)
}

;(async()=>{
  const img = await loadImage(logo), cv = createCanvas(img.width,img.height), g = cv.getContext('2d')
  g.drawImage(img,0,0)
  const crop = (name,x,y,w,h) => {
    const im = g.getImageData(x,y,w,h), d = im.data
    for(let i=0;i<d.length;i+=4) { d[i+3] = 255*clamp((d[i+1]-60)/170); d[i] = d[i+1] = d[i+2] = 255 }
    const o = createCanvas(w,h); o.getContext('2d').putImageData(im,0,0)
    fs.writeFileSync(`piezas/${name}.png`,o.toBuffer('image/png'))
  }
  crop('marca',1075,490,495,525)
  const of = await loadImage(oficial)
  g.fillStyle = '#000'; g.fillRect(0,0,cv.width,cv.height)
  g.drawImage(of,0,0)
  crop('caballo',650,200,412,532)

  // "by Dolce Sayta": only exists in the videos, so average many frames.
  const many = [...frames(va,[60,400,800,1200,1700,2100]),...frames(vb,[60,400,800,1200,1700,2100])]
  const [bx,by,bw,bh] = [760,430,48,30], sm = createCanvas(bw,bh), sg = sm.getContext('2d'), im = sg.createImageData(bw,bh)
  for(let y=0;y<bh;y++) for(let x=0;x<bw;x++) {
    const i = (y+by)*W+x+bx, v = many.reduce((s,f)=>s+lum(f,i)/3,0)/many.length, o = (y*bw+x)*4
    im.data[o] = im.data[o+1] = im.data[o+2] = 255; im.data[o+3] = 255*clamp((v-45)/175)
  }
  sg.putImageData(im,0,0)
  const bg = createCanvas(bw*8,bh*8), b = bg.getContext('2d')
  b.imageSmoothingQuality = 'high'; b.drawImage(sm,0,0,bw*8,bh*8)
  const bi = b.getImageData(0,0,bw*8,bh*8)
  for(let i=3;i<bi.data.length;i+=4) { bi.data[i-1] = bi.data[i-2] = bi.data[i-3] = 255; bi.data[i] = 255*clamp((bi.data[i]/255-.06)/.7) }
  b.putImageData(bi,0,0)
  fs.writeFileSync('piezas/by.png',bg.toBuffer('image/png'))

  // Closing horse: white in both videos, while the texts behind it differ.
  const list = [...Array(100)].map((_,i)=>2502+2*i), A = frames(va,list), B = frames(vb,list)
  list.forEach((_,k)=>{
    const a = new Float32Array(N)
    for(let i=0;i<N;i++) {
      let m = 255
      for(let j=0;j<3;j++) m = Math.min(m,A[k][i*4+j],B[k][i*4+j])
      a[i] = clamp((m-150)/90)
    }
    const cs = components(a), c = cs.list[0], out = createCanvas(W*2,H*2), g = out.getContext('2d')
    if(c && c.n>250) {
      const s = solid(a,cs,c), sm = createCanvas(W,H), q = sm.getContext('2d'), im = q.createImageData(W,H)
      for(let i=0;i<N;i++) { im.data[i*4] = im.data[i*4+1] = im.data[i*4+2] = 255; im.data[i*4+3] = 255*s[i] }
      q.putImageData(im,0,0)
      g.imageSmoothingQuality = 'high'; g.drawImage(sm,0,0,W*2,H*2)
    }
    fs.writeFileSync(`piezas/caballo/${k}.png`,out.toBuffer('image/png'))
  })

  // Contact sheet for review.
  const files = fs.readdirSync('piezas').filter(f=>f.endsWith('.png') && f!=='hoja.png'), sh = createCanvas(1600,Math.ceil(files.length/8)*200), h = sh.getContext('2d')
  h.fillStyle = '#f7c9d4'; h.fillRect(0,0,sh.width,sh.height)
  for(const [i,f] of files.entries()) {
    const im = await loadImage('piezas/'+f), s = Math.min(190/im.width,175/im.height), x = i%8*200, y = (i>>3)*200
    h.drawImage(im,x+5,y+3,im.width*s,im.height*s); h.fillStyle = '#fff'; h.font = '13px Arial'; h.fillText(f.slice(0,-4),x+5,y+195)
  }
  fs.writeFileSync('piezas/hoja.png',sh.toBuffer('image/png'))
  const hs = createCanvas(1600,900), u = hs.getContext('2d')
  u.fillStyle = '#f7c9d4'; u.fillRect(0,0,1600,900)
  for(let i=0;i<20;i++) u.drawImage(await loadImage(`piezas/caballo/${i*5}.png`),i%5*320,(i/5|0)*180,310,173)
  fs.writeFileSync('piezas/caballo/hoja.png',hs.toBuffer('image/png'))
})()
