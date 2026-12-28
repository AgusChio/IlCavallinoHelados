// Uso: node tele.cjs — desde web/public/fondo.mp4 genera la versión liviana para teles y las fotos de respaldo.
const {execFileSync} = require('node:child_process'), fs = require('node:fs'), path = require('node:path')
const {pantallas,items} = require('../web/public/catalogo.js')
process.chdir(__dirname)
const FF = 'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', pub = '../web/public', src = pub+'/fondo.mp4'
const run = (...a) => execFileSync(FF,['-loglevel','error','-y',...a],{stdio:'inherit'})
fs.mkdirSync(pub+'/fotos',{recursive:true})
for(const it of items) run('-ss',String(it.desde+(it.precio ? 1.65 : 1.3)),'-i',src,'-frames:v','1','-q:v','4',path.join(pub,'fotos',it.id+'.jpg'))
run('-ss',String(pantallas[0].fin-.1),'-i',src,'-frames:v','1','-q:v','4',pub+'/fotos/fondo.jpg')
const keys = [...items.map(it=>it.desde),...pantallas.map(p=>p.caballo)].sort((a,b)=>a-b).map(t=>t.toFixed(4)).join()
run('-i',src,'-r','30','-c:v','libx264','-profile:v','high','-level','4.0','-pix_fmt','yuv420p','-crf','21','-preset','slow','-bf','2','-refs','3',
  '-maxrate','6M','-bufsize','6M','-g','60','-force_key_frames',keys,'-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-movflags','+faststart',pub+'/fondo-tv.mp4')
console.log('listo')
