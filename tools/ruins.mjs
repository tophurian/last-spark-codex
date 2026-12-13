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
  create(64,64);
  const ink='100f23',deep='1a203b',dark='283655',stone='415777',light='607fa1',shine='9dbabd';
  const base='4a2d39',metal='955437',brass='ce8950',highlight='ffce7a';
  const course=(x,y,w,h,d,col,border)=>{
    const r=x+w-1,b=y+h-1;
    shape([x+d,y,r-d,y,r,y+d,r,b-d,r-d,b,x+d,b,x,b-d,x,y+d],col,border);
  };
  // A fluted block, with a recessed, spark-shaped carving. Dark stone
  // between layers keeps the climbable platform edges visually distinct.
  course(8,28,48,33,6,deep,ink);
  course(9,37,46,21,5,stone,dark);
  path([9,52,14,57,49,57,54,52],dark);
  line(14,54,49,54,light);
  course(11,20,42,34,4,dark,ink);
  for(const x of [14,23,32,41]){
    box(x,36,7,14,deep);box(x,37,5,13,stone);
    line(x,41,x,48,light);line(x+5,37,x+5,49,ink);
  }
  course(8,9,48,34,7,deep,ink);
  course(9,9,46,32,6,metal,base);
  path([10,33,16,39,47,39,53,33],brass);
  line(17,39,24,39,highlight);
  course(8,4,48,34,6,stone,ink);
  course(10,5,44,30,5,light,dark);
  path([10,23,10,10,15,5,47,5],shine);
  course(13,8,38,24,4,deep,stone);
  course(14,9,36,22,4,stone,dark);
  path([16,27,19,30,45,30,48,27],light);
  for(const x of [16,47])for(const y of [13,26]){
    dot(x,y,2,deep);dot(x,y,1,brass);px(x,y-1,highlight);
  }
  shape([32,9,36,16,45,20,36,24,32,31,27,24,19,20,27,16],brass,ink);
  path([21,20,28,17,32,10,35,16],highlight);
  shape([32,13,35,18,41,20,35,22,32,28,28,22,23,20,28,18],dark,base);
  shape([32,15,35,20,32,25,29,20],'47c7ba','115465');
  path([30,20,32,16,33,19],'b2f5dd');
  save('tile_pillar');
}
flags(false);flags(true);hot();stream();vent();cap();

// One 64 px cell per pose, like the heroes. The bracket stays put while
// three tongues of fire bend on independent, phase-locked curves.
function brazierSheet() {
  const ink='100f23', shade='2a1e31', patina='5e3841', bronze='915335',
    copper='c68145', amber='f7c658', gold='f9bf70', ivory='fff3a5';
  const colors=[
    ['752239','d83722','ff6a19','ffae25','ffe05a','fff7ae','fffde8'],
    ['143b58','066682','059d9e','13d2b3','5bffdb','c3fff0','f3ffff']
  ];
  function curve(x,y,...arcs) {
    const path=[x,y];
    for(let i=0;i<arcs.length;i+=4) {
      const [cx,cy,u,v]=arcs.slice(i,i+4);
      for(let f=1;f<=9;f++){
        const t=f/9,a=1-t;
        path.push(R(a*a*x+2*t*a*cx+t*t*u),R(a*a*y+2*t*a*cy+t*t*v));
      }
      x=u;y=v;
    }
    return path;
  }
  create(12*64,2*64);
  for(let row=0;row<2;row++)for(let frame=0;frame<12;frame++){
    cx=64*frame+32;cy=64*row+39;
    const [rim,edge,fire,light,hot,pale,white]=colors[row];
    const t=TAU*frame/12, sway=sin(t)*3, curl=sin(t+.9)*3, peak=-32+cos(2*t)*2;
    // The backplate is a blue-black iron teardrop set into the stone.
    shape([-10,-2,-9,12,-5,18,0,22,5,18,9,12,10,-2],shade,ink);
    shape([-8,4,-7,12,-4,16,0,19,5,15,7,10,8,4],'465073','26314a');
    path([-7,9,-5,14,0,18],'81819a');
    dot(0,15,3,ink);dot(0,15,2,bronze);line(-1,14,0,14,gold);
    // Heavy faceted brass bowl with a blackened recess, handles and rolled lip.
    shape([-16,0,-13,7,-8,12,-3,14,3,14,9,11,14,5,16,0],shade,ink);
    shape([-14,1,-11,7,-7,10,0,12,8,9,13,3,13,1],bronze,patina);
    shape([-13,3,-11,7,-6,10,2,11,7,9,-3,9,-9,6,-9,3],copper);
    path([-11,5,-9,8,-6,9],gold);
    dot(0,-1,18,ink,6);dot(0,-2,17,copper,5);
    dot(0,-2,15,edge,4);dot(0,-2,13,hot,3);
    // Rising fire. Tapered tips lead the bend, the base follows a beat later.
    const lx=-11+sin(t*2+1)*2,ly=-19+cos(t)*3;
    const rx=11+sin(t+2)*2,ry=-17+sin(t*2)*3;
    shape(curve(-12,0,-17,-5,-13,-11,-10,-16,lx,ly,-7,-16,-8,-10,
      -3,-13,-5+sway,-19,-7+curl,-25,3+sway,peak,1+curl,-27,5+curl,-22,
      11+sway,-15,6,-10,10,-11,rx,ry,16,-12,13,-9,17,-4,11,0,0,4,-12,0),edge,rim);
    shape(curve(-11,0,-15,-5,lx+1,ly+4,-9,-8,-8,-7,-3,-10,-4+sway,-18,
      -5+curl,-24,2+sway,peak+3,1+curl,-24,6+sway,-20,10,-13,5,-7,
      10,-8,rx,ry+3,15,-6,10,0,0,4,-11,0),fire);
    shape(curve(-9,0,-13,-4,-10,-10,-9,-6,-6,-7,0,-12,-2+sway,-18,
      -3+curl,-22,2+sway,peak+7,2+curl,-20,5,-17,8,-12,3,-5,
      8,-6,10,-10,12,-3,8,0,0,4,-9,0),light);
    shape(curve(-8,0,-10,-5,-7,-8,-8,-4,-4,-4,1,-8,1+sway,-18+sin(t*2)*2,
      7,-13,3,-4,7,-5,8,-7,10,-4,6,1,0,4,-8,0),hot);
    shape(curve(-5,1,-6,-3,-3,-6,-3,-3,-1,-4,2,-7,1+cos(t),-11,
      5,-8,3,-4,7,-2,4,1,0,3,-5,1),pale);
    dot(0,0,3,white,2);line(0,-2,1,-5,white);
    for(const s of [-1,1]) {
      const a=(frame+(s>0?0:6))%12;
      const u=R(s*(10+3*cos(t))),v=-21-a;
      if(a<10){
        dot(u,v,1,fire,a<6?2:1);
        line(u,v,u,v-1,a<7?hot:light);
      }
    }
    // Two overlapping wings, large rivets and a glowing spark-shaped inset.
    for(const s of [-1,1]) {
      const wing=(a,b,col)=>line(s*a,b,s*a,b+1,col);
      shape([s*18,-4,s*15,-2,s*9,1,0,2,0,9,s*8,6,s*15,4,s*18,1],patina,ink);
      path([s*17,-2,s*13,1,s*7,3,0,4],gold,1);
      path([s*17,-3,s*12,0,s*7,1,0,2],row?'befdf5':ivory);
      path([s*16,1,s*12,3,s*7,5,s*1,6],bronze);
      wing(14,0,copper);wing(10,2,ivory);
      dot(s*15,3,2,ink);dot(s*15,3,1,copper);px(s*15,2,amber);
    }
    shape([-6,5,0,0,6,5,0,12],copper,ink);
    path([-5,5,0,1,4,5],ivory);
    shape([-3,5,0,2,3,5,0,9],fire,shade);
    path([-1,5,0,4,1,5,0,7],hot);px(0,5,white);
  }
  save('sheet_brazier');
}
brazierSheet();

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

// Field mechanic. The spanner and the motor on the opposite arm reciprocate
// with each step. The back of the battery repeats the illuminated cross.
function repair() {
  accent=palettes.jade;
  const t=bob-1, s=dx || (dy===1?-1:1), x=dx*2;
  const [dark,jade,mint,shine]=accent;
  legs(4,12);
  const tank=-s*10;
  joint(-s*4,t,tank,t+3);
  slab(tank-3,t-6-pose,7,16,B,L,I);
  box(tank-2,t-3-pose,5,8,dark);
  for(let n=0;n<3;n++){
    box(tank-1,t-2+3*n-pose,3,2,jade);
    box(tank-1,t-2+3*n-pose,3,1,n===(f%3)?shine:mint);
  }
  rivet(tank,t+7-pose);
  joint(s*4,t,s*10,t+5+pose);
  slab(-7,t-3,15,14,B,L,I);
  for(const q of signs) {
    line(q*6,t,q*5,t+5,jade,1);
    px(q*6,t,mint);
  }
  // Green cover with exposed amber-red sensor below the steel rim.
  slab(x-7,t-11,15,12,jade,mint,dark);
  box(x-2,t-10,5,2,dark);box(x-1,t-10,3,2,shine);
  if(dy===-1) vents(x,t-7,3);
  else {
    slab(x+dx-6,t-7,13,7,I,L,B);
    accent=palettes.scarlet;
    sight(x+dx*2,t-4,4);
    accent=palettes.jade;
  }
  line(x-7,t-7,x+7,t-7,dark);
  line(x-6,t-8,x+6,t-8,mint);
  const bx=dx, by=t+5;
  dot(bx,by,6,K);dot(bx,by,5,dark);
  box(bx-1,by-4,3,9,mint);box(bx-4,by-1,9,3,mint);
  line(bx,by-3,bx,by+3,F);line(bx-3,by,bx+3,by,F);
  // Open jaw with a dark notch wide enough to survive downsampling.
  const u=s*11,v=t-3+pose*2;
  line(u,v,u,v+12,K,1);line(u,v,u,v+12,A);
  shape([u-4,v-5,u-2,v-6,u-2,v-2,u,v-1,u+2,v-2,u+2,v-6,
    u+4,v-5,u+4,v,u+1,v+3,u-1,v+3,u-4,v],L,K);
  path([u-3,v-5,u-3,v-1,u-1,v+1],F);
  line(u+3,v-4,u+3,v-2,A);
  slab(u-3,v+5,7,6,jade,mint,dark);rivet(u,v+8);
}

// Command unit. A three-spire crown, gold-fringed shoulder plates and nested
// rank marks stay recognizable when the figure turns away from the party.
function commander() {
  accent=palettes.spark;
  const [bronze,orange,gold,light]=accent;
  const t=bob-1,x=dx*3;
  legs(5,12);
  for(const s of signs){
    const a=s*10,b=t+pose*s;
    joint(s*5,t,a,b+6);
    slab(a-3,b+3,7,8,M,L,I);
    line(a-2,b+6,a+2,b+6,orange);
    box(a-1,b+8,3,2,B);
  }
  shape([-8,t-4,8,t-4,6,t+6,8,t+11,0,t+9,-8,t+11,-6,t+6],B,K);
  for(const s of signs){
    path([s*6,t-2,s*5,t+4,s*6,t+9],bronze,1);
    path([s*6,t-2,s*5,t+4,s*6,t+9],gold);
    const a=s*10, y=t-4+s*pose;
    for(let n=-1;n<=1;n++){
      const u=a+n*3;
      line(u,y+4,u,y+7+(n===0),K,1);
      line(u,y+4,u,y+7+(n===0),gold);
    }
    shape([s*5,y,s*8,y-3,s*13,y-2,s*15,y+2,s*14,y+4,s*7,y+4],bronze,K);
    path([s*6,y,s*8,y-2,s*12,y-1,s*14,y+2],gold);
    line(s*8,y-2,s*11,y-1,light);
    line(s*8,y+2,s*13,y+2,orange);
    px(a,y+1,F);
  }
  for(let i=0;i<2;i++){
    const a=dx*2,y=t+3+i*3;
    path([a-3,y,a,y+2,a+3,y],K,1);
    path([a-3,y,a,y+2,a+3,y],i===0?light:gold);
  }
  slab(x-6,t-8,13,11,B,L,I);
  if(dy===-1) vents(x,t-5,3);
  else {
    const u=x+dx;
    for(const s of signs){
      lit(u+4*s,t-4,u+s,t-2);
      line(u+3*s,t-3,u+s,t-2,'ff532d');
      line(u+4*s,t-1,u+3*s,t+1,L);
    }
    line(u,t-3,u,t,bronze);px(u,t-3,light);
  }
  shape([x-7,t-12,x-3,t-9,x,t-14,x+3,t-9,x+7,t-12,x+5,t-5,x-5,t-5],orange,K);
  path([x-6,t-11,x-3,t-8,x,t-13,x+3,t-8,x+6,t-11],gold);
  line(x-5,t-6,x+5,t-6,light);
  for(const s of signs)px(x+s*4,t-8,light);
  dot(x,t-8,2,bronze);dot(x,t-8,1,'ff4124');px(x,t-9,F);
}

// The second generation. Coordinates are relative to a robot's centre.
// Every lit element uses the same four tones: recess, shade, lamp, glint.
const ice=['224862','347e9f','65deef','d5ffff'];
const brass=['6b3340','b46831','edaa44','ffeb91'];
function ring(x,y,r,col,ry=r,start=0,end=TAU){
  const n=Math.ceil((end-start)*r*1.4);
  for(let i=0;i<=n;i++){
    const a=start+(end-start)*i/n;
    px(x+r*cos(a),y+ry*sin(a),col);
  }
}
function ray(x,y,n,r,v=0) {
  const a=n*TAU;
  return [x+r*cos(a)-v*sin(a),y+r*sin(a)+v*cos(a)];
}
function crystal(x,y,w,h,p=accent) {
  shape([x,y-h,x+w,y,x,y+h,x-w,y],p[0],K);
  shape([x,y-h+2,x+w-1,y,x,y+h-1],p[1]);
  shape([x,y-h+2,x,y+h-2,x-w+1,y],p[2]);
  line(x-w+1,y,x,y-h+2,p[3]);px(x,y-1,F);
}
function mask(x,y,w=5) {
  slab(x-w,y-4,w*2+1,9,B,L,I);
  if(dy===-1) vents(x,y-2,3);
  else {
    for(const s of signs)lit(x+s*(w-2)+dx,y-1,x+s+dx,y);
    px(x+dx,y+2,accent[1]);
  }
}
function echo(){
  accent=ice;
  const x=dx*2,t=pose+dy;
  // Two translucent-looking delayed contours; separate feet falling away.
  for(let k=2;k>=0;k--) {
    const a=x-3*k*dx,b=t-3*k*dy;
    const ink=k?accent[3-k]:accent[3];
    shape([a-6,b-3,a,b-7,a+6,b-3,a+5,b+3,a,b+7,a-5,b+3],k?I:B,K);
    path([a-5,b-2,a,b-6,a+5,b-2],ink);
    path([a-4,b+2,a,b+5,a+4,b+2],ink);
  }
  sight(x,t,4);
  for(const s of signs)path([x+s*2,t+3,x+s*4,t+2,x+s*5,t],ice[2]);
  for(const s of signs){
    const u=x+s*4,v=9+pose*s;
    slab(u-2,v,5,5,B,M,I);line(u-1,v+2,u+1,v+2,ice[2]);
    for(let i=0;i<3;i++)px(s*(9+i)+dx,6-(i+f)%3*4,ice[i]);
  }
  px(x+dx*3,t+dy*3,ice[f]);
}
function magnet(){
  accent=palettes.rose;
  legs(5,11);
  const y=bob+1;
  disc(0,y+1,9);optic(dx*3,y+dy*2,3);
  // Horseshoe with insulated windings and alternating pole flashes.
  for(const s of signs){
    const u=s*10,v=y-11+pose*s;
    path([s*4,y+6,u,y+2,u,v],K,4);
    path([s*4,y+6,u,y+2,u,v],accent[0],3);
    path([s*4,y+5,s*11,y+1,s*11,v],accent[2],1);
    slab(u-4,v-2,9,6,L,A,M);
    line(u-2,v,u+2,v,s*pose>0?F:accent[3]);
    box(u-1,v+3+(f+s+4)%4,3,2,accent[3]);
    for(let j=0;j<3;j++)line(u-3,v+4+j*2,u+3,v+4+j*2,brass[2]);
  }
  path([-5,y-10,-1,y-11+pose,1,y-8,5,y-10],ice[3]);
  px(-4+2*f,y-12,F);
}
function reflection(){
  accent=palettes.plum;
  legs(6,12);disc(0,bob-3,9);
  mask(dx*3,bob-6,5);
  for(const s of signs)rivet(s*10,bob+pose*s);
  // The mirror is deep and noticeably foreshortened in profile.
  const w=dx?5:12,x=dx*9,y=bob+dy*3;
  const panel=(r,h,c,b)=>shape([x,y-h,x+r,y-h+4,x+r-1,y+4,x,y+h,x-r+1,y+4,x-r,y-h+4],c,b);
  panel(w,10,L,K);panel(w-2,8,ice[1],I);
  if(dy===-1){
    // Exposed back, where a shot can land without bouncing.
    panel(w-2,8,B,I);
    for(const s of signs){
      path([x+s*8,y-3,x+s*5,y,x+s*8,y+3],L);
      line(x+s*6,y+2,x+s*4,y+4,ice[1]);
    }
    disc(x,y,6);optic(x,y,3);
    px(x+f-2,y-4,F);
    return;
  }
  for(let u=3-w;u<=w-3;u++) {
    const h=floor(6-Math.abs(u)*3/w);
    for(let v=-h;v<=h;v++){
      const k=(u+v+f*2+25)%10;
      px(u+x,v+y,k<2?F:k<4?ice[2]:k<7?ice[1]:'5497d3');
    }
  }
  crystal(x,y+6,2,3);
}
function burrower(){
  accent=palettes.spark;
  const t=bob+1;
  for(const s of signs){
    const x=10*s,v=t+2+s*pose;
    slab(x-4,v-4,9,10,M,L,I);
    for(let i=-1;i<2;i++) shape([x+3*i-2,v+2,x+3*i+2,v+2,x+3*i+s,v+7],A,K);
    rivet(x,v-1);
  }
  dot(0,t+2,10,K,8);dot(0,t+1,9,B,7);
  const s=dx||1,x=dx*3;
  shape([-8*s,t-3,3*s,t-15,3*s,t-8,8*s,t-3],M,K);
  path([-6*s,t-4,2*s,t-13,0,t-5],A);
  line(-3*s,t-5,2*s,t-10,brass[2]);
  mask(x,t+dy*2,7);
  for(let i=0;i<3;i++)line(x-4+i*3,t+5,x-2+i*3,t+7,brass[2]);
  for(let i=0;i<6;i++)box((f*5+7*i)%26-13,11+(i+f)%3,2,2,brass[1+i%2]);
}
function bell(){
  accent=brass;
  const t=bob-1,x=pose*2;
  disc(0,t-10,4);
  joint(0,t+6,x*2,t+10);
  optic(x*2,t+11,3);
  shape([x-12,t+7,-8,t+1,-7,t-6,-4,t-9,4,t-9,7,t-6,8,t+1,x+12,t+7],brass[0],K);
  shape([x-9,t+5,-7,t,-5,t-6,0,t-9,5,t-6,6,t+1,x+9,t+5],brass[1]);
  path([-5,t+3,-5,t-4,-3,t-7,0,t-8],brass[2],1);
  slab(x-13,t+4,27,5,brass[2],brass[3],brass[1]);
  mask(dx*3,t-1+dy,5);
  for(const s of signs) {
    path([s*11,t-7,s*(12+bob),t-4,s*11,t-1],brass[f%2+2]);
    if(s*(f-2)>0)path([s*13,t-8,s*15,t-4,s*13,t],brass[2]);
  }
}
function mason(){
  accent=palettes.spark;
  legs(6,12);
  const t=bob-1;
  slab(-8,t-9,17,18,B,L,I);
  for(let i=0;i<2;i++)for(const s of signs)slab(7*s-6,t+1+i*4,13,5,M,L,B);
  mask(dx*3,t-4+dy,6);
  for(const s of signs){
    const x=10*s,y=t-6+3*pose*s;
    joint(x,y+1,x,t+5);
    slab(x-4,y-4,9,10,M,A,I);
    path([x-2,y-1,x+1,y-1,x,y+1,x+2,y+2],K);
    line(x-2,y-2,x+2,y-2,brass[2]);
  }
}
function ferryman(){
  accent=ice;
  const t=pose,s=dx||-1;
  // Shallow metal skiff, hood and one long copper steering oar.
  shape([-9,t+8,-7,t-6,0,t-12,7,t-6,9,t+8],B,K);
  path([-6,t-5,0,t-10,6,t-5],L);
  mask(dx*2,t-3+dy,5);
  shape([-14,t+1,-7,t+4,7,t+4,14,t+1,10,t+9,4,t+11,-7,t+11,-12,t+7],I,K);
  path([-12,t+3,-8,t+7,7,t+7,12,t+3],ice[2]);
  crystal(0,t+6,4,5);
  line(-11*s,t+8,10*s,t-12,K,1);
  line(-11*s,t+8,10*s,t-12,brass[2]);
  shape([-14*s,t+12,-12*s,t+7,-7*s,t+4,-6*s,t+7,-9*s,t+11],ice[2],I);
  rivet(6*s,t-8);
  for(let i=0;i<4;i++)line(-10+i*5+f,13+(i+f)%2,-8+i*5+f,13+(i+f)%2,ice[1+i%3]);
}
function prism(){
  accent=palettes.plum;
  const t=bob-1;
  for(const s of signs){
    for(let i=0;i<3;i++){
      const v=t-11+i*8+pose*s+(f===1?-1:f===3?1:0);
      const p=[ice,palettes.plum,palettes.rose][i];
      shape([2*s,t,14*s,v,12*s,v+6,4*s,t+6],p[0],K);
      path([4*s,t,13*s,v+2,11*s,v+5],p[2]);
      line(5*s,t+2,10*s,v+5,p[1]);
      px(12*s,v+3,F);
    }
  }
  crystal(0,t,7,13);
  optic(dx*2,t+dy*3,3);
}
function tether(){
  accent=palettes.rose;
  legs(5,12);
  const t=bob;
  for(const s of signs){
    const x=11*s,y=t-8+3*pose*s;
    path([0,t+4,10*s,t+7,x,y],K,2);
    path([0,t+4,10*s,t+7,x,y],accent[1]);
    for(let j=0;j<4;j++)line(x-1,y+2+j*2,x+1,y+2+j*2,L);
    shape([x-4,y-2,x-1,y,x+3,y-2,x+2,y+2,x,y+3,x-3,y+2],A,K);
    lit(x,y,x,y+1);
  }
  disc(0,t-1,9);
  for(let i=0;i<3;i++)ring(0,t-1,7-i*2,accent[i+1],7-i*2,i+f*.4,i+f*.4+4.7);
  optic(dx*2,t-1+dy*2,2);
}
function beetle(){
  accent=palettes.lime;
  const t=bob-1;
  for(const s of signs) {
    for(let j=0;j<3;j++){
      const y=t-5+j*5+s*pose;
      path([6*s,y,12*s,y-1,14*s,y+2],K,1);
      path([6*s,y,12*s,y-1,14*s,y+2],M);
    }
  }
  disc(0,t,12);
  for(const s of signs) {
    shape([s,t-10,7*s,t-8,10*s,t-2,9*s,t+6,3*s,t+10,s,t+10],accent[0],I);
    path([2*s,t-9,6*s,t-7,9*s,t-2,8*s,t+5],accent[1],1);
    line(4*s,t-6,7*s,t-3,accent[3]);
    dot(s*5,t+1,2,K);px(s*5,t+1,accent[2]);
    line(s*5,t-4+(f%4),s*6,t-3+(f%4),accent[3]);
  }
  const x=dx*7,y=t+dy*7;
  mask(x,y,5);
  for(const s of signs){
    const u=x+dx*4+dy*s*4,v=y+dy*4-dx*s*4;
    line(u,v,u+dx*2,v+dy*2,L,1);px(u+dx*2,v+dy*2,A);
  }
}
function mimic(){
  accent=palettes.scarlet;
  const t=bob;
  for(const s of signs){
    const y=t+10+s*pose;
    joint(6*s,t+3,11*s,y);
    slab(11*s-3,y-2,7,5,B,L,I);
  }
  slab(-12,t+1,25,9,brass[1],brass[2],brass[0]);
  box(-10,t-5,21,11,K);
  for(let n=-2;n<=2;n++) {
    const x=n*4;
    shape([x-1,t+5,x,t+2,x+1,t+5],A);
    shape([x-1,t-3,x,t+1,x+1,t-3],F);
  }
  const y=t-6+pose;
  slab(-12,y-4,25,8,brass[1],brass[2],brass[0]);
  for(const s of signs)slab(s*8-2,y-4,5,8,M,L,I);
  optic(dx*4,y+dy+1,3);
  const tongue=[-3,-1,3,1][f];
  line(0,t+6,tongue,t+11,accent[1],1);line(tongue,t+10,tongue,t+12,accent[2]);
}
function lantern(){
  accent=palettes.spark;
  const t=pose;
  disc(0,t-10,4);
  slab(-9,t-7,19,16,accent[0],brass[2],brass[0]);
  box(-6,t-5,13,11,accent[1]);box(-5,t-5,11,11,accent[2]);
  dot(dx*2,t+dy,4,accent[3],5);
  for(const s of signs){
    line(s*5,t-5,s*5,t+5,I);
    path([s*7,t-4,s*12,t-8,s*13,t-3,s*9,t+2],brass[1],1);
    arcLamp(s*12,t-3+bob+(f===1?1:f===3?-1:0)*s);
  }
  slab(-10,t-10,21,6,M,L,I);slab(-10,t+6,21,5,M,L,I);
  sight(dx*2,t+dy,4);crystal(0,t+11,3,3);
}
function arcLamp(x,y) {
  dot(x,y,2,K);dot(x,y,1,accent[2]);px(x,y,accent[3]);
}

// Elites use a little brass around their engines, to match the gold life bar.
function conductor(){
  accent=palettes.amethyst;
  const t=bob;
  for(const s of signs){
    const x=11*s;
    line(0,t-11,x,t+8,brass[0],1);
    line(0,t-11,x,t+8,brass[2]);
    line(0,t+8,x,t+8,brass[2]);
    joint(0,t+1,x,t+8);
    optic(x,t+8,3);
    for(let n=0;n<3;n++) {
      const u=s*(8+n*2),v=t-8+pose*s;
      line(u,v+n,u,t+1,M,1);
      line(u,v+n,u,t+1,brass[2]);
      px(u,v+n,accent[3]);
    }
  }
  optic(0,t-11,3);
  const a=f*TAU/4;
  disc(0,t+1,7);
  ring(0,t+1,5,accent[2],5,a,a+3.2);
  optic(dx*2,t+1+dy*2,2);
  const anchors=[[0,t-11],[-11,t+8],[11,t+8]];
  const k=f%3;
  line(...anchors[k],...anchors[(k+1)%3],accent[3]);
}
function hourglass(){
  accent=brass;
  const t=bob-1;
  for(const s of signs){
    const x=s*(10+pose);
    path([s*8,t-9,x,t-2,x,t+2,s*8,t+9],K,2);
    path([s*8,t-9,x,t-2,x,t+2,s*8,t+9],brass[2]);
    rivet(x,t);
    const y=t+10*s;
    slab(-11,y-2,23,6,M,brass[3],brass[1]);
    line(-6,y,6,y,brass[2]);
  }
  shape([-7,t-8,7,t-8,7,t-5,2,t,7,t+5,7,t+7,-7,t+7,-7,t+5,-2,t,-7,t-5],ice[0],K);
  for(const s of signs){
    path([6*s,t-7,6*s,t-5,s,t,6*s,t+5,6*s,t+6],ice[2]);
    line(s*4,t-6,s*3,t-5,F);
  }
  const h=t-6+f;
  shape([-4+f,h,4-f,h,0,t-1],brass[2]);line(0,t,0,t+5,brass[3]);
  shape([-5,t+6,0,t+5-f,5,t+6],brass[2]);px(0,t+1+f,F);
  sight(dx*3,t+dy*10+1,4);
}
function locksmith(){
  accent=brass;
  const t=bob;
  legs(6,12);
  ring(0,t-7,7,K,7,Math.PI,TAU);
  ring(0,t-7,6,M,6,Math.PI,TAU);
  ring(0,t-7,5,A,5,Math.PI,TAU);
  ring(0,t-7,4,I,4,Math.PI,TAU);
  for(const s of signs) {
    const x=s*11,y=t+s*pose;
    joint(4*s,t,x,y);
    slab(x-3,y-4,7,12,B,L,I);
    for(let k=0;k<3;k++)line(x-1,y+k*2,x+1,y+k*2,brass[2]);
  }
  slab(-10,t-7,21,16,brass[1],brass[3],brass[0]);
  const x=dx*3,y=t+dy;
  disc(x,y,7,brass[3]);
  dot(x,y,5,brass[2]);dot(x,y-1,3,I);
  shape([x,y-1,x-2,y+4,x+2,y+4],I);
  line(x-1,y-2,x+1,y-2,'ff4b4c');
  for(const s of signs)rivet(s*7,t+5);
  px(x+1,t+5,brass[f]);
}
function shepherd(){
  accent=palettes.jade;
  const t=bob-1,s=dx||-1,x=s*10;
  legs(4,12);
  shape([-6,t-6,6,t-6,10,t+10,4,t+8,0,t+11,-4,t+8,-10,t+10],B,K);
  for(const a of signs) {
    path([a*5,t-3,a*8,t+8,a*4,t+6,0,t+9],brass[2]);
    line(a*4,t+2,a*3,t+5,accent[1]);
  }
  disc(0,t-4,8,brass[2]);mask(dx,t-3+dy,5);
  const y=t-6+pose;
  line(x+s,y,x+s,t+13,K,1);
  line(x+s,y,x+s,t+13,brass[2]);
  const crook=[x+s,y,x+4*s,y-2,x+4*s,y-5,x,y-6,x-2*s,y-4,x-s,y-1];
  path(crook,K,1);path(crook,brass[3]);
  optic(x,t+3,2);
  const u=-s*11,v=t+1-pose;
  disc(u,v,4);optic(u,v,2);
  for(const q of signs)px(u+q*3,v-3,accent[2]);
  lit(0,t+2,0,t+5);
}
function acrobat(){
  accent=palettes.rose;
  const t=pose-1;
  // Long articulated legs and a swinging counterweight under each forearm.
  for(const s of signs) {
    const u=s*(9+s*pose),v=t+5+s*pose;
    path([2*s,t+3,u,v,s*4,10+s*pose],K,2);
    path([2*s,t+3,u,v,s*4,10+s*pose],L);
    rivet(u,v);
    shape([s*4,9+s*pose,s*3,13+s*pose,s*10,12+s*pose],brass[2],K);
    const x=(f===1?10:12)*s,y=t-6+s*pose*3;
    joint(s*3,t,x,y);
    line(x,y,x,y+6,brass[2]);
    optic(x,y+6,2);rivet(x,y);
  }
  crystal(0,t+1,6,7);
  const x=3*dx,y=t-4+dy;
  for(const s of signs) {
    path([x,y,x+s*5,y-4,x+s*7,y-2],accent[1],1);
    dot(x+s*7,y-2,1,brass[3]);
  }
  mask(x,y,5);
}
function siphon(){
  accent=palettes.plum;
  const t=bob-1;
  for(const s of signs){
    const x=11*s,y=t+pose*s;
    path([3*s,t+7,x,y+10,x,y-8,s*6,t-9],K,2);
    path([3*s,t+7,x,y+10,x,y-8,s*6,t-9],accent[1]);
    slab(x-3,y-4,7,10,B,L,I);
    for(let i=0;i<3;i++)line(x-1,y+2*i-2,x+1,y+2*i-2,accent[(i+f)%4]);
    optic(x,y-7,2);
  }
  slab(-4,t-12,9,7,M,L,I);
  slab(-7,t-9,15,22,B,brass[2],brass[0]);
  box(-5,t-7,11,18,K);
  for(let i=0;i<4;i++){
    const y=t+7-i*3;
    box(-4,y,9,2,i<=f?accent[2]:accent[0]);
    if(i<=f)line(-3,y,1,y,accent[3]);
  }
  sight(dx*2,t-5+dy,4);
}
function medic(){
  accent=palettes.jade;
  const t=pose-1;
  // A courier with swept, segmented fins and a white ceramic rescue pod.
  for(const s of signs) {
    for(let i=0;i<3;i++){
      const x=s*(15-i*2),y=t-9+i*5+bob*2;
      shape([s*4,t+1+i*2,x,y,x-s,y+4,s*5,t+6+i*2],i===1?accent[1]:L,K);
      line(6*s,t+2+i*2,x-s,y+1,i===1?accent[2]:A);
    }
  }
  ring(0,t-9,8,accent[2],3);ring(0,t-9,7,accent[3],2);
  disc(0,t,8,A);
  const x=dx*2,y=t+dy*2;
  dot(x,y,6,accent[0]);dot(x,y,5,accent[1]);
  box(x-1,y-4,3,9,F);box(x-4,y-1,9,3,F);
  optic(-4+f*2,t+11,3);
}
// Exit Hall guardians are drawn at double resolution. Keep the dangerous
// component visible at the centre, even under a second boss's telegraph.
function gear(x,y,r,teeth,p,phase=0) {
  for(let i=0;i<teeth;i++){
    const a=(i+phase)/teeth,w=R(r*.14);
    const at=(n,k)=>ray(x,y,a,n,k);
    shape([...at(r-2,-w),...at(r+3,-w),...at(r+3,w),...at(r-2,w)],p[1],K);
    line(...at(r+2,1-w),...at(r+2,w-1),p[3]);
  }
  disc(x,y,r,p[2]);
  ring(x,y,r-3,p[1]);ring(x,y,r-4,p[2]);
  for(let i=0;i<teeth;i++)px(...ray(x,y,(i+phase)/teeth,r-2),p[3]);
}
function voidBoss(){
  accent=palettes.amethyst;
  const t=pose;
  // Eight petals orbit an empty centre; a broken gold lens and a complete
  // green lens quote the two different portal markings in this fight.
  for(let i=0;i<8;i++){
    const a=(i+f*.25)/8,at=(r,q)=>ray(0,t,a,r,q);
    shape([...at(12,1),...at(23,-8),...at(29,-5),...at(24,5),...at(15,8)],B,K);
    path([...at(16,0),...at(23,-7),...at(28,-5),...at(22,-2)],L);
    shape([...at(18,4),...at(26,-3),...at(22,3)],accent[2]);
    px(...at(24,-1),F);
  }
  disc(0,t,20,accent[3]);ring(0,t,18,accent[1]);
  for(let k=0;k<3;k++){
    const a=f*.45+k*TAU/3;
    for(let i=0;i<70;i++){
      const r=16-i*.12;
      px(r*cos(a+i*.06),t+r*sin(a+i*.06),accent[3-floor(i/20)]);
    }
  }
  const x=dx*4,y=t+dy*4;
  dot(x,y,10,'070517');
  ring(x,y,10,accent[2]);ring(x,y,11,accent[3],11,.5,2.7);
  for(let k=0;k<3;k++)px(x-4+k*4,y+(k===1?-2:1),F);
  for(const s of signs) {
    const u=s*21,v=t+pose*3*s;
    disc(u,v,8);
    const p=s<0?brass:palettes.jade;
    for(const r of [4,5]) {
      if(s<0)for(let i=0;i<3;i++) ring(u,v,r,p[r-2],r,i*TAU/3,i*TAU/3+1.5);
      else ring(u,v,r,p[r-2]);
    }
  }
}
function splitBoss(){
  accent=palettes.jade;
  const t=bob;
  for(const s of signs) {
    for(const q of signs) {
      const x=s*(18+q*pose),y=q*(16+pose*s*2);
      joint(s*10,q*6,x,y);
      disc(x,y,9);ring(x,y,6,accent[1]);optic(x+dx*2,y+dy*2,3);
      path([x-4,y+6,x,y+8,x+4,y+6],accent[2]);
    }
    const x=s*(13+bob),y=t+s*pose;
    disc(x,y,15,brass[2]);
    ring(x,y,12,accent[1]);
    for(let k=0;k<6;k++){
      const a=(k+s*f*.25)/6;
      const p=ray(x,y,a,11);
      dot(...p,2,K);dot(...p,1,accent[3]);
    }
    optic(x+dx*2,y+dy*2,6);
    for(let j=-1;j<=1;j++)px(x+dx*2+j,y+dy*2,accent[0]);
  }
  slab(-5,-16,11,35,B,M,I);
  for(let k=-2;k<=2;k++)crystal(0,6*k,3,4,k===0?brass:accent);
  shape([-13,t-25,-6,t-20,0,t-30,6,t-20,13,t-25,9,t-12,-9,t-12],brass[1],K);
  path([-11,t-22,-5,t-18,0,t-27,5,t-18,11,t-22],brass[3],1);
  slab(-10,t-16,21,6,brass[2],brass[3],brass[0]);
  crystal(0,t-16,4,6,palettes.rose);
}
function clockwork(){
  accent=brass;
  const t=bob-1;
  for(const s of signs) {
    gear(s*18,t+16,9,9,brass,s*f*.25);
    optic(s*18,t+16,3);
    gear(s*17,t-15,9,8,brass,-s*f*.25);
    rivet(s*17,t-15);
  }
  gear(0,t,25,16,brass,f*.25);
  dot(0,t,19,'1c1e33');ring(0,t,19,brass[3]);ring(0,t,13,brass[0]);
  for(let k=0;k<12;k++){
    const p=r=>ray(0,t,k/12,r);
    line(...p(k%3?15:14),...p(17),k%3?brass[2]:brass[3],k%3?0:1);
  }
  const x=dx*2,y=t+dy*2;
  for(const [a,r,color] of [[-.31+f*.025,13,brass[2]],[.13+f*.18,17,ice[2]]]) {
    const at=(u,v=0)=>ray(x,y,a,u,v);
    line(...at(-3),...at(r),K,2);
    line(...at(-3),...at(r),color,1);
    shape([...at(r),...at(r-5,3),...at(r-4),...at(r-5,-3)],color);
    line(...at(1),...at(r-1),F);
  }
  disc(x,y,6);optic(x,y,3);
}
function tide(){
  accent=ice;
  const t=pose*2,x=dx*4,y=t+dy*3;
  // Swell follows the twin impellers on the sides of the shell.
  for(const s of signs){
    const u=s*21,v=t+s*pose*3;
    const fin=[s*8,t-6,s*18,t-18,s*28,t-22,s*24,t-8,s*30,t-12,
      s*28,t+7,s*19,t+17,s*12,t+10];
    shape(fin,ice[0],K);
    path([s*10,t-6,s*17,t-14,s*26,t-20,s*21,t-6],ice[2],1);
    line(s*18,t-14,s*25,t-19,F);
    disc(u,v,9);
    for(let j=0;j<3;j++){
      const a=(j+f*.25)/3;
      line(...ray(u,v,a,3),...ray(u,v,a,6,2),ice[2],1);
    }
    rivet(u,v);
    const wave=[0,t+19,s*8,t+15,s*15,t+18,s*26,t+14,s*22,t+22,s*12,t+25,0,t+21];
    shape(wave,ice[1],K);
    path([0,t+19,s*8,t+16,s*15,t+20,s*23,t+16],ice[3],1);
    for(let i=0;i<4;i++)px(s*(10+4*i),t+24+(f+3*i)%4,F);
  }
  disc(0,t,17,ice[3]);
  for(const s of signs){
    shape([x,t-7,x+s*8,t-12,x+s*12,t-21,x+s*12,t-8,x+s*6,t+3,x,t+11],ice[1],K);
    path([x,t-6,x+s*9,t-11,x+s*11,t-17],ice[2]);
    lit(x+s*9,y-3,x+s*3,y+1);
  }
  crystal(x,t-12,5,12);crystal(x,y+7,6,9);
  box(x-2,y+6,5,2,ice[3]);
}
function puppet(){
  accent=palettes.rose;
  const t=bob-1;
  // The four spotters each carry a different corner of the large shell.
  for(const s of signs)for(const q of signs){
    const u=s*(21+pose*q),v=q*(19+bob)+pose*s+(f===1?s:f===3?-s:0);
    joint(s*11,q*7,u,v);
    for(const a of signs){
      line(u+4*a,v+4,u+6*a,v+7,I,1);
      px(u+6*a,v+7,accent[2]);
    }
    disc(u,v,7);optic(u+dx,v+dy,3);
  }
  for(const s of signs){
    slab(s*21-7,t-10,15,22,B,L,I);
    for(let i=0;i<3;i++){
      const y=t-7+5*i;
      path([s*17,y,s*22,y+3,s*26,y+1],brass[1],1);
      line(s*19,y,s*22,y+2,brass[3]);
    }
  }
  shape([-16,t-11,0,t-19,16,t-11,15,t+9,9,t+17,0,t+21,-9,t+17,-15,t+9],M,K);
  for(const s of signs){
    shape([0,t-9,s*14,t-10,s*12,t+8,0,t+18],B,I);
    path([s*13,t+5,s*11,t+10,0,t+19],L);
    path([s*12,t+1,s*10,t+8,0,t+15],brass[2]);
  }
  const x=dx*3,y=t+dy*2;
  slab(x-10,y-21,21,15,B,brass[2],I);
  for(const s of signs)lit(x+s*7,y-16,x+2*s,y-13);
  disc(x,y+3,11,brass[3]);dot(x,y+3,8,'162135');
  // Tiny pilot visible through the chest porthole.
  slab(x-5,y-2,11,10,M,L,I);
  sight(x,y+2,4);
  line(x-2,y+5,x+2,y+5,I);line(x-6,y-2,x-3,y-4,F);
}
function eclipse(){
  const t=pose;
  accent=palettes.scarlet;
  for(let i=0;i<16;i++) {
    const a=(i+f*.25)/16,p=(n,k=0)=>ray(0,t,a,n,k);
    const r=i%2?24:29;
    shape([...p(17,-4),...p(r),...p(18,4)],accent[0],K);
    line(...p(19,-2),...p(r-1),i%2?accent[2]:brass[2]);
    line(...p(19,-1),...p(21),brass[3]);
  }
  disc(0,t,21);
  dot(0,t,18,accent[1]);dot(0,t,17,'ff8c32');dot(0,t,15,'ffe777');
  const x=dx*4+3,y=t+dy*3;
  dot(x,y,15,'130f26');ring(x,y,14,'43234b');
  for(let i=0;i<6;i++)px(...ray(x,y,(i+f*.25)/6,11),palettes.plum[2]);
  for(const s of signs){
    shape([x,y,x+10*s,y-6,x+s*6,y+1,x+3*s,y+3],accent[1],K);
    line(x+2*s,y+1,x+7*s,y-3,brass[3]);
  }
  crystal(x,y+7,3,5,palettes.plum);
}
function forge(){
  accent=palettes.scarlet;
  const t=bob-1;
  for(const s of signs){
    const x=s*19;
    tread(x-9,t+8,19,19);
    slab(x-7,t-22,15,39,B,L,I);
    for(let i=0;i<3;i++) {
      const y=t-18+i*4;
      line(x-4,y,x+4,y,K,1);line(x-4,y,x+4,y,accent[1+i%2]);
    }
    const y=t+2;
    disc(x,y,9,ice[2]);ring(x,y,7,ice[1]);
    for(let j=0;j<4;j++)line(x,y,...ray(x,y,(j+f*.25)/4,6),ice[2],1);
    rivet(x,y);
    slab(x-5,t-27,11,8,B,L,I);
    for(const j of [-1,0,1])line(x+j*3,t-24,x+j*3,t-22,brass[2]);
  }
  slab(-15,t-19,31,39,B,L,I);box(-12,t-14,25,29,K);
  slab(-18,t+12,37,11,M,L,I);
  for(let i=-3;i<=3;i++)rivet(i*5,t+17);
  const x=dx*3,y=t+dy*2;
  const stamp=t+4+[0,-5,-3,3][f];
  slab(-6,t-12,13,stamp-t+12,M,A,B);
  slab(-11,stamp-6,23,8,brass[0],brass[2],I);
  for(let i=-2;i<=2;i++)line(i*4-2,stamp-2,i*4,stamp-4,brass[3]);
  slab(-10,t+8,21,5,accent[2],brass[3],accent[1]);
  for(const s of signs)for(let i=0;i<4;i++)
    box(s*(9+i),t+6-(f+3*i)%5,2,2,brass[3]);
  slab(x-13,y-23,27,13,M,L,I);
  for(const s of signs)lit(x+s*10,y-18,x+s*2,y-15);
  box(x-2,y-20,5,3,brass[2]);
}
function choir(){
  const t=pose;
  disc(0,t,23,brass[3]);
  ring(0,t,20,brass[1]);
  for(let i=-3;i<=3;i++) {
    const x=i*5,h=28-Math.abs(i)*2;
    slab(x-2,t-h,5,h-9,brass[1],brass[3],brass[0]);
    box(x-1,t-h+3,3,3,I);
    box(x,t-h+8,1,6,brass[2]);
  }
  // Three different masks. Only one opens its mouth on a given beat.
  for(const i of [-1,1,0]){
    accent=[palettes.plum,brass,ice][1+i];
    const x=i*18+dx*2,y=t+dy*2+(i===0?10:-3)+i*(pose+(f===1?2:f===3?-2:0));
    const singing=[-1,0,1,0][f]===i;
    shape([x-10,y-7,x,y-13,x+10,y-7,x+8,y+7,x,y+14,x-8,y+7],B,K);
    for(const s of signs) {
      shape([x,y-9,x+s*9,y-6,x+s*6,y+6,x,y+12],s>0?L:A,I);
      path([x,y-9,x+s*9,y-6,x+s*7,y+1],accent[1]);
      line(x+7*s,y-3+i,x+2*s,y-2-i,I,1);
      line(x+6*s,y-3+i,x+3*s,y-2-i,accent[2]);
    }
    crystal(x,y-9,3,4);
    dot(x,y+5,4,K,singing?5:2);
    if(singing)dot(x,y+5,2,accent[2],3);
    else line(x-2,y+5,x+2,y+5,accent[0]);
  }
}
const automata={corrupted,ram,pulse,surge,invis,miner,sniper,spinner,shield,splitter,repair,commander,
  echo,magnet,reflection,burrower,bell,mason,ferryman,prism,tether,beetle,mimic,lantern,
  conductor,hourglass,locksmith,shepherd,acrobat,siphon,medic,
  boss:colossus,boss_kiln:kiln,boss_void:voidBoss,boss_splitter:splitBoss,boss_clockwork:clockwork,
  boss_tide:tide,boss_puppet:puppet,boss_eclipse:eclipse,boss_forge:forge,boss_choir:choir};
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
