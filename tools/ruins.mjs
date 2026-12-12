// Original art for Last Spark. Run with "node tools/ruins.mjs".
// All coordinates, silhouettes, animation keys and shades are authored below.
// No image inputs, external artwork, native modules or build-time dependencies.
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const dest=fileURLToPath(new URL('../sprites/',import.meta.url));
mkdirSync(dest,{recursive:true});
const sin=Math.sin, cos=Math.cos, floor=Math.floor, R=Math.round;
const TAU=Math.PI*2;
function bytes(n) {
  const out=Buffer.alloc(4);
  out.writeUInt32BE(n>>>0);return out;
}
function chunk(type,buf) {
  const body=Buffer.concat([Buffer.from(type),buf]);
  let crc=0xffffffff;
  for(const x of body) {
    crc^=x;
    for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return Buffer.concat([bytes(buf.length),body,bytes(~crc)]);
}
let image,width,height,cx,cy,frameSize;
const colors=new Map();
function create(w,h) {width=w;height=h;image=new Uint32Array(w*h);cx=0;cy=0;frameSize=0;}
function save(name,scale=1) {
  const w=width*scale,h=height*scale;
  const pix=Buffer.alloc(h*(4*w+1));
  for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
    const color=image[floor(x/scale)+floor(y/scale)*width];
    pix.writeUInt32BE(color,(4*w+1)*y+1+4*x);
  }
  const head=Buffer.concat([bytes(w),bytes(h),Buffer.from([8,6,0,0,0])]);
  const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),
    chunk('IDAT',deflateSync(pix,{level:9})),chunk('IEND',Buffer.alloc(0))]);
  writeFileSync(dest+name+'.png',png);
}
function ink(col) {
  if(typeof col==='number')return col;
  if(!colors.has(col))colors.set(col,parseInt(col+'ff',16)>>>0);
  return colors.get(col);
}
function px(x,y,col) {
  x=R(x)+cx;y=R(y)+cy;
  if(frameSize && (floor(x/frameSize)!==floor(cx/frameSize)||floor(y/frameSize)!==floor(cy/frameSize))) {
    throw new Error('Sprite drawing crossed cell boundary at '+[x-cx,y-cy]);
  }
  if(x>=0&&x<width&&y>=0&&y<height)image[x+y*width]=ink(col);
}
function box(x,y,w,h,col) {
  for(let v=0;v<h;v++)for(let u=0;u<w;u++)px(x+u,y+v,col);
}
function line(x,y,u,v,col,r=0) {
  const n=Math.max(1,Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y))));
  for(let k=0;k<=n;k++)box(x+(u-x)*k/n-r,y+(v-y)*k/n-r,2*r+1,2*r+1,col);
}
function path(points,col,r=0) {
  for(let k=2;k<points.length;k+=2)line(points[k-2],points[k-1],points[k],points[k+1],col,r);
}
function dot(x,y,r,col,ry=r) {
  for(let v=-ry;v<=ry;v++)for(let u=-r;u<=r;u++){
    if(u*u/((r+.15)**2)+v*v/((ry+.15)**2)<=1)px(x+u,y+v,col);
  }
}
function shape(a,col,border) {
  const ys=a.filter((_,i)=>i%2);
  for(let y=floor(Math.min(...ys));y<=Math.max(...ys);y++){
    const xs=[];
    for(let i=0;i<a.length;i+=2) {
      const j=(i+2)%a.length;
      if((a[i+1]>y)!==(a[j+1]>y))xs.push(a[i]+(y-a[i+1])*(a[j]-a[i])/(a[j+1]-a[i+1]));
    }
    xs.sort((a,b)=>a-b);
    for(let k=1;k<xs.length;k+=2)line(xs[k-1],y,xs[k],y,col);
  }
  path([...a,a[0],a[1]],border||col);
}
let seed=129;
function roll(n) {
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return floor(n*seed/4294967296);
}
function tint(hex,n) {
  let k=0;
  for(let i=0;i<6;i+=2) k=(k<<8)|Math.max(0,Math.min(255,parseInt(hex.slice(i,i+2),16)+n));
  return ((k<<8)|255)>>>0;
}
function flags(raised) {
  create(48,48);
  const [gap,top,lite,base,dim,murk]=raised
    ? ['455c6a','b2c7c5','94abb3','81919e','687682','566271']
    : ['10212c','4c646b','3b535d','283846','1c2b3a','172532'];
  box(0,0,48,48,gap);
  for(let j=0;j<2;j++) {
    const span=j===0?[20,28]:[29,19];
    let x=0;
    for(const w of span){
      const y=j*24;
      const n=roll(14)-7;
      for(let u=0;u<w-1;u++) for(let v=0;v<23;v++) {
        const corner=Math.min(u,w-2-u)+Math.min(v,22-v);
        if(corner<1+roll(2))continue;
        const tone=v===0?top:v===1||u===0?lite:v===22?murk:u===w-2||v===21?dim:base;
        px(x+u,y+v,tint(tone,n+roll(13)-6+floor((u-v)/5)));
      }
      for(let k=0;k<13;k++){
        const u=x+3+roll(w-7),v=y+3+roll(17);
        px(u,v,tint(base,n-11));px(u,v+1,tint(base,n+9));
      }
      const u=x+4+roll(w-8);
      if(roll(3)!==0){
        path([u,y,u+2,y+2,u+2,y+4,u+4,y+6],dim);
        path([u+1,y+2,u+1,y+4,u+3,y+6],tint(base,17));
      }
      if(roll(3)===1){
        for(let k=0;k<18;k++)px(x+roll(w),y+20+roll(5),['1e4842','34604a','47704e'][roll(3)]);
      }
      x+=w;
    }
  }
  save(raised?'tile_raised':'tile_floor');
}
function hot() {
  create(48,48);
  const nodules=Array.from({length:22},()=>[roll(48),roll(48)]);
  for(let x=0;x<48;x++) for(let y=0;y<48;y++){
    let a=999,b=999;
    for(const [u,v] of nodules){
      const dx=Math.abs(x-u),dy=Math.abs(y-v);
      const d=Math.hypot(Math.min(dx,48-dx),Math.min(dy,48-dy));
      if(d<a){b=a;a=d}else if(d<b)b=d;
    }
    const f=b-a+sin((y+x)*.6)*.44;
    const c=f<.36?'fff29d':f<1.1?'ffae29':f<2.1?'ff6025':f<3.5?'e83219':
      a<2?'5c1320':a<4?'97162b':'be201d';
    px(x,y,tint(c,roll(23)-11));
  }
  save('tile_hot');
}
function stream() {
  create(48,48);
  for(let y=0;y<48;y++) for(let x=0;x<48;x++){
    const q=sin(y*.75+sin(x*TAU/48)*.8)+cos(y*.33+x*TAU/24);
    px(x,y,tint(q>1.75?'56d6ca':q>.9?'208dae':q<-.68?'074563':'106d8a',roll(15)-7));
  }
  for(let k=0;k<19;k++){
    const x=roll(48), y=roll(48);
    path([x,y,x+roll(4)+2,y,x+7,y-1],roll(2)?'63d5d0':'0e516f');
  }
  save('tile_stream');
}
function vent() {
  create(48,48);
  for(let i=0;i<4;i++)box(i,i,48-2*i,48-2*i,['0c1621','856f5d','5b5049','32404b'][i]);
  for(const [r,col] of [[20,'182331'],[19,'8f8171'],[18,'66594c'],[16,'211d2c'],[15,'100f1d']])dot(24,24,r,col);
  for(let i=-2;i<=2;i++) {
    const x=24+i*6,y=Math.floor(Math.sqrt(16*16-i*i*36));
    box(x-2,24-y,4,2*y+1,'463741');box(x-2,24-y,2,2*y,'776154');
    box(x-2,24-y,4,1,'bc9665');
  }
  for(const x of [6,41])for(const y of [6,41]){
    dot(x,y,3,'101522');dot(x,y,2,'95745d');px(x-1,y-1,'dcbb83');
  }
  save('tile_vent');
}
function cap(){
  create(48,48);
  for(const [i,color] of ['152537','2b424f','647581','a2aaa1','566d7a','354c5d','718389'].entries()){
    const n=i+4,m=47-n,d=6;
    shape([n+d,n,m-d,n,m,n+d,m,m-d,m-d,m,n+d,m,n,m-d,n,n+d],color);
  }
  for(let i=0;i<50;i++) px(11+roll(26),12+roll(25),roll(2)?'64777f':'7d9096');
  for(let i=0;i<4;i++) {
    const a=TAU*i/4;
    const p=(x,y)=>[23.5+x*cos(a)-y*sin(a),23.5+y*cos(a)+x*sin(a)];
    path([...p(-9,-4),...p(-9,-9),...p(-4,-9)],'a7b8b4');
    path([...p(-8,-4),...p(-8,-8),...p(-4,-8)],'304558');
  }
  save('tile_pillar');
}
flags(false);flags(true);hot();stream();vent();cap();

// Automata share a dark, blued steel shell. Silhouette and lit components
// distinguish each chassis, even without the health bars and attack effects.
const K='100f20',I='221e35',B='403951',M='686481',L='a7a0b5',A='e4dfd7',F='ffffeb';
const palettes={
  rose:['6d1640','bf2050','fa3769','ffa094'],
  plum:['521d73','9837b3','df69ee','ffbee9'],
  lime:['175040','2b9256','89ed5f','edff9d'],
  spark:['833518','ca5b12','ffae28','fff5a1'],
  scarlet:['791f27','cc2429','ff4836','ffb65b'],
  jade:['125045','198974','43e68c','c1ff9a'],
  amethyst:['422978','7642b9','ab7aff','edc4ff'],
};
const orient=[[0,1],[-1,0],[1,0],[0,-1]];
const signs=[-1,1];
let dx,dy,f,accent,bob,pose;
function disc(x,y,r,high=L) {
  dot(x,y,r,K); dot(x,y,r-1,B);dot(x,y-1,r-2,high);
  dot(x,y,r-2,M);dot(x,y,r-3,I);
}
function optic(x,y,r) {
  dot(x,y,r+1,K); dot(x,y,r,accent[0]);dot(x,y,r-1,accent[2]);
  if(r>2)dot(x,y,r-2,accent[3]);
  px(x-1,y-1,F);px(x,y,F);
}
function slab(x,y,w,h,tone=M,high=L,shade=B) {
  const a=x+w-1,b=y+h-1;
  shape([x+2,y,a-2,y,a,y+2,a,b-2,a-2,b,x+2,b,x,b-2,x,y+2],tone,K);
  line(x+2,y+1,a-2,y+1,high);
  line(x+1,y+2,x+1,b-2,high);
  line(x+2,b-1,a-2,b-1,shade);
  line(a-1,y+2,a-1,b-2,shade);
}
function rivet(x,y) {dot(x,y,2,K);dot(x,y,1,L);px(x,y,B);}
function joint(x,y,u,v) {
  line(x,y,u,v,K,2);line(x,y,u,v,B,1);line(x,y-1,u,v-1,L);
}
function lit(x,y,u,v) {
  line(x,y,u,v,K,1);line(x,y,u,v,accent[2]);px(x,y,accent[3]);
}
function sight(x,y,w) {
  box(x-w,y-1,2*w+1,4,K);box(x-w+1,y,2*w-1,2,accent[1]);
  box(x-w+1,y,2*w-1,1,accent[3]);px(x,y,F);
}
function vents(x,y,n) {
  for(let i=0;i<n;i++) {
    box(x-3,y+i*2,7,1,K);box(x-2,y+i*2,3+i%2*2,1,accent[i%2]);
  }
}
function legs(gap=6,base=12) {
  for(const s of signs) {
    const k=(f+(s===1?0:2))%4;
    const x=s*gap+dx*[-2,0,2,0][k];
    const y=base+(dy||1)*[-1,0,1,0][k]-(k===1?3:0);
    joint(2*s,3,x,y-3);
    slab(x-3,y-4,7,6,M,L,I);
    line(x-2,y-1,x+2,y-1,I);
    px(x+s,y,accent[2]);
  }
}
function claw(x,y,s,open) {
  const m=open?2:0;
  shape([x,y-4,x+s*3,y-2,x+s*3,y+3,x+s,y+6,x+s,y+1,x-s*2,y+5,x-s*2,y+1,x-s*3,y-2],M,K);
  path([x+s,y-2,x+s*2,y,x+s*2,y+2],A);
  lit(x-s,y-1,x-s,y+1);
  line(x-s*2,y+3,x-s*(m+1),y+5,L);
}
// Heavy insect with split carapace, pink chevron visor and paired pincers.
function corrupted() {
  accent=palettes.rose;
  const t=bob-1;
  for(const s of signs) for(let k=0;k<3;k++){
    const x=s*(11+((k+f)%2)), y=-5+k*5+pose*s;
    path([s*5,y,x,y-2,s*14,y+2],K,1);
    path([s*5,y,x,y-2,s*14,y+2],L);
    dot(x,y-2,1,B);px(x,y-2,accent[2]);
  }
  for(const s of signs){
    shape([s*2,t-5,s*10,t-12,s*8,t-4],M,K);
    px(s*9,t-10,A);
    if(dy<=0)claw(s*9+dx,t+2+pose*s,s,bob);
  }
  disc(0,t,10);
  for(const s of signs) {
    shape([s,t-9,s*6,t-9,s*9,t-5,s*9,t+1,s*5,t+6,s*3,t+3],M,K);
    path([s*2,t-8,s*5,t-8,s*8,t-5],L);line(s*5,t-7,s*7,t-5,A);
    line(s*8,t-2,s*6,t,accent[2]);
  }
  if(dy>=0)for(const s of signs)claw(s*10,t+6+pose*s,s,bob);
  const x=dx*4,y=t+dy*4;
  slab(x-6,y-5,13,11,B,L,I);
  for(const s of signs)lit(x+s*4,y-1,x+s,y+1);
  optic(x,y+1,2);box(x-2,y+4,5,1,I);
}
// A low battering head carried by armored shins. Long ivory horns lead the
// charge in whichever direction the head is facing.
function ram() {
  accent=palettes.amethyst;
  legs(7,12);
  const t=bob-2;
  slab(-9,t-6,19,13,B,M,I);
  for(const s of signs) {
    const x=s*9,y=t-3;
    disc(x,y,5);rivet(x,y);
    if(!dx) {
      shape([s*4,t-1,s*11,t-1,s*14,t-7,s*12,t-12,s*10,t-6,s*6,t-6],'a896c6',K);
      path([s*6,t-5,s*11,t-5,s*12,t-9],'efe5d9');
      line(s*9,t-4,s*10,t-2,'706083');
    }else if(s===dx){
      shape([s*3,t-3,s*10,t-7,s*11,t-10,s*5,t-9,s*14,t-11,s*12,t-6,s*6,t+1],'a896c6',K);
      line(dx*6,t-8,dx*12,t-10,'efe5d9');
    }
    slab(s*9-4,t+2,9,7,M,L,B);
    lit(s*9-2,t+5,s*9+2,t+5);
  }
  const x=dx*4,y=t+dy*3;
  shape([x-6,y-4,x-3,y-8,x+3,y-8,x+6,y-4,x+5,y+3,x+3,y+7,x-3,y+7,x-5,y+3],B,K);
  for(const s of signs) {
    shape([x,y-5,x+2*s,y-7,x+6*s,y-4,x+4*s,y-1,x,y+1],M,K);
    line(x+2*s,y-6,x+5*s,y-4,A);
    lit(x+3*s,y,x+s,y+2);
  }
  box(x-2,y+4,5,2,L);px(x-1,y+5,I);px(x+1,y+5,I);
  if(dx) {
    shape([x,y-1,x+dx*5,y-1,x+dx*10,y+2,x+dx*4,y+3,x,y+5],L,K);
    line(x+dx*2,y,x+dx*7,y+1,A);
  }
}
// Two spinning gimbals above a small walking tripod.
function pulse() {
  accent=palettes.lime; const y=bob-2;
  for(const s of signs){
    const x=s*(10+pose);
    joint(s*4,y+1,x,7);joint(x,7,x+s,11);
    rivet(x,7);box(x-2,12,5,2,I);
    joint(s*5,y-2,s*11,y-6);
    slab(s*11-3,y-9,7,14,B,L,I);
    for(let k=0;k<3;k++)lit(s*11-1,y-6+3*k,s*11+1,y-6+3*k);
  }
  slab(-4,y+5,9,11);vents(0,y+8,3);
  disc(0,y,9);
  for(let n=0;n<4;n++) {
    const a=(n+f*.25)*Math.PI/2;
    for(let i=0;i<9;i++) {
      const b=a+i*.125;
      px(cos(b)*7,y+sin(b)*7,accent[2]);
      px(cos(b)*6,y+sin(b)*6,i<4?accent[3]:accent[1]);
    }
  }
  optic(dx*2,y+dy*2,3+bob);
}
function surge() {
  accent=palettes.spark;
  const t=bob-2;
  for(const s of signs) {
    const y=t+pose*2;
    shape([s*4,t-4,s*13,y-10,s*12,y-3,s*8,y+2,s*14,y+1,s*12,y+7,s*5,t+10],B,K);
    path([s*5,t-3,s*12,y-8,s*10,y-3],L);
    path([s*6,t-2,s*10,y-5,s*7,y+5,s*12,y+3,s*8,y+8],accent[2]);
    line(s*11,y+4,s*9,y+6,accent[3]);
  }
  shape([-5,t+1,5,t+1,3,t+10,0,t+15,-3,t+10],M,K);
  for(let i=0;i<3;i++)box(-3+i,t+6+i*3,7-2*i,2,accent[i]);
  const x=dx*3,y=t+dy*2;
  for(const s of signs) {
    line(x+s,y-4,x+s*5,y-9,I,1);px(x+s*5,y-9,accent[3]);
  }
  disc(x,y,7);sight(x,y,5);
  for(let i=0;i<4;i++)px(x+1-Math.floor(i/2),y+2+i,accent[3-i%2]);
}
function invis() {
  accent=palettes.plum;
  const u=dx*2,t=bob+dy*2;
  for(let i=0;i<3;i++) {
    const a=i*TAU/3+f*.14-.4;
    const x=cos(a)*11,y=sin(a)*11;
    const p=(r,k)=>[cos(a+k)*r,sin(a+k)*r];
    shape([...p(10,-.73),...p(15,0),...p(10,.75),...p(8,.59),...p(10,0),...p(8,-.6)],M,K);
    path([...p(10,-.53),...p(13,0),...p(10,.52)],accent[2]);
    px(x,y,accent[3]);
  }
  shape([u,t-9,u+6,t-1,u+5,t+3,u,t+9,u-5,t+3,u-6,t-1],I,K);
  for(const s of signs){
    shape([u,t-7,u+s*5,t,u,t+7],s===1?B:M);
    path([u+s,t-5,u+s*3,t-1,u+s,t+4],accent[1]);
  }
  optic(u,t,2);px(u,t-7,F);
}

function tread(x,y,w,h) {
  slab(x,y,w,h,B,M,I);
  for(let j=1;j<h-2;j+=3){
    const u=y+j+(f%3);
    if(u>=y+h-1)continue;
    box(x+1,u,w-2,1,K);
    box(x+2,u+1,w-4,1,L);
  }
}
function drill(x,y,s) {
  joint(x-s*5,y,x,y-2);
  disc(x,y-1,4);
  shape([x-4,y,x+4,y,x+3,y+4,x,y+9,x-3,y+4],L,K);
  for(let n=0;n<3;n++){
    const u=(n+f*.5)%3;
    const w=3-floor(u);
    line(x-w,y+2*u+1,x+w,y+2*u,I);
    line(x-w+1,y+2*u+2,x+w,y+2*u+1,A);
  }
}
function miner(){
  accent=palettes.spark;
  const t=bob-1;
  for(const s of signs)tread(s*7-4,-1,9,14);
  slab(-7,t-9,15,20,M,L,I);
  for(let n=0;n<5;n++) {
    line(-6+3*n,t+5,-5+3*n,t+7,'eeb240');
    px(-6+3*n,t+6,'975426');
  }
  const x=dx*3,y=t+dy*2;
  slab(x-7,y-7,15,12,B,L,I);
  slab(x-8,y-9,17,7,'c88126','ffcb67','96512f');
  box(x-8,y-4,17,2,K);
  optic(x,y-5,2);
  sight(x,y,5);
  for(const s of signs) drill(s*10+dx,t+3+s*pose,s);
}
function sniper(){
  accent=palettes.scarlet;
  const t=-2+bob;
  for(const s of signs) {
    joint(2*s,t-1,11*s,t-5+s*pose);
    const y=t+s*pose;
    shape([s*8,y,s*12,y-8,s*14,y-8,s*14,y+2,s*10,y+9,s*6,y+11,s*8,y+3],B,K);
    path([s*9,y-1,s*13,y-7,s*13,y-1],L);
    line(s*11,y+1,s*8,y+8,accent[2]);
    box(s*12-1,y-4,3,3,accent[1]);
  }
  shape([-4,t-1,-3,t+12,0,t+15,3,t+12,4,t-1],B,K);
  for(let k=0;k<3;k++)box(-2+k,t+6+2*k,5-2*k,1,accent[k+1]);
  disc(0,t,8);
  const x=dx*2,y=t+dy*2;
  // Projected focus barrel. Thin sights travel with its direction.
  joint(x,y,x+dx*9,y+dy*8);
  if(dx) {
    box(x+dx*8-2,y-3,5,7,K);
    box(x+dx*8-1,y-2,3,5,'75546a');
    line(x+dx*11,y-2,x+dx*11,y+2,accent[2]);
  }else {
    box(x-3,y+dy*8-2,7,5,K);
    line(x-2,y+dy*8,x+2,y+dy*8,L);
    line(x-2,y+dy*9,x+2,y+dy*9,accent[2]);
  }
  optic(x,y,4);
  for(const s of signs) {
    line(x+s*6,y,x+s*4,y,K);
    line(x,y+s*6,x,y+s*4,K);
  }
  px(x+1,y,F);
}
function spinner(){
  accent=palettes.rose;
  for(let k=0;k<5;k++) {
    const a=(k+f*.25)*TAU/5;
    const p=(r,s)=>[r*cos(a)-s*sin(a),r*sin(a)+s*cos(a)];
    const outline=[...p(3,-2),...p(9,-5),...p(14,-1),...p(12,7),...p(10,2),...p(4,3)];
    shape(outline,M,K);
    path([...p(5,-2),...p(9,-4),...p(13,-1),...p(12,4)],A);
    shape([...p(5,-1),...p(9,-2),...p(11,0),...p(6,1)],accent[1]);
    line(...p(8,0),...p(10,0),accent[3]);
  }
  disc(0,0,7);
  for(const s of signs) {px(s*5,0,accent[3]);px(0,s*5,accent[3]);}
  optic(dx*2,dy*2,3);
}
function shield(){
  accent=palettes.spark;
  const t=bob-2;
  legs(5,12);
  slab(-8,t-5,17,15);
  for(const s of signs)slab(s*9-4,t-4,9,8,L,A,B);
  const x=dx*2;
  slab(x-6,t-10,13,12,M,L,I);
  sight(x,t-4,4);
  shape([x-2,t-9,x,t-12,x+2,t-9,x,t-5],'efbb54',K);
  const w=dx?4:11;
  const u=dx*10, y=t+(dy<0?1:3);
  shape([u-w,y-2,u-2,y-4,u+2,y-4,u+w,y-2,u+w,y+8,u,y+12,u-w,y+8],M,K);
  for(const s of signs){
    path([u,y+11,u+(w-1)*s,y+7,u+(w-1)*s,y-1,u,y-3],A);
    shape([u,y+9,u+(w-2)*s,y+6,u+(w-2)*s,y,u,y-2],s>0?I:B);
    path([u,y+7,u+(w-2)*s,y+4,u+(w-2)*s,y+3],'cc8a42');
  }
  if(!dx) {
    shape([u,y-2,u+4,y+2,u,y+7,u-4,y+2],accent[2],K);
    px(u,y,F);
    for(const s of signs)rivet(u+s*7,y+2);
  }else {
    line(u,y,u,y+5,accent[2]);
    slab(-dx*5-3,t+1,7,9,B,M,I);
    rivet(-dx*5,t+5);
  }
}
function splitter() {
  accent=palettes.jade;
  const t=bob-1;
  legs(5,12);
  for (const s of signs) {
    const x=s*(6+bob),y=t+pose*s;
    path([x,y-4,x+s*2,y-9,x+s*5,y-11],I,1);
    px(x+s*5,y-11,accent[2]);
    disc(x,y,8);
    path([x-4,y-4,x,y-6,x+4,y-4],accent[2]);
    path([x-4,y+4,x,y+6,x+4,y+4],accent[1]);
    optic(x+2*dx,y+dy,3);
  }
  box(-1,t-6,3,13,K);
  for(let i=0;i<4;i++)box(-1,t-5+3*i,3,2,accent[(f+i)%4]);
}

// The two colossi use a larger grid, with mechanics that remain legible when
// scaled to phone size. Their fire pattern and molten footsteps are live FX.
function cannon(x,y,length,d) {
  const q=(u,v)=>[x+dx*u-dy*v,y+dy*u+dx*v];
  const p=(a,b,w,tone,border=K)=>shape([...q(a,-w),...q(b,-w),...q(b,w),...q(a,w)],tone,border);
  p(0,length,d,B);
  line(...q(1,-d+1),...q(length-1,-d+1),L);
  line(...q(1,1),...q(length-1,1),I);
  p(2,5,d+1,M);
  line(...q(3,-d),...q(3,-1),A);
  p(length-4,length,d+1,M);
  line(...q(length-3,-d),...q(length-3,0),L);
  line(...q(length,-d+1),...q(length,d-1),accent[2]);
  px(...q(length,0),F);
}
function colossus(){
  accent=palettes.scarlet;
  const t=bob-1;
  for(const s of signs) {
    tread(s*19-7,t-14,15,34);
    slab(s*22-6,t-18,13,12,M,L,I);
    for(let k=0;k<4;k++)lit(s*22-2,t-15+2*k,s*22+2,t-15+2*k);
    slab(s*22-6,t+9,13,14,M,L,I);
    for(let k=0;k<3;k++)lit(s*22-2,t+12+3*k,s*22+2,t+12+3*k);
  }
  disc(0,t,23);
  for(let n=0;n<12;n++){
    const a=n*TAU/12;
    const p=(r,h)=>[r*cos(a)-h*sin(a),t+r*sin(a)+h*cos(a)];
    shape([...p(16,-3),...p(21,-4),...p(22,3),...p(17,4)],M,K);
    line(...p(21,-3),...p(21,2),L);
    px(...p(19,0),accent[(n+f)%4]);
  }
  for(const s of signs){
    const a=-dy*13*s,b=dx*13*s+t;
    cannon(a,b,24-(3-f)%3,3);
    disc(a,b,6);rivet(a,b);
  }
  const x=dx*3,y=t+dy*3;
  disc(x,y,16);
  for(let n=0;n<8;n++){
    const a=(n+f*.25)*TAU/8;
    for(let k=0;k<6;k++)px(x+cos(a+k*.091)*12,y+sin(a+k*.091)*12,accent[k%3+1]);
  }
  cannon(x,y,24-bob*3,5);
  disc(x,y,10);
  optic(x,y,7);
  for(const s of signs) {
    line(x+s*9,y-2,x+s*9,y+2,A);
    line(x-2,y+s*9,x+2,y+s*9,A);
  }
}
function kiln(){
  accent=palettes.spark;
  const t=bob;
  for(const s of signs){
    const x=s*12,y=t+19+s*pose;
    joint(s*7,t+3,x,y);
    slab(x-7,y-4,15,12,B,M,I);
    line(x-5,y+1,x+5,y+1,'b55032');line(x-5,y+2,x+5,y+2,K);
    for(let k=-1;k<=1;k++)box(x+4*k-1,y+4,3,3,M);
    const u=s*11;
    slab(u-5,t-21,11,17,B,L,I);
    slab(u-7,t-22,15,6,M,L,B);
    for(let i=-4;i<=4;i++){
      const n=2+R((cos(i*2+s*f*1.57)+1)*2)+4-Math.abs(i);
      box(u+i,t-20-n,1,n,'cc3923');
      box(u+i,t-19-floor(n*.7),1,floor(n*.7),'ff9227');
      box(u+i,t-19-floor(n*.4),1,floor(n*.4),'ffe174');
    }
    const j=s*24,k=t+6+pose*s+(s===dx?3:-1);
    joint(s*11,t-1,j,k);disc(j,t-5,7);
    optic(j,t-5,3);
    slab(j-6,k-6,13,16,B,M,I);
    for(let n=0;n<3;n++)lit(j-3,k-2+n*3,j+3,k-2+n*3);
    for(let i=-1;i<=1;i++) {
      const a=j+4*i;
      shape([a-2,k+7,a+2,k+7,a+1,k+14,a-1,k+12],M,K);
      line(a,k+9,a,k+12,'d98245');
    }
  }
  disc(0,t,19);
  for(const s of signs) {
    shape([s*2,t-13,s*14,t-15,s*19,t-8,s*17,t+12,s*11,t+16,s*9,t+3],B,K);
    path([s*3,t-12,s*14,t-14,s*18,t-8],L);
    path([s*14,t+12,s*13,t+6,s*16,t+4,s*13,t-1,s*16,t-3],accent[2]);
    rivet(s*15,t-8);
  }
  const x=dx*5,y=t+dy*3;
  slab(x-11,y-2,23,18,M,L,I);
  slab(x-9,y,19,14,'3d1830','bc5928','74332a');
  for(let k=-2;k<=2;k++){
    const n=8+(k+f)%3;
    box(x+k*3-1,y+12-n,2,n,'fc5023');
    box(x+k*3-1,y+12-floor(n*.7),2,floor(n*.7),'ffa923');
    box(x+k*3-1,y+10,2,2,'ffe877');
  }
  slab(x-10,y-14,21,14,B,L,I);
  for(const s of signs) {
    shape([x+s,y-9,x+9*s,y-13,x+8*s,y-7,x+3*s,y-5],M,K);
    line(x+7*s,y-6,x+2*s,y-4,'ffe863');
    line(x+7*s,y-5,x+2*s,y-3,'fe5524');
  }
  box(x-1,y-13,3,7,'b95729');line(x,y-12,x,y-8,'ffd358');
}

const automata={corrupted,ram,pulse,surge,invis,miner,sniper,spinner,shield,splitter,boss:colossus,boss_kiln:kiln};
for(const [key,paint] of Object.entries(automata)) {
  const unit=key.startsWith('boss')?64:32;
  create(unit*4,unit*4);
  frameSize=unit;
  for(let row=0;row<orient.length;row++)for(f=0;f<4;f++){
    [dx,dy]=orient[row];
    bob=f%2;pose=[-1,0,1,0][f];
    cx=unit*(f+.5);cy=unit*(row+.5);
    paint();
  }
  save('sheet_'+(unit===32?'enemy_':'')+key,2);
}
