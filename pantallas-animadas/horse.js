// Galloping horse built from the logo silhouette (faces left). phase in cycles.
const HP={};for(const k in RIG)HP[k]=new Path2D(RIG[k]);
const loop=(K,p)=>{p=((p%1)+1)%1;const n=K.length;let i=n-1;for(let k=0;k<n;k++)if(p>=K[k][0])i=k;const g=j=>{const q=((j%n)+n)%n;return[K[q][0]+Math.floor(j/n),K[q][1]]};
 const[a,b,c,d]=[g(i-1),g(i),g(i+1),g(i+2)],h=c[0]-b[0],t=(p-b[0])/h,m1=(c[1]-a[1])/(c[0]-a[0])*h,m2=(d[1]-b[1])/(d[0]-b[0])*h;return(2*t**3-3*t*t+1)*b[1]+(t**3-2*t*t+t)*m1+(-2*t**3+3*t*t)*c[1]+(t**3-t*t)*m2};
const kf=(T,V)=>T.map((t,i)=>[t,V[i]]),FT=[0,.12,.25,.40,.55,.72,.88];
const FR={a:kf(FT,[34,3,-33,-26,14,52,50]),b:kf(FT,[0,0,6,72,108,74,14]),c:kf(FT,[26,46,-10,-50,-60,-38,4])};
const HI={a:kf(FT,[40,12,-24,-20,16,50,54]),b:kf(FT,[46,38,20,54,84,78,62]),c:kf(FT,[36,38,14,56,84,66,42]),d:kf(FT,[24,44,-14,-45,-50,-30,0])};
// smooth limb: joints -> Chaikin-rounded centreline with varying width, like the soft contours of the logo
function limb(g,x,y,seg,w0){let q=[[x,y,w0]];for(const[a,L,w]of seg){const r=a*Math.PI/180,p=q[q.length-1];q.push([p[0]-Math.sin(r)*L,p[1]+Math.cos(r)*L,w])}
 for(let k=0;k<3;k++){const o=[q[0]];for(let i=0;i<q.length-1;i++){const m=t=>q[i].map((v,j)=>v+(q[i+1][j]-v)*t);if(i)o.push(m(.22));if(i<q.length-2)o.push(m(.78))}o.push(q[q.length-1]);q=o}
 g.beginPath();for(let i=0;i<q.length;i++){const[X,Y,w]=q[i];g.moveTo(X+w/2,Y);g.arc(X,Y,w/2,0,7);if(i){const[A,B,v]=q[i-1],d=Math.hypot(X-A,Y-B)||1,nx=-(Y-B)/d,ny=(X-A)/d;g.moveTo(A+nx*v/2,B+ny*v/2);g.lineTo(A-nx*v/2,B-ny*v/2);g.lineTo(X-nx*w/2,Y-ny*w/2);g.lineTo(X+nx*w/2,Y+ny*w/2);g.closePath()}}g.fill('nonzero')}
const LP={fn:[80,-26,-26],ff:[16,-64,-64],hn:[-20,-85,5,5],hf:[40,-50,60,60]};// joint angles read from the logo
const bl=(A,B,t)=>A.map((v,i)=>v+(B[i]-v)*t);
function front(g,p,k0,z){const a=loop(FR.a,p),k=a-loop(FR.b,p),h=k+loop(FR.c,p),A=bl([a,k,h],LP[k0],z);limb(g,800,1350,[[A[0]*.9,160,165],[A[0],190,100],[A[1],235,80],[A[2],72,76],[A[2],52,88]],250)}
function hind(g,p,k0,z){const a=loop(HI.a,p),k=a-loop(HI.b,p),c=k+loop(HI.c,p),h=c+loop(HI.d,p),A=bl([a,k,c,h],LP[k0],z);limb(g,1575,1330,[[A[0],290,205],[A[1],255,104],[A[2],250,82],[A[3],72,78],[A[3],52,90]],350)}
// exact logo silhouette, centred at X,Y
function exact(g,X,Y,s,rot,col){g.save();g.translate(X,Y);g.rotate(rot*Math.PI/180);g.scale(s*1.0479,s*1.0479);g.translate(-OFI.w/2,-OFI.h/2);g.fillStyle=col;g.fill(LOGOH,'evenodd');g.restore()}
const LOGOH=new Path2D(OFI.horse);
// z: 1 = rearing pose of the logo, 0 = full gallop. Same centre and scale as exact()
function gallop(g,X,Y,s,ph,z,col){g.save();g.translate(X,Y);const w=2*Math.PI,f=1-z,bob=-46*Math.cos(w*(ph-.86))*f,pit=5*Math.sin(w*(ph-.05))*f;
 g.rotate((40*z-pit)*Math.PI/180);g.scale(s,s);g.translate(0,bob);g.translate(-1226.5,-1217.5);
 const rot=(k,x,y,d)=>{g.save();g.translate(x,y);g.rotate(d*Math.PI/180);g.translate(-x,-y);g.fill(HP[k]);g.restore()};
 g.fillStyle=col;front(g,ph-.30,'ff',z);hind(g,ph,'hf',z);const nd=5*Math.sin(w*(ph-.2));
 rot('tail',1660,1170,(-6+9*Math.sin(w*(ph-.3)))*f);g.fill(HP.body);
 g.save();g.translate(930,1230);g.rotate((-7+nd)*f*Math.PI/180);g.translate(-930,-1230);g.fill(HP.neck);rot('head',720,660,(12-nd*.7)*f);g.restore();
 hind(g,ph-.11,'hn',z);front(g,ph-.44,'fn',z);g.restore()}
