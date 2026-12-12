// Draw the entire Last Spark item atlas on a 32 px grid. Each prop has an
// explicit silhouette. Facets use a common upper-left light and a dark keyline.
// Run with Node 22+ from any directory. No canvas or external art required.
import { writeFileSync, mkdirSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { weapons, powers, parts } from '../rules.js';

const output=fileURLToPath(new URL('../sprites/',import.meta.url));
mkdirSync(output,{recursive:true});
const atlas = {};
const ramps = {
  steel: '222c53 43557c 748fb0 abcfdf e6fcff ffffff',
  brass: '612b34 a3562f dc852f f6ba43 ffe78a fff8da',
  hide: '35182f 682d3c 9f4540 dc7542 ffad60 ffd893',
  sea: '12365d 126582 0cabba 47edda acffee f3ffef',
  sky: '212568 2251a1 1687de 4cceff b4ffff f8ffff',
  plum: '3e205b 623989 9150df ca84ff f5beff fff8ff',
  rose: '60143e a31956 e52965 ff5881 ffabc2 fff0e5',
  flame: '671938 ac2130 f44316 ff8513 ffe35d fffccd',
  leaf: '124852 12725b 2eb858 94e349 e2ff6f fffed9'
};
for(const key in ramps)ramps[key]=ramps[key].split(' ');
const {steel:S,brass:G,hide:B,sea:T,sky:C,plum:V,rose:R,flame:F,leaf:L}=ramps;
const K='090c23', W='fffef9';
const {abs,round,max,min,sqrt,floor,cos,sin,PI}=Math;

let pixels,ox,oy;
function blank() { pixels=Array(1024).fill(null);ox=oy=0; }
function dot(x,y,color) {
  const i=round(x+ox),j=round(y+oy);
  if(i>=0&&j>=0&&i<32&&j<32)pixels[32*j+i]=color;
}
function box(x,y,w,h,color) {
  for(let j=0;j<h;j++)for(let i=0;i<w;i++)dot(x+i,y+j,color);
}
function line(color,...xy) {
  for(let n=2;n<xy.length;n+=2){
    const x=xy[n-2],y=xy[n-1],dx=xy[n]-x,dy=xy[n+1]-y;
    const count=max(abs(dx),abs(dy),1);
    for(let i=0;i<=count;i++)dot(x+dx*i/count,y+dy*i/count,color);
  }
}
function poly(color,...xy) {
  const pts=[];
  for(let n=0;n<xy.length;n+=2)pts.push([xy[n],xy[n+1]]);
  for(let y=min(...pts.map(p=>p[1]));y<=max(...pts.map(p=>p[1]));y++){
    const xs=[];
    for(let i=0;i<pts.length;i++){
      const [a,b]=pts[i], [c,d]=pts[(i+1)%pts.length];
      if((b>y)!==(d>y))xs.push(a+(c-a)*(y-b)/(d-b));
    }
    xs.sort((a,b)=>a-b);
    for(let i=0;i<xs.length;i+=2)for(let x=round(xs[i]);x<=round(xs[i+1]);x++)dot(x,y,color);
  }
  line(color,...xy,xy[0],xy[1]);
}
function disc(x,y,r,color,ry=r) {
  for(let j=-floor(ry);j<=floor(ry);j++)for(let i=-floor(r);i<=floor(r);i++)
    if((i*i/(r*r))+(j*j/(ry*ry))<=1.06)dot(x+i,y+j,color);
}
function bar(x,y,w,h,p) {
  box(x,y,w,h,p[0]);box(x,y,w,h-1,p[2]);
  box(x,y,w,1,p[4]);box(x,y+1,w,1,p[3]);
  box(x,y+h-2,w,1,p[1]);box(x+1,y+1,1,max(1,h-3),p[3]);
}
function jewel(x,y,r,p) {
  const d=(cx,cy,size,c)=>poly(c,cx-size,cy,cx,cy-size,cx+size,cy,cx,cy+size);
  d(x,y,r+1,K);d(x,y,r,p[1]); d(x,y,r-1,p[3]);
  line(p[4],x-r+1,y,x,y-r+1,x+r-2,y-1);
  if(r>=4)poly(p[2],x,y,x+r-1,y,x,y+r-1);
  dot(x-1,y-1,W);dot(x,y-1,W);dot(x,y,p[5]);
}
function orb(x,y,r,p) {
  disc(x,y,r+1,K);disc(x,y,r,p[0]);disc(x,y-1,r-1,p[2]);
  disc(x-1,y-1,r-2,p[3]);dot(x-1,y-2,W);dot(x-2,y-1,p[5]);
  if(r>4)box(x-2,y-3,2,2,p[5]);
  line(p[4],x+1,y+r-2,x+r-2,y+1);
}
function star(x,y,p=G,r=2) {
  line(p[3],x-r,y,x+r,y);line(p[3],x,y-r,x,y+r);
  if(r>1)box(x-1,y-1,3,3,p[4]);
  dot(x,y,W);
}
function offset(x,y,draw) {
  ox+=x;oy+=y;draw();ox-=x;oy-=y;
}
function outline(source) {
  const out=source.slice();
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const i=y*32+x;
    if(source[i])continue;
    for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[-1,-1],[1,-1],[1,1],[-1,1]]) {
      if(x+dx<0||x+dx>=32)continue;
      if(source[i+dx+32*dy]){out[i]=K;break}
    }
  }
  return out;
}
function u32(n) { const b=Buffer.alloc(4);b.writeUInt32BE(n);return b; }
function chunk(type,data=Buffer.alloc(0)) {
  const core=Buffer.concat([Buffer.from(type),data]);
  return Buffer.concat([u32(data.length),core,u32(crc32(core))]);
}
function png(rgba,w,h) {
  const scan=Buffer.alloc((w*4+1)*h);
  for(let y=0;y<h;y++)rgba.copy(scan,(w*4+1)*y+1,4*w*y,4*w*(y+1));
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([u32(w),u32(h),Buffer.from([8,6,0,0,0])])),
    chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND')]);
}
function icon(name,paint) {
  blank();paint();
  const grid=outline(pixels);
  const rgba=Buffer.alloc(64*64*4);
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const c=grid[(y>>1)*32+(x>>1)];
    if(c)rgba.writeUInt32BE(parseInt(c+'ff',16),(y*64+x)*4);
  }
  writeFileSync(join(output,name+'.png'),png(rgba,64,64));
  atlas[name]=rgba;
}
const prop=(name,draw)=>icon('wpn_'+name,draw);
const relic=(name,draw)=>icon('pow_'+name,draw);
const augment=(name,draw)=>icon('aug_'+name,draw);

// Shared fittings. The grip is on the west. The hand anchor lies at y = 16.
function grip(x,w,p=B,trim=G,y=16) {
  bar(x,y-2,w,5,p);
  for(let i=x+2;i<x+w-1;i+=3)line(p[0],i,y-1,i-1,y+1);
  bar(x,y-3,2,7,trim);
  bar(x+w-2,y-3,2,7,trim);
}
function haft(x,end,p=B,y=16) {
  bar(x,y-1,end-x+1,4,p);
  for(let i=x+3;i<end-1;i+=4)line(p[1],i,y,i-1,y+1);
  bar(x,y-2,2,6,G);
}
function crossguard(x,p=G,gem=T) {
  poly(K,x-2,15,x,9,x+4,7,x+2,14,x+2,18,x+4,25,x,23,x-2,17);
  poly(p[2],x-1,14,x,10,x+3,8,x+1,14,x+1,18,x+3,24,x,22,x-1,18);
  line(p[4],x-1,14,x,10,x+3,8);
  line(p[3],x,18,x,21,x+2,23);jewel(x,16,2,gem);
}
prop('sword',()=>{
  grip(2,10,V);
  poly(S[1],10,12,24,12,29,16,24,20,10,20);
  poly(S[3],10,12,24,12,29,16,10,16);
  poly(S[2],11,17,27,17,24,19,11,19);
  line(S[5],11,12,24,12,28,15);line(S[4],12,13,22,13);
  line(C[0],12,16,24,16);line(T[4],13,15,23,15);
  crossguard(10);star(22,11,C,2);
});
prop('axe',()=>{
  haft(2,28);grip(2,8,S);
  poly(S[1],15,3,21,5,28,4,25,12,23,14,23,18,28,27,21,26,12,29,16,21,19,18,19,14,16,12);
  poly(C[2],16,5,20,7,26,6,23,12,20,13,17,10);
  poly(C[3],13,27,17,21,21,19,25,23,26,25,20,24);
  poly(S[5],15,3,21,5,28,4,26,6,21,7,16,6);
  line(S[5],12,29,18,26,23,26,27,27);
  line(C[4],14,27,19,25,22,25);
  line(S[4],16,6,21,8,26,6);line(C[4],18,7,20,11,23,8);
  line(C[1],16,25,20,21,24,24);line(S[5],18,24,20,22,23,24);
  dot(21,10,W);dot(20,23,G[4]);
  bar(18,12,7,9,G);jewel(21,16,3,C);
  line(G[4],26,14,29,16,26,18);
});
prop('great',()=>{
  grip(2,9,R);
  poly(S[2],9,11,17,9,17,11,24,9,29,15,23,22,10,21);
  poly(S[4],10,12,17,9,17,11,24,9,29,15,14,13);
  poly(S[1],10,18,26,17,22,21,10,20);
  line(S[5],11,21,23,22,29,15);line(C[3],13,20,22,21,27,17);
  poly(V[0],12,13,25,14,23,17,11,18);line(V[3],12,15,23,15);
  for(let x=13;x<23;x+=4)line(V[5],x,17,x+1,14);
  crossguard(9,G,V);
});
prop('maul',()=>{
  haft(2,27,B);grip(2,8,B);
  poly(S[0],14,8,18,4,26,4,29,8,29,24,25,28,18,28,14,24);
  bar(15,7,14,19,S);bar(17,5,10,5,G);bar(17,22,10,6,G);
  box(17,11,10,10,S[0]);line(S[3],17,20,26,20,26,11);
  line(G[2],14,10,14,22);line(G[4],28,10,28,22);
  jewel(22,16,4,F);
  for(const x of [16,27])for(const y of [9,22])dot(x,y,W);
});
prop('daggers',()=>{
  for(const [x,y,p] of [[0,-5,V],[3,5,T]])offset(x,y,()=>{
    grip(2,8,p);poly(S[2],10,12,23,13,26,11,23,17,18,20,10,19);
    poly(S[4],11,13,23,13,26,11,22,15,10,16);
    line(S[5],11,19,18,20,23,17,26,11);
    line(p[2],11,16,20,16,23,15);bar(9,10,3,12,G);jewel(10,16,2,p);
  });
});
prop('pike',()=>{
  haft(2,21,B);
  poly(G[1],14,10,20,13,22,16,20,19,14,22,17,16);
  line(G[4],14,10,20,13,22,16);line(G[4],14,22,19,19);
  poly(S[4],17,16,21,11,29,16,21,21);
  poly(S[2],18,16,29,16,21,20);
  line(W,21,11,29,16);line(T[2],18,16,26,16);
  bar(14,13,3,7,G);jewel(20,16,2,T);
});
prop('whip',()=>{
  grip(2,9,B);
  const path=[10,16,14,12,17,10,21,11,22,16,21,20,24,22,28,16];
  line(K,...path);
  for(let i=0;i<path.length-2;i+=2){
    const x=path[i],y=path[i+1];
    disc(x,y,2,i%4===0?G[2]:S[2]);dot(x-1,y-1,W);dot(x,y,K);
  }
  poly(T[2],23,21,24,16,29,12,29,18,26,21);
  line(T[5],23,21,24,16,29,12);line(T[4],28,14,28,18,26,20);
});
prop('ring',()=>{
  grip(2,10,B);
  disc(18,16,11,S[2]);disc(18,15,10,T[3]);disc(18,15,9,S[5]);disc(18,16,8,V[2]);disc(18,16,7,null);
  poly(S[3],13,8,17,3,17,8,22,9,18,11);
  poly(S[4],20,22,24,21,21,25,18,29,17,24);
  line(V[4],11,20,10,16,11,12);jewel(11,16,3,V);star(25,9,T);
});
prop('flail',()=>{
  grip(2,8,V);
  line(S[3],10,16,14,18,17,17,20,16);
  for(let i=10;i<19;i+=3){disc(i,17,1,G[2]);dot(i,16,G[5])}
  for(let i=0;i<8;i++) {
    const a=i*PI/4;
    const tip=[22+round(cos(a)*8),16+round(sin(a)*9)];
    poly(S[2],22+round(cos(a-.39)*5),16+round(sin(a-.39)*5),...tip,
      22+round(cos(a+.39)*5),16+round(sin(a+.39)*5),22,16);
    line(S[5],22+round(cos(a)*4),16+round(sin(a)*4),...tip);
  }
  orb(22,16,5,S);jewel(22,16,3,R);dot(19,13,G[4]);
});


// Launchers and throwing relics.
function arrow(y,n,p) {
  line(G[4],3,y,n-3,y);line(B[2],3,y+1,n-3,y+1);
  poly(p[3],n-6,y-3,n,y,n-6,y+3,n-4,y);line(p[5],n-5,y-3,n,y);
  line(p[3],2,y-2,5,y,2,y+2);line(p[4],5,y-2,8,y,5,y+2);
}
function bow(p,wide=false) {
  line(S[3],7,3,5,16,7,29);
  for(const s of [-1,1]) {
    const y=(n)=>16+s*n;
    poly(p[0],7,y(13),14,y(13),18,y(10),22,y(3),21,16,17,16,15,y(8),12,y(11));
    poly(p[2],7,y(13),14,y(12),17,y(9),20,y(3),18,y(3),15,y(9));
    line(p[4],8,y(13),14,y(13),18,y(9),21,y(3));
    line(G[3],7,y(12),9,y(14));line(G[4],17,y(8),19,y(9));
    if(wide){
      poly(G[2],15,y(7),21,y(10),25,y(10),20,y(6),19,y(4));
      line(G[5],16,y(7),21,y(10),25,y(10));
    }
  }
  bar(17,12,5,9,G);
}
prop('bow',()=>{bow(B);arrow(16,29,T);jewel(19,16,2,T)});
prop('scatter',()=>{bow(T,true);for(const y of [11,16,21])arrow(y,y===16?29:26,G);jewel(18,16,2,C)});
prop('javelin',()=>{
  haft(2,24,S);
  for(let x=8;x<14;x+=2)line(V[2],x,14,x-2,18);
  poly(L[1],15,9,22,11,29,16,22,21,15,23,20,16);
  poly(L[4],16,10,22,12,28,16,20,16);poly(T[2],16,22,20,16,28,16,22,20);
  line(S[4],16,16,29,16);jewel(20,16,2,L);
  line(L[4],3,10,6,15,6,18,3,22);
});
prop('boom',()=>{
  poly(B[1],2,3,10,3,27,12,29,16,26,21,9,29,2,29,14,16);
  poly(F[2],3,3,10,4,26,13,27,18,9,28,3,28,17,16);
  poly(G[3],3,3,10,4,24,12,19,13);
  poly(G[3],3,28,18,19,25,19,9,28);
  line(G[5],3,3,10,3,25,12);line(G[4],3,28,16,16,5,6);
  for(let i=0;i<2;i++)for(const y of [7,25])line(B[0],9+i*3,y+(y<16?2:-2),12+i*3,y+(y<16?-1:1));
  jewel(22,16,4,C);star(8,15,G);
});
prop('flask',()=>{
  bar(12,2,8,8,B);bar(10,6,12,4,G);
  poly(S[2],12,10,19,10,25,16,25,24,21,28,10,28,6,24,6,16);
  poly(F[1],8,17,12,16,18,18,23,16,23,24,20,26,11,26,8,23);
  poly(F[3],8,17,12,16,18,18,23,16,21,20,11,21);
  line(S[5],12,11,8,15,8,21);line(S[4],11,27,20,27,24,23);
  line(W,12,13,10,15,10,18);dot(20,14,G[5]);dot(16,12,W);
  jewel(16,21,3,F);star(25,9,F);
});
prop('blowgun',()=>{
  bar(2,13,26,7,L);bar(2,14,5,5,B);
  for(const x of [7,21,26])bar(x,12,3,9,G);
  for(let n=0;n<2;n++){
    const x=10+n*5;
    line(T[0],x,14,x+2,16,x,18);line(L[4],x+1,14,x+3,16,x+1,18);
  }
  poly(L[2],14,12,21,6,28,7,23,10);line(L[4],14,12,21,6,27,7);
  jewel(23,16,2,T);line(G[4],18,19,16,24,13,25);
  poly(R[3],14,23,10,23,7,26,12,26);
});
function crossbow(repeater) {
  const p=repeater?V:S;
  line(G[2],16,3,4,16,16,29);
  for(const s of [-1,1]) {
    const y=n=>16+s*n;
    poly(p[1],14,y(14),20,y(13),25,y(6),25,y(2),19,y(2),18,y(8));
    poly(p[3],17,y(13),21,y(11),24,y(5),21,y(5));
    line(p[5],15,y(14),20,y(13),24,y(7));
    bar(17,y(11)-1,5,3,G);
  }
  poly(B[2],2,13,21,13,24,19,12,19,6,23,2,22);
  line(B[4],2,13,23,13);line(B[1],3,21,8,18,18,18);
  bar(10,11,14,10,repeater?G:S);bar(21,12,4,9,G);
  arrow(16,29,repeater?R:G);jewel(12,16,3,repeater?V:R);
  if(repeater) {
    disc(15,16,6,K);orb(15,16,5,G);
    for(let i=0;i<6;i++)disc(15+round(cos(i*PI/3)*3),16+round(sin(i*PI/3)*3),1,S[0]);
    jewel(15,16,1,V);
    line(G[4],20,12,29,12);line(G[3],20,20,29,20);
  }
}
prop('heavybow',()=>crossbow(false));
prop('repeater',()=>crossbow(true));
prop('disc',()=>{
  disc(16,16,12,S[2]);disc(16,15,11,S[4]);disc(16,16,10,C[0]);
  for(let i=0;i<4;i++){
    const a=i*PI/2,rot=(x,y)=>[round(16+x*cos(a)-y*sin(a)),round(16+x*sin(a)+y*cos(a))];
    poly(T[2],...rot(1,-8),...rot(6,-11),...rot(2,-6),...rot(1,-3),...rot(-3,-5));
    line(T[4],...rot(-3,-5),...rot(1,-8),...rot(6,-11));
    poly(S[5],...rot(2,-12),...rot(12,-12),...rot(8,-9));
  }
  orb(16,16,5,G);jewel(16,16,3,T);star(7,7,T);
});
prop('stars',()=>{
  for(const [x,y,p] of [[9,9,V],[9,23,T],[22,16,C]])offset(x,y,()=>{
    const r=p===C?8:6;
    for(let i=0;i<4;i++){
      const a=i*PI/2,rot=(x,y)=>[round(x*cos(a)-y*sin(a)),round(x*sin(a)+y*cos(a))];
      poly(p[2],...rot(0,-r),...rot(2,-2),...rot(1,0),...rot(-3,-1));
      line(p[4],...rot(-3,-1),...rot(0,-r));
    }
    disc(0,0,2,G[3]);dot(0,0,K);
  });
});

// Focus stones, wands and elemental staffs share a family of shafts.
function staff(p,length=19,wood=B) {
  haft(2,length+1,wood);grip(3,8,p);
  line(p[3],10,15,length,15);line(p[1],10,16,length,16);
  bar(length-3,13,3,7,G);
}
function wings(x,p) {
  for(const sign of [-1,1]){
    const y=i=>16+i*sign;
    poly(p[2],x,16,x+1,y(6),x+5,y(10),x+10,y(10),x+5,y(6),x+6,y(3));
    line(p[5],x,y(1),x+1,y(6),x+5,y(10),x+10,y(10));
    line(p[4],x+1,y(4),x+5,y(8));
  }
}
prop('wand',()=>{
  staff(V);wings(15,G);
  orb(23,16,6,V);jewel(23,16,3,T);star(24,7,T);star(11,23,V,1);
});
function bolt(x,y,p=G) {
  offset(x,y,()=>{
    poly(p[3],1,-9,5,-9,0,-2,5,-2,-4,9,-1,1,-5,1);
    line(p[5],2,-8,-4,0,1,0,-3,7);
  });
}
prop('arc',()=>{
  staff(T,18,S);
  for(const d of [-1,1]){
    const y=v=>16+d*v;
    poly(C[2],15,y(1),16,y(7),20,y(11),24,y(11),19,y(6),20,y(3));
    line(C[5],15,y(1),16,y(7),20,y(11),24,y(11));
    line(G[4],17,y(8),20,y(5));
  }
  bolt(24,16);star(14,8,T,1);star(27,23,C,1);
});
function flame(x,y,p=F) {
  offset(x,y,()=>{
    poly(p[1],-7,-2,-5,-5,-4,0,-1,-5,-2,-10,3,-6,4,-1,6,-4,7,0,6,4,3,7,-3,7,-6,4);
    poly(p[2],-6,-3,-4,2,-1,-1,0,-7,3,-3,3,1,6,-1,5,3,2,6,-2,6,-5,3);
    poly(p[3],-4,2,-3,3,0,-4,2,2,4,0,3,5,0,6,-3,5);
    poly(p[4],-2,4,1,-1,2,4,1,6,-1,6);dot(0,4,p[5]);
  });
}
prop('ember',()=>{
  staff(F,18,S);wings(13,R);
  flame(22,16);
  line(G[3],15,18,19,23,25,23,29,18);line(G[5],17,19,20,22,25,22);
  star(25,6,F,1);dot(28,7,G[4]);
});
function ice(x,y,r) {
  for(let i=0;i<6;i++){
    const a=i*PI/3+PI/6;
    const q=(length,side=0)=>[x+round(length*cos(a)-side*sin(a)),y+round(length*sin(a)+side*cos(a))];
    line(C[3],...q(0),...q(r));
    for(const d of [-1,1])line(C[4],...q(r-4),...q(r-2,2*d));
    dot(...q(r),W);
  }
  jewel(x,y,3,C);
}
prop('froststaff',()=>{
  staff(C,19,V);
  poly(C[2],13,16,18,9,23,13,26,16,20,23,15,20);
  line(C[4],14,16,18,9,18,15);ice(21,16,9);star(12,8,C,1);star(27,24,C,1);
});
prop('storm',()=>{
  staff(G,18,V);
  for(const [x,y,r] of [[21,8,5],[16,10,4],[25,10,4]])disc(x,y,r,V[2]);
  for(const [x,y,r] of [[21,7,4],[16,9,3],[25,9,3]])disc(x,y,r,V[4]);
  poly(V[3],13,11,22,7,29,10,27,13,15,13);
  bolt(22,19,G);line(G[4],15,19,12,24,16,23,13,27);
  star(28,16,G,1);
});
prop('meteor',()=>{
  staff(F,17);poly(F[2],11,6,20,9,23,11,16,16,22,21,9,25,15,19,9,11,16,12);
  line(F[4],10,8,19,12,12,12,17,16);line(F[4],13,23,20,17);
  orb(22,16,7,F);disc(23,16,5,B[0]);
  poly(B[2],20,12,23,11,24,13,22,16,19,15);poly(B[1],23,18,27,15,27,18,23,21);
  line(F[3],18,16,21,17,24,14,26,14);dot(22,17,W);star(24,7,F,1);
});
prop('gust',()=>{
  staff(T,16,S);
  poly(T[2],13,16,16,9,25,5,21,9,29,8,24,14,19,15,16,20);
  line(T[5],14,15,17,10,25,5);line(T[4],17,14,24,10,29,8);
  poly(T[3],16,15,25,14,29,18,27,23,21,25,19,20,23,18,25,20,22,21,23,23,26,21,26,18,22,16,17,19);
  line(W,17,15,24,14,29,18,27,23,22,25);jewel(15,17,3,C);
  star(13,23,T,1);
});
function crystal(x,y,p,h=9) {
  offset(x,y,()=>{
    poly(p[1],0,-h,5,-3,4,4,0,h,-5,3,-5,-3);
    poly(p[3],0,-h,-2,-3,-2,3,0,h,-5,3,-5,-3);
    poly(p[2],0,-h,2,-3,2,3,0,h,-2,3,-2,-3);
    poly(p[4],0,-h,5,-3,1,-1,-5,-3);line(W,-4,-3,0,-h,2,-4);
    line(p[4],-2,-1,-2,3,0,h-1);
  });
}
prop('prism',()=>{
  staff(V,17);crystal(21,16,V,11);
  poly(C[3],23,12,29,16,23,20);line(C[5],23,12,29,16);
  line(R[3],25,10,29,7);line(L[3],25,22,29,25);jewel(17,16,2,G);
});


// Shared relics. Keep the centers uncluttered to read on 24 px HUD icons.
relic('boots',()=>{
  for(const [dx,dy,p] of [[-2,-4,C],[3,1,T]])offset(dx,dy,()=>{
    poly(B[1],11,8,22,8,19,18,24,20,26,23,24,26,8,26,7,22,10,18);
    poly(B[3],12,9,19,9,16,18,21,20,14,23,9,22);
    poly(p[2],12,9,20,9,18,17,10,17);line(p[4],12,10,18,10,12,13,17,13,11,16);
    bar(10,7,13,4,G);bar(9,17,10,4,G);
    line(G[0],8,23,24,23,25,24);bar(7,24,19,3,S);
    poly(S[3],15,23,20,19,24,19,26,22,26,23);
    line(S[5],17,22,20,20,24,20,25,21);jewel(12,18,2,p);
    poly(p[3],11,16,3,14,1,10,6,12,2,7,8,9);
    line(W,3,8,8,10,10,14);line(p[5],3,12,7,14);
  });
  star(27,12,T,1);
});
relic('ward',()=>{
  poly(G[1],4,6,10,6,16,2,22,6,28,6,28,14,25,22,16,29,7,22,4,14);
  poly(G[4],4,6,10,6,16,2,22,6,28,6,25,10,7,10);
  line(G[5],4,6,10,6,16,2,22,6,28,6);
  poly(V[0],7,9,16,6,25,9,24,17,21,22,16,26,10,21,8,17);
  poly(V[2],8,10,16,7,16,24,10,19);
  line(V[4],8,11,15,8,22,10);line(V[3],9,18,16,25,22,19);
  line(G[3],16,7,16,25);line(G[3],7,13,24,13);
  jewel(16,14,5,V);star(24,7,G);dot(6,11,G[4]);dot(26,11,G[4]);
});
relic('vital',()=>{
  poly(R[0],3,10,7,6,12,6,16,10,20,6,25,6,29,10,29,16,16,29,3,16);
  poly(R[2],3,10,7,6,12,6,16,10,20,6,24,6,28,10,28,15,16,27,3,15);
  poly(R[3],4,10,7,7,12,7,16,11,20,7,25,7,27,11,12,20,5,16);
  line(R[4],4,13,4,10,7,7,12,7);line(R[5],5,12,5,10,7,8,10,8);
  line(R[4],18,10,21,7,24,7);line(R[4],18,24,27,15);
  box(14,10,5,13,R[1]);box(10,14,13,5,R[1]);box(15,11,3,11,W);box(11,15,11,3,W);
  star(23,5,G);dot(10,23,R[4]);dot(12,25,R[4]);
});
relic('coil',()=>{
  bar(10,3,12,26,S);bar(8,2,16,5,G);bar(8,25,16,5,G);
  box(11,7,10,18,V[0]);line(V[3],12,7,12,24);
  for(const y of [8,14,20]){
    poly(G[1],6,y+3,8,y+1,23,y-2,26,y,24,y+2,8,y+5);
    poly(G[3],6,y+3,8,y+1,23,y-2,25,y,8,y+4);
    line(G[5],8,y+1,22,y-2);
  }
  disc(16,16,7,C[0]);disc(16,16,6,C[2]);bolt(16,16,G);
  star(6,5,C,1);star(26,24,C,1);
});
relic('rune',()=>{
  poly(S[1],5,8,10,3,22,3,27,8,27,23,22,29,10,29,5,23);
  poly(S[3],5,8,10,3,22,3,26,7,20,24,9,26,5,23);
  line(S[5],6,8,11,3,22,3);
  poly(T[0],8,10,12,6,20,6,24,10,24,22,20,26,12,26,8,22);
  line(T[3],8,13,12,10,16,14,20,10,24,13);
  line(L[3],10,21,16,15,22,21);line(L[4],16,8,16,24);
  poly(T[4],10,14,16,8,22,14,16,11);line(L[5],11,13,16,8,21,13);
  jewel(16,16,3,L);star(24,7,T);dot(10,25,W);
});
relic('might',()=>{
  poly(B[0],7,14,10,10,25,10,27,18,22,22,22,28,7,28,8,20,4,15,4,11);
  poly(F[1],8,12,24,10,24,18,20,22,10,22,6,16);
  for(const [x,y] of [[7,7],[12,4],[17,3],[22,6]]){
    box(x-1,y-1,6,12,K);bar(x,y,4,10,F);bar(x,y+5,4,4,G);dot(x+1,y+1,W);
  }
  poly(G[2],4,13,7,10,15,13,17,16,13,18,9,15,12,21,8,21);
  line(G[5],4,13,7,10,15,13,16,15);line(F[4],6,14,9,18);
  bar(7,21,17,8,G);bar(8,23,15,4,F);jewel(15,24,3,F);
  star(27,7,G,1);star(4,5,F,1);
});
relic('aegis',()=>{
  disc(16,16,13,C[1]);disc(16,16,12,C[4]);disc(16,16,11,V[0]);
  disc(16,16,10,C[0]);disc(16,16,8,null);
  poly(C[2],10,7,22,7,22,11,17,16,22,22,22,25,10,25,10,22,15,16,10,11);
  poly(C[4],12,8,20,8,20,11,16,15,12,11);
  poly(G[3],12,10,20,10,16,14);
  poly(G[4],10,24,16,19,22,24);line(W,16,15,16,18);
  line(S[5],10,9,10,11,14,15);line(S[5],11,21,15,17);
  bar(8,5,16,4,G);bar(8,24,16,4,G);
  jewel(4,15,2,C);jewel(28,15,2,C);star(24,6,C,1);
});
relic('focus',()=>{
  poly(G[2],3,12,8,9,15,11,24,20,29,26,26,29,13,16,7,16);
  line(G[5],17,14,29,26);line(G[1],16,18,26,28);
  line(V[2],21,23,24,20);line(V[2],24,26,27,23);
  disc(13,13,11,G[1]);disc(13,12,10,G[4]);orb(13,13,8,R);
  poly(V[2],6,13,13,7,20,13,13,19);line(R[5],7,13,13,8,18,12);
  jewel(13,13,4,R);star(20,6,R);star(6,22,V,1);
});

// Workbench pieces share a navy chassis and brass terminal pins.
augment('split',()=>{
  bar(4,9,12,15,S);bar(3,10,4,13,G);
  for(const [x,y] of [[11,4],[11,21],[14,12]]){
    bar(x,y,14,7,T);bar(x+3,y,3,7,S);bar(x+10,y-1,5,9,G);
    box(x+13,y+1,2,5,K);box(x+13,y+2,2,3,T[3]);
  }
  line(T[5],8,16,12,8);line(T[4],8,16,12,24);
  jewel(10,16,3,C);
});
augment('rail',()=>{
  bar(3,10,21,13,S);bar(8,12,13,8,C);bar(2,8,5,16,G);
  for(const y of [5,21]){
    bar(7,y,23,6,S);bar(11,y,4,6,G);bar(23,y,4,6,G);
    line(C[4],16,y+2,22,y+2);
  }
  for(let x=11;x<24;x+=5)line(C[5],x,13,x+3,16,x,19);
  poly(T[3],24,12,29,16,24,20);line(W,24,12,29,16);
});
augment('coil',()=>{
  const at=(i,r)=>[round(16+r*cos(i*PI/4)),round(16+r*sin(i*PI/4))];
  for(let i=0;i<8;i++) {
    const [x,y]=at(i,11);
    bar(x-2,y-2,5,5,G);
  }
  disc(16,16,11,T[1]);disc(16,16,10,T[3]);disc(16,16,8,S[0]);disc(16,16,6,null);
  for(let i=0;i<8;i++)line(G[5],...at(i,8),...at(i,11));
  line(L[2],6,21,14,11,18,20,25,12);line(L[4],6,20,14,10,18,19,25,11);
  poly(L[3],19,9,26,9,26,16);line(W,20,9,26,9,26,15);
  star(14,10,L,1);star(18,19,L,1);
});
function core(type,p,center) {
  augment('core_'+type,()=>{
    bar(10,2,12,27,G);bar(8,4,16,24,S);
    poly(S[1],3,10,10,4,22,4,29,10,29,22,22,28,10,28,3,22);
    poly(S[3],3,10,10,4,22,4,29,10,21,17,11,19,3,22);
    line(S[5],4,10,10,4,22,4,28,10);
    disc(16,16,11,p[1]);disc(16,16,10,p[3]);disc(16,16,9,K);
    for(const x of [4,26]) {
      bar(x-1,12,4,9,G);box(x,14,2,5,p[1]);box(x,15,2,3,p[4]);
    }
    center();
    line(p[5],12,5,20,5);line(p[4],12,27,20,27);
    star(24,6,p,1);
  });
}
core('fire',F,()=>flame(16,17));
core('frost',C,()=>ice(16,16,8));
core('acid',L,()=>{
  poly(L[2],10,19,16,8,22,19,20,23,13,23);
  poly(L[3],10,19,16,8,17,17,15,22,12,21);
  line(L[5],12,19,13,16,16,10);dot(14,20,W);
  disc(21,12,1,L[4]);disc(11,12,1,L[3]);dot(19,18,L[1]);
});
core('storm',G,()=>bolt(16,16));

for(const [prefix,table] of [['wpn_',weapons],['pow_',powers],['aug_',parts]]) {
  for(const name of Object.keys(table))if(!atlas[prefix+name])throw Error('Missing sprite '+name);
}
console.log('Painted '+Object.keys(atlas).length+' item sprites');
