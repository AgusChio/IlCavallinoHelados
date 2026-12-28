// Uso: node tele.cjs [--pantallas] — desde web/public/fondo.mp4 genera la versión liviana para teles y las fotos de respaldo.
const {execFileSync} = require('node:child_process'), fs = require('node:fs'), path = require('node:path')
const {pantallas,items} = require('../web/public/catalogo.js')
process.chdir(__dirname)
const FF = 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', pub = '../web/public', src = pub+'/fondo.mp4'
const run = (...a) => execFileSync(FF,['-loglevel','error','-y',...a],{stdio:'inherit'})
fs.mkdirSync(pub+'/fotos',{recursive:true})
for(const it of items) run('-ss',String(it.desde+(it.precio ? 1.65 : 1.3)),'-i',src,'-frames:v','1','-q:v','4',path.join(pub,'fotos',it.id+'.jpg'))
run('-ss',String(pantallas[0].fin-.1),'-i',src,'-frames:v','1','-q:v','4',pub+'/fotos/fondo.jpg')
const keys = [...items.map(it=>it.desde),...pantallas.map(p=>p.caballo)].sort((a,b)=>a-b)
const encode = (out,t0,t1) => run('-i',src,'-vf',`trim=${t0.toFixed(4)}:${(t1-.001).toFixed(4)},setpts=PTS-STARTPTS,fps=30`,'-frames:v',String(Math.round((t1-t0)*30)),'-c:v','libx264','-profile:v','high','-level','4.0','-pix_fmt','yuv420p','-crf','21','-preset','slow','-bf','2','-refs','3',
  '-maxrate','6M','-bufsize','6M','-g','60','-force_key_frames',keys.filter(t=>t>=t0-.001 && t<t1-.001).map(t=>Math.max(0,t-t0).toFixed(4)).join(),
  '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',`${pub}/${out}.mp4`)
if(!process.argv.includes('--pantallas')) encode('fondo-tv',0,pantallas[pantallas.length-1].fin)
for(const p of pantallas) encode('fondo-'+p.url,p.inicio,p.fin) // One video per screen.
console.log('listo')
