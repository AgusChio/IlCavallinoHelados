// Caballo 3D (SDF) al galope: genera un ciclo de cuadros PNG transparentes.
const {createCanvas} = require('@napi-rs/canvas')
const {Worker, isMainThread, workerData} = require('node:worker_threads')
const fs = require('node:fs')
const path = require('node:path')

const tau = Math.PI*2, rad = Math.PI/180
const box = {x0:-205, x1:200, y0:-22, y1:236}
const yaw = 14*rad, cy = Math.cos(yaw), sy = Math.sin(yaw)
const clamp = (x,a=0,b=1) => Math.max(a,Math.min(b,x))
const mod = x => ((x%1)+1)%1

// Smooth periodic interpolation over [phase, ...values] keyframes.
function pose(keys,p) {
  p = mod(p)
  const n = keys.length
  let i = n-1
  while(i>0 && keys[i][0]>p) i--
  const at = j => { const k = keys[((j%n)+n)%n]; return [k[0]+Math.floor(j/n),k] }
  const [t0,a] = at(i-1), [t1,b] = at(i), [t2,c] = at(i+1), [t3,d] = at(i+2)
  const h = t2-t1, s = (p-t1)/h, s2 = s*s, s3 = s2*s
  return b.slice(1).map((v,j)=>{
    const w = c[j+1]
    const m1 = (w-a[j+1])/(t2-t0)*h*.85, m2 = (d[j+1]-v)/(t3-t1)*h*.85
    return (2*s3-3*s2+1)*v+(s3-2*s2+s)*m1+(3*s2-2*s3)*w+(s3-s2)*m2
  })
}
// Degrees from straight down, positive = forward.
const FORE = [ // radius, cannon, pastern
  [0,32,28,46],[.12,2,0,55],[.25,-32,-38,-22],[.38,-24,-98,-135],
  [.52,20,-82,-125],[.68,60,-30,-65],[.82,68,36,15],[.93,50,45,42]]
const HIND = [ // femur, tibia, cannon, pastern
  [0,54,-2,28,46],[.12,32,-25,4,55],[.25,6,-47,-38,-30],[.38,6,-72,-64,-110],
  [.52,38,-62,-20,-88],[.68,64,-42,20,-30],[.82,70,-10,42,20],[.93,63,5,38,42]]

function build(p) {
  const prims = []
  const pitch = 5*rad*Math.cos(tau*(p-.1)), bob = 6*Math.cos(tau*(p-.87))+8
  const flex = 7*rad*Math.cos(tau*(p-.86))
  const neckA = -6*rad*Math.cos(tau*(p-.16))-7*rad, headA = 4*rad*Math.cos(tau*(p-.3))+5*rad
  const rot = (P,ox,oy,a) => {
    const s = Math.sin(a), c = Math.cos(a), x = P[0]-ox, y = P[1]-oy
    return [ox+x*c-y*s,oy+x*s+y*c,P[2]||0]
  }
  const B = P => { const q = rot(P,0,115,pitch); q[1] += bob; return q }
  const R = P => B(rot(P,-15,122,flex))
  const N = P => B(rot(P,52,122,neckA))
  const Hd = P => N(rot(P,112,178,headA))
  const add = (a,b,r1,r2,k=5,zs=1,mat=0,cut) => prims.push({a,b,r1,r2,k,zs,mat,cut})
  const go = (P,deg,len) => [P[0]+Math.sin(deg*rad)*len,P[1]-Math.cos(deg*rad)*len,P[2]]
  const mix = (a,b,t) => a.map((v,i)=>v+(b[i]-v)*t)

  add(B([-18,113,0]),B([38,112,0]),30,34,8,1.28)
  add(B([48,135,0]),B([4,131,0]),13,12,10,1.3)
  add(B([-14,116,0]),R([-48,122,0]),28,27,12,1.22)
  add(R([-34,137,0]),R([-64,128,0]),12,11,10,1.1)
  add(R([-62,133,0]),R([-78,131,0]),8,4,6)
  add(B([60,107,0]),B([48,98,0]),19,22,9,1.15)
  for(const z of [-7,7]) add(B([68,109,z]),B([56,95,z]),11,10,3)
  add(N([50,121,0]),N([82,147,0]),25,17,12,1.45)
  add(N([82,147,0]),N([108,173,0]),17,11.5,8,1.45)
  add(N([44,143,0]),N([82,163,0]),8,6.5,9,1.2)
  add(N([82,163,0]),N([109,182,0]),6.5,6,8,1.2)
  for(const z of [-7,7]) add(N([64,116,z]),N([106,166,z*.8]),7,4.5,3.5)
  add(Hd([113,180,0]),Hd([128,179,0]),9.5,9,6,1.25)
  for(const z of [-3.6,3.6]) add(Hd([120,170,z]),Hd([129,167,z]),9.8,7.5,2.6,1.2)
  add(Hd([128,180,0]),Hd([153,161,0]),8.4,6,5,1.25)
  add(Hd([155,158,0]),Hd([160,153.5,0]),7,6.6,4,1.1)
  add(Hd([128,164,0]),Hd([153,149.5,0]),5.5,4.2,3,1.1)
  for(const z of [-1,1]) {
    add(Hd([127,175.5,z*6.2]),Hd([145,162.5,z*4.6]),2,1.3,2.4)
    add(Hd([128,182.6,z*5.4]),Hd([135,181,z*5.4]),2,1.6,2.5)
    add(Hd([162,157,z*4.4]),Hd([163.5,153,z*4]),2.5,2.1,1.6)
    add(Hd([110,187,z*4.6]),Hd([110.5,194,z*5.8]),3.4,3.7,1.6)
    add(Hd([110.5,194,z*5.8]),Hd([113.5,204,z*5.4]),3.7,.6,1)
    add(Hd([132.5,179.2,z*6.6]),Hd([133.3,178.7,z*6.6]),2.5,2.3,.3,1,2)
  }

  const hoof = (F,past,k) => {
    const c = go(F,past,11.5), sole = go([0,0,0],past-46,1)
    add(F,c,4.9,4.4,2.5)
    add(c,go(c,past-14,6),5,7.2,.8,1,1,{n:sole,d:sole[0]*c[0]+sole[1]*c[1]+6.6})
  }
  for(const [side,offH,offF] of [[1,.12,.46],[-1,0,.32]]) {
    { // Hind leg
      const [fe,ti,ca,pa] = pose(HIND,p-offH), z = side*9
      const hip = R([-50,119,z]), st = go(hip,fe,34), hk = go(st,ti,46), ft = go(hk,ca,38)
      st[2] = side*12; hk[2] = ft[2] = side*9
      add(hip,st,23,13.5,3.5,1.12)
      const gas = mix(st,hk,.36)
      add(R([-64,118,side*9]),mix(st,hk,.3),16,8.5,2.2)
      add(st,gas,13,9.5,3)
      add(gas,hk,9.5,5.6,4)
      const point = go(hk,ca+180,5)
      point[0] -= 4.5*Math.cos(ca*rad); point[1] -= 4.5*Math.sin(ca*rad)
      add(point,mix(gas,hk,.25),3,4.5,2.5)
      add(point,mix(hk,ft,.3),3.2,3,3)
      add(hk,mix(hk,ft,.3),5.9,4,3)
      add(mix(hk,ft,.25),ft,3.9,3.7,2)
      add(ft,go(ft,ca+90,-1.6),5.2,4.6,2)
      hoof(ft,pa,2)
    }
    { // Fore leg
      const [ra,ca,pa] = pose(FORE,p-offF), swing = Math.sin(ra*rad)
      const sh = B([63+3*swing,109+2*swing,side*12]), el = B([42+9*swing,91+4*Math.max(0,swing),side*13])
      const kn = go(el,ra,44), ft = go(kn,ca,31)
      kn[2] = ft[2] = side*9.5
      add(B([40,140,side*8]),sh,9.5,12,2.5)
      add(sh,el,12.5,10.5,2.5)
      add(B([32,119,side*12]),el,14,9,2.2)
      const m = mix(el,kn,.35)
      add(el,m,11,9,3)
      add(m,kn,9,5.5,4)
      add(go(kn,ra,-2.5),go(kn,ca,3),6.1,5.4,2)
      add(kn,go(kn,ca,10),5,3.7,2.5)
      add(go(kn,ca,8),ft,3.7,3.7,2)
      add(ft,go(ft,ca+90,-1.6),5,4.4,2)
      hoof(ft,pa,2)
    }
  }
  return {prims,B,R,N,Hd}
}

const project = P => [P[0]*cy-P[2]*sy,P[1],P[2]*cy+P[0]*sy]

function shade(prims,S,W,H,img) {
  const n = prims.length, D = new Float64Array(n*16)
  const bounds = []
  prims.forEach((q,i)=>{
    const {a,b,r1,r2,zs} = q
    const ba = [b[0]-a[0],b[1]-a[1],(b[2]-a[2])*zs], l2 = ba[0]**2+ba[1]**2+ba[2]**2
    const rr = r1-r2, a2 = l2-rr*rr
    D.set([a[0],a[1],a[2]*zs,ba[0],ba[1],ba[2],r1,r2,q.k,zs,l2,rr,a2,1/l2],i*16)
    const pa = project(a), pb = project(b), r = Math.max(r1,r2)
    bounds.push({pa,pb,r,z:Math.max(pa[2],pb[2])+r})
  })
  let list = new Int32Array(n), count = 0, mat = 0
  // Round-cone distance (after Inigo Quilez), smooth-blended.
  function map(X,Y,Z) {
    const px = X*cy+Z*sy, pz = -X*sy+Z*cy
    let d = 1e3, best = 1e3
    for(let j=0;j<count;j++) {
      const i = list[j], o = i*16
      const zs = D[o+9], ux = px-D[o], uy = Y-D[o+1], uz = pz*zs-D[o+2]
      const bx = D[o+3], by = D[o+4], bz = D[o+5], l2 = D[o+10], rr = D[o+11], a2 = D[o+12], il2 = D[o+13]
      const y = ux*bx+uy*by+uz*bz, z = y-l2
      const vx = ux*l2-bx*y, vy = uy*l2-by*y, vz = uz*l2-bz*y
      const x2 = vx*vx+vy*vy+vz*vz, y2 = y*y*l2, z2 = z*z*l2
      const k = Math.sign(rr)*rr*rr*x2
      let e
      if(a2<=0) e = Math.min(Math.hypot(ux,uy,uz)-D[o+6],Math.hypot(ux-bx,uy-by,uz-bz)-D[o+7])
      else if(Math.sign(z)*a2*z2>k) e = Math.sqrt(x2+z2)*il2-D[o+7]
      else if(Math.sign(y)*a2*y2<k) e = Math.sqrt(x2+y2)*il2-D[o+6]
      else e = (Math.sqrt(x2*a2*il2)+y*rr)*il2-D[o+6]
      const cut = prims[i].cut
      if(cut) e = Math.max(e,cut.n[0]*px+cut.n[1]*Y-cut.d)
      if(e<best) { best = e; mat = prims[i].mat }
      const kk = D[o+8], h = Math.max(kk-Math.abs(d-e),0)/kk
      d = Math.min(d,e)-h*h*kk*.25
    }
    return d
  }
  const norm = (x,y,z) => { const l = Math.hypot(x,y,z); return [x/l,y/l,z/l] }
  const L = norm(.45,.8,.55), Hv = norm(L[0],L[1],L[2]+1), L2 = norm(-.75,.35,.45), H2 = norm(L2[0],L2[1],L2[2]+1)
  const hash = (x,y) => { const s = Math.sin(x*127.1+y*311.7)*43758.5453; return s-Math.floor(s) }
  const noise = (x,y) => {
    const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j, a = u*u*(3-2*u), b = v*v*(3-2*v)
    return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b
  }
  const T = 16
  for(let ty=0;ty<H;ty+=T) for(let tx=0;tx<W;tx+=T) {
    const mx = box.x0+(tx+T/2)/S, my = box.y1-(ty+T/2)/S
    let far = -1e3
    count = 0
    bounds.forEach((b,i)=>{
      const dx = b.pb[0]-b.pa[0], dy = b.pb[1]-b.pa[1]
      const h = clamp(((mx-b.pa[0])*dx+(my-b.pa[1])*dy)/(dx*dx+dy*dy+1e-9))
      if(Math.hypot(mx-b.pa[0]-dx*h,my-b.pa[1]-dy*h)<b.r+T*.75/S+7) { list[count++] = i; far = Math.max(far,b.z) }
    })
    if(!count) continue
    for(let py=ty;py<Math.min(H,ty+T);py++) for(let px=tx;px<Math.min(W,tx+T);px++) {
      const X = box.x0+(px+.5)/S, Y = box.y1-(py+.5)/S
      let Z = far+3, d = 0, hit = false
      for(let s=0;s<90 && Z>-75;s++) {
        d = map(X,Y,Z)
        if(d<.02) { hit = true; break }
        Z -= Math.max(d*.78,.02)
      }
      if(!hit) continue
      map(X,Y,Z)
      const m = mat, e = .12
      const q1 = map(X+e,Y-e,Z-e), q2 = map(X-e,Y-e,Z+e), q3 = map(X-e,Y+e,Z-e), q4 = map(X+e,Y+e,Z+e)
      let N = norm(q1-q2-q3+q4,-q1-q2+q3+q4,-q1+q2-q3+q4)
      let ao = 1
      for(const [h,w] of [[1.5,.22],[4,.1],[9,.04]]) ao -= w*Math.max(0,h-map(X+N[0]*h,Y+N[1]*h,Z+N[2]*h))
      ao = clamp(ao,.12)
      let sh = 1
      for(let s=2.5,j=0;j<9 && s<55;j++) {
        const v = map(X+L[0]*s,Y+L[1]*s,Z+L[2]*s)
        sh = Math.min(sh,6*v/s)
        if(sh<.02) break
        s += clamp(v,2,9)
      }
      sh = .25+.75*clamp(sh)
      const coat = m===0 ? noise(X*1.1+Y*.5,Y*5-X*1.2)-.5 : 0
      const fine = m===0 ? noise(X*3+Y,Y*9-X*3)-.5 : 0
      N = norm(N[0]+fine*.05,N[1]+coat*.05,N[2])
      const dot = (a,b) => Math.max(0,a[0]*b[0]+a[1]*b[1]+a[2]*b[2])
      const dif = dot(N,L)*sh, sp = dot(N,Hv), sp2 = dot(N,H2)
      const fre = (1-clamp(N[2]))**3, sky = .5+.5*N[1]
      const base = m===1 ? [.03,.022,.017] : m===2 ? [.02,.01,.006] : [.005,.0038,.0032]
      const gl = m===2 ? sp**60*1.6 : m===1 ? sp**14*.12 : (sp**7*.024+sp**26*.34)*(1+coat*.6)
      const spec = gl*sh, fill = sp2**10*.035
      const rgb = [1,.86,.7].map((w,i)=>
        base[i]*(.35+dif*1.7+sky*.7)*ao + w*spec*ao + [.8,.62,.42][i]*(fill+fre*.16*(.35+sky*.65))*ao)
      const o = (py*W+px)*4
      for(let i=0;i<3;i++) img[o+i] = 255*Math.pow(clamp(rgb[i]),1/2.2)
      img[o+3] = 255
    }
  }
}

function hair(c,rig,p,S) {
  let seed = 7
  const rnd = () => (seed = (seed*16807)%2147483647)/2147483647
  const at = P => { const q = project(P); return [(q[0]-box.x0)*S,(box.y1-q[1])*S] }
  const strand = (pts,w,color) => {
    const L = [], Rr = []
    pts.forEach((q,i)=>{
      const a = pts[Math.max(0,i-1)], b = pts[Math.min(pts.length-1,i+1)]
      const dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx,dy)||1, t = i/(pts.length-1)
      const r = w*S*Math.min(1,.55+t*2)*(1-t)**.7
      L.push([q[0]-dy/l*r,q[1]+dx/l*r]); Rr.unshift([q[0]+dy/l*r,q[1]-dx/l*r])
    })
    c.fillStyle = color
    c.beginPath()
    L.concat(Rr).forEach((q,i)=>i ? c.lineTo(q[0],q[1]) : c.moveTo(q[0],q[1]))
    c.fill()
  }
  const tint = (i,n) => {
    const v = i/n, r = rnd()
    return v<.45 ? '#0f0c0a' : r<.55 ? '#1a1512' : r<.8 ? '#2c231c' : r<.94 ? '#4a3a2c' : '#7a6146'
  }
  const tail = 420
  for(let i=0;i<tail;i++) {
    const u = rnd()*2-1, v = rnd(), len = 74+44*rnd(), ph = rnd()*.1
    const root = rig.R([-75-3*v,131+u*3,u*3]), pts = []
    for(let k=0;k<=18;k++) {
      const s = k/18
      const wave = (3+13*s)*s*Math.sin(tau*(p-s*.75-ph))
      const spread = u*(3+15*Math.sin(s*2.4))*Math.min(1,s*2.5)
      pts.push(at([root[0]-len*(s-.12*s*s),root[1]+13*Math.sin(s*2.6)-26*s*s*(.6+.6*v)+wave+spread,root[2]+u*4]))
    }
    strand(pts,.36+.3*rnd(),tint(i,tail))
  }
  const crest = [[46,150],[62,159],[82,169.5],[98,180],[110,188]]
  const mane = 460
  for(let i=0;i<mane;i++) {
    const g = rnd()*3.999, j = Math.floor(g), f = g-j, a = crest[j], b = crest[j+1]
    const z = rnd()*5-1.5, along = g/4, len = (25+20*rnd())*(1-.25*along), ph = rnd()*.14
    const root = rig.N([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f-1.5-Math.max(0,z)*.5,z]), pts = []
    const lift = rnd()
    for(let k=0;k<=12;k++) {
      const s = k/12, wave = (1.5+6*s)*s*Math.sin(tau*(p-s*.6-ph+along*.45))
      pts.push(at([root[0]-len*s*(1-.1*s),root[1]+(3+10*lift)*Math.sin(s*2.5)-(8+9*(1-lift))*s*s+wave,z+3*s]))
    }
    strand(pts,.3+.28*rnd(),tint(i,mane))
  }
  for(let i=0;i<60;i++) {
    const len = 13+10*rnd(), z = rnd()*6-2, lift = rnd(), root = rig.Hd([113+6*rnd(),189-rnd()*1.5,z]), pts = []
    for(let k=0;k<=9;k++) {
      const s = k/9
      pts.push(at([root[0]-len*s*.8,root[1]+(5+6*lift)*Math.sin(s*2.3)-3*s+3*s*Math.sin(tau*(p-s*.5-lift*.1)),z]))
    }
    strand(pts,.25+.2*rnd(),tint(i,60))
  }
  // Nostril, mouth and the reflection in the eye.
  const [nx,ny] = at(rig.Hd([162.2,155.6,6]))
  c.save(); c.translate(nx,ny); c.rotate(-.95); c.fillStyle = '#050403'
  c.beginPath(); c.ellipse(0,0,2.5*S,1.25*S,0,0,tau); c.fill(); c.restore()
  c.strokeStyle = '#050403'; c.lineWidth = .55*S; c.lineCap = 'round'
  c.beginPath()
  const m0 = at(rig.Hd([162,148.6,4])), m1 = at(rig.Hd([156,151.5,5])), m2 = at(rig.Hd([150,154.5,5]))
  c.moveTo(...m0); c.quadraticCurveTo(...m1,...m2); c.stroke()
  const [ex,ey] = at(rig.Hd([133.8,179.9,9]))
  c.fillStyle = '#fff4dc'; c.beginPath(); c.arc(ex,ey,.45*S,0,tau); c.fill()
}

function sprite(p,S) {
  const W = Math.round((box.x1-box.x0)*S), H = Math.round((box.y1-box.y0)*S)
  const cv = createCanvas(W,H), c = cv.getContext('2d'), img = c.createImageData(W,H), rig = build(p)
  shade(rig.prims,S,W,H,img.data)
  c.putImageData(img,0,0)
  hair(c,rig,p,S)
  return cv
}

function renderCycle(dir,frames,S) {
  fs.mkdirSync(dir,{recursive:true})
  const jobs = Math.min(8,require('node:os').cpus().length)
  return Promise.all([...Array(jobs)].map((_,w)=>new Promise((ok,bad)=>{
    new Worker(__filename,{workerData:{dir,frames,S,w,jobs}}).on('error',bad).on('exit',code=>code ? bad(new Error('worker '+code)) : ok())
  })))
}

if(!isMainThread && workerData?.jobs) {
  const {dir,frames,S,w,jobs} = workerData
  for(let i=w;i<frames;i+=jobs) fs.writeFileSync(path.join(dir,`${i}.png`),sprite(i/frames,S).toBuffer('image/png'))
}
module.exports = {renderCycle,box}

if(isMainThread && require.main===module) (async()=>{
  const {loadImage} = require('@napi-rs/canvas')
  const dir = path.join(__dirname,'prueba')
  console.time('ciclo')
  await renderCycle(dir,8,2.4)
  console.timeEnd('ciclo')
  const w = (box.x1-box.x0)*2, h = (box.y1-box.y0)*2, cv = createCanvas(w*2,h*4), c = cv.getContext('2d')
  c.fillStyle = '#fcf8ed'; c.fillRect(0,0,w*2,h*4)
  for(let i=0;i<8;i++) {
    const x = i%2*w, y = (i>>1)*h
    c.drawImage(await loadImage(path.join(dir,i+'.png')),x,y,w,h)
    c.fillStyle = '#b78b41'; c.fillRect(x,y+box.y1*2,w,1)
  }
  fs.writeFileSync(path.join(__dirname,'poses.png'),cv.toBuffer('image/png'))
})()
